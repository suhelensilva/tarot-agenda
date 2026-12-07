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
  const final = useRef("") // partes já confirmadas (somam entre as pausas)
  const ativo = useRef(false) // ela ainda está falando (o celular encerra a escuta a cada pausa; a gente religa)
  const silencio = useRef<number | null>(null)
  const ultimo = useRef("") // último trecho confirmado (o Chrome do Android às vezes repete o trecho anterior junto)
  const terminarRef = useRef<() => void>(() => {})
  // refs para usar as listas atuais dentro dos eventos do reconhecimento
  const dados = useRef({ clients, services, onResult })
  dados.current = { clients, services, onResult }

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!SR) { setSuportado(false); return }
    const r = new SR()
    r.lang = "pt-BR"
    r.continuous = true // não para na primeira pausa
    r.interimResults = true
    const terminar = () => {
      ativo.current = false
      if (silencio.current) window.clearTimeout(silencio.current)
      try { r.stop() } catch {}
    }
    terminarRef.current = terminar
    r.onresult = (e) => {
      let confirmado = "", provisorio = ""
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) confirmado += e.results[i][0].transcript + " "
        else provisorio += e.results[i][0].transcript + " "
      }
      const novo = confirmado.trim()
      if (novo) {
        const ant = ultimo.current
        if (ant && novo.toLowerCase().startsWith(ant.toLowerCase())) {
          // veio repetindo o trecho anterior: troca em vez de somar
          final.current = `${final.current.slice(0, final.current.length - ant.length)} ${novo}`.trim()
        } else if (!(ant && ant.toLowerCase() === novo.toLowerCase())) {
          final.current = `${final.current} ${novo}`.trim()
        }
        ultimo.current = novo
      }
      setParcial(`${final.current} ${provisorio}`.trim())
      // 3 s sem falar nada novo: entende que ela terminou
      if (silencio.current) window.clearTimeout(silencio.current)
      silencio.current = window.setTimeout(terminar, 3000)
    }
    r.onend = () => {
      if (ativo.current) { try { r.start() } catch {} ; return } // o celular cortou numa pausa: continua ouvindo
      setOuvindo(false)
      setParcial("")
      const txt = final.current.trim()
      final.current = ""
      if (!txt) return
      setOuvido(txt)
      const { clients, services, onResult } = dados.current
      onResult(lerFalaAgendamento(txt, clients, services))
    }
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        ativo.current = false
        setErro("Libere o microfone no navegador (ícone do cadeado, ao lado do endereço).")
      } else if (e.error === "no-speech" && !final.current) {
        ativo.current = false
        setErro("Não ouvi nada. Toque e fale de novo.")
      }
    }
    rec.current = r
    return () => { ativo.current = false; if (silencio.current) window.clearTimeout(silencio.current); try { r.abort() } catch {} }
  }, [])

  function alternar() {
    const r = rec.current
    if (!r) return
    setErro(null)
    if (ouvindo) { terminarRef.current(); return }
    final.current = ""
    ultimo.current = ""
    setOuvido("")
    ativo.current = true
    try { r.start(); setOuvindo(true) } catch { /* já estava ouvindo */ }
    // se ela não falar nada em 8 s, desiste
    if (silencio.current) window.clearTimeout(silencio.current)
    silencio.current = window.setTimeout(() => terminarRef.current(), 8000)
  }

  if (!suportado) return null
  return (
    <div className="space-y-1.5">
      <button type="button" onClick={alternar}
        className={`w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition ${
          ouvindo ? "bg-pink-600 animate-pulse" : "bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110"
        }`}>
        {ouvindo ? <><Square size={14} /> Ouvindo... toque quando terminar</> : <><Mic size={16} /> Falar agendamento</>}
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
