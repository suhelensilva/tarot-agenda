// Números falados por extenso -> algarismos (usado no ditado dos campos e no agendamento por voz)

export const UNIDADES: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, meia: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
  seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
}

export const semAcento = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")

// "quatro sete nove" -> "4 7 9"; "mil novecentos e oitenta e cinco" -> "1985"; "quarenta e sete" -> "47"
// Devolve em minúsculas e sem acento.
export function extensoParaNumeros(fala: string): string {
  const tokens = semAcento(fala).split(/\s+/)
  const saida: string[] = []
  let total = 0, atual = 0, aberto = false, anterior = ""
  const fechar = () => { if (aberto) saida.push(String(total + atual)); total = 0; atual = 0; aberto = false }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]
    if (t === "mil") {
      total += (atual || 1) * 1000; atual = 0; aberto = true; anterior = t; continue
    }
    if (t in UNIDADES) {
      const v = UNIDADES[t]
      const continua = aberto && (anterior === "e" || anterior === "mil" || (atual >= 100 && v < 100 && atual % 100 === 0))
      if (aberto && !continua) fechar()
      atual += v; aberto = true; anterior = t; continue
    }
    if (t === "e" && aberto && UNIDADES[tokens[i + 1]] !== undefined) { anterior = t; continue }
    fechar()
    saida.push(t)
    anterior = t
  }
  fechar()
  return saida.join(" ")
}
