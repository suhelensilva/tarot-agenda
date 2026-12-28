import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { foraDoExpediente, pausaMs } from "@/lib/expediente"
import { z } from "zod"
import { addMinutes } from "date-fns"
import { intlPhone } from "@/lib/wa-queue"

export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const user = await prisma.user.findUnique({
    where: { id: slug },
    select: {
      id: true,
      name: true,
      plan: true,
      publicBio: true,
      publicTheme: true,
      publicFont: true,
      publicBgColor: true,
      publicButtonColor: true,
      publicButtonTextColor: true,
      publicPhotoUrl: true,
      availability: true,
      diasEspeciais: { select: { date: true, startTime: true, endTime: true, lunchStart: true, lunchEnd: true } },
      publicButtons: {
        where: { active: true },
        orderBy: { order: "asc" },
      },
      services: {
        where: { active: true, showOnPublicLink: true },
        select: { id: true, name: true, price: true, duration: true },
      },
    },
  })

  if (!user) return NextResponse.json({ error: "Não encontrado" }, { status: 404 })

  // Horários ocupados nos próximos 90 dias: atendimentos marcados, intervalos e dias trancados.
  // Só início/fim, sem dado de cliente.
  const now = new Date()
  const until = new Date(now.getTime() + 90 * 86400000)
  const [busyApts, busyBlocks, especiais] = await Promise.all([
    prisma.appointment.findMany({
      where: { userId: user.id, status: { not: "CANCELLED" }, endTime: { gt: now }, startTime: { lt: until } },
      select: { startTime: true, endTime: true },
    }),
    prisma.agendaBlock.findMany({
      where: { userId: user.id, endTime: { gt: now }, startTime: { lt: until } },
      select: { startTime: true, endTime: true },
    }),
    prisma.diaEspecial.findMany({ where: { userId: user.id, pausaMin: { not: null } }, select: { date: true, pausaMin: true } }),
  ])
  // O atendimento ocupa desde a pausa antes dele: sobra a pausa entre um e outro
  const busy = [...busyApts.map((a) => ({ ...a, startTime: new Date(a.startTime.getTime() - pausaMs(especiais, a.startTime)) })), ...busyBlocks].map((b) => ({ start: b.startTime.toISOString(), end: b.endTime.toISOString() }))

  // Um pixelId da taróloga só para setar o cookie _fbp no navegador da cliente.
  // O _fbp é por domínio, então qualquer pixel dela serve.
  const firstPixel = await prisma.metaPixel.findFirst({
    where: { userId: user.id },
    select: { pixelId: true },
    orderBy: { createdAt: "asc" },
  })
  const metaPixelId = firstPixel?.pixelId ?? null

  // Aplica restrições por plano antes de retornar
  const plan = user.plan ?? "FREE"

  if (plan === "FREE") {
    // FREE: sem personalização nenhuma
    return NextResponse.json({
      ...user,
      plan,
      metaPixelId,
      busy,
      publicBio: null,
      publicTheme: "BASIC",
      publicFont: null,
      publicBgColor: null,
      publicButtonColor: null,
      publicButtonTextColor: null,
      publicPhotoUrl: null,
    })
  }

  if (plan === "PRO") {
    // PRO: pode usar cor dos botões, mas tema fixo e sem foto/bio/fonte
    return NextResponse.json({
      ...user,
      plan,
      metaPixelId,
      busy,
      publicBio: null,
      publicTheme: "BASIC",
      publicFont: null,
      publicBgColor: null,
      publicPhotoUrl: null,
    })
  }

  // PREMIUM: tudo liberado
  return NextResponse.json({ ...user, plan, metaPixelId, busy })
}

const bookSchema = z.object({
  clientName: z.string().min(1),
  clientPhone: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string(),
  startTime: z.string(),
  // Sinais de correspondência da Meta (enviados pelo navegador da cliente)
  fbp: z.string().optional().nullable(),
  fbc: z.string().optional().nullable(),
  fbclid: z.string().optional().nullable(),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  const user = await prisma.user.findUnique({ where: { id: slug } })
  if (!user) return NextResponse.json({ error: "Não encontrado" }, { status: 404 })

  try {
    const body = await req.json()
    const data = bookSchema.parse(body)

    const service = await prisma.service.findFirst({
      where: { id: data.serviceId, userId: slug, active: true },
    })
    if (!service) return NextResponse.json({ error: "Serviço inválido" }, { status: 400 })

    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || !/^\d{2}:\d{2}$/.test(data.startTime)) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
    }

    // Normaliza o telefone (BR ganha 55 sozinho) pra casar com o cadastro e pro envio funcionar
    const clientPhone = intlPhone(data.clientPhone)

    let client = await prisma.client.findFirst({
      where: { userId: slug, phone: clientPhone },
    })

    if (!client) {
      client = await prisma.client.create({
        data: { userId: slug, name: data.clientName, phone: clientPhone },
      })
    }

    // Horário que a cliente escolheu é de Brasília (o servidor roda em UTC)
    const start = new Date(`${data.date}T${data.startTime}:00-03:00`)
    const end = addMinutes(start, service.duration)

    // Não deixa marcar em cima de atendimento, intervalo ou dia trancado
    const pausa = pausaMs(await prisma.diaEspecial.findMany({ where: { userId: slug, date: data.date } }), start)
    const [aptClash, blockClash] = await Promise.all([
      prisma.appointment.findFirst({
        where: { userId: slug, status: { not: "CANCELLED" }, startTime: { lt: new Date(end.getTime() + pausa) }, endTime: { gt: start } },
        select: { id: true },
      }),
      prisma.agendaBlock.findFirst({
        where: { userId: slug, startTime: { lt: end }, endTime: { gt: start } },
        select: { id: true },
      }),
    ])
    if (aptClash || blockClash || (await foraDoExpediente(slug, start, end))) {
      return NextResponse.json({ error: "Esse horário não está mais disponível. Escolha outro." }, { status: 409 })
    }

    // Sinais de correspondência da Meta: IP e user agent vêm da requisição;
    // fbc é o cookie _fbc OU reconstruído a partir do fbclid da URL do anúncio.
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null
    const clientUserAgent = req.headers.get("user-agent") || null
    const fbc =
      data.fbc?.trim() ||
      (data.fbclid?.trim() ? `fb.1.${Date.now()}.${data.fbclid.trim()}` : null)
    const fbp = data.fbp?.trim() || null

    const appointment = await prisma.appointment.create({
      data: {
        userId: slug,
        clientId: client.id,
        serviceId: service.id,
        title: `${service.name} — ${data.clientName}`,
        startTime: start,
        endTime: end,
        amountPaid: service.price,
        fbp,
        fbc,
        clientIp,
        clientUserAgent,
      },
    })

    return NextResponse.json(appointment, { status: 201 })
  } catch (err) {
    console.error("[agendar POST]", err)
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
  }
}
