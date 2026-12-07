"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Plus, X, Check, Crown, Pencil, Ban, Download } from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts"

const TOP_THRESHOLD_KEY = "crm_top_threshold"

type ClientCard = {
  id: string
  name: string
  phone: string
  sessionCount: number
  completedCount: number
  lastAppointmentDate: string | null
  totalSpent: number
  firstServiceName: string | null
  blacklistReason?: string | null
  lastPaymentStatus?: string | null
}

type Column = {
  id: string
  name: string
  color: string
  order: number
  clients: ClientCard[]
  totalRevenue: number
  isUntagged?: boolean
}

const PALETTE = [
  "#6366f1", "#f97316", "#eab308", "#22c55e",
  "#ec4899", "#ef4444", "#3b82f6", "#06b6d4",
]

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return null
  const d = new Date(dateStr)
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
}

function phoneToE164(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.startsWith("55") && digits.length >= 12) return "+" + digits
  return "+55" + digits
}

// A mesma cliente pode estar em mais de uma etiqueta: entra uma vez só.
function uniqueClients(clients: ClientCard[]) {
  const seen = new Set<string>()
  return clients.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)))
}

/** Clientes que entram no arquivo. Com valor, só quem tem telefone e já pagou algo. */
function exportableClients(clients: ClientCard[], withValue: boolean) {
  return uniqueClients(clients).filter((c) => c.phone && (!withValue || c.totalSpent > 0))
}

// withValue: coluna "value" (total pago) para público semelhante baseado em valor da Meta.
function exportMetaCSV(clients: ClientCard[], filename: string, withValue = false) {
  const header = ["phone", "fn", "ln", "country"]
  if (withValue) header.push("value")
  const rows: string[][] = [header]
  for (const c of exportableClients(clients, withValue)) {
    const phone = phoneToE164(c.phone)
    const parts = c.name.trim().split(/\s+/)
    const fn = parts[0] ?? ""
    const ln = parts.slice(1).join(" ")
    const row = [phone, fn, ln, "BR"]
    if (withValue) row.push(c.totalSpent.toFixed(2))
    rows.push(row)
  }
  const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n")
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

// ----- Card -----
function KanbanCard({
  client,
  color,
  isTop = false,
  onDragStart,
}: {
  client: ClientCard
  color: string
  isTop?: boolean
  onDragStart: (e: React.DragEvent, clientId: string) => void
}) {
  const [nameHovered, setNameHovered] = useState(false)

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, client.id)}
      className="relative rounded-xl border border-[rgba(255,255,255,0.06)] bg-[#0f0f1a] hover:bg-[#14142a] transition-colors cursor-grab active:cursor-grabbing select-none"
      style={{ borderLeftWidth: 3, borderLeftColor: color, borderLeftStyle: "solid" }}
    >
      {/* Overlay dentro do card ao passar no nome */}
      {nameHovered && (
        <div className="absolute inset-0 z-50 rounded-xl bg-[#0f0f1a]/96 p-3 flex flex-col justify-center pointer-events-none">
          <p className="text-[13px] font-semibold text-white leading-snug mb-2">{client.name}</p>
          {client.firstServiceName && (
            <p className="text-[9px] text-violet-300/50 leading-snug">{client.firstServiceName}</p>
          )}
        </div>
      )}

      <div className="p-3">
        <div className="flex items-center gap-2 mb-2">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold flex-shrink-0"
            style={{ background: color + "22", color }}
          >
            {initials(client.name)}
          </div>
          <span
            className="text-sm font-medium text-white flex-1 truncate cursor-default"
            onMouseEnter={() => setNameHovered(true)}
            onMouseLeave={() => setNameHovered(false)}
          >
            {client.name}
          </span>
          {isTop && (
            <div className="flex items-center gap-0.5 bg-amber-500/20 border border-amber-500/40 rounded-full px-1.5 py-0.5 flex-shrink-0 mt-0.5">
              <Crown size={9} className="text-amber-400" />
              <span className="text-[9px] font-semibold text-amber-400">Top</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-500">{client.completedCount} atend.</span>
          <span className="font-semibold" style={{ color }}>
            {formatCurrency(client.totalSpent)}
          </span>
        </div>
        {client.lastAppointmentDate && (
          <div className="text-[10px] text-gray-600 mt-1">
            Último: {formatDate(client.lastAppointmentDate)}
          </div>
        )}
      </div>
    </div>
  )
}

