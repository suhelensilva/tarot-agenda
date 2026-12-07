"use client"

import { useEffect, useRef, useState } from "react"
import { Mic, MicOff } from "lucide-react"

type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

const MESES: Record<string, number> = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
}

const pad = (n: number) => String(n).padStart(2, "0")

const UNIDADES: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, meia: 6, sete: 7, oito: 8, nove: 9,
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
  cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500,
  seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
}

// "quatro sete nove" -> "4 7 9"; "mil novecentos e oitenta e cinco" -> "1985"; "quarenta e sete" -> "47"
function extensoParaNumeros(fala: string): string {
  const tokens = fala.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").split(/\s+/)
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

// Campos de texto: troca números falados por extenso por algarismos, mantendo o resto da frase como foi dito.
// "um"/"uma" viram 1 sempre (pedido dela); só "meia" sozinha fica. "um dois três" vira "1 2 3".
// Palavras que, antes de "um/uma", indicam número ("pergunta número um", "carta um")
const CONTEXTO_ANTES = new Set([
  "numero", "n", "nº", "n°", "pergunta", "perguntas", "item", "opcao", "carta", "casa", "parte", "questao",
  "topico", "nota", "posicao", "lugar", "fase", "etapa", "passo", "nivel", "sessao", "atendimento", "dia", "mes", "ano", "pacote",
])
// Palavras que, depois de "um/uma", indicam quantidade ("um real"); "uma semana" fica por extenso
const UNIDADES_DEPOIS = new Set([
  "real", "reais", "carimbo", "x",
])
const SEM_ACENTO = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")
function textoComNumeros(fala: string): string {
  const tokens = fala.split(/\s+/).filter(Boolean)
  const ehNum = (t: string) => { const w = SEM_ACENTO(t).replace(/[^\p{L}]/gu, ""); return w in UNIDADES || w === "mil" }
  const saida: string[] = []
  let i = 0
  while (i < tokens.length) {
    if (!ehNum(tokens[i])) { saida.push(tokens[i]); i++; continue }
    // junta "quarenta e sete", "mil novecentos e oitenta", "um dois três"
    let j = i + 1
    while (j < tokens.length && (ehNum(tokens[j]) || (SEM_ACENTO(tokens[j]) === "e" && j + 1 < tokens.length && ehNum(tokens[j + 1])))) j++
    const grupo = tokens.slice(i, j)
    const palavra = SEM_ACENTO(grupo[0]).replace(/[^\p{L}]/gu, "")
    // "um/uma/meia" sozinhos: decide pelo contexto, como um transcritor.
    // Vira número em "pergunta número um", "opção um", "um real", ou no fim da frase; fica palavra em "eu quero um amor".
    if (grupo.length === 1 && (palavra === "um" || palavra === "uma" || palavra === "meia")) {
      const antes = SEM_ACENTO(tokens[i - 1] ?? "").replace(/[^\p{L}°º]/gu, "")
      const depois = SEM_ACENTO(tokens[j] ?? "").replace(/[^\p{L}]/gu, "")
      const colado = /[^\p{L}\p{N}]+$/u.test(grupo[0]) // "um," "um?" "um."
      const numero = palavra !== "meia" && (CONTEXTO_ANTES.has(antes) || UNIDADES_DEPOIS.has(depois) || j >= tokens.length || colado)
      if (!numero) { saida.push(grupo[0]); i = j; continue }
    }
    const fim = grupo[grupo.length - 1].match(/[^\p{L}\p{N}]+$/u)?.[0] ?? "" // pontuação que veio colada ("três,")
    saida.push(extensoParaNumeros(grupo.map((t) => t.replace(/[^\p{L}\p{N}]+$/u, "")).join(" ")) + fim)
    i = j
  }
  return saida.join(" ")
}

const ehTelefone = (el: HTMLInputElement) =>
  el.type === "tel" || el.inputMode === "tel" || /^\(\d{2}\)/.test(el.placeholder)

function falaParaData(fala: string): { d: number; m: number; y: number } | null {
  const t = fala.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")
  let m = t.match(/(\d{1,2})\s*(?:de\s+)?([a-z]+)\s*(?:de\s+)?(\d{4}|\d{2})/)
  if (m && MESES[m[2]]) return { d: +m[1], m: MESES[m[2]], y: +m[3] < 100 ? 1900 + +m[3] : +m[3] }
  m = t.match(/(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})\s*[/.\-\s]\s*(\d{4}|\d{2})/)
  if (m) return { d: +m[1], m: +m[2], y: +m[3] < 100 ? 1900 + +m[3] : +m[3] }
  return null
}

