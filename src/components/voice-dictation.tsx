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
    if (el.type === "date") {
      const d = falaParaData(texto)
      if (d) escrever(el, `${d.y}-${pad(d.m)}-${pad(d.d)}`)
      return
    }
    if (el.type === "time") {
      const h = falaParaHora(texto)
      if (h) escrever(el, h)
      return
    }
    if (el.placeholder.includes("dd/mm")) {
      const d = falaParaData(texto)
      escrever(el, d ? `${pad(d.d)}/${pad(d.m)}/${d.y}` : texto.replace(/\D/g, ""))
      return
    }
    if (el.type === "tel" || el.type === "number" || el.inputMode === "numeric" || el.inputMode === "tel" || el.inputMode === "decimal") {
      const numeros = el.type === "number" || el.inputMode === "decimal"
        ? texto.replace(/[^\d,.]/g, "").replace(",", ".")
        : texto.replace(/\D/g, "")
      escrever(el, numeros)
      return
    }
  }

  const atual = el.value
  escrever(el, atual && !/\s$/.test(atual) ? `${atual} ${texto}` : atual + texto)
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
        className={`w-12 h-12 rounded-full flex items-center justify-center shadow-lg text-white transition-colors ${
          ouvindo ? "bg-pink-600 animate-pulse" : "bg-purple-600 hover:bg-purple-500"
        }`}
      >
        {ouvindo ? <MicOff size={20} /> : <Mic size={20} />}
      </button>
    </div>
  )
}
