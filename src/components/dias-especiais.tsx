"use client"

import { useEffect, useState } from "react"
import { Plus, Save, Trash2 } from "lucide-react"

type Dia = { date: string; startTime: string; endTime: string; lunchStart: string | null; lunchEnd: string | null }

const CAMPO = "border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-2.5 py-1.5 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400"

/** Dias com horário diferente do da semana (ex.: esticar até 20:30 só nesta semana). */
export function DiasEspeciais() {
  const [dias, setDias] = useState<Dia[]>([])
  const [pronto, setPronto] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/configuracoes/dias-especiais")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { setDias(d); setPronto(true) })
      .catch(() => setAviso("Não consegui carregar os dias. Atualize a página."))
  }, [])

  const mudar = (i: number, campo: Partial<Dia>) => { setAviso(null); setDias((ds) => ds.map((d, j) => (j === i ? { ...d, ...campo } : d))) }

  async function salvar() {
    setSalvando(true)
    setAviso(null)
    try {
      const res = await fetch("/api/configuracoes/dias-especiais", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dias),
      })
      const d = await res.json().catch(() => null)
      setAviso(res.ok ? "Salvo!" : d?.error ?? "Não deu para salvar. Tente de novo.")
    } catch {
      setAviso("Não deu para salvar. Tente de novo.")
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="mt-6 pt-5 border-t border-gray-100 dark:border-[rgba(170,85,249,0.12)]">
      <h3 className="font-semibold text-gray-900 dark:text-white">Dias com horário diferente</h3>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">Valem só na data escolhida, no lugar do horário da semana. Para não atender, tranque o dia na Agenda.</p>

      <div className="space-y-2 mb-4">
        {dias.map((d, i) => (
          <div key={i} className="flex items-center gap-1.5 flex-wrap px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-[rgba(170,85,249,0.05)]">
            <input type="date" aria-label="Dia" value={d.date} onChange={(e) => mudar(i, { date: e.target.value })} className={CAMPO} />
            <input type="time" aria-label="Início" value={d.startTime} onChange={(e) => mudar(i, { startTime: e.target.value })} className={CAMPO} />
            <span className="text-gray-400 dark:text-gray-500 text-xs">até</span>
            {d.lunchStart !== null && (
              <>
                <input type="time" aria-label="Início da pausa" value={d.lunchStart} onChange={(e) => mudar(i, { lunchStart: e.target.value })} className={CAMPO} />
                <span className="text-orange-400 text-sm" title="Pausa">☕</span>
                <input type="time" aria-label="Fim da pausa" value={d.lunchEnd ?? ""} onChange={(e) => mudar(i, { lunchEnd: e.target.value })} className={CAMPO} />
                <span className="text-gray-400 dark:text-gray-500 text-xs">até</span>
              </>
            )}
            <input type="time" aria-label="Fim" value={d.endTime} onChange={(e) => mudar(i, { endTime: e.target.value })} className={CAMPO} />
            <button type="button" onClick={() => mudar(i, d.lunchStart === null ? { lunchStart: "12:30", lunchEnd: "14:00" } : { lunchStart: null, lunchEnd: null })}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-orange-300 text-orange-600 dark:text-orange-400">
              {d.lunchStart === null ? "+ pausa" : "tirar pausa"}
            </button>
            <button type="button" title="Tirar este dia" onClick={() => { setAviso(null); setDias((ds) => ds.filter((_, j) => j !== i)) }} className="p-1.5 text-gray-400 hover:text-red-500">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" disabled={!pronto} onClick={() => { setAviso(null); setDias((ds) => [...ds, { date: "", startTime: "10:00", endTime: "20:30", lunchStart: "12:30", lunchEnd: "14:00" }]) }}
          className="flex items-center gap-2 border border-purple-300 text-purple-700 dark:text-[#aa55f9] px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-60">
          <Plus size={15} /> Adicionar dia
        </button>
        <button type="button" onClick={salvar} disabled={!pronto || salvando}
          className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-60">
          <Save size={15} /> {salvando ? "Salvando..." : "Salvar dias"}
        </button>
        {aviso && <span role="status" className="text-sm text-gray-600 dark:text-gray-300">{aviso}</span>}
      </div>
    </div>
  )
}
