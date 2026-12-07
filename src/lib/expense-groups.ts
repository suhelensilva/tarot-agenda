// Agrupa despesas pelo NOME (descrição), não pela categoria.
// "Tráfego", "tráfego 10/11", "Tráfego - novembro" e "Trafego pago" viram um grupo só: "Tráfego".

const MONTHS = new Set([
  "janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
  "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez",
])
// Palavras que não dizem o que é a despesa quando ficam sobrando nas pontas
const EDGE = new Set([
  "de", "do", "da", "dos", "das", "e", "em", "no", "na", "nos", "nas", "para", "pra",
  "ref", "referente", "mes", "parcela", "pagamento", "pgto", "pago", "paga",
])

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR")

/** Nome limpo da despesa: sem datas, números, meses e palavras de ligação nas pontas. */
export function expenseGroup(description: string): { key: string; label: string } {
  // Tráfego (e erros como "tafego", "trefego") é tudo Meta Ads
  if (/^\s*tr?[ae]fego/.test(norm(description))) return { key: "meta ads", label: "Meta Ads" }
  const tokens = description.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  let kept = tokens.filter((t) => !/\d/.test(t) && !MONTHS.has(norm(t)))
  while (kept.length && EDGE.has(norm(kept[0]))) kept.shift()
  while (kept.length && EDGE.has(norm(kept[kept.length - 1]))) kept.pop()
  if (kept.length === 0) kept = tokens.length ? tokens : ["Outros"]
  const label = kept.join(" ")
  return { key: kept.map(norm).join(" "), label: label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1) }
}

export type ExpenseGroup = { name: string; amount: number; count: number }

/**
 * Soma por nome. Se existir o grupo "Tráfego", "Tráfego Meta" entra nele também.
 * O nome mostrado é a forma mais usada (com acento) daquele grupo.
 */
export function groupExpenses(list: { description: string; amount: number }[]): ExpenseGroup[] {
  const groups = new Map<string, { amount: number; count: number; labels: Map<string, number> }>()
  for (const e of list) {
    const { key, label } = expenseGroup(e.description)
    const g = groups.get(key) ?? { amount: 0, count: 0, labels: new Map<string, number>() }
    g.amount += e.amount
    g.count += 1
    g.labels.set(label, (g.labels.get(label) ?? 0) + 1)
    groups.set(key, g)
  }

  // Junta "tráfego meta" dentro de "tráfego" (o nome mais curto que é o começo do outro)
  const keys = [...groups.keys()].sort((a, b) => a.length - b.length)
  for (const long of keys) {
    const short = keys.find((k) => k !== long && long.startsWith(k + " ") && groups.has(k))
    if (!short || !groups.has(long)) continue
    const from = groups.get(long)!
    const to = groups.get(short)!
    to.amount += from.amount
    to.count += from.count
    groups.delete(long)
  }

  return [...groups.values()]
    .map((g) => ({
      name: [...g.labels.entries()].sort((a, b) => b[1] - a[1])[0][0],
      amount: g.amount,
      count: g.count,
    }))
    .sort((a, b) => b.amount - a.amount)
}
