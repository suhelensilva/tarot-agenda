// Duração do atendimento: a leitura de "2 perguntas" pode durar 40 min em vez de 15.
// O fim (endTime) é o que conta nas horas trabalhadas (src/lib/worked-hours.ts),
// então mudar a duração = mudar o fim, mantendo o início.

export const MAX_DURATION_MIN = 12 * 60 // igual ao limite das horas trabalhadas (mais que isso é registro errado)
const LAST_MINUTE_OF_DAY = 23 * 60 + 59

/** Minutos inteiros entre o início e o fim. */
export function durationMinutes(start: Date | string, end: Date | string) {
  return Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000)
}

/** Entre 1 minuto e 12 horas. */
export function clampDuration(minutes: number) {
  if (!Number.isFinite(minutes)) return 1
  return Math.min(MAX_DURATION_MIN, Math.max(1, Math.round(minutes)))
}

/** 15 → "15 min" · 60 → "1h" · 95 → "1h 35min" */
export function durationLabel(minutes: number) {
  const m = Math.max(0, Math.round(minutes))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h}h ${String(r).padStart(2, "0")}min` : `${h}h`
}

/** Fim (ISO) a partir do início e da duração. */
export function endTimeFor(start: Date | string, minutes: number) {
  return new Date(new Date(start).getTime() + clampDuration(minutes) * 60_000).toISOString()
}

/** Fim "HH:MM" do formulário a partir do início "HH:MM" e da duração, sem passar das 23:59. */
export function endHourFor(startHour: string, minutes: number) {
  const [h, m] = startHour.split(":").map(Number)
  const start = (h || 0) * 60 + (m || 0)
  const end = Math.min(start + clampDuration(minutes), LAST_MINUTE_OF_DAY)
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`
}

/** Duração entre "HH:MM" e "HH:MM" do formulário (0 se o fim não for depois do início). */
export function formDuration(startHour: string, endHour: string) {
  const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return (h || 0) * 60 + (m || 0) }
  return Math.max(0, toMin(endHour) - toMin(startHour))
}

/** "Terminou agora": vale se o atendimento já começou e foi há no máximo 12 horas. */
export function minutesUntilNow(start: Date | string, now: number) {
  const m = Math.round((now - new Date(start).getTime()) / 60_000)
  return m >= 1 && m <= MAX_DURATION_MIN ? m : null
}
