"use client"

// Aviso no topo do painel quando um envio do WhatsApp (ex.: cartão fidelidade) falha.
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { AlertTriangle, RotateCcw, X } from "lucide-react"

type Falha = { id: string; kind: string; clientId: string | null; clientName: string; phone: string; reason: string }

export function FailedSendsAlert() {
  const [items, setItems] = useState<Falha[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/whatsapp/falhas", { cache: "no-store" })
      if (res.ok) setItems(await res.json())
    } catch { /* sem conexão: tenta de novo depois */ }
  }, [])

  useEffect(() => {
    load()
    const t = window.setInterval(load, 60_000)
    const onFocus = () => load()
    window.addEventListener("focus", onFocus)
    return () => { window.clearInterval(t); window.removeEventListener("focus", onFocus) }
  }, [load])

  async function act(id: string, action: "retry" | "dismiss") {
    setBusy(id)
    try {
      await fetch("/api/whatsapp/falhas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) })
      setItems((list) => list.filter((i) => i.id !== id))
    } finally {
      setBusy(null)
    }
  }

  if (items.length === 0) return null
  return (
    <div className="shrink-0 border-b border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/10 px-4 md:px-8 py-2.5 space-y-2">
      {items.map((f) => (
        <div key={f.id} className="flex items-start gap-2.5">
          <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 text-[13px] leading-snug text-amber-900 dark:text-amber-100">
            <p>
              <b>{f.kind === "cartao" ? "Cartão fidelidade não enviado" : "Mensagem não enviada"}</b>
              {" para "}
              {f.clientId ? <Link href={`/dashboard/clientes/${f.clientId}`} className="underline font-medium">{f.clientName}</Link> : f.clientName}
              <span className="text-amber-700/80 dark:text-amber-200/70"> ({f.phone})</span>
            </p>
            <p className="text-xs text-amber-800/80 dark:text-amber-200/70">{f.reason}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button onClick={() => act(f.id, "retry")} disabled={busy === f.id}
              className="flex items-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs font-semibold px-2.5 py-1.5 whitespace-nowrap">
              <RotateCcw size={12} /> Tentar de novo
            </button>
            <button onClick={() => act(f.id, "dismiss")} disabled={busy === f.id} aria-label="Dispensar aviso" title="Dispensar"
              className="p-1.5 rounded-lg text-amber-700 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/20">
              <X size={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
