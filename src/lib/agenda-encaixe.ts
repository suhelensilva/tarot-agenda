// Encaixe de um item arrastado na lista do dia. Tudo em minutos do dia.
export type Horario = { id: string; ini: number; dur: number }

const ULTIMO = 23 * 60 + 59

/**
 * "after": começa 1 minuto depois do alvo. "before": termina 1 minuto antes dele; se não couber
 * entre o de cima e o alvo, começa logo depois do de cima. Quem ficar por baixo é empurrado,
 * mantendo a ordem e a duração, até parar de bater. Devolve o item e os empurrados, ou null se
 * não couber no dia.
 */
export function encaixar(
  lista: Horario[],
  item: { id: string; dur: number },
  alvoId: string,
  lado: "before" | "after",
): Horario[] | null {
  const outros = lista.filter((x) => x.id !== item.id).sort((a, b) => a.ini - b.ini)
  const t = outros.findIndex((x) => x.id === alvoId)
  if (t < 0) return null
  const alvo = outros[t]
  const pos = lado === "after" ? t + 1 : t
  const fimAcima = outros.slice(0, pos).reduce((m, x) => Math.max(m, x.ini + x.dur), -1)

  let ini: number
  if (lado === "after") ini = Math.max(alvo.ini + alvo.dur, fimAcima) + 1
  else {
    ini = alvo.ini - 1 - item.dur
    if (ini <= fimAcima) ini = fimAcima + 1 // sem ninguém acima, isso é 00:00
  }

  const out: Horario[] = [{ id: item.id, ini, dur: item.dur }]
  let fim = ini + item.dur
  for (const x of outros.slice(pos)) {
    if (x.ini >= fim) break
    const novo = { ...x, ini: fim + 1 }
    out.push(novo)
    fim = novo.ini + novo.dur
  }
  return fim > ULTIMO ? null : out
}
