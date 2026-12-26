// Cartão fidelidade: 10 carimbos, 1 por dia de atendimento finalizado.

export const LOYALTY_TOTAL = 10
/**
 * Carimbo em que a cliente está -> % de desconto na próxima leitura.
 * Os mesmos números estão desenhados nas imagens (5ª e 10ª bolinha): mudou aqui, trocar as artes no Perfil.
 */
export const LOYALTY_DISCOUNTS: Record<number, number> = { 4: 20, 9: 30 }

// Texto pedido por ela (06/12): sem nome da cliente e sem "obrigada pela leitura"
export const DEFAULT_LOYALTY_MESSAGE = "Aqui, meu bem 🌹"
// 07/12: ela pediu para tirar o "10% de desconto" do 10º carimbo; sem frase extra
export const DEFAULT_LOYALTY_MESSAGE_10 = ""

/**
 * Formato de entrega "PDF": é um produto (ex.: mapa em PDF), não uma leitura.
 * Não ganha carimbo, não manda cartão nem link de presente.
 */
export const FORMATO_PDF = "PDF"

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
  opts: { message?: string | null; message10?: string | null },
  clientName: string,
  position: number,
) {
  const first = clientName.trim().split(/\s+/)[0] ?? ""
  let text = (opts.message?.trim() || DEFAULT_LOYALTY_MESSAGE)
  const discount = LOYALTY_DISCOUNTS[position]
  if (discount) text += `\nNa sua próxima leitura você ganha ${discount}% de desconto!`
  const extra10 = opts.message10?.trim() || DEFAULT_LOYALTY_MESSAGE_10
  if (position === LOYALTY_TOTAL && extra10) text += "\n" + extra10
  return text
    .replace(/\{primeiro_nome\}/gi, first)
    .replace(/\{nome\}/gi, clientName.trim())
    .replace(/\{carimbo\}/gi, String(position))
}

/** Imagem do cartão com N carimbos: a que ela sobe em Perfil > Cartão Fidelidade (slot 1 a 10). */
export function loyaltyImageUrl(origin: string, userId: string, position: number) {
  return `${origin.replace(/\/$/, "")}/api/cartao/${userId}/${position}`
}
