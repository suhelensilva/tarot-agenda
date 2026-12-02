// Horas trabalhadas: uma regra só, usada na agenda, no painel e no comparativo.
//
// Regra dela (01/12/2026):
// - Conta do início ao fim dos atendimentos (cancelado e falta não contam).
// - Pausa de até 1 hora entre um atendimento e o próximo conta como trabalho
//   (trocar de baralho, limpar a mesa, intervalinho...).
// - Pausa de mais de 1 hora é descanso e não conta. Ex.: parou às 14h e o
//   próximo foi às 16h = 2h de descanso fora da conta.
// - Antes do 1º e depois do último atendimento não conta.
// - Atendimentos sobrepostos contam uma vez só.
// - Intervalo cadastrado na agenda não muda a conta: vale o tempo de um
//   atendimento até o próximo.
//
// Folga de 2 min: a agenda começa cada horário novo 1 min depois do anterior,
// então 1h de intervalo cadastrada deixa 62 min entre um atendimento e outro.

export const REST_AFTER_MS = 60 * 60_000
const SLACK_MS = 2 * 60_000
const MAX_WORK_GAP_MS = REST_AFTER_MS + SLACK_MS
const MAX_SPAN_MS = 12 * 3600_000 // atendimento com mais de 12h é registro errado
const NOT_WORKED = new Set(["CANCELLED", "NO_SHOW"])

type When = Date | string | number
export type WorkSpan = { startTime: When; endTime: When; status?: string | null }
export type WorkBlock = { start: number; end: number }

const toMs = (w: When) => (w instanceof Date ? w.getTime() : typeof w === "number" ? w : new Date(w).getTime())

/**
 * Junta os atendimentos em blocos de trabalho contínuo: se do fim de um ao
 * início do próximo passou até 1h, é o mesmo bloco (a pausa conta). Mais que
 * isso, começa outro bloco (o meio é descanso).
 * `clamp` corta tudo dentro de uma janela (ex.: o período de um relatório).
 */
export function workBlocks(appointments: WorkSpan[], clamp?: { start: number; end: number }): WorkBlock[] {
  const spans: WorkBlock[] = []
  for (const ap of appointments) {
    if (ap.status && NOT_WORKED.has(ap.status)) continue
    const s = toMs(ap.startTime)
    const e = toMs(ap.endTime)
    if (!(e > s) || e - s > MAX_SPAN_MS) continue // horário inválido ou registro errado
    const a = clamp ? Math.max(s, clamp.start) : s
    const b = clamp ? Math.min(e, clamp.end) : e
    if (b > a) spans.push({ start: a, end: b })
  }
  spans.sort((x, y) => x.start - y.start)

  const blocks: WorkBlock[] = []
  for (const sp of spans) {
    const cur = blocks[blocks.length - 1]
    if (cur && sp.start - cur.end <= MAX_WORK_GAP_MS) cur.end = Math.max(cur.end, sp.end)
    else blocks.push({ ...sp })
  }
  return blocks
}

/** Soma dos blocos, em ms. Com `until`, conta só o que já aconteceu até esse instante. */
export function workedMs(blocks: WorkBlock[], until?: number) {
  let sum = 0
  for (const b of blocks) {
    const end = until == null ? b.end : Math.min(b.end, until)
    if (end > b.start) sum += end - b.start
  }
  return sum
}

export type DayWork = {
  /** Tempo trabalhado no dia inteiro (inclui o que ainda vai acontecer). */
  totalMs: number
  /** Tempo trabalhado até `now`. */
  soFarMs: number
  /** Início do primeiro atendimento e fim do último (ms). */
  first: number
  last: number
  /** Descansos (pausas de mais de 1h) entre o primeiro e o último atendimento. */
  rests: WorkBlock[]
  /** "done" = dia já terminou; "running" = em andamento; "planned" = ainda não começou. */
  phase: "done" | "running" | "planned"
}

/** Resumo das horas de um dia. Devolve null se não houver atendimento que conte. */
export function summarizeDay(appointments: WorkSpan[], now: number = Date.now()): DayWork | null {
  const blocks = workBlocks(appointments)
  if (blocks.length === 0) return null
  const first = blocks[0].start
  const last = blocks[blocks.length - 1].end
  return {
    totalMs: workedMs(blocks),
    soFarMs: workedMs(blocks, now),
    first,
    last,
    rests: blocks.slice(1).map((b, i) => ({ start: blocks[i].end, end: b.start })),
    phase: now >= last ? "done" : now < first ? "planned" : "running",
  }
}
