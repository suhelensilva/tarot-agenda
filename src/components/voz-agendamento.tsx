"use client"

// Botão "Falar agendamento": ouve uma frase e devolve cliente, data, hora, serviço e telefone já separados.
import { useEffect, useRef, useState } from "react"
import { Mic, Square } from "lucide-react"
import { lerFalaAgendamento, type FalaAgendamento } from "@/lib/voz-agendamento"

type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean
  start: () => void; stop: () => void; abort: () => void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

export function VozAgendamento({ clients, services, onResult }: {
  clients: { id: string; name: string }[]
  services: { id: string; name: string }[]
  onResult: (r: FalaAgendamento) => void
}) {
  const [ouvindo, setOuvindo] = useState(false)
  const [parcial, setParcial] = useState("")
  const [ouvido, setOuvido] = useState("")
  const [erro, setErro] = useState<string | null>(null)
  const [suportado, setSuportado] = useState(true)
  const rec = useRef<Recognition | null>(null)
  const final = useRef("")
  // refs para usar as listas atuais dentro dos eventos do reconhecimento
  const dados = useRef({ clients, services, onResult })
  dados.current = { clients, services, onResult }

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!SR) { setSuportado(false); return }
    const r = new SR()
    r.lang = "pt-BR"
    r.continuous = false // para sozinho quando ela termina de falar
    r.interimResults = true
    r.onresult = (e) => {
      let txt = ""
      for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript + " "
      setParcial(txt.trim())
      if (e.results[e.results.length - 1].isFinal) final.current = txt.trim()
    }
    r.onend = () => {
      setOuvindo(false)
      setParcial("")
      const txt = final.current
      final.current = ""
      if (!txt) return
      setOuvido(txt)
      const { clients, services, onResult } = dados.current
      onResult(lerFalaAgendamento(txt, clients, services))
    }
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setErro("Libere o microfone no navegador (ícone do cadeado, ao lado do endereço).")
      else if (e.error === "no-speech") setErro("Não ouvi nada. Toque e fale de novo.")
    }
    rec.current = r
    return () => { try { r.abort() } catch {} }
  }, [])

  function alternar() {
    const r = rec.current
    if (!r) return
    setErro(null)
    if (ouvindo) { r.stop(); return }
    final.current = ""
    setOuvido("")
    try { r.start(); setOuvindo(true) } catch { /* já estava ouvindo */ }
  }

  if (!suportado) return null
  return (
    <div className="space-y-1.5">
      <button type="button" onClick={alternar}
        className={`w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition ${
          ouvindo ? "bg-pink-600 animate-pulse" : "bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110"
        }`}>
        {ouvindo ? <><Square size={14} /> Ouvindo... toque para parar</> : <><Mic size={16} /> Falar agendamento</>}
      </button>
      {ouvindo ? (
        <p className="text-xs text-gray-500 dark:text-gray-400 min-h-[1rem]">{parcial || "Ex.: Jéssica amanhã às três da tarde, três perguntas"}</p>
      ) : ouvido ? (
        <p className="text-xs text-gray-500 dark:text-gray-400">Ouvi: <span className="italic">&ldquo;{ouvido}&rdquo;</span></p>
      ) : null}
      {erro && <p className="text-xs text-rose-500">{erro}</p>}
    </div>
  )
}
