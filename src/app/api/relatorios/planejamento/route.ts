import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { realNumbers, withMeta, monthRange, type RealNumbers } from "@/lib/planejamento"
import { monthlyInsights, MetaError } from "@/lib/meta-ads"
import { unseal } from "@/lib/secret-box"
import { byServiceName } from "@/lib/service-order"

// Números reais para o Planejamento de vendas ("Usar meus números"):
// média dos últimos 3 meses fechados. Mesmas regras do financeiro: só "Pago" com valor,
// no mês em que foi marcado como pago (paidAt) e no relógio de Brasília.
// Com a Meta ligada (Integrações), junta investimento e conversas dos anúncios nos mesmos meses.

const DAY = 24 * 3600_000

async function addMeta(userId: string, data: RealNumbers): Promise<RealNumbers> {
  const range = monthRange(data.months)
  if (!range) return data
  let conn
  try {
    conn = await prisma.metaAdsConnection.findUnique({ where: { userId } })
  } catch {
    return data // tabela ainda não criada: segue sem a Meta
  }
  if (!conn || conn.adAccountIds.length === 0) return data
  try {
    const { months, failed } = await monthlyInsights(unseal(conn.accessToken), conn.adAccountIds, range.since, range.until)
    if (failed.length === conn.adAccountIds.length) return { ...data, meta: { ok: false, error: failed[0].error } }
    return withMeta(data, months, conn.adAccountIds.length - failed.length)
  } catch (e) {
    const error = e instanceof MetaError ? e.message : "Não foi possível ler os anúncios da Meta. Confira o token em Integrações."
    return { ...data, meta: { ok: false, error } }
  }
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id

  // ?month=current → mês atual (parcial) · ?month=YYYY-MM → mês específico · sem param → média 12 meses
  const monthParam = req.nextUrl.searchParams.get("month") ?? ""

  const [paid, expenses, services] = await Promise.all([
    // histórico completo: precisa saber o 1º mês de cada cliente
    prisma.appointment.findMany({
      where: { userId, paymentStatus: "Pago", amountPaid: { gt: 0 } },
      select: { clientId: true, startTime: true, paidAt: true, amountPaid: true, serviceId: true },
    }),
    prisma.expense.findMany({
      where: { userId, date: { gte: new Date(Date.now() - 400 * DAY) } },
      select: { description: true, category: true, amount: true, date: true },
    }),
    prisma.service.findMany({
      where: { userId },
      select: { id: true, name: true, price: true, active: true },
    }),
  ])

  const now = new Date()
  const paidMapped = paid.map((a) => ({
    clientId: a.clientId,
    paidAt: a.paidAt ?? a.startTime,
    amount: a.amountPaid ?? 0,
    serviceId: a.serviceId,
  }))

  let specificMonths: string[] | undefined
  if (monthParam === "current") {
    // mês atual (mesmo incompleto)
    const y = now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).slice(0, 7)
    specificMonths = [y]
  } else if (/^\d{4}-\d{2}$/.test(monthParam)) {
    specificMonths = [monthParam]
  }

  const data = realNumbers({
    paid: paidMapped,
    expenses,
    services: [...services].sort(byServiceName),
    now,
    windowSize: specificMonths ? undefined : 12,
    specificMonths,
  })

  return NextResponse.json(await addMeta(userId, data))
}
