import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// A agenda é trancada fora do expediente (Disponibilidade), para todo mundo: tela, link público
// e bot. Quem decide é o banco (função fora_do_horario + gatilho em appointments). Só passa com
// foraDoHorario = true, que a tela manda depois de a Suhelen confirmar.

/** Pausa depois de cada atendimento: o banco cria junto (gatilho pausa_automatica). */
const PAUSA_MS = 15 * 60_000

/** Pausa do dia: 15 minutos, ou o que estiver em dias_especiais.pausaMin (igual à função pausa_do_dia do banco). */
export function pausaMs(especiais: { date: string; pausaMin: number | null }[], quando: Date): number {
  const ymd = new Date(quando.getTime() - 3 * 3600_000).toISOString().slice(0, 10)
  const min = especiais.find((x) => x.date === ymd)?.pausaMin
  return min == null ? PAUSA_MS : min * 60_000
}

/** Expediente do dia ("14:00 às 18:30"), "fechado", ou null quando o horário cabe. */
export async function foraDoExpediente(userId: string, inicio: Date, fim: Date): Promise<string | null> {
  const ts = (d: Date) => d.toISOString().slice(0, 23)
  const [r] = await prisma.$queryRaw<{ v: string | null }[]>`
    select fora_do_horario(${userId}, ${ts(inicio)}::text::timestamp, ${ts(fim)}::text::timestamp) as v`
  return r?.v ?? null
}

/** Resposta de recusa para a tela perguntar se ela quer incluir mesmo assim; null quando pode salvar. */
export async function recusarForaDoExpediente(userId: string, inicio: Date, fim: Date, consentiu?: boolean) {
  if (consentiu) return null
  const fora = await foraDoExpediente(userId, inicio, fim)
  if (!fora) return null
  const error = fora === "fechado" ? "Você não atende nesse dia." : `Esse horário não cabe no seu expediente, que é das ${fora}.`
  return NextResponse.json({ code: "FORA_DO_HORARIO", error }, { status: 409 })
}
