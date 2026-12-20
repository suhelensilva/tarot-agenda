import { NextRequest, NextResponse, after } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { brNow, destino, enfileirar } from "@/lib/imagem-do-dia"

const schema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), teste: z.boolean() })

/**
 * Manda uma imagem agora.
 * - teste: vai pro número de teste (qualquer dia, quantas vezes quiser; não conta como enviada).
 * - grupo: só a de hoje, e só se ainda não saiu (adianta o horário).
 */
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id
  const parsed = schema.safeParse(await req.json())
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
  const { date, teste } = parsed.data

  const s = await prisma.dailyImageSettings.findUnique({ where: { userId } })
  if (!s) return NextResponse.json({ error: "Salve a configuração primeiro" }, { status: 400 })
  const img = await prisma.dailyImage.findUnique({ where: { userId_date: { userId, date } } })
  if (!img) return NextResponse.json({ error: "Esse dia não tem imagem" }, { status: 404 })

  let qid: string | null
  if (teste) {
    const phone = destino(s, true)
    if (!phone) return NextResponse.json({ error: "Coloque o número de teste" }, { status: 400 })
    qid = await enfileirar(img, s, phone, false)
  } else {
    if (date !== brNow().date) return NextResponse.json({ error: "Pro grupo, só dá pra adiantar a imagem de hoje" }, { status: 400 })
    if (img.status !== "scheduled") return NextResponse.json({ error: "A imagem de hoje já foi enviada ou está saindo" }, { status: 400 })
    if (!s.groupJid) return NextResponse.json({ error: "Escolha o grupo primeiro" }, { status: 400 })
    qid = await enfileirar(img, s, s.groupJid, true)
    if (!qid) return NextResponse.json({ error: "A imagem de hoje já está saindo" }, { status: 400 })
  }

  // Processa a fila logo, sem esperar o cron da VPS
  const secret = process.env.CRON_SECRET
  if (secret) {
    after(() => fetch(`${req.nextUrl.origin}/api/whatsapp/fila`, { method: "POST", headers: { authorization: `Bearer ${secret}` } }).catch(() => null))
  }
  return NextResponse.json({ ok: true, queueId: qid })
}
