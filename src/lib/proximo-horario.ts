// Horário sugerido ao criar um agendamento: o próximo em que o atendimento cabe inteiro,
// sem invadir almoço, fim do expediente, intervalo, dia trancado ou outra cliente.
// Tudo em minutos do dia (10:30 = 630).

export type HorarioDoDia = { startTime: string; endTime: string; lunchStart?: string | null; lunchEnd?: string | null }
export type Ocupado = { ini: number; fim: number }

const min = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m }

/** Manhã e tarde do dia, ou o dia inteiro quando não tem almoço. Sem expediente: nenhum turno. */
export function turnosDoDia(e: HorarioDoDia | null | undefined): [number, number][] {
  if (!e) return []
  return e.lunchStart && e.lunchEnd
    ? [[min(e.startTime), min(e.lunchStart)], [min(e.lunchEnd), min(e.endTime)]]
    : [[min(e.startTime), min(e.endTime)]]
}

/** Primeiro início a partir de `desde` em que `duracao` cabe, ou null. */
export function proximoNoDia(turnos: [number, number][], ocupados: Ocupado[], desde: number, duracao: number): number | null {
  const candidatos = [desde, ...turnos.map(([ini]) => ini), ...ocupados.map((o) => o.fim)]
    .filter((c) => c >= desde)
    .sort((a, b) => a - b)
  return candidatos.find((s) =>
    turnos.some(([ini, fim]) => s >= ini && s + duracao <= fim) &&
    !ocupados.some((o) => s < o.fim && s + duracao > o.ini)) ?? null
}

/** Atendimento que pega o almoço: o primeiro início à tarde em que ele cabe. null = não pega o almoço, ou a tarde está cheia. */
export function depoisDoAlmoco(turnos: [number, number][], ocupados: Ocupado[], inicio: number, duracao: number, agora: number): number | null {
  if (turnos.length < 2) return null
  const [[, almoco], [volta]] = turnos
  if (inicio >= volta || inicio + duracao <= almoco) return null
  return proximoNoDia(turnos, ocupados, Math.max(volta, agora), duracao)
}

/** Depois do último horário do dia; se ali não couber mais, um espaço livre antes dele. */
export function sugestaoNoDia(turnos: [number, number][], ocupados: Ocupado[], ultimoFim: number | null, agora: number, duracao: number): number | null {
  return proximoNoDia(turnos, ocupados, Math.max(ultimoFim ?? 0, agora), duracao) ?? proximoNoDia(turnos, ocupados, agora, duracao)
}
