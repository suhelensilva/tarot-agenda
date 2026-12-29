import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { fbcIsFresh, fireCtwaPurchase } from "@/lib/meta-capi"
import { TAG_MEMBERSHIP_INCLUDE, withTag } from "@/lib/client-tag"
import { guardarNaFichaDoDia } from "@/lib/ficha-dia"
import { dateLabelBR } from "@/lib/ficha-questions"
import { recusarForaDoExpediente } from "@/lib/expediente"

const schema = z.object({
  clientId: z.string().min(1),
  serviceId: z.string().optional().nullable(),
  extraServiceIds: z.array(z.string()).optional(),
  title: z.string().min(1),
  startTime: z.string(),
  endTime: z.string(),
  notes: z.string().optional().nullable(),
  motivo: z.string().optional().nullable(),
  perguntas: z.string().optional().nullable(),
  person2Name: z.string().optional().nullable(),
  person2BirthDate: z.string().optional().nullable(),
  meetingLink: z.string().optional().nullable(),
  amountPaid: z.number().optional().nullable(),
  paymentStatus: z.string().optional().nullable(),
  deliveryFormat: z.string().optional().nullable(),
  foraDoHorario: z.boolean().optional(), // ela confirmou que passa do expediente
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const month = searchParams.get("month")
  const year = searchParams.get("year")

  let dateFilter = {}
  if (month && year) {
    const start = new Date(Number(year), Number(month) - 1, 1)
    const end = new Date(Number(year), Number(month), 0, 23, 59, 59)
    dateFilter = { startTime: { gte: start, lte: end } }
  }

  const appointments = await prisma.appointment.findMany({
    where: { userId: session.user.id, ...dateFilter },
    include: { client: { include: TAG_MEMBERSHIP_INCLUDE }, service: true },
    orderBy: { startTime: "asc" },
  })

  return NextResponse.json(
    appointments.map((a) => ({ ...a, client: a.client ? withTag(a.client) : a.client })),
  )
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  try {
    const body = await req.json()
    console.log("[agendamentos POST] body recebido:", JSON.stringify(body))

    const parsed = schema.safeParse(body)
    if (!parsed.success) {
      const fields = parsed.error.issues.map((e) => `${e.path.map(String).join(".")}: ${e.message}`).join(", ")
      console.error("[agendamentos POST] validação falhou:", fields)
      return NextResponse.json({ error: `Campos inválidos: ${fields}` }, { status: 400 })
    }
    const data = parsed.data

    const recusa = await recusarForaDoExpediente(session.user.id, new Date(data.startTime), new Date(data.endTime), data.foraDoHorario)
    if (recusa) return recusa

    // Recompra herda o clique do anúncio (fbc) da última compra da cliente,
    // enquanto ainda estiver dentro da janela de 28 dias da Meta.
    const lastWithFbc = await prisma.appointment.findFirst({
      where: { clientId: data.clientId, userId: session.user.id, fbc: { not: null } },
      orderBy: { startTime: "desc" },
      select: { fbc: true },
    })
    const fbcHerdado = fbcIsFresh(lastWithFbc?.fbc) ? lastWithFbc?.fbc ?? null : null

    const [appointment, client, temFicha] = await Promise.all([
      prisma.appointment.create({
        data: {
          userId: session.user.id,
          clientId: data.clientId,
          serviceId: data.serviceId || null,
          extraServiceIds: data.extraServiceIds ?? [],
          title: data.title,
          startTime: new Date(data.startTime),
          endTime: new Date(data.endTime),
          notes: data.notes || null,
          motivo: data.motivo || null,
          meetingLink: data.meetingLink || null,
          amountPaid: data.amountPaid ?? null,
          paymentStatus: data.paymentStatus ?? null,
          paidAt: data.paymentStatus === "Pago" ? new Date() : null,
          deliveryFormat: data.deliveryFormat || null,
          foraDoHorario: data.foraDoHorario ?? false,
          fbc: fbcHerdado,
        },
        include: { client: true, service: true },
      }),
      prisma.client.findUnique({
        where: { id: data.clientId },
        select: { name: true, birthDate: true, person2Name: true, person2BirthDate: true },
      }),
      prisma.ficha.findFirst({
        where: { clientId: data.clientId, userId: session.user.id, type: "INTERNAL" },
        select: { id: true },
      }),
    ])

    const dateLabel = dateLabelBR(new Date(data.startTime))
    // Pessoa adicional: prioridade para o que veio no form; fallback para cadastro da cliente
    const p2Name = data.person2Name || client?.person2Name || null
    const p2Birth = data.person2BirthDate || client?.person2BirthDate?.toISOString().slice(0, 10) || null
    const involvedPeople = p2Name ? [{ name: p2Name, birthDate: p2Birth ?? "", relation: "" }] : []

    if (!temFicha) {
      // Cliente sem ficha nenhuma: cria, mesmo sem motivo, com os dados dela
      await prisma.ficha.create({
        data: {
          userId: session.user.id,
          clientId: data.clientId,
          serviceId: data.serviceId || null,
          type: "INTERNAL",
          topicsAddressed: data.motivo ? `[${dateLabel}] ${data.motivo}` : null,
          clientQuestions: data.perguntas ? `[${dateLabel}] ${data.perguntas}` : null,
          involvedPeople,
        },
      })
    } else if (data.motivo || data.perguntas || data.person2Name) {
      // Uma ficha por dia: entra na do dia do atendimento, ou abre uma nova
      await guardarNaFichaDoDia(prisma, {
        userId: session.user.id,
        clientId: data.clientId,
        label: dateLabel,
        serviceId: data.serviceId || null,
        motivo: data.motivo,
        perguntas: data.perguntas,
        pessoas: data.person2Name ? [{ name: data.person2Name, birthDate: data.person2BirthDate ?? "", relation: "" }] : [],
      })
    }

    // CAPI CTWA: quando a venda já é CRIADA como Paga (fluxo comum dela, cadastra a venda
    // paga de uma vez), devolve a compra pra Meta ligada ao clique no anúncio (ctwa_clid).
    // O PATCH cobre a transição pra Pago depois; aqui cobre a criação já paga. Idempotente
    // (capiSentAt) e no-op sem ctwa_clid ou sem env. Não falha a requisição se der erro.
    if (data.paymentStatus === "Pago") {
      try {
        await fireCtwaPurchase(appointment.id)
      } catch (e) {
        console.error("[agendamentos POST] fireCtwaPurchase:", e)
      }
    }

    return NextResponse.json(appointment, { status: 201 })
  } catch (err) {
    console.error("[agendamentos POST] erro Prisma:", err)
    const msg = err instanceof Error ? err.message : "Erro interno"
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}
