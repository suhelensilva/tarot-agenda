// "Jornada concluída": resumo de um dia de atendimentos (relógio de Brasília), para o pop-up e a imagem do story.
import { prisma } from "@/lib/prisma"

const BR_OFFSET = 3 * 3600_000
const DAY = 24 * 3600_000

export type Jornada = {
  data: string // AAAA-MM-DD
  atendimentos: number
  clientes: number
  novas: number
  minutos: number
  faturamento: number
  pendentes: number // ainda marcados (agendado/confirmado) nesse dia
  concluida: boolean
}

/** Dia de hoje em Brasília, AAAA-MM-DD */
export function hojeBR() {
  return new Date(Date.now() - BR_OFFSET).toISOString().slice(0, 10)
}

export async function jornadaDoDia(userId: string, data = hojeBR()): Promise<Jornada> {
  const [y, m, d] = data.split("-").map(Number)
  const inicio = new Date(Date.UTC(y, m - 1, d) + BR_OFFSET)
  const fim = new Date(inicio.getTime() + DAY - 1)

  const [doDia, pagos] = await Promise.all([
    prisma.appointment.findMany({
      where: { userId, startTime: { gte: inicio, lte: fim } },
      select: { clientId: true, status: true, startTime: true, endTime: true },
    }),
    prisma.appointment.aggregate({
      where: { userId, paymentStatus: "Pago", paidAt: { gte: inicio, lte: fim } },
      _sum: { amountPaid: true },
    }),
  ])

  const feitos = doDia.filter((a) => a.status === "COMPLETED")
  const ids = [...new Set(feitos.map((a) => a.clientId))]
  // cliente nova = não tinha nenhum atendimento antes desse dia
  const antigas = ids.length
    ? await prisma.appointment.findMany({
        where: { userId, clientId: { in: ids }, startTime: { lt: inicio }, status: { not: "CANCELLED" } },
        select: { clientId: true },
        distinct: ["clientId"],
      })
    : []
  const pendentes = doDia.filter((a) => a.status === "SCHEDULED" || a.status === "CONFIRMED").length

  return {
    data,
    atendimentos: feitos.length,
    clientes: ids.length,
    novas: ids.length - antigas.length,
    // jornada = do início do primeiro atendimento ao fim do último, intervalos incluídos
    minutos: feitos.length
      ? Math.max(
          0,
          (Math.max(...feitos.map((a) => a.endTime.getTime())) - Math.min(...feitos.map((a) => a.startTime.getTime()))) /
            60_000,
        )
      : 0,
    faturamento: pagos._sum.amountPaid ?? 0,
    pendentes,
    concluida: feitos.length > 0 && pendentes === 0,
  }
}
