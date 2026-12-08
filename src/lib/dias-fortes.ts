// Dias mais fortes e mais fracos: média de faturamento por dia da semana e por época do mês.
// Usa média por dia do calendário (inclusive dias sem venda), para não favorecer o dia que aparece mais vezes.

const BR_OFFSET = 3 * 3600_000
const DAY = 24 * 3600_000

export const SEMANA_NOMES = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
export const FAIXAS = [
  { label: "Dia 1 a 5", de: 1, ate: 5 },
  { label: "Dia 6 a 10", de: 6, ate: 10 },
  { label: "Dia 11 a 15", de: 11, ate: 15 },
  { label: "Dia 16 a 20", de: 16, ate: 20 },
  { label: "Dia 21 a 25", de: 21, ate: 25 },
  { label: "Dia 26 a 31", de: 26, ate: 31 },
]

export type DiaForca = { label: string; media: number; vendas: number; dias: number }
export type DiasFortes = { desde: string; dias: number; semana: DiaForca[]; mes: DiaForca[] }

/** pagamentos: data do pagamento + valor. Considera só os últimos `ultimosDias` (ou tudo). */
export function diasFortes(pagamentos: { data: Date; valor: number }[], ultimosDias?: number, agora = new Date()): DiasFortes | null {
  // dia no relógio de Brasília, como número de dias desde 1970
  const diaBR = (d: Date) => Math.floor((d.getTime() - BR_OFFSET) / DAY)
  const hoje = diaBR(agora)
  const porDia = new Map<number, { v: number; n: number }>()
  for (const p of pagamentos) {
    const k = diaBR(p.data)
    if (k > hoje) continue
    const cur = porDia.get(k) ?? { v: 0, n: 0 }
    cur.v += p.valor; cur.n++
    porDia.set(k, cur)
  }
  if (porDia.size === 0) return null
  const primeiro = Math.min(...porDia.keys())
  const inicio = ultimosDias ? Math.max(primeiro, hoje - ultimosDias + 1) : primeiro

  const semana = SEMANA_NOMES.map((label) => ({ label, total: 0, vendas: 0, dias: 0 }))
  const mes = FAIXAS.map((f) => ({ label: f.label, total: 0, vendas: 0, dias: 0 }))
  for (let k = inicio; k <= hoje; k++) {
    const d = new Date(k * DAY) // ler com getUTC*
    const dm = d.getUTCDate()
    const s = semana[d.getUTCDay()]
    const m = mes[FAIXAS.findIndex((f) => dm >= f.de && dm <= f.ate)]
    const x = porDia.get(k)
    s.dias++; m.dias++
    if (x) { s.total += x.v; s.vendas += x.n; m.total += x.v; m.vendas += x.n }
  }
  const media = (r: { label: string; total: number; vendas: number; dias: number }) => ({
    label: r.label,
    media: r.dias ? r.total / r.dias : 0,
    vendas: r.dias ? r.vendas / r.dias : 0,
    dias: r.dias,
  })
  return {
    desde: new Date(inicio * DAY).toISOString().slice(0, 10),
    dias: hoje - inicio + 1,
    semana: semana.map(media),
    mes: mes.map(media),
  }
}
