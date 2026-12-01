// Horas trabalhadas: uma regra só, usada na agenda, no painel e no comparativo.
//
// Regra dela:
// - Soma o tempo dos atendimentos (cancelado e falta não contam).
// - Os intervalinhos de até 15 min entre um atendimento e outro contam como
//   trabalho (é o tempo de trocar de baralho, limpar a mesa...). Vale tanto pro
//   vão que ficou sem nada quanto pro intervalo cadastrado de até 15 min.
// - Pausa maior que 15 min é descanso e não conta.
// - Intervalo só conta ENTRE atendimentos (antes do 1º ou depois do último, não).
// - Atendimentos sobrepostos contam uma vez só.
//
// Folga de 1 min: a agenda começa cada horário novo 1 min depois do anterior,
// então um "intervalo de 15 min" na prática ocupa 16 min no relógio.

export const SHORT_BREAK_MS = 15 * 60_000
const STEP_SLACK_MS = 60_000
const GAP_MS = SHORT_BREAK_MS + STEP_SLACK_MS
const MAX_SPAN_MS = 12 * 3600_000 // atendimento com mais de 12h é registro errado
const NOT_WORKED = new Set(["CANCELLED", "NO_SHOW"])

type When = Date | string | number
export type WorkSpan = { startTime: When; endTime: When; status?: string | null }
export type BreakSpan = { startTime: When; endTime: When }
export type WorkBlock = { start: number; end: number }

const toMs = (w: When) => (w instanceof Date ? w.getTime() : typeof w === "number" ? w : new Date(w).getTime())

/** Intervalo cadastrado curto o bastante pra contar como trabalho. */
export function isShortBreak(b: BreakSpan) {
  const len = toMs(b.endTime) - toMs(b.startTime)
  return len > 0 && len <= GAP_MS
}

/**
 * Junta os atendimentos (e os intervalos curtos cadastrados) em blocos de
 * trabalho contínuo. Dois períodos separados por até 15 min viram um bloco só.
 * Cada bloco vai do início do 1º atendimento ao fim do último atendimento dele.
 * `clamp` corta tudo dentro de uma janela (ex.: o período de um relatório).
 */
export function workBlocks(
  appointments: WorkSpan[],
  breaks: BreakSpan[] = [],
  clamp?: { start: number; end: number },
): WorkBlock[] {
  const spans: { s: number; e: number; apt: boolean }[] = []
  const push = (s: number, e: number, apt: boolean) => {
    if (!(e > s) || e - s > MAX_SPAN_MS) return // horário inválido ou registro errado
    const a = clamp ? Math.max(s, clamp.start) : s
    const b = clamp ? Math.min(e, clamp.end) : e
    if (b > a) spans.push({ s: a, e: b, apt })
  }
  for (const ap of appointments) {
    if (ap.status && NOT_WORKED.has(ap.status)) continue
    push(toMs(ap.startTime), toMs(ap.endTime), true)
  }
  for (const bk of breaks) {
    if (isShortBreak(bk)) push(toMs(bk.startTime), toMs(bk.endTime), false)
  }
  spans.sort((x, y) => x.s - y.s)

  const groups: { end: number; aptStart: number | null; aptEnd: number | null }[] = []
  for (const sp of spans) {
    let g = groups[groups.length - 1]
    if (!g || sp.s - g.end > GAP_MS) {
      g = { end: sp.e, aptStart: null, aptEnd: null }
      groups.push(g)
    } else {
      g.end = Math.max(g.end, sp.e)
    }
    if (sp.apt) {
      g.aptStart = g.aptStart == null ? sp.s : Math.min(g.aptStart, sp.s)
      g.aptEnd = g.aptEnd == null ? sp.e : Math.max(g.aptEnd, sp.e)
    }
  }
  // Bloco só de intervalo não conta; intervalo antes do 1º ou depois do último atendimento é cortado.
  return groups
    .filter((g) => g.aptStart != null && g.aptEnd != null)
    .map((g) => ({ start: g.aptStart as number, end: g.aptEnd as number }))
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
  /** Pausas maiores que 15 min entre o primeiro e o último atendimento. */
  pauseMs: number
  /** "done" = dia já terminou; "running" = em andamento; "planned" = ainda não começou. */
  phase: "done" | "running" | "planned"
}

/** Resumo das horas de um dia. Devolve null se não houver atendimento que conte. */
export function summarizeDay(
  appointments: WorkSpan[],
  breaks: BreakSpan[] = [],
  now: number = Date.now(),
): DayWork | null {
  const blocks = workBlocks(appointments, breaks)
  if (blocks.length === 0) return null
  const totalMs = workedMs(blocks)
  const first = blocks[0].start
  const last = blocks[blocks.length - 1].end
  const phase = now >= last ? "done" : now < first ? "planned" : "running"
  return {
    totalMs,
    soFarMs: workedMs(blocks, now),
    first,
    last,
    pauseMs: Math.max(0, last - first - totalMs),
    phase,
  }
}
