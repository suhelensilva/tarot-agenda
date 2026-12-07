// Agendamento por voz: lê uma frase falada ("Jéssica amanhã às três da tarde três perguntas")
// e separa cliente, data, hora, serviço e telefone. Sem IA: procura nas listas de clientes e serviços.

import { extensoParaNumeros, semAcento } from "./fala-numeros"

type Cliente = { id: string; name: string }
type Servico = { id: string; name: string }

export type FalaAgendamento = {
  texto: string
  data?: string // AAAA-MM-DD
  hora?: string // HH:MM
  servicoId?: string
  telefone?: string // só dígitos
  clientes: Cliente[] // 1 = achou; 2+ = ela escolhe; 0 = cliente nova
  nomeNovo?: string // nome falado quando não achou cadastrada
}

const MESES: Record<string, number> = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
}
const SEMANA: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 }

// Palavras que não fazem parte do nome da cliente
const VAZIAS = new Set([
  "a", "as", "o", "os", "de", "do", "da", "dos", "das", "para", "pra", "pro", "com", "e", "em", "no", "na", "um", "uma",
  "agendar", "agenda", "agendamento", "marcar", "marca", "novo", "nova", "cliente", "horario", "hora", "horas", "h",
  "tarde", "manha", "noite", "dia", "feira", "proxima", "proximo", "que", "vem", "servico", "leitura", "sessao", "atendimento",
  "telefone", "whatsapp", "whats", "zap", "numero", "celular", "contato", "ela", "chama", "nome", "e", "pode", "ser", "fica", "ficar",
  "por", "favor", "quer", "quero", "vai", "vou", "entao", "tambem", "ai", "beleza", "ok", "tipo", "coloca", "colocar", "bota", "botar",
  "cadastro", "cadastrar", "minutos", "min", "valor", "reais", "real", "pix",
])

const pad = (n: number) => String(n).padStart(2, "0")
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const singular = (w: string) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w)

