import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { addDays, brNow } from "@/lib/imagem-do-dia"

const DEFAULTS = {
  enabled: false, groupJid: null, groupName: null, sendTime: "09:30", lateLimit: "12:00",
  defaultCaption: "", testMode: true, testPhone: null,
}

/** Configuração + imagens de 7 dias atrás em diante. */
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id
  const { date: today } = brNow()

  const [settings, images] = await Promise.all([
    prisma.dailyImageSettings.findUnique({ where: { userId } }),
    prisma.dailyImage.findMany({ where: { userId, date: { gte: addDays(today, -7) } }, orderBy: { date: "asc" } }),
  ])
  return NextResponse.json({ settings: settings ?? DEFAULTS, images, today })
}

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const settingsSchema = z.object({
  enabled: z.boolean().optional(),
  groupJid: z.string().nullable().optional(),
  groupName: z.string().nullable().optional(),
  sendTime: hhmm.optional(),
  lateLimit: hhmm.optional(),
  defaultCaption: z.string().max(1000).optional(),
  testMode: z.boolean().optional(),
  testPhone: z.string().nullable().optional(),
})

export async function PATCH(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const parsed = settingsSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
  const body = parsed.data
  const settings = await prisma.dailyImageSettings.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id, ...body },
    update: body,
  })
  return NextResponse.json(settings)
}

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const itemsSchema = z.object({
  items: z.array(z.object({ date, imageUrl: z.string().url(), caption: z.string().max(1000).optional() })).min(1).max(400),
})

/** Salva imagens nos dias (troca a imagem se o dia já tinha uma que ainda não saiu). */
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id
  const parsed = itemsSchema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })

  let salvas = 0
  const travadas: string[] = []
  for (const it of parsed.data.items) {
    const atual = await prisma.dailyImage.findUnique({ where: { userId_date: { userId, date: it.date } } })
    if (atual && (atual.status === "queued" || atual.status === "sent")) { travadas.push(it.date); continue }
    await prisma.dailyImage.upsert({
      where: { userId_date: { userId, date: it.date } },
      create: { userId, date: it.date, imageUrl: it.imageUrl, caption: it.caption ?? "" },
      update: { imageUrl: it.imageUrl, caption: it.caption ?? atual?.caption ?? "", status: "scheduled", error: null, queueId: null, sentAt: null },
    })
    salvas++
  }
  return NextResponse.json({ ok: true, salvas, travadas })
}

const patchItem = z.object({ date, caption: z.string().max(1000) })

/** Muda só a legenda de um dia. */
export async function PUT(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const parsed = patchItem.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
  await prisma.dailyImage.updateMany({
    where: { userId: session.user.id, date: parsed.data.date },
    data: { caption: parsed.data.caption },
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const d = req.nextUrl.searchParams.get("date") ?? ""
  if (!date.safeParse(d).success) return NextResponse.json({ error: "Data inválida" }, { status: 400 })
  await prisma.dailyImage.deleteMany({ where: { userId: session.user.id, date: d, status: { notIn: ["queued", "sent"] } } })
  return NextResponse.json({ ok: true })
}