// ----- Column -----
function KanbanColumn({
  col,
  topThreshold,
  onDragStart,
  onDrop,
  onDragOver,
}: {
  col: Column
  topThreshold: number
  onDragStart: (e: React.DragEvent, clientId: string, fromColId: string) => void
  onDrop: (e: React.DragEvent, toColId: string) => void
  onDragOver: (e: React.DragEvent) => void
}) {
  const [over, setOver] = useState(false)
  const color = col.isUntagged ? "#6b7280" : col.color

  return (
    <div className="flex-shrink-0 w-[210px] flex flex-col gap-2 h-full">
      {/* Cabeçalho fixo */}
      <div className="rounded-xl overflow-hidden flex-shrink-0">
        <div className="px-4 py-3" style={{ background: color }}>
          <span className="text-sm font-medium text-white/95">{col.name}</span>
        </div>
        <div className="bg-[#12121e] px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-2xl font-medium text-white leading-none">
              {col.clients.length}
            </div>
            {col.isUntagged ? (
              <div className="text-[10px] text-gray-600 mt-0.5">sem etiqueta</div>
            ) : (
              <div className="text-[10px] text-gray-600 mt-0.5">
                {formatCurrency(col.totalRevenue)}
              </div>
            )}
          </div>
          <div
            className="text-[10px] font-medium px-2 py-1 rounded-full"
            style={{ background: color + "22", color }}
          >
            ● ativo
          </div>
        </div>
      </div>

      {/* Cards com scroll próprio */}
      <div
        className={`flex flex-col gap-2 overflow-y-auto flex-1 rounded-xl transition-colors p-1 ${
          over ? "bg-white/5" : ""
        }`}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
          onDragOver(e)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          setOver(false)
          onDrop(e, col.id)
        }}
      >
        {col.clients.map((c) => (
          <KanbanCard
            key={c.id}
            client={c}
            color={color}
            isTop={c.totalSpent >= topThreshold}
            onDragStart={(e, id) => onDragStart(e, id, col.id)}
          />
        ))}
        {col.clients.length === 0 && (
          <div className="text-[11px] text-gray-700 text-center py-4">
            Arraste clientes aqui
          </div>
        )}
      </div>
    </div>
  )
}

