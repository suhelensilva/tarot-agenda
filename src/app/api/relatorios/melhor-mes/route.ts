import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// Melhor mês (maior faturamento) antes do mês atual, para ser a referência do comparativo.
// Mesmas regras do financeiro: paymentStatus "Pago", pelo dia do pagamento, relógio de Brasília.

const BR_OFFSET = 3 * 3600_000

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const paid = await prisma.appointment.findMany({
    where: { userId: session.user.id, paymentStatus: "Pago", amountPaid: { gt: 0 } },
    select: { paidAt: true, startTime: true, amountPaid: true },
  })

  const monthKey = (d: Date) => new Date(d.getTime() - BR_OFFSET).toISOString().slice(0, 7) // YYYY-MM
  const current = monthKey(new Date())
  const totals = new Map<string, number>()
  for (const p of paid) {
    const k = monthKey(p.paidAt ?? p.startTime)
    if (k >= current) continue
    totals.set(k, (totals.get(k) ?? 0) + (p.amountPaid ?? 0))
  }

  let best: { month: string; revenue: number } | null = null
  for (const [month, revenue] of totals) {
    if (!best || revenue > best.revenue) best = { month, revenue }
  }
  return NextResponse.json({ best })
}