function falaParaHora(fala: string): string | null {
  const t = fala.toLowerCase()
  const m = t.match(/(\d{1,2})(?:\s*(?:horas?|h|:)\s*(?:e\s*)?(\d{1,2})?)?/)
  if (!m) return null
  const h = +m[1], min = m[2] ? +m[2] : 0
  if (h > 23 || min > 59) return null
  return `${pad(h)}:${pad(min)}`
}

function escrever(el: HTMLInputElement | HTMLTextAreaElement, valor: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, valor)
  el.dispatchEvent(new Event("input", { bubbles: true }))
}

function colocarNoCampo(fala: string) {
  const el = document.activeElement
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || el.readOnly || el.disabled) return
  const texto = fala.trim()
  if (!texto) return

  if (el instanceof HTMLInputElement) {
    const comNumeros = extensoParaNumeros(texto)
    const soDigitos = comNumeros.replace(/\D/g, "")
    if (el.type === "date") {
      const d = falaParaData(comNumeros)
      if (d) escrever(el, `${d.y}-${pad(d.m)}-${pad(d.d)}`)
      return
    }
    if (el.type === "time") {
      const h = falaParaHora(comNumeros)
      if (h) escrever(el, h)
      return
    }
    if (el.placeholder.includes("dd/mm")) {
      const d = falaParaData(comNumeros)
      const ja = el.value.replace(/\D/g, "")
      escrever(el, d && ja.length === 0 ? `${pad(d.d)}/${pad(d.m)}/${d.y}` : (ja + soDigitos).slice(0, 8))
      return
    }
    if (ehTelefone(el) || el.inputMode === "numeric") {
      escrever(el, el.value.replace(/\D/g, "") + soDigitos)
      return
    }
    if (el.type === "number" || el.inputMode === "decimal") {
      escrever(el, comNumeros.replace(/[^\d,.]/g, "").replace(",", "."))
      return
    }
  }

  const atual = el.value
  const frase = textoComNumeros(texto)
  escrever(el, atual && !/\s$/.test(atual) ? `${atual} ${frase}` : atual + frase)
}

export function VoiceDictation() {
  const [suportado, setSuportado] = useState(false)
  const [ouvindo, setOuvindo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [noCampo, setNoCampo] = useState(false)
  const rec = useRef<Recognition | null>(null)
  const ligado = useRef(false)

  useEffect(() => {
    const ehCampo = (el: Element | null) =>
      (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "file", "color", "range"].includes(el.type)) ||
      el instanceof HTMLTextAreaElement
    const checar = () => setTimeout(() => setNoCampo(ehCampo(document.activeElement)), 0)
    document.addEventListener("focusin", checar)
    document.addEventListener("focusout", checar)
    return () => {
      document.removeEventListener("focusin", checar)
      document.removeEventListener("focusout", checar)
    }
  }, [])

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!SR) return
    const r = new SR()
    r.lang = "pt-BR"
    r.continuous = true
    r.interimResults = false
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) colocarNoCampo(e.results[i][0].transcript)
      }
    }
    r.onend = () => {
      if (ligado.current) { try { r.start() } catch {} } else setOuvindo(false)
    }
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        ligado.current = false
        setOuvindo(false)
        setErro("Libere o microfone no navegador (ícone do cadeado, ao lado do endereço).")
      }
    }
    rec.current = r
    setSuportado(true)
    return () => { ligado.current = false; r.stop() }
  }, [])

  if (!suportado || (!noCampo && !ouvindo && !erro)) return null

  function alternar() {
    const r = rec.current
    if (!r) return
    setErro(null)
    if (ligado.current) {
      ligado.current = false
      r.stop()
      setOuvindo(false)
    } else {
      ligado.current = true
      try { r.start() } catch {}
      setOuvindo(true)
    }
  }

  return (
    <div className="fixed right-4 bottom-20 lg:bottom-6 z-[60] flex flex-col items-end gap-2">
      {(ouvindo || erro) && (
        <div className="max-w-[240px] rounded-xl bg-gray-900/90 text-white text-xs px-3 py-2 shadow-lg">
          {erro ?? "Ouvindo. Clique no campo e fale."}
        </div>
      )}
      <button
        type="button"
        onPointerDown={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        onClick={alternar}
        title={ouvindo ? "Parar ditado" : "Ditar nos campos"}
        className={`w-9 h-9 md:w-12 md:h-12 rounded-full flex items-center justify-center shadow-lg text-white transition-colors [&_svg]:size-4 md:[&_svg]:size-5 ${
          ouvindo ? "bg-pink-600 animate-pulse" : "bg-purple-600 hover:bg-purple-500"
        }`}
      >
        {ouvindo ? <MicOff size={20} /> : <Mic size={20} />}
      </button>
    </div>
  )
}
