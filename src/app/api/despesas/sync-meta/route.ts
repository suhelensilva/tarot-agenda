import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { unseal } from "@/lib/secret-box"
import { dailyInsights } from "@/lib/meta-ads"
import { z } from "zod"

const bodySchema = z.object({
  since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

// Mês atual como padrão
function currentMonthRange() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate()
  return {
    since: `${year}-${month}-01`,
    until: `${year}-${month}-${lastDay}`,
  }
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id

  const rawBody = await req.json().catch(() => ({}))
  const parsed = bodySchema.safeParse(rawBody)
  if (!parsed.success) return NextResponse.json({ error: "Datas inválidas." }, { status: 400 })

  const { since, until } = parsed.data.since
    ? { since: parsed.data.since!, until: parsed.data.until! }
    : currentMonthRange()

  // Busca conexão com a Meta
  let conn: { accessToken: string; adAccountIds: string[] } | null = null
  try {
    conn = await prisma.metaAdsConnection.findUnique({ where: { userId } })
  } catch {
    return NextResponse.json({ error: "Integração com Meta não encontrada. Configure em Integrações." }, { status: 400 })
  }
  if (!conn) return NextResponse.json({ error: "Integração com Meta não configurada." }, { status: 400 })
  if (!conn.adAccountIds?.length) return NextResponse.json({ error: "Nenhuma conta de anúncio selecionada." }, { status: 400 })

  let token: string
  try {
    token = unseal(conn.accessToken)
  } catch {
    return NextResponse.json({ error: "Token da Meta inválido. Cole novamente em Integrações." }, { status: 400 })
  }

  // Busca investimento por dia na Meta (soma as duas contas)
  const { days, failed } = await dailyInsights(token, conn.adAccountIds, since, until)

  if (!days.length && failed.length) {
    return NextResponse.json({ error: "Não foi possível buscar dados da Meta: " + failed[0].error }, { status: 502 })
  }

  let created = 0
  let updated = 0

  for (const d of days) {
    if (d.spend <= 0) continue

    // description: "Meta Ads - 2026-12-01"
    const description = `Meta Ads - ${d.key}`
    // 03:00 UTC = meia-noite de Brasília (UTC-3)
    const date = new Date(`${d.key}T03:00:00Z`)
    const amount = Math.round(d.spend * 100) / 100

    const existing = await prisma.expense.findFirst({
      where: { userId, description },
    })

    if (existing) {
      await prisma.expense.update({
        where: { id: existing.id },
        data: { amount, date },
      })
      updated++
    } else {
      await prisma.expense.create({
        data: { userId, description, category: "Tráfego pago", amount, date },
      })
      created++
    }
  }

  return NextResponse.json({
    ok: true,
    created,
    updated,
    days: days.length,
    failedAccounts: failed,
    since,
    until,
  })
}
