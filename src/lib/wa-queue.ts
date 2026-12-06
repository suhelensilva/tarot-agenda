// Fila conta-gotas do WhatsApp: regras de horário, intervalo e número.

export const SEND_START_HOUR = 9 // não manda antes das 9h (horário da cliente)
export const SEND_END_HOUR = 20 // nunca depois das 20h

/** Telefone no formato internacional, só dígitos. Número brasileiro sem DDI ganha 55. */
export function intlPhone(raw: string) {
  const d = raw.replace(/\D/g, "")
  if (d.length === 10 || d.length === 11) return "55" + d
  return d
}

// Fuso pelo código do país; o padrão é Brasília
const TZ_BY_DDI: [string, string][] = [
  ["351", "Europe/Lisbon"],
  ["353", "Europe/Dublin"],
  ["34", "Europe/Madrid"],
  ["33", "Europe/Paris"],
  ["39", "Europe/Rome"],
  ["41", "Europe/Zurich"],
  ["44", "Europe/London"],
  ["49", "Europe/Berlin"],
  ["81", "Asia/Tokyo"],
  ["54", "America/Argentina/Buenos_Aires"],
  ["598", "America/Montevideo"],
  ["595", "America/Asuncion"],
  ["56", "America/Santiago"],
  ["1", "America/New_York"],
]

export function phoneTimeZone(intl: string) {
  if (intl.startsWith("55")) return "America/Sao_Paulo"
  for (const [ddi, tz] of TZ_BY_DDI) if (intl.startsWith(ddi)) return tz
  return "America/Sao_Paulo"
}

/** Hora local (0-23) da cliente agora. */
export function localHour(intl: string, now = new Date()) {
  const h = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: phoneTimeZone(intl) }).format(now)
  return Number(h)
}

export function insideSendWindow(intl: string, now = new Date()) {
  const h = localHour(intl, now)
  return h >= SEND_START_HOUR && h < SEND_END_HOUR
}

export function randomBetween(min: number, max: number) {
  return Math.round(min + Math.random() * (max - min))
}
