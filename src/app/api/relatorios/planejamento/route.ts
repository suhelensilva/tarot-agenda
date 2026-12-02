import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { realNumbers } from "@/lib/planejamento"
import { byServiceName } from "@/lib/service-order"

// Números reais para o Planejamento de vendas ("Usar meus números"):
// média dos últimos 3 meses fechados. Mesmas regras do financeiro: só "Pago" com valor,
// no mês em que foi marcado como pago (paidAt) e no relógio de Brasília.

const DAY = 24 * 3600_000

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id

  const [paid, expenses, services] = await Promise.all([
    // histórico completo: precisa saber o 1º mês de cada cliente
    prisma.appointment.findMany({
      where: { userId, paymentStatus: "Pago", amountPaid: { gt: 0 } },
      select: { clientId: true, startTime: true, paidAt: true, amountPaid: true, serviceId: true },
    }),
    prisma.expense.findMany({
      where: { userId, date: { gte: new Date(Date.now() - 200 * DAY) } },
      select: { description: true, category: true, amount: true, date: true },
    }),
    prisma.service.findMany({
      where: { userId },
      select: { id: true, name: true, price: true, active: true },
    }),
  ])

  const data = realNumbers({
    paid: paid.map((a) => ({
      clientId: a.clientId,
      paidAt: a.paidAt ?? a.startTime,
      amount: a.amountPaid ?? 0,
      serviceId: a.serviceId,
    })),
    expenses,
    services: [...services].sort(byServiceName),
    now: new Date(),
  })

  return NextResponse.json(data)
}
