"use client"

// Pop-up "Jornada concluída": mostra a imagem do dia (formato story) para postar no Instagram.
import { useEffect, useState } from "react"
import { Download, Share2, X, Loader2 } from "lucide-react"

export function JornadaModal({ data, onClose }: { data: string; onClose: () => void }) {
  const [comValor, setComValor] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const src = `/api/jornada/imagem?data=${data}&valor=${comValor ? 1 : 0}`

  useEffect(() => { setCarregando(true) }, [src])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", esc)
    return () => window.removeEventListener("keydown", esc)
  }, [onClose])

  async function arquivo() {
    const blob = await fetch(src).then((r) => r.blob())
    return new File([blob], `jornada-${data}.png`, { type: "image/png" })
  }

  function baixar(f: File) {
    const url = URL.createObjectURL(f)
    const a = document.createElement("a")
    a.href = url; a.download = f.name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  async function compartilhar() {
    setOcupado(true); setAviso(null)
    try {
      const f = await arquivo()
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f] }).catch(() => null) // ela pode fechar sem escolher
      } else {
        baixar(f)
        setAviso("Imagem salva. É só abrir o Instagram e postar nos stories.")
      }
    } finally { setOcupado(false) }
  }

  async function salvar() {
    setOcupado(true); setAviso(null)
    try { baixar(await arquivo()); setAviso("Imagem salva.") } finally { setOcupado(false) }
  }

  return (
    <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="relative w-full max-w-sm flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label="Fechar"
          className="absolute -top-1 right-0 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center z-10">
          <X size={18} />
        </button>
        <p className="text-white font-semibold text-base pr-10 self-start">✨ Jornada concluída!</p>

        {/* prévia no formato do story */}
        <div className="relative w-full max-h-[62dvh] aspect-[9/16] rounded-2xl overflow-hidden bg-[#0a0a0f] border border-white/10 shadow-2xl" style={{ maxWidth: "calc(62dvh * 9 / 16)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Jornada concluída" onLoad={() => setCarregando(false)} className="w-full h-full object-cover" />
          {carregando && (
            <div className="absolute inset-0 flex items-center justify-center text-white/70">
              <Loader2 className="animate-spin" />
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-white/80 self-start cursor-pointer select-none">
          <input type="checkbox" checked={comValor} onChange={(e) => setComValor(e.target.checked)} className="w-4 h-4 accent-fuchsia-500" />
          Mostrar o faturamento do dia
        </label>

        <div className="grid grid-cols-2 gap-2 w-full">
          <button onClick={compartilhar} disabled={ocupado || carregando}
            className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60">
            <Share2 size={16} /> Compartilhar
          </button>
          <button onClick={salvar} disabled={ocupado || carregando}
            className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 disabled:opacity-60">
            <Download size={16} /> Salvar imagem
          </button>
        </div>
        {aviso && <p className="text-xs text-white/70 self-start">{aviso}</p>}
      </div>
    </div>
  )
}
