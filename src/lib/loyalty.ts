// Cartão fidelidade: 10 carimbos, 1 por dia de atendimento finalizado.

export const LOYALTY_TOTAL = 10

export const DEFAULT_LOYALTY_MESSAGE =
  "Oi {primeiro_nome}! Obrigada pela leitura de hoje 💜\nAqui está seu cartão fidelidade: {carimbo} de 10 carimbos."
export const DEFAULT_LOYALTY_MESSAGE_4 = "Na sua próxima leitura você ganha 25% de desconto!"
export const DEFAULT_LOYALTY_MESSAGE_10 = "Você completou o cartão! Na sua próxima leitura você ganha 10% de desconto."

/** Dia (relógio de Brasília) de uma data, como Date à meia-noite UTC, para a coluna DATE. */
export function brDay(d: Date) {
  const br = new Date(d.getTime() - 3 * 3600_000)
  return new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate()))
}

/** Total de carimbos da vida toda -> posição no cartão atual (1 a 10). */
export function cardPosition(total: number) {
  if (total <= 0) return 0
  return ((total - 1) % LOYALTY_TOTAL) + 1
}

export function loyaltyCaption(
  opts: { message?: string | null; message4?: string | null; message10?: string | null },
  clientName: string,
  position: number,
) {
  const first = clientName.trim().split(/\s+/)[0] ?? ""
  let text = (opts.message?.trim() || DEFAULT_LOYALTY_MESSAGE)
  if (position === 4) text += "\n" + (opts.message4?.trim() || DEFAULT_LOYALTY_MESSAGE_4)
  if (position === LOYALTY_TOTAL) text += "\n" + (opts.message10?.trim() || DEFAULT_LOYALTY_MESSAGE_10)
  return text
    .replace(/\{primeiro_nome\}/gi, first)
    .replace(/\{nome\}/gi, clientName.trim())
    .replace(/\{carimbo\}/gi, String(position))
}

/** Imagem do cartão com N carimbos: a que ela sobe em Perfil > Cartão Fidelidade (slot 1 a 10). */
export function loyaltyImageUrl(origin: string, userId: string, position: number) {
  return `${origin.replace(/\/$/, "")}/api/cartao/${userId}/${position}`
}
