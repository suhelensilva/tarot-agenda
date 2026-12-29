import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

// Dias com horário diferente do da semana. Só de hoje em diante: o que passou não aparece nem é mexido.

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const schema = z.array(z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: hora,
  endTime: hora,
  lunchStart: hora.nullable(),
  lunchEnd: hora.nullable(),
})).max(120)

const hojeBR = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())
const br = (ymd: string) => ymd.split("-").reverse().slice(0, 2).join("/")

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  return NextResponse.json(await prisma.diaEspecial.findMany({
    where: { userId: session.user.id, date: { gte: hojeBR() } },
    orderBy: { date: "asc" },
    select: { date: true, startTime: true, endTime: true, lunchStart: true, lunchEnd: true, pausaMin: true },
  }))
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id
  const erro = (error: string) => NextResponse.json({ error }, { status: 400 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return erro("Confira se todos os dias têm data e horário.")
  const dias = parsed.data
  const hoje = hojeBR()
  if (new Set(dias.map((d) => d.date)).size !== dias.length) return erro("Tem um dia repetido na lista.")
  for (const d of dias) {
    if (d.date < hoje) return erro(`O dia ${br(d.date)} já passou.`)
    const almoco = d.lunchStart && d.lunchEnd ? d.startTime < d.lunchStart && d.lunchStart < d.lunchEnd && d.lunchEnd < d.endTime : !d.lunchStart && !d.lunchEnd
    if (d.startTime >= d.endTime || !almoco) return erro(`Confira os horários do dia ${br(d.date)}.`)
  }

  // A tela não mostra a pausa do dia: guarda a que já estava
  const antes = new Map((await prisma.diaEspecial.findMany({ where: { userId, date: { gte: hoje } }, select: { date: true, pausaMin: true, bot: true } })).map((d) => [d.date, d]))
  await prisma.$transaction([
    prisma.diaEspecial.deleteMany({ where: { userId, date: { gte: hoje } } }),
    prisma.diaEspecial.createMany({ data: dias.map((d) => ({ userId, ...d, pausaMin: antes.get(d.date)?.pausaMin ?? null, bot: antes.get(d.date)?.bot ?? true })) }),
  ])
  return NextResponse.json({ ok: true })
}