// ----- Top Clientes Column -----
function TopClientesColumn({
  allClients,
  threshold,
  onThresholdChange,
}: {
  allClients: ClientCard[]
  threshold: number
  onThresholdChange: (v: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [inputVal, setInputVal] = useState(String(threshold))
  const color = "#f59e0b"
  const topClients = allClients
    .filter((c) => c.totalSpent >= threshold)
    .sort((a, b) => b.totalSpent - a.totalSpent)

  function saveThreshold() {
    const v = parseFloat(inputVal.replace(",", "."))
    if (!isNaN(v) && v >= 0) onThresholdChange(v)
    setEditing(false)
  }

  return (
    <div className="flex-shrink-0 w-[210px] flex flex-col gap-2 h-full">
      {/* Cabeçalho */}
      <div className="rounded-xl overflow-hidden flex-shrink-0">
        <div className="px-4 py-3 flex items-center gap-2" style={{ background: color }}>
          <Crown size={13} className="text-white/90" />
          <span className="text-sm font-medium text-white/95">Top Clientes</span>
        </div>
        <div className="bg-[#12121e] px-4 py-3">
          <div className="text-2xl font-medium text-white leading-none mb-1">{topClients.length}</div>
          <div className="flex items-center gap-1">
            {editing ? (
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-gray-500">R$</span>
                <input
                  autoFocus
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  onBlur={saveThreshold}
                  onKeyDown={(e) => { if (e.key === "Enter") saveThreshold(); if (e.key === "Escape") setEditing(false) }}
                  className="w-20 text-[11px] bg-white/10 border border-white/20 rounded px-1.5 py-0.5 text-white focus:outline-none"
                />
              </div>
            ) : (
              <button
                onClick={() => { setInputVal(String(threshold)); setEditing(true) }}
                className="flex items-center gap-1 group"
              >
                <span className="text-[10px] text-gray-600">acima de {formatCurrency(threshold)}</span>
                <Pencil size={9} className="text-gray-700 group-hover:text-gray-400 transition-colors" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Cards (somente leitura) */}
      <div className="flex flex-col gap-2 overflow-y-auto flex-1 rounded-xl p-1">
        {topClients.map((c) => (
          <KanbanCard
            key={c.id}
            client={c}
            color={color}
            isTop={true}
            onDragStart={() => {}}
          />
        ))}
        {topClients.length === 0 && (
          <div className="text-[11px] text-gray-700 text-center py-4">
            Nenhuma cliente acima de {formatCurrency(threshold)}
          </div>
        )}
      </div>
    </div>
  )
}

// ----- Blacklist Card -----
function BlacklistCard({
  client,
  listId,
  onDragStart,
  onReasonChange,
  onRemove,
}: {
  client: ClientCard
  listId: string
  onDragStart: (e: React.DragEvent, clientId: string) => void
  onReasonChange: (clientId: string, reason: string | null) => void
  onRemove: (clientId: string) => void
}) {
  const [hovered, setHovered] = useState(false)
  const [localReason, setLocalReason] = useState(client.blacklistReason ?? "")
  const [saving, setSaving] = useState(false)
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setLocalReason(client.blacklistReason ?? "")
  }, [client.blacklistReason])

  function handleEnter() {
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
    setHovered(true)
    setTimeout(() => textareaRef.current?.focus(), 30)
  }

  function handleLeave() {
    leaveTimer.current = setTimeout(() => {
      setHovered(false)
      void saveReason()
    }, 150)
  }

  async function saveReason() {
    const trimmed = localReason.trim() || null
    if (trimmed === (client.blacklistReason ?? null)) return
    setSaving(true)
    try {
      await fetch(`/api/clientes/${client.id}/etiquetas`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId, reason: trimmed }),
      })
      onReasonChange(client.id, trimmed)
    } finally {
      setSaving(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      setHovered(false)
      void saveReason()
    }
    if (e.key === "Escape") {
      setHovered(false)
      void saveReason()
    }
  }

  const BG = "#0a0000"
  const RED = "#ff4444"
  const RED_DIM = "#cc3333"

  const cardStyle = {
    borderTop: "1px solid rgba(255,30,30,0.2)",
    borderRight: "1px solid rgba(255,30,30,0.2)",
    borderBottom: "1px solid rgba(255,30,30,0.2)",
    borderLeft: `3px solid ${RED}`,
  }

  return (
    <div
      draggable={!hovered}
      onDragStart={(e) => { if (!hovered) onDragStart(e, client.id) }}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      className="rounded-xl cursor-grab active:cursor-grabbing select-none"
      style={{ background: BG, ...cardStyle }}
    >
      <div className="p-3">
        {/* Linha do nome — sempre visível */}
        <div className="flex items-center gap-2 mb-2">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold flex-shrink-0"
            style={{ background: "rgba(220,0,0,0.25)", color: RED }}
          >
            {initials(client.name)}
          </div>
          <span className="text-sm font-medium flex-1 truncate" style={{ color: "#ffcccc" }}>
            {client.name}
          </span>
        </div>

        {hovered ? (
          /* Modo edição — substitui o conteúdo abaixo do nome */
          <div className="flex flex-col gap-1.5">
            <p className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: "rgba(255,80,80,0.55)" }}>
              Motivo da blacklist
            </p>
            <textarea
              ref={textareaRef}
              value={localReason}
              onChange={(e) => setLocalReason(e.target.value)}
              onMouseDown={(e) => e.stopPropagation()}
              onKeyDown={handleKeyDown}
              placeholder="Por que está na blacklist?"
              rows={3}
              className="w-full text-[12px] rounded-lg px-2 py-1.5 resize-none focus:outline-none"
              style={{
                color: "#ffcccc",
                background: "rgba(60,0,0,0.5)",
                border: "1px solid rgba(200,0,0,0.4)",
              }}
            />
            <p className="text-[9px]" style={{ color: "rgba(255,80,80,0.4)" }}>
              {saving ? "Salvando..." : "Enter para salvar · Esc para fechar"}
            </p>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => {
                if (leaveTimer.current) clearTimeout(leaveTimer.current)
                onRemove(client.id)
              }}
              className="mt-1 w-full text-[11px] font-semibold rounded-lg px-2 py-1.5 transition-colors hover:brightness-125"
              style={{ color: "#ffcccc", background: "rgba(120,0,0,0.6)", border: "1px solid rgba(255,60,60,0.4)" }}
            >
              Tirar da blacklist
            </button>
          </div>
        ) : (
          /* Modo exibição */
          <>
            {client.blacklistReason && (
              <p className="text-[10px] italic mb-1.5 leading-snug" style={{ color: "rgba(255,150,150,0.75)" }}>
                {client.blacklistReason}
              </p>
            )}
            {(client.completedCount > 0 || client.totalSpent > 0) && (
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: "rgba(255,100,100,0.65)" }}>{client.completedCount} atend.</span>
                <span className="font-semibold" style={{ color: RED_DIM }}>
                  {client.totalSpent > 0 ? formatCurrency(client.totalSpent) : ""}
                </span>
              </div>
            )}
            {client.lastAppointmentDate && (
              <div className="text-[10px] mt-1" style={{ color: "rgba(200,80,80,0.55)" }}>
                Último: {formatDate(client.lastAppointmentDate)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ----- Blacklist Column -----
function BlacklistColumn({
  clients,
  listId,
  onDragStart,
  onDrop,
  onDragOver,
  onReasonChange,
  onRemove,
}: {
  clients: ClientCard[]
  listId: string
  onDragStart: (e: React.DragEvent, clientId: string, fromColId: string) => void
  onDrop: (e: React.DragEvent, toColId: string) => void
  onDragOver: (e: React.DragEvent) => void
  onReasonChange: (clientId: string, reason: string | null) => void
  onRemove: (clientId: string) => void
}) {
  const [dragOver, setDragOver] = useState(false)

  return (
    <div className="flex-shrink-0 w-[210px] flex flex-col gap-2 h-full">
      {/* Cabeçalho */}
      <div className="rounded-xl overflow-hidden flex-shrink-0" style={{ border: "1px solid rgba(220,0,0,0.3)" }}>
        <div className="px-4 py-3 flex items-center gap-2" style={{ background: "#b91c1c" }}>
          <Ban size={13} className="text-white" />
          <span className="text-sm font-bold text-white tracking-wide">BLACKLIST</span>
        </div>
        <div className="px-4 py-3" style={{ background: "#0a0000" }}>
          <div className="text-2xl font-medium leading-none mb-1" style={{ color: "#ff4444" }}>{clients.length}</div>
          <div className="text-[10px]" style={{ color: "rgba(255,60,60,0.4)" }}>clientes bloqueadas</div>
        </div>
      </div>

      {/* Zona de drop + cards */}
      <div
        className={`flex flex-col gap-2 overflow-y-auto flex-1 rounded-xl p-1 transition-all ${dragOver ? "ring-1 ring-red-600" : ""}`}
        style={dragOver ? { background: "rgba(180,0,0,0.08)" } : {}}
        onDrop={(e) => { setDragOver(false); onDrop(e, listId) }}
        onDragOver={(e) => { onDragOver(e); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
      >
        {clients.map((c) => (
          <BlacklistCard
            key={c.id}
            client={c}
            listId={listId}
            onDragStart={(e, id) => onDragStart(e, id, listId)}
            onReasonChange={onReasonChange}
            onRemove={onRemove}
          />
        ))}
        {clients.length === 0 && (
          <div className={`text-[11px] text-center py-4 transition-colors ${dragOver ? "" : ""}`}
            style={{ color: dragOver ? "#ff4444" : "rgba(255,60,60,0.25)" }}>
            Arraste clientes aqui
          </div>
        )}
      </div>
    </div>
  )
}

// ----- Nova Coluna -----
function NewColumnCard({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [color, setColor] = useState(PALETTE[0])
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function handleOpen() {
    setOpen(true)
    setName("")
    setColor(PALETTE[0])
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  async function handleCreate() {
    if (!name.trim()) return
    setSaving(true)
    try {
      await fetch("/api/etiquetas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), color }),
      })
      setOpen(false)
      onCreated()
    } finally {
      setSaving(false)
    }
  }

  if (!open) {
    return (
      <button
        onClick={handleOpen}
        className="flex-shrink-0 w-[210px] flex flex-col items-center justify-center gap-2 border border-dashed border-white/10 rounded-xl text-gray-600 hover:text-gray-400 hover:border-white/20 transition-colors min-h-[120px]"
      >
        <Plus size={18} />
        <span className="text-xs">Nova etiqueta</span>
      </button>
    )
  }

  return (
    <div className="flex-shrink-0 w-[210px] rounded-xl border border-white/10 bg-[#0f0f1a] p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-gray-300">Nova etiqueta</span>
        <button onClick={() => setOpen(false)} className="text-gray-600 hover:text-gray-400">
          <X size={14} />
        </button>
      </div>

      <input
        ref={inputRef}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleCreate()}
        placeholder="Nome da etiqueta"
        className="w-full bg-[#1a1a2e] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-white/25"
      />

      {/* Paleta de cores */}
      <div className="flex flex-wrap gap-2">
        {PALETTE.map((c) => (
          <button
            key={c}
            onClick={() => setColor(c)}
            className="w-6 h-6 rounded-full transition-transform hover:scale-110 flex items-center justify-center"
            style={{ background: c }}
          >
            {color === c && <Check size={12} className="text-white" />}
          </button>
        ))}
      </div>

      {/* Preview */}
      <div className="rounded-lg overflow-hidden">
        <div className="px-3 py-2 text-xs font-medium text-white/90" style={{ background: color }}>
          {name || "Prévia"}
        </div>
        <div className="bg-[#12121e] px-3 py-2 text-xs text-gray-600">0 clientes</div>
      </div>

      <button
        onClick={handleCreate}
        disabled={!name.trim() || saving}
        className="w-full py-2 rounded-lg text-xs font-medium text-white transition-opacity disabled:opacity-40"
        style={{ background: color }}
      >
        {saving ? "Criando..." : "Criar etiqueta"}
      </button>
    </div>
  )
}

// ----- Main Page -----
export default function CrmPage() {
  const [columns, setColumns] = useState<Column[]>([])
  const [blacklist, setBlacklist] = useState<{ id: string; clients: ClientCard[] }>({ id: "", clients: [] })
  const [pendingBlacklist, setPendingBlacklist] = useState<{ card: ClientCard; fromColId: string } | null>(null)
  const [pendingReason, setPendingReason] = useState("")
  const [exportOpen, setExportOpen] = useState(false)
  // Listas (ids das colunas) marcadas para exportar; dá para juntar várias.
  const [exportTargets, setExportTargets] = useState<string[]>([])
  const [exportWithValue, setExportWithValue] = useState(false)
  const [loading, setLoading] = useState(true)
  const dragRef = useRef<{ clientId: string; fromColId: string } | null>(null)
  const dashboardRef = useRef<HTMLDivElement>(null)
  const [monthlyRevenue, setMonthlyRevenue] = useState<{ month: string; revenue: number; count: number }[]>([])
  const [monthlyClients, setMonthlyClients] = useState<{ month: string; count: number }[]>([])
  const [topThreshold, setTopThreshold] = useState<number>(500)
  const [cohortAll, setCohortAll] = useState<{ newCount: number; newRevenue: number; recurringCount: number; recurringRevenue: number; recurringPct: number } | null>(null)

  useEffect(() => {
    const saved = localStorage.getItem(TOP_THRESHOLD_KEY)
    if (saved !== null) setTopThreshold(parseFloat(saved))
  }, [])

  function handleTopThresholdChange(v: number) {
    setTopThreshold(v)
    localStorage.setItem(TOP_THRESHOLD_KEY, String(v))
  }

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/crm/kanban")
      const data = await res.json()

      const untaggedCol: Column = {
        id: "__untagged__",
        name: "Sem etiqueta",
        color: "#6b7280",
        order: -1,
        clients: data.untagged,
        totalRevenue: data.untaggedRevenue,
        isUntagged: true,
      }
      const userCols: Column[] = data.lists.map((l: Column) => ({ ...l, isUntagged: false }))
      setColumns([untaggedCol, ...userCols])
      setBlacklist(data.blacklist ?? { id: "", clients: [] })

      // Stats mensais (paralelo)
      fetch("/api/crm/stats").then(r => r.json()).then(s => {
        setMonthlyRevenue(s.monthlyRevenue ?? [])
        setMonthlyClients(s.monthlyClients ?? [])
        setCohortAll(s.cohortAll ?? null)
      }).catch(() => {})
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  function handleDragStart(e: React.DragEvent, clientId: string, fromColId: string) {
    dragRef.current = { clientId, fromColId }
    e.dataTransfer.effectAllowed = "move"
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
  }

  async function executeMove(clientId: string, fromColId: string, toColId: string, reason?: string) {
    const blacklistId = blacklist.id

    const getCard = () => {
      const fromCol = columns.find((c) => c.id === fromColId)
      if (fromCol) return fromCol.clients.find((c) => c.id === clientId) ?? null
      return blacklist.clients.find((c) => c.id === clientId) ?? null
    }
    const card = getCard()
    if (!card) return

    if (fromColId === blacklistId) {
      setBlacklist((prev) => ({ ...prev, clients: prev.clients.filter((c) => c.id !== clientId) }))
    } else {
      setColumns((prev) => prev.map((col) =>
        col.id === fromColId ? { ...col, clients: col.clients.filter((c) => c.id !== clientId) } : col
      ))
    }

    if (toColId === blacklistId) {
      setBlacklist((prev) => ({ ...prev, clients: [{ ...card, blacklistReason: reason ?? null }, ...prev.clients] }))
    } else {
      setColumns((prev) => prev.map((col) =>
        col.id === toColId ? { ...col, clients: [card, ...col.clients] } : col
      ))
    }

    try {
      // Saindo da blacklist também precisa apagar o vínculo no banco.
      if (fromColId !== "__untagged__") {
        await fetch(`/api/clientes/${clientId}/etiquetas`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listId: fromColId }),
        })
      }
      if (toColId !== "__untagged__") {
        await fetch(`/api/clientes/${clientId}/etiquetas`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listId: toColId === blacklistId ? blacklistId : toColId, reason: reason ?? null }),
        })
      }
      // Ao sair da blacklist ela volta para as etiquetas que já tinha.
      if (fromColId === blacklistId) fetchData()
    } catch {
      fetchData()
    }
  }

  async function removeFromBlacklist(clientId: string) {
    setBlacklist((prev) => ({ ...prev, clients: prev.clients.filter((c) => c.id !== clientId) }))
    try {
      await fetch(`/api/clientes/${clientId}/etiquetas`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId: blacklist.id }),
      })
    } finally {
      fetchData()
    }
  }

  async function handleDrop(e: React.DragEvent, toColId: string) {
    e.preventDefault()
    const drag = dragRef.current
    if (!drag || drag.fromColId === toColId) return
    dragRef.current = null

    const { clientId, fromColId } = drag

    if (toColId === blacklist.id) {
      // Pede motivo antes de confirmar
      const fromCol = columns.find((c) => c.id === fromColId)
      const card = fromCol?.clients.find((c) => c.id === clientId) ?? blacklist.clients.find((c) => c.id === clientId)
      if (card) {
        setPendingBlacklist({ card, fromColId })
        setPendingReason("")
      }
      return
    }

    await executeMove(clientId, fromColId, toColId)
  }

  async function confirmBlacklist() {
    if (!pendingBlacklist) return
    const { card, fromColId } = pendingBlacklist
    setPendingBlacklist(null)
    await executeMove(card.id, fromColId, blacklist.id, pendingReason.trim() || undefined)
  }

  function cancelBlacklist() {
    setPendingBlacklist(null)
    setPendingReason("")
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-gray-500 text-sm">Carregando CRM...</div>
      </div>
    )
  }

  const allRegularClients = columns.flatMap((c) => c.clients)
  const totalClients = allRegularClients.length + blacklist.clients.length
  const labelCount = columns.filter((c) => !c.isUntagged).length
  const recorrentes = allRegularClients.filter((c) => c.completedCount > 1).length
  const topClientes = allRegularClients.filter((c) => c.totalSpent >= topThreshold).length
  const devendo = allRegularClients.filter((c) => c.lastPaymentStatus === "Pendente").length
  const totalReceita = [...allRegularClients, ...blacklist.clients].reduce((s, c) => s + c.totalSpent, 0)

  const stats = [
    { label: "Total de clientes", value: totalClients, color: "#8b5cf6", bg: "rgba(139,92,246,0.1)", border: "rgba(139,92,246,0.25)" },
    { label: "Com recorrência", value: recorrentes, color: "#a78bfa", bg: "rgba(167,139,250,0.1)", border: "rgba(167,139,250,0.25)" },
    { label: "Top clientes", value: topClientes, color: "#f59e0b", bg: "rgba(245,158,11,0.1)", border: "rgba(245,158,11,0.25)" },
    { label: "Na blacklist", value: blacklist.clients.length, color: "#ef4444", bg: "rgba(239,68,68,0.1)", border: "rgba(239,68,68,0.25)" },
    { label: "Com pagamento pendente", value: devendo, color: "#f97316", bg: "rgba(249,115,22,0.1)", border: "rgba(249,115,22,0.25)" },
    { label: "Receita total", value: formatCurrency(totalReceita), color: "#34d399", bg: "rgba(52,211,153,0.1)", border: "rgba(52,211,153,0.25)" },
  ]

  return (
    <div className="flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 md:px-6 py-3 md:py-4 border-b border-white/5 sticky top-0 z-10 bg-[#0a0a0f]">
        <div>
          <h1 className="text-lg font-semibold text-white">CRM</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {totalClients} clientes · {labelCount} {labelCount === 1 ? "etiqueta" : "etiquetas"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setExportOpen(true)}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-green-500/30 text-green-400 hover:bg-green-500/10 transition-colors"
          >
            <Download size={13} />
            Exportar
          </button>
          <button
            onClick={() => dashboardRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-violet-500/30 text-violet-400 hover:bg-violet-500/10 transition-colors"
          >
            Dashboard
          </button>
        </div>
      </div>

      {/* Kanban board — altura fixa para colunas scrollarem internamente */}
      <div className="overflow-x-auto px-6 py-4" style={{ height: "calc(100vh - 65px)" }}>
        <div className="flex gap-4 h-full" style={{ minWidth: "max-content" }}>
          {columns.map((col) => (
            <KanbanColumn
              key={col.id}
              col={col}
              topThreshold={topThreshold}
              onDragStart={handleDragStart}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
            />
          ))}
          <TopClientesColumn
            allClients={allRegularClients}
            threshold={topThreshold}
            onThresholdChange={handleTopThresholdChange}
          />
          {blacklist.id && (
            <BlacklistColumn
              clients={blacklist.clients}
              listId={blacklist.id}
              onDragStart={handleDragStart}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onRemove={removeFromBlacklist}
              onReasonChange={(clientId, reason) => {
                setBlacklist((prev) => ({
                  ...prev,
                  clients: prev.clients.map((c) =>
                    c.id === clientId ? { ...c, blacklistReason: reason } : c
                  ),
                }))
              }}
            />
          )}
          <NewColumnCard onCreated={fetchData} />
        </div>
      </div>

      {/* Dashboard */}
      <div ref={dashboardRef} className="border-t border-white/5 px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Dashboard</h2>
            <p className="text-xs text-gray-500 mt-0.5">Visao geral das suas clientes</p>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-3 gap-3 mb-6 xl:grid-cols-6">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl p-4 flex flex-col gap-1.5"
              style={{ background: s.bg, border: `1px solid ${s.border}` }}>
              <span className="text-[10px] text-gray-500 leading-tight">{s.label}</span>
              <span className="text-2xl font-bold leading-none" style={{ color: s.color }}>{s.value}</span>
            </div>
          ))}
        </div>

        {/* Novas x recorrentes (histórico completo) */}
        {cohortAll && (
          <div className="rounded-2xl p-5 bg-[#0f0f1a] border border-white/5 mb-4">
            <div className="flex items-baseline justify-between mb-4 gap-3 flex-wrap">
              <p className="text-xs font-medium text-gray-400">Clientes novas x recorrentes (total)</p>
              <p className="text-[11px] text-gray-500">
                <span className="text-violet-400 font-semibold">{cohortAll.recurringPct.toFixed(0)}%</span> do faturamento vem de quem voltou
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl p-4" style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.2)" }}>
                <p className="text-[11px] text-gray-400">Clientes novas</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">{cohortAll.newCount}</p>
                <p className="text-xs text-gray-400 mt-1">Faturamento no mês de entrada: <span className="text-white font-medium">{formatCurrency(cohortAll.newRevenue)}</span></p>
              </div>
              <div className="rounded-xl p-4" style={{ background: "rgba(139,92,246,0.08)", border: "1px solid rgba(139,92,246,0.25)" }}>
                <p className="text-[11px] text-gray-400">Clientes que voltaram (recorrentes)</p>
                <p className="text-2xl font-bold text-violet-400 mt-1">{cohortAll.recurringCount}</p>
                <p className="text-xs text-gray-400 mt-1">Faturamento das voltas: <span className="text-white font-medium">{formatCurrency(cohortAll.recurringRevenue)}</span></p>
              </div>
            </div>
            <p className="text-[10px] text-gray-600 mt-3">Nova = mês do primeiro atendimento pago. Recorrente = pagou de novo em outro mês.</p>
          </div>
        )}

        {/* Linha 1: Faturamento mensal + Novas clientes */}
        <div className="grid grid-cols-1 gap-4 mb-4 xl:grid-cols-2">
          {/* Faturamento mensal */}
          <div className="rounded-2xl p-5 bg-[#0f0f1a] border border-white/5">
            <p className="text-xs font-medium text-gray-400 mb-4">Faturamento mensal</p>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={monthlyRevenue} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: "#1a1a2e", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: "#a78bfa" }}
                  formatter={(v) => [formatCurrency(Number(v)), "Faturamento"]}
                />
                <Area type="monotone" dataKey="revenue" stroke="#8b5cf6" strokeWidth={2} fill="url(#gradRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Novas clientes por mes */}
          <div className="rounded-2xl p-5 bg-[#0f0f1a] border border-white/5">
            <p className="text-xs font-medium text-gray-400 mb-4">Novas clientes por mes</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={monthlyClients} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: "#1a1a2e", border: "1px solid rgba(167,139,250,0.3)", borderRadius: 12, fontSize: 12 }}
                  labelStyle={{ color: "#a78bfa" }}
                  formatter={(v) => [Number(v), "Novas clientes"]}
                />
                <Bar dataKey="count" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Linha 2: Faixas de gasto + Top 5 + Pizza */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {/* Faixas de gasto */}
          <div className="rounded-2xl p-5 bg-[#0f0f1a] border border-white/5">
            <p className="text-xs font-medium text-gray-400 mb-4">Clientes por faixa de gasto</p>
            {(() => {
              const ranges = [
                { label: "R$0–200", min: 0, max: 200, color: "#6d28d9" },
                { label: "R$200–500", min: 200, max: 500, color: "#7c3aed" },
                { label: "R$500–1k", min: 500, max: 1000, color: "#8b5cf6" },
                { label: "R$1k–2k", min: 1000, max: 2000, color: "#a78bfa" },
                { label: "R$2k+", min: 2000, max: Infinity, color: "#c4b5fd" },
              ].map((r) => ({
                ...r,
                count: allRegularClients.filter((c) => c.totalSpent >= r.min && c.totalSpent < r.max).length,
              }))
              return (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={ranges} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                    <XAxis type="number" tick={{ fill: "#6b7280", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="label" tick={{ fill: "#9ca3af", fontSize: 10 }} axisLine={false} tickLine={false} width={60} />
                    <Tooltip
                      contentStyle={{ background: "#1a1a2e", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 12, fontSize: 12 }}
                      formatter={(v) => [Number(v), "Clientes"]}
                    />
                    <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                      {ranges.map((r, i) => <Cell key={i} fill={r.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            })()}
          </div>

          {/* Top 5 clientes */}
          <div className="rounded-2xl p-5 bg-[#0f0f1a] border border-white/5">
            <p className="text-xs font-medium text-gray-400 mb-4">Top 5 por faturamento</p>
            {(() => {
              const top5 = [...allRegularClients]
                .sort((a, b) => b.totalSpent - a.totalSpent)
                .slice(0, 5)
                .map((c) => ({ name: c.name.split(" ")[0], value: c.totalSpent }))
              return (
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={top5} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                    <XAxis type="number" tick={{ fill: "#6b7280", fontSize: 10 }} axisLine={false} tickLine={false}
                      tickFormatter={(v) => `R$${(v / 1000).toFixed(1)}k`} />
                    <YAxis type="category" dataKey="name" tick={{ fill: "#9ca3af", fontSize: 10 }} axisLine={false} tickLine={false} width={55} />
                    <Tooltip
                      contentStyle={{ background: "#1a1a2e", border: "1px solid rgba(245,158,11,0.3)", borderRadius: 12, fontSize: 12 }}
                      formatter={(v) => [formatCurrency(Number(v)), "Gasto total"]}
                    />
                    <Bar dataKey="value" fill="#f59e0b" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )
            })()}
          </div>

          {/* Pizza — distribuicao de categorias */}
          <div className="rounded-2xl p-5 bg-[#0f0f1a] border border-white/5">
            <p className="text-xs font-medium text-gray-400 mb-4">Categorias de clientes</p>
            {(() => {
              const unicas = totalClients - recorrentes - blacklist.clients.length
              const pieData = [
                { name: "Recorrentes", value: recorrentes, color: "#8b5cf6" },
                { name: "Unicas", value: unicas > 0 ? unicas : 0, color: "#4c1d95" },
                { name: "Top clientes", value: topClientes, color: "#f59e0b" },
                { name: "Blacklist", value: blacklist.clients.length, color: "#ef4444" },
              ].filter((d) => d.value > 0)
              return (
                <div className="flex items-center gap-4">
                  <ResponsiveContainer width={140} height={140}>
                    <PieChart>
                      <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={40} outerRadius={65} paddingAngle={2}>
                        {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: "#1a1a2e", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 12, fontSize: 12 }}
                        formatter={(v, name) => [Number(v), String(name)]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-col gap-2">
                    {pieData.map((d) => (
                      <div key={d.name} className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: d.color }} />
                        <span className="text-[10px] text-gray-500">{d.name}</span>
                        <span className="text-[10px] font-medium text-gray-300 ml-auto">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })()}
          </div>
        </div>

        <div className="h-8" />
      </div>

      {/* Modal de motivo ao arrastar para blacklist */}
      {pendingBlacklist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.75)" }}>
          <div className="rounded-2xl p-6 w-80 shadow-2xl" style={{ background: "#0d0000", border: "1px solid rgba(220,0,0,0.35)" }}>
            <div className="flex items-center gap-2 mb-4">
              <Ban size={15} style={{ color: "#ff4444" }} />
              <h3 className="text-sm font-bold" style={{ color: "#ff4444" }}>Adicionar a Blacklist</h3>
            </div>
            <p className="text-xs text-red-200/60 mb-4 truncate">{pendingBlacklist.card.name}</p>
            <textarea
              autoFocus
              rows={3}
              placeholder="Motivo (opcional)..."
              value={pendingReason}
              onChange={(e) => setPendingReason(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && e.ctrlKey) confirmBlacklist(); if (e.key === "Escape") cancelBlacklist() }}
              className="w-full text-sm text-red-100 placeholder-red-900/60 rounded-xl px-3 py-2.5 focus:outline-none resize-none"
              style={{ background: "#080000", border: "1px solid rgba(200,0,0,0.25)" }}
            />
            <div className="flex gap-2 mt-4 justify-end">
              <button
                onClick={cancelBlacklist}
                className="text-xs px-4 py-2 rounded-xl transition-colors"
                style={{ color: "rgba(255,100,100,0.5)" }}
              >
                Cancelar
              </button>
              <button
                onClick={confirmBlacklist}
                className="text-xs font-semibold px-4 py-2 rounded-xl transition-colors"
                style={{ background: "#7f1d1d", color: "#ffcccc" }}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de exportação */}
      {exportOpen && (() => {
        const namedCols = columns.filter((c) => !c.isUntagged)
        const untaggedCol = columns.find((c) => c.isUntagged)

        const selectableCols = [
          ...namedCols,
          ...(untaggedCol && untaggedCol.clients.length > 0 ? [untaggedCol] : []),
        ]
        const selectedCols = selectableCols.filter((c) => exportTargets.includes(c.id))
        const allSelected = selectableCols.length > 0 && selectedCols.length === selectableCols.length

        function toggleTarget(id: string) {
          setExportTargets((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
        }

        function toggleAll() {
          setExportTargets(allSelected ? [] : selectableCols.map((c) => c.id))
        }

        function getClientsToExport(): ClientCard[] {
          return selectedCols.flatMap((c) => c.clients)
        }

        function doExport() {
          const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
          const label = allSelected
            ? "todas"
            : selectedCols.map((c) => (c.isUntagged ? "sem-etiqueta" : slug(c.name))).join("+") || "clientes"
          exportMetaCSV(getClientsToExport(), `clientes-${label}-meta${exportWithValue ? "-valor" : ""}.csv`, exportWithValue)
          setExportOpen(false)
        }

        const previewCount = exportableClients(getClientsToExport(), exportWithValue).length

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.75)" }}>
            <div className="rounded-2xl p-6 w-96 max-h-[90vh] flex flex-col shadow-2xl bg-[#0f0f1a] border border-[rgba(170,85,249,0.2)]">
              <div className="flex items-center justify-between mb-5 flex-shrink-0">
                <div className="flex items-center gap-2">
                  <Download size={15} className="text-green-400" />
                  <h3 className="text-sm font-bold text-white">Exportar para Meta</h3>
                </div>
                <button onClick={() => setExportOpen(false)} className="text-gray-600 hover:text-gray-400">
                  <X size={15} />
                </button>
              </div>

              <p className="text-xs text-gray-500 mb-4 leading-relaxed flex-shrink-0">
                Gera um CSV no formato de Públicos Personalizados da Meta (phone, fn, ln, country{exportWithValue ? ", value" : ""}). Pronto para importar no Gerenciador de Anúncios.
              </p>

              <label className="block text-xs font-medium text-gray-400 mb-2 flex-shrink-0">
                Quais clientes exportar? <span className="text-gray-600 font-normal">Marque uma ou mais listas.</span>
              </label>

              <div className="space-y-2 mb-4 overflow-y-auto min-h-0 flex-1 pr-1">

                <label className="flex items-center gap-3 px-3 py-2 rounded-xl border border-white/5 hover:border-violet-500/20 cursor-pointer transition-colors has-[:checked]:border-violet-500/40 has-[:checked]:bg-violet-500/5">
                  <input type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    className="accent-violet-500" />
                  <div>
                    <p className="text-sm text-white font-medium">Todas as clientes</p>
                    <p className="text-xs text-gray-600">{uniqueClients(columns.flatMap((c) => c.clients)).length} clientes (exceto blacklist)</p>
                  </div>
                </label>

                {namedCols.map((col) => (
                  <label key={col.id} className="flex items-center gap-3 px-3 py-2 rounded-xl border border-white/5 hover:border-violet-500/20 cursor-pointer transition-colors has-[:checked]:border-violet-500/40 has-[:checked]:bg-violet-500/5">
                    <input type="checkbox"
                      checked={exportTargets.includes(col.id)}
                      onChange={() => toggleTarget(col.id)}
                      className="accent-violet-500" />
                    <div className="flex items-center gap-2 flex-1">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: col.color }} />
                      <div>
                        <p className="text-sm text-white font-medium">{col.name}</p>
                        <p className="text-xs text-gray-600">{col.clients.length} clientes</p>
                      </div>
                    </div>
                  </label>
                ))}

                {untaggedCol && untaggedCol.clients.length > 0 && (
                  <label className="flex items-center gap-3 px-3 py-2 rounded-xl border border-white/5 hover:border-violet-500/20 cursor-pointer transition-colors has-[:checked]:border-violet-500/40 has-[:checked]:bg-violet-500/5">
                    <input type="checkbox"
                      checked={exportTargets.includes(untaggedCol.id)}
                      onChange={() => toggleTarget(untaggedCol.id)}
                      className="accent-violet-500" />
                    <div>
                      <p className="text-sm text-white font-medium">Sem etiqueta</p>
                      <p className="text-xs text-gray-600">{untaggedCol?.clients.length ?? 0} clientes</p>
                    </div>
                  </label>
                )}
              </div>

              <label className="flex-shrink-0 flex items-start gap-3 p-3 mb-4 rounded-xl border border-white/5 hover:border-green-500/20 cursor-pointer transition-colors has-[:checked]:border-green-500/40 has-[:checked]:bg-green-500/5">
                <input
                  type="checkbox"
                  checked={exportWithValue}
                  onChange={(e) => setExportWithValue(e.target.checked)}
                  className="accent-green-500 mt-0.5"
                />
                <div>
                  <p className="text-sm text-white font-medium">Incluir valor gasto (coluna value)</p>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Para criar público semelhante baseado em valor. Vai o total que cada cliente já pagou, e só entra quem já pagou algo. Ao subir na Meta, marque que a lista tem valor do cliente.
                  </p>
                </div>
              </label>

              <div className="flex items-center justify-between flex-shrink-0">
                <span className="text-xs text-gray-600">{previewCount} contatos no arquivo</span>
                <div className="flex gap-2">
                  <button onClick={() => setExportOpen(false)}
                    className="text-xs px-4 py-2 rounded-xl text-gray-500 hover:text-gray-300 transition-colors">
                    Cancelar
                  </button>
                  <button
                    onClick={doExport}
                    disabled={previewCount === 0}
                    className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 disabled:opacity-40 text-white transition-colors"
                  >
                    <Download size={12} />
                    Baixar CSV
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