export function lerFalaAgendamento(fala: string, clientes: Cliente[], servicos: Servico[], hoje = new Date()): FalaAgendamento {
  const r: FalaAgendamento = { texto: fala, clientes: [] }
  // "15:30" -> "15 30"; "sexta-feira" -> "sexta feira"
  const preparada = fala
    .replace(/(\d{1,2}):(\d{2})/g, "$1 e $2")
    .replace(/\be\s+meia\b/gi, "e 30") // "10 e meia" (senão "meia" vira 6)
    .replace(/[-,.;!?]/g, " ")
  let w = extensoParaNumeros(preparada).split(/\s+/).filter(Boolean)
  const disseNova = /\b(nova|novo)\s+(cliente|cadastro)\b|\bcliente\s+nova\b/.test(w.join(" "))
  const usados = new Set<number>()
  const usar = (...idx: number[]) => idx.forEach((i) => usados.add(i))
  const num = (i: number) => (/^\d+$/.test(w[i] ?? "") ? Number(w[i]) : null)

  // ── Telefone: 10 ou mais dígitos seguidos (falados em grupos: "51 9 8888 7777")
  for (let i = 0; i < w.length; i++) {
    if (num(i) === null || usados.has(i)) continue
    let j = i, dig = ""
    while (j < w.length && num(j) !== null) { dig += w[j]; j++ }
    if (dig.length >= 10) {
      r.telefone = dig
      for (let k = i; k < j; k++) usar(k)
      i = j
    }
  }

  // ── Data
  for (let i = 0; i < w.length && !r.data; i++) {
    if (usados.has(i)) continue
    const t = w[i]
    if (t === "hoje") { r.data = ymd(hoje); usar(i); break }
    if (t === "amanha") {
      const dpois = w[i - 1] === "de" && w[i - 2] === "depois"
      const d = new Date(hoje); d.setDate(d.getDate() + (dpois ? 2 : 1))
      r.data = ymd(d); usar(i); if (dpois) usar(i - 1, i - 2); break
    }
    if (t in SEMANA) {
      const d = new Date(hoje)
      let add = (SEMANA[t] - d.getDay() + 7) % 7
      if (w[i + 1] === "que" && w[i + 2] === "vem" && add === 0) add = 7
      d.setDate(d.getDate() + add)
      r.data = ymd(d); usar(i); break
    }
    // "dia 15", "dia 15 de dezembro", "15 de dezembro", "15/12"
    const ehDia = t === "dia" && num(i + 1) !== null
    const iDia = ehDia ? i + 1 : num(i) !== null && (w[i + 1] === "de" && MESES[w[i + 2]] || MESES[w[i + 1]]) ? i : -1
    if (iDia >= 0) {
      const dia = num(iDia)!
      let iMes = iDia + 1
      if (w[iMes] === "de") iMes++
      const mes = MESES[w[iMes]]
      if (dia >= 1 && dia <= 31) {
        const d = new Date(hoje.getFullYear(), mes ? mes - 1 : hoje.getMonth(), dia)
        if (d < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) {
          if (mes) d.setFullYear(d.getFullYear() + 1)
          else d.setMonth(d.getMonth() + 1)
        }
        r.data = ymd(d)
        usar(iDia); if (ehDia) usar(i)
        if (mes) { usar(iMes); if (w[iDia + 1] === "de") usar(iDia + 1) }
        break
      }
    }
  }

  // ── Hora: "às 15", "15 horas", "3 da tarde", "15 e 30", "meio dia"
  for (let i = 0; i < w.length && !r.hora; i++) {
    if (usados.has(i)) continue
    if (w[i] === "meio" && w[i + 1] === "dia") { r.hora = "12:00"; usar(i, i + 1); break }
    const h0 = num(i)
    if (h0 === null || h0 > 23) continue
    const antes = w[i - 1], depois = w[i + 1]
    const pista = antes === "as" || antes === "a" || depois === "horas" || depois === "hora" || depois === "h" ||
      (depois === "e" && num(i + 2) !== null) || (depois === "da" && ["tarde", "noite", "manha"].includes(w[i + 2]))
    if (!pista) continue
    let h = h0, m = 0
    usar(i); if (antes === "as" || antes === "a") usar(i - 1)
    let k = i + 1
    if (w[k] === "horas" || w[k] === "hora" || w[k] === "h") { usar(k); k++ }
    if (w[k] === "e" && num(k + 1) !== null && num(k + 1)! < 60) { m = num(k + 1)!; usar(k, k + 1); k += 2 }
    else if (w[k] === "e" && w[k + 1] === "meia") { m = 30; usar(k, k + 1); k += 2 }
    if (w[k] === "minutos") { usar(k); k++ }
    const periodo = w[k] === "da" ? w[k + 1] : undefined
    if (periodo) usar(k, k + 1)
    if ((periodo === "tarde" || periodo === "noite") && h < 12) h += 12
    else if (!periodo && h >= 1 && h <= 7) h += 12 // "às 3" = 15h (ela atende de dia)
    r.hora = `${pad(h)}:${pad(m)}`
  }

  // ── Serviço: o que tiver mais palavras do nome dentro da frase (todas as palavras do nome precisam aparecer)
  const livres = () => w.map((t, i) => ({ t: singular(t), i })).filter((x) => !usados.has(x.i))
  let melhor: { s: Servico; idx: number[]; n: number } | null = null
  for (const s of servicos) {
    const palavras = extensoParaNumeros(s.name).replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean).map(singular)
    if (palavras.length === 0) continue
    const disp = livres()
    const idx: number[] = []
    for (const p of palavras) {
      const achou = disp.find((x) => x.t === p && !idx.includes(x.i))
      if (!achou) { idx.length = 0; break }
      idx.push(achou.i)
    }
    if (idx.length && (!melhor || idx.length > melhor.n)) melhor = { s, idx, n: idx.length }
  }
  if (melhor) { r.servicoId = melhor.s.id; usar(...melhor.idx) }

  // ── Cliente: o que sobrou e não é palavra vazia nem número
  const nome = w.filter((t, i) => !usados.has(i) && !VAZIAS.has(t) && !/^\d+$/.test(t))
  if (nome.length) {
    const lista = clientes.map((c) => ({ c, partes: semAcento(c.name).split(/\s+/) }))
    // pontua: quantas palavras faladas aparecem no nome (inteiras); a 1ª palavra precisa bater com alguma parte
    let top = 0
    const pontos = lista.map(({ c, partes }) => {
      let p = 0
      for (const n of nome) if (partes.includes(n)) p++
      if (p > top) top = p
      return { c, p }
    })
    if (top > 0 && !disseNova) r.clientes = pontos.filter((x) => x.p === top).map((x) => x.c).slice(0, 8)
    // Falou "nova cliente", ou só parte do nome bateu ("Fernanda Lima" x "Marcia Fernanda"): oferece cadastrar a nova
    if (disseNova || top < nome.length) {
      // devolve as palavras como foram ditas (com acento), só com a 1ª letra maiúscula
      const originais = fala.split(/[\s,.;!?]+/).filter(Boolean)
      r.nomeNovo = nome.map((n) => {
        const o = originais.find((x) => semAcento(x) === n) ?? n
        return o.charAt(0).toUpperCase() + o.slice(1)
      }).join(" ")
    }
  }
  w = []
  return r
}
