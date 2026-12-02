"use client"

// Duração real do atendimento, no painel da agenda: +5/+10/+15/+30 min, digitar os minutos
// ou "Terminou agora". Salva só o fim (PATCH /api/agendamentos/[id]/duracao), e as horas
// trabalhadas do dia acompanham sozinhas.

import { useEffect, useState } from "react"
import { Timer, Check, X, Loader2, Flag } from "lucide-react"
import { durationMinutes, durationLabel, endTimeFor, clampDuration, minutesUntilNow, MAX_DURATION_MIN } from "@/lib/appointment-duration"

const STEPS = [5, 10, 15, 30]
/** "Terminou agora" aparece do início até 3h depois do fim marcado (depois disso, digite os minutos). */
const END_NOW_WINDOW_MS = 3 * 3600_000

export function AppointmentDuration({ id, startTime, endTime, onSaved }: {
  id: string
  startTime: string
  endTime: string
  onSaved: (endTime: string) => void
}) {
  const minutes = durationMinutes(startTime, endTime)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [now, setNow] = useState(0)

  // Relógio para o "Terminou agora" (atualiza a cada 30s)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const first = window.setTimeout(tick, 0)
    const every = window.setInterval(tick, 30_000)
    return () => { window.clearTimeout(first); window.clearInterval(every) }
  }, [])

  const untilNow = now && now <= new Date(endTime).getTime() + END_NOW_WINDOW_MS ? minutesUntilNow(startTime, now) : null

  async function save(target: number) {
    const m = clampDuration(target)
    if (m === minutes) { setEditing(false); return }
    setSaving(true)
    setError("")
    try {
      const res = await fetch(`/api/agendamentos/${id}/duracao`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endTime: endTimeFor(startTime, m) }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) { setError(d.error ?? "Não foi possível salvar a duração."); return }
      onSaved(typeof d.endTime === "string" ? d.endTime : endTimeFor(startTime, m))
      setEditing(false)
    } catch {
      setError("Erro de conexão. Tente de novo.")
    } finally {
      setSaving(false)
    }
  }

  const chip = "text-xs px-2 py-0.5 rounded-full border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-700 dark:text-[#c084fc] hover:bg-purple-100 dark:hover:bg-[rgba(170,85,249,0.12)] transition-colors disabled:opacity-50"

  return (
    <div className="rounded-lg border border-purple-100 dark:border-[rgba(170,85,249,0.2)] bg-purple-50/50 dark:bg-[rgba(170,85,249,0.05)] p-3 space-y-2">
      <div className="flex items-center gap-2 min-h-[28px]">
        <Timer size={15} className="text-purple-500 dark:text-[#aa55f9] shrink-0" />
        <span className="text-sm text-gray-700 dark:text-gray-300">Duração</span>
        {editing ? (
          <form
            onSubmit={(e) => { e.preventDefault(); const v = parseInt(text, 10); if (v > 0) save(v) }}
            className="flex items-center gap-1.5 ml-auto"
          >
            <input
              autoFocus
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DURATION_MIN}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") setEditing(false) }}
              aria-label="Duração em minutos"
              className="w-16 text-sm text-right border border-gray-200 dark:border-[rgba(170,85,249,0.3)] dark:bg-[rgba(255,255,255,0.05)] dark:text-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
            <span className="text-xs text-gray-500 dark:text-gray-400">min</span>
            <button type="submit" disabled={saving} aria-label="Salvar duração"
              className="p-1.5 rounded-lg text-white bg-purple-600 hover:bg-purple-500 disabled:opacity-50">
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
            </button>
            <button type="button" onClick={() => setEditing(false)} aria-label="Cancelar"
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
              <X size={13} />
            </button>
          </form>
        ) : (
          <button
            onClick={() => { setText(String(minutes)); setEditing(true) }}
            title="Mudar a duração"
            className="ml-auto text-sm font-semibold text-purple-700 dark:text-[#c084fc] hover:underline"
          >
            {saving ? <Loader2 size={13} className="inline animate-spin" /> : durationLabel(minutes)}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-gray-400 dark:text-gray-500 mr-0.5">Durou mais?</span>
        {STEPS.map((s) => (
          <button key={s} onClick={() => save(minutes + s)} disabled={saving} className={chip}>+{s} min</button>
        ))}
        {untilNow != null && untilNow !== minutes && (
          <button onClick={() => save(untilNow)} disabled={saving}
            className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-purple-600 text-white hover:bg-purple-500 transition-colors disabled:opacity-50">
            <Flag size={11} /> Terminou agora
          </button>
        )}
      </div>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}
