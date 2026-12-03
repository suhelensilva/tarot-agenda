import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { unseal } from "@/lib/secret-box"
import { dailyInsights } from "@/lib/meta-ads"

// Vercel Cron: roda todo dia às 03:00 UTC = meia-noite de Brasília
// Puxa o gasto do dia anterior (ou do período passado como parâmetro) para todas as usuárias conectadas.

const CRON_SECRET = process.env.CRON_SECRET ?? ""

function yesterdayBRT() {
  const now = new Date()
  // Ontem em Brasília
  const brt = new Date(now.getTime() - 3 * 60 * 60 * 1000)
  brt.setDate(brt.getDate() - 1)
  const y = brt.getFullYear()
  const m = String(brt.getMonth() + 1).padStart(2, "0")
  const d = String(brt.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? ""
  if (CRON_SECRET && auth !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  // Permite sobrescrever o período via body (útil para backfill manual)
  let since: string
  let until: string
  try {
    const body = await req.json().catch(() => ({}))
    since = body.since ?? yesterdayBRT()
    until = body.until ?? since
  } catch {
    since = yesterdayBRT()
    until = since
  }

  // Busca todas as usuárias com Meta Ads conectado
  const connections = await prisma.metaAdsConnection.findMany()

  const results: { userId: string; created: number; updated: number; error?: string }[] = []

  for (const conn of connections) {
    let token: string
    try {
      token = unseal(conn.accessToken)
    } catch {
      results.push({ userId: conn.userId, created: 0, updated: 0, error: "Token inválido" })
      continue
    }

    if (!conn.adAccountIds?.length) {
      results.push({ userId: conn.userId, created: 0, updated: 0, error: "Sem contas configuradas" })
      continue
    }

    try {
      const { days, failed } = await dailyInsights(token, conn.adAccountIds, since, until)

      let created = 0
      let updated = 0

      for (const d of days) {
        if (d.spend <= 0) continue

        const description = `Meta Ads - ${d.key}`
        const date = new Date(`${d.key}T03:00:00Z`) // meia-noite BRT
        const amount = Math.round(d.spend * 100) / 100

        const existing = await prisma.expense.findFirst({
          where: { userId: conn.userId, description },
        })

        if (existing) {
          await prisma.expense.update({ where: { id: existing.id }, data: { amount, date } })
          updated++
        } else {
          await prisma.expense.create({
            data: { userId: conn.userId, description, category: "Tráfego pago", amount, date },
          })
          created++
        }
      }

      results.push({
        userId: conn.userId,
        created,
        updated,
        ...(failed.length ? { error: `${failed.length} conta(s) falharam` } : {}),
      })
    } catch (e) {
      results.push({ userId: conn.userId, created: 0, updated: 0, error: e instanceof Error ? e.message : "Erro desconhecido" })
    }
  }

  return NextResponse.json({ ok: true, since, until, results })
}
