// As perguntas de cada atendimento ficam na ficha interna da cliente, no campo
// clientQuestions, uma entrada por atendimento no formato "[dd/mm/aaaa] texto".
// Uma entrada pode ter várias linhas: vai até a próxima linha que começa com data.

const ENTRY_START = /^\[\d{2}\/\d{2}\/\d{4}\] ?/

export function dateLabelBR(d: Date) {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" })
}

export function splitEntries(text: string | null | undefined): string[] {
  if (!text) return []
  const entries: string[] = []
  for (const line of text.split("\n")) {
    if (ENTRY_START.test(line) || entries.length === 0) entries.push(line)
    else entries[entries.length - 1] += "\n" + line
  }
  return entries
}

/** Texto da entrada sem a data na frente. */
export function entryText(entry: string) {
  return entry.replace(ENTRY_START, "")
}

/** Dias que aparecem na ficha (motivo e perguntas), do mais antigo para o mais novo. */
export function diasDaFicha(f: { clientQuestions?: string | null; topicsAddressed?: string | null }): string[] {
  const dias = [f.clientQuestions, f.topicsAddressed]
    .flatMap(splitEntries)
    .flatMap((e) => (ENTRY_START.test(e) ? [e.slice(1, 11)] : []))
  return [...new Set(dias)].sort((a, b) => chaveDoDia(a).localeCompare(chaveDoDia(b)))
}

/** "29/12/2026" -> "2026-12-29", para ordenar. */
export function chaveDoDia(label: string) {
  return label.split("/").reverse().join("-")
}
