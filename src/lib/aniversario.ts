// Regras do cartão de aniversário que não dependem do banco.

/** "MARIANA silva" -> "Mariana" */
export function primeiroNome(nome: string) {
  return (nome.trim().split(/\s+/)[0] ?? "")
    .toLocaleLowerCase("pt-BR")
    .replace(/(^|[-'])(\p{L})/gu, (_, sep, l) => sep + l.toLocaleUpperCase("pt-BR"))
}

export function mensagemAniversario(modelo: string, nome: string, meuNome?: string | null) {
  // Troca por função: um "$" no nome não pode virar comando do replace
  return modelo
    .replace(/\{nome\}/gi, () => nome.trim())
    .replace(/\{primeiro_nome\}/gi, () => primeiroNome(nome))
    .replace(/\{meu_nome\}/gi, () => meuNome ?? "")
}

/** O nascimento é guardado em UTC; "hoje" é o dia de Brasília (YYYY-MM-DD). */
export function fazAniversario(nascimento: Date, hoje: string) {
  const mmdd = nascimento.toISOString().slice(5, 10)
  const ano = Number(hoje.slice(0, 4))
  const bissexto = new Date(Date.UTC(ano, 1, 29)).getUTCMonth() === 1
  // Quem nasceu em 29/02 recebe em 28/02 nos anos sem dia 29
  return (mmdd === "02-29" && !bissexto ? "02-28" : mmdd) === hoje.slice(5)
}
