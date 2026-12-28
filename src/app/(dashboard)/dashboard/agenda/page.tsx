"use client"

import { encaixar } from "@/lib/agenda-encaixe"
import { salvarHorario } from "@/lib/salvar-horario"
import { activeServicesAZ } from "@/lib/service-order"
import { useState, useEffect, useCallback, useRef } from "react"
import { ChevronLeft, ChevronRight, Plus, X, Clock, Package, Link, Pencil, CheckCircle, FileText, Lock, Coffee, Trash2, Copy, GripVertical } from "lucide-react"
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, useSensor, useSensors, useDraggable, useDroppable, pointerWithin, rectIntersection,
  type DragEndEvent, type DragMoveEvent, type DragStartEvent, type CollisionDetection,
} from "@dnd-kit/core"
import { BackButton } from "@/components/back-button"
import { VozAgendamento } from "@/components/voz-agendamento"
import { JornadaModal } from "@/components/jornada-modal"
import { FORMATO_PDF } from "@/lib/loyalty"

// dia no relógio de Brasília (AAAA-MM-DD)
const diaBR = (d: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(d))
import type { FalaAgendamento } from "@/lib/voz-agendamento"
import { formatCurrency } from "@/lib/utils"
import { summarizeDay } from "@/lib/worked-hours"
import { formatHours } from "@/lib/comparativo"
import { usePlanFetch } from "@/components/upgrade-provider"
import { ClientSearchSelect } from "@/components/client-search-select"
import { AppointmentDuration } from "@/components/appointment-duration"
import { durationLabel, endHourFor, formDuration, MAX_DURATION_MIN } from "@/lib/appointment-duration"
import { depoisDoAlmoco, sugestaoNoDia, turnosDoDia, type HorarioDoDia } from "@/lib/proximo-horario"

type Client = { id: string; name: string; phone: string; tag: string | null }
type Service = { id: string; name: string; price: number; duration: number }
type Appointment = {
  id: string
  title: string
  startTime: string
  endTime: string
  status: "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED"
  notes: string | null
  motivo: string | null
  meetingLink: string | null
  amountPaid: number | null
  paymentStatus: string | null
  deliveryFormat: string | null
  cancellationReason: string | null
  client: Client & { tag: string | null }
  service: Service | null
  extraServiceIds?: string[]
}

type Block = {
  id: string
  kind: "INTERVALO" | "TRANCADO"
  startTime: string
  endTime: string
  note: string | null
  appointmentId?: string | null // pausa que o banco criou com o atendimento: anda e some com ele
}

type FormMode = "agendamento" | "intervalo" | "trancar"

// Formato de entrega: fica só no agendamento (não é etiqueta da cliente)
const DELIVERY_FORMATS = ["Foto e áudio", "Vídeo gravado", FORMATO_PDF]
const DELIVERY_ACTIVE = "bg-purple-100 text-purple-700 border-purple-400 dark:bg-[rgba(170,85,249,0.2)] dark:text-[#c084fc] dark:border-[rgba(170,85,249,0.5)]"

const BLOCK_INPUT = "w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600"

// Valor digitado: aceita "29,90", "29.90", "1.234,50"
const lerValor = (s: string) => {
  const t = s.trim()
  if (!t) return 0
  const n = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t)
  return Number.isFinite(n) ? n : 0
}
const formatValor = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","))

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m }
const fmtMin = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`
/** Monta o "Das/Até" a partir do minuto de início e da duração, sem passar da meia-noite. */
const faixa = (startMin: number, duracao: number) => {
  const s = Math.min(Math.max(startMin, 0), 23 * 60 + 58)
  const e = Math.min(s + Math.max(duracao, 1), 23 * 60 + 59)
  return { startHour: fmtMin(s), endHour: fmtMin(e) }
}
const dayRange = (d: Date) => {
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  return [s, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)] as const
}
/**
 * Jornada de trabalho do dia selecionado (regra em src/lib/worked-hours.ts).
 * Em destaque: do início do 1º atendimento ao fim do último, contando as pausas.
 * Embaixo: o descanso (pausa de mais de 1h) com o horário e a jornada sem ele.
 * Atualiza sozinho a cada minuto (pra "até agora" não ficar parado).
 */
function WorkedHoursLine({ apts }: { apts: Appointment[] }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])
  const w = summarizeDay(apts, now)
  if (!w) return null
  const fmt = (ms: number) => formatHours(ms / 3600_000)
  const at = (ms: number) => hhmm(new Date(ms))
  const label =
    w.phase === "planned" ? "Jornada prevista:" : w.phase === "running" ? "Jornada até agora:" : "Jornada de trabalho:"
  const rests = w.rests.map((r) => `${at(r.start)} às ${at(r.end)} (${fmt(r.end - r.start)})`)
  return (
    <div className="mt-2 text-right">
      <p className="text-sm text-gray-700 dark:text-gray-200">
        <Clock size={14} className="inline-block align-[-2px] mr-1 text-purple-500 dark:text-[#aa55f9]" />
        {label}{" "}
        <span className="text-lg font-bold text-purple-600 dark:text-[#aa55f9]">{fmt(w.phase === "running" ? w.daySoFarMs : w.dayMs)}</span>
        {w.phase === "running" && <span className="text-xs text-gray-500 dark:text-gray-400"> (o dia todo: {fmt(w.dayMs)})</span>}
      </p>
      <p className="text-[11px] text-gray-400 dark:text-gray-500">
        das {at(w.first)} às {at(w.last)}, contando as pausas
      </p>
      {rests.length > 0 && (
        <p className="text-[11px] text-gray-400 dark:text-gray-500">
          Sem o descanso das {rests.join(" e das ")}: {fmt(w.netMs)}
        </p>
      )}
    </div>
  )
}

/**
 * Arrastar intervalos e agendamentos (dnd-kit). Alvos:
 * - "day:AAAA-MM-DD": um dia do calendário (as colunas da semana). O item vai pra esse dia no mesmo horário.
 * - "item:<id>": um horário da lista do dia. Soltar na metade de cima põe o item antes dele; na de baixo, depois.
 * No celular o arrasto começa segurando o item um instante (assim a rolagem continua normal).
 */
function DraggableItem({ id, children }: { id: string; children: (p: { dragging: boolean; handle: React.HTMLAttributes<HTMLElement> }) => React.ReactNode }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id })
  return (
    <div ref={setNodeRef} className={isDragging ? "opacity-40" : ""}>
      {children({ dragging: isDragging, handle: { ...listeners, ...attributes } as React.HTMLAttributes<HTMLElement> })}
    </div>
  )
}

function DropSlot({ id, side, children }: { id: string; side: "before" | "after" | null; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id: `item:${id}` })
  return (
    <div ref={setNodeRef} className="relative">
      {side === "before" && <div className="absolute -top-1.5 left-0 right-0 h-1 rounded-full bg-[#ff02a6]" />}
      {children}
      {side === "after" && <div className="absolute -bottom-1.5 left-0 right-0 h-1 rounded-full bg-[#ff02a6]" />}
    </div>
  )
}

function DroppableDay({ ymd, className, onClick, children }: { ymd: string; className: string; onClick: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `day:${ymd}` })
  return (
    <button ref={setNodeRef} onClick={onClick} className={`${className} ${isOver ? "!bg-[rgba(255,2,166,0.12)] ring-2 ring-inset ring-[#ff02a6]" : ""}`}>
      {children}
    </button>
  )
}

// Prioriza o que está embaixo do dedo/mouse; se não tiver nada, o que encosta no cartão arrastado
const dropCollision: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  return hits.length > 0 ? hits : rectIntersection(args)
}

const brDay = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })
}

const statusConfig = {
  SCHEDULED:  { label: "Agendado",   color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-400", dot: "bg-yellow-400" },
  CONFIRMED:  { label: "Confirmado", color: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",         dot: "bg-blue-400" },
  COMPLETED:  { label: "Realizado",  color: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400",     dot: "bg-green-400" },
  NO_SHOW:    { label: "Faltou",     color: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400",             dot: "bg-red-400" },
  CANCELLED:  { label: "Cancelado",  color: "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400",            dot: "bg-gray-300" },
}

const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"]
const DAYS = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"]

// ── Data de nascimento: campo de texto dd/mm/aaaa que aceita COLAR ─────────
// O calendário do navegador (type="date") não aceita colar texto. Este campo
// aceita digitar e colar de qualquer mensagem: "15/03/1988", "15.03.88",
// "15-03-1988", "1988-03-15", "15031988", "15 de março de 1988".
// Guarda no formato do banco ("AAAA-MM-DD"), igual ao campo antigo.
const MESES_CURTOS: Record<string, number> = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 }

function montaIso(d: number, m: number, y: number): string | null {
  if (y < 100) y += y <= (new Date().getFullYear() % 100) ? 2000 : 1900
  const dt = new Date(y, m - 1, d)
  if (y < 1900 || dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

function lerNascimento(raw: string): string | null {
  const t = raw.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").trim()
  let m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return montaIso(+m[3], +m[2], +m[1])
  m = t.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4}|\d{2})(?!\d)/)
  if (m) return montaIso(+m[1], +m[2], +m[3])
  m = t.match(/(\d{1,2})\s*(?:de\s+)?([a-z]{3})[a-z]*\.?\s*(?:de\s+)?(\d{4}|\d{2})(?!\d)/)
  if (m && MESES_CURTOS[m[2]]) return montaIso(+m[1], MESES_CURTOS[m[2]], +m[3])
  m = t.match(/^(\d{2})(\d{2})(\d{4})$/)
  if (m) return montaIso(+m[1], +m[2], +m[3])
  return null
}

const isoParaBr = (iso: string) => { const [y, m, d] = iso.split("-"); return y && m && d ? `${d}/${m}/${y}` : "" }

function mascaraData(txt: string) {
  const d = txt.replace(/\D/g, "").slice(0, 8)
  if (d.length <= 2) return d
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
}

function CampoNascimento({ value, onChange, className }: { value: string; onChange: (iso: string) => void; className: string }) {
  const [texto, setTexto] = useState(value ? isoParaBr(value) : "")

  // Formulário limpo/preenchido por fora: o texto acompanha
  const [valorAnterior, setValorAnterior] = useState(value)
  if (value !== valorAnterior) {
    setValorAnterior(value)
    const atualIso = lerNascimento(texto)
    if (!value) { if (atualIso) setTexto("") }
    else if (atualIso !== value) setTexto(isoParaBr(value))
  }

  const completo = texto.replace(/\D/g, "").length === 8
  const invalido = completo && !lerNascimento(texto)

  return (
    <>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        value={texto}
        onChange={(e) => {
          const novo = mascaraData(e.target.value)
          setTexto(novo)
          // Só guarda a data quando está completa e válida; incompleta = sem data
          onChange((novo.length === 10 && lerNascimento(novo)) || "")
        }}
        onPaste={(e) => {
          const iso = lerNascimento(e.clipboardData.getData("text"))
          if (!iso) return
          e.preventDefault()
          setTexto(isoParaBr(iso))
          onChange(iso)
        }}
        className={className}
      />
      {invalido && <p className="mt-1 text-xs text-red-500">Data inválida</p>}
    </>
  )
}

export default function AgendaPage() {
  const today = new Date()
  const [currentDate, setCurrentDate] = useState(today)
  const [selectedDay, setSelectedDay] = useState<Date | null>(today)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Appointment | null>(null)
  const [saving, setSaving] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [cancellationReason, setCancellationReason] = useState("")
  const [showCancel, setShowCancel] = useState(false)
  const [stampInfo, setStampInfo] = useState<{ id: string; text: string } | null>(null)
  const [jornada, setJornada] = useState<string | null>(null) // dia do pop-up "Jornada concluída"
  const [somaAberta, setSomaAberta] = useState(false) // botão "+" do valor
  const [somaTxt, setSomaTxt] = useState("")
  const [showNewClient, setShowNewClient] = useState(false)
  const [showPerson2, setShowPerson2] = useState(false)
  const [newClient, setNewClient] = useState({ name: "", phone: "", email: "", birthDate: "", person2Name: "", person2BirthDate: "", tag: "" })
  const [savingClient, setSavingClient] = useState(false)
  const [newClientError, setNewClientError] = useState<string | null>(null)
  const [clientTag, setClientTag] = useState<string>("")
  // Etiquetas = listas do Kanban (fonte única). Sem a lista interna de blacklist.
  const [labels, setLabels] = useState<{ id: string; name: string; color: string }[]>([])
  useEffect(() => {
    fetch("/api/etiquetas")
      .then((r) => (r.ok ? r.json() : []))
      .then((d: { id: string; name: string; color: string }[]) => setLabels(d.filter((l) => l.name !== "__blacklist__")))
  }, [])
  const [savingTag, setSavingTag] = useState(false)
  const [paymentStatusInput, setPaymentStatusInput] = useState<string>("")
  const [savingPayment, setSavingPayment] = useState(false)
  const [showCustomPayment, setShowCustomPayment] = useState(false)
  const [clientLabels, setClientLabels] = useState<{ id: string; name: string; color: string }[]>([])
  const planFetch = usePlanFetch()

  const PAYMENT_PRESETS = ["Pago", "Pendente", "A combinar"]
  const paymentStatusConfig: Record<string, string> = {
    "Pago":        "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400",
    "Pendente":    "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    "A combinar":  "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-gray-400",
  }

  const TAG_COLORS: Record<string, string> = {
    "Compradora":  "bg-green-100 text-green-700 border-green-400 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/50",
    "Paga-pouco":  "bg-pink-100 text-pink-700 border-pink-400 dark:bg-pink-500/20 dark:text-pink-400 dark:border-pink-500/50",
    "Cliente R$5": "bg-red-100 text-red-700 border-red-400 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/50",
  }

  const [form, setForm] = useState({
    clientId: "",
    serviceId: "",
    title: "",
    date: "",
    startHour: "09:00",
    endHour: "10:00",
    diaPedido: "", // dia que ela abriu, enquanto o horário for o sugerido; vazio = hora escolhida por ela
    saiuDoAlmoco: "", // início para onde foi o atendimento que pegava o almoço
    diaFixo: false, // ela mesma escolheu a data: não troca o dia sozinho
    motivo: "",
    perguntas: "",
    person2Name: "",
    person2BirthDate: "",
    notes: "",
    meetingLink: "",
    amountPaid: "",
    paymentStatus: "",
    deliveryFormat: "",
    extras: [] as string[], // serviços incluídos junto
  })
  const [showPerson2Apt, setShowPerson2Apt] = useState(false)

  // Intervalos e dias trancados
  const [blocks, setBlocks] = useState<Block[]>([])
  const [formMode, setFormMode] = useState<FormMode>("agendamento")
  const [blockForm, setBlockForm] = useState({ date: "", startHour: "12:00", endHour: "13:00", note: "", days: [] as string[], extraDay: "" })
  const [blockError, setBlockError] = useState<string | null>(null)
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null)
  const perguntasLoadedFor = useRef<string | null>(null)

  const fetchAppointments = useCallback(async () => {
    const m = currentDate.getMonth() + 1
    const y = currentDate.getFullYear()
    const from = new Date(y, m - 1, 1).toISOString()
    const to = new Date(y, m, 1).toISOString()
    const [res, resBlocks] = await Promise.all([
      fetch(`/api/agendamentos?month=${m}&year=${y}`),
      fetch(`/api/bloqueios?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
    ])
    const data = await res.json()
    setAppointments(data)
    const b = await resBlocks.json().catch(() => [])
    setBlocks(Array.isArray(b) ? b : [])
  }, [currentDate])

  function blocksForDay(d: Date) {
    const [s, e] = dayRange(d)
    return blocks.filter((b) => new Date(b.startTime) < e && new Date(b.endTime) > s)
  }

  useEffect(() => { fetchAppointments() }, [fetchAppointments])

  // Expediente (com almoço) para sugerir só horário em que o atendimento cabe. null = ainda não carregou ou não configurou
  const [expediente, setExpediente] = useState<{
    semana: (HorarioDoDia & { dayOfWeek: number; active: boolean })[]
    especiais: (HorarioDoDia & { date: string; pausaMin: number | null })[]
  } | null>(null)
  useEffect(() => {
    Promise.all(["disponibilidade", "dias-especiais"].map((x) => fetch(`/api/configuracoes/${x}`).then((r) => r.json())))
      .then(([semana, especiais]) => {
        if (Array.isArray(semana) && semana.some((d) => d.active)) setExpediente({ semana, especiais: Array.isArray(especiais) ? especiais : [] })
      })
      .catch(() => {})
  }, [])

  // Vindo da ficha da cliente (?apt=id&d=AAAA-MM-DD): abre o mês/dia e a edição do agendamento
  const aptToOpen = useRef<string | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const apt = q.get("apt"), d = q.get("d")
    if (!apt) return
    aptToOpen.current = apt
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
      const [y, m, dd] = d.split("-").map(Number)
      const day = new Date(y, m - 1, dd)
      setCurrentDate(day)
      setSelectedDay(day)
    }
    window.history.replaceState(null, "", window.location.pathname)
  }, [])
  useEffect(() => {
    if (!aptToOpen.current) return
    const found = appointments.find((a) => a.id === aptToOpen.current)
    if (found) { aptToOpen.current = null; setSelected(found); openEdit(found) }
  }, [appointments])

  useEffect(() => {
    fetch("/api/clientes").then((r) => r.json()).then(setClients)
    fetch("/api/servicos").then((r) => r.json()).then((d) => setServices(
      Array.isArray(d) ? activeServicesAZ(d as (Service & { active: boolean })[]) : []
    ))
  }, [])

  useEffect(() => {
    if (!selected) { setClientLabels([]); return }
    fetch(`/api/clientes/${selected.client.id}/etiquetas`)
      .then((r) => r.json())
      .then((d) => setClientLabels(Array.isArray(d) ? d.filter((l: { name: string }) => l.name !== "__blacklist__") : []))
      .catch(() => setClientLabels([]))
  }, [selected?.client.id])

  // Calendário
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const days: (Date | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]

  function aptsForDay(d: Date) {
    return appointments.filter((a) => {
      const ad = new Date(a.startTime)
      return ad.getDate() === d.getDate() && ad.getMonth() === d.getMonth() && ad.getFullYear() === d.getFullYear()
    })
  }

  function aptsForSelected() {
    if (!selectedDay) return []
    return aptsForDay(selectedDay)
  }

  function prevMonth() { setCurrentDate(new Date(year, month - 1, 1)) }
  function nextMonth() { setCurrentDate(new Date(year, month + 1, 1)) }

  function toLocalDateStr(d: Date) {
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, "0")
    const dd = String(d.getDate()).padStart(2, "0")
    return `${yyyy}-${mm}-${dd}`
  }

  /**
   * Início sugerido (em minutos do dia) pra um agendamento ou intervalo novo no dia `ymd`:
   * - 1 minuto depois do fim do último agendamento ou intervalo do dia (o que terminar mais tarde);
   * - se o dia é hoje e esse horário já passou (ou o dia está vazio), vale a hora do relógio;
   * - dia vazio que não é hoje: null (fica o horário padrão).
   */
  function inicioSugerido(ymd: string): number | null {
    if (!ymd) return null
    const [y, m, dd] = ymd.split("-").map(Number)
    const d = new Date(y, m - 1, dd)
    const [dayStart, dayEnd] = dayRange(d)
    const ends = [
      ...aptsForDay(d).filter((a) => a.status !== "CANCELLED").map((a) => new Date(a.endTime)),
      ...blocksForDay(d).filter((b) => b.kind === "INTERVALO").map((b) => new Date(b.endTime)),
    ].filter((t) => t > dayStart && t < dayEnd)
    const ultimo = ends.length > 0 ? new Date(Math.max(...ends.map((t) => t.getTime()))) : null
    const depoisDoUltimo = ultimo ? ultimo.getHours() * 60 + ultimo.getMinutes() + 1 : null
    const agora = new Date()
    if (d.toDateString() === agora.toDateString()) {
      return Math.max(depoisDoUltimo ?? 0, agora.getHours() * 60 + agora.getMinutes())
    }
    return depoisDoUltimo
  }

  /** Turnos e o que já ocupa o dia; null quando não dá para saber (dia que já passou, mês não carregado, sem expediente). */
  function mapaDoDia(ymd: string) {
    const [y, m, dd] = ymd.split("-").map(Number)
    const d = new Date(y, m - 1, dd)
    const agora = new Date()
    const hoje = toLocalDateStr(agora)
    if (!expediente || ymd < hoje || y !== currentDate.getFullYear() || m - 1 !== currentDate.getMonth()) return null
    const especial = expediente.especiais.find((x) => x.date === ymd)
    const turnos = turnosDoDia(especial ?? expediente.semana.find((x) => x.active && x.dayOfWeek === d.getDay()))
    const pausa = especial?.pausaMin ?? 15
    const [dayStart] = dayRange(d)
    const minuto = (iso: string) => Math.min(Math.max(Math.floor((new Date(iso).getTime() - dayStart.getTime()) / 60_000), 0), 24 * 60)
    // Atendimento e intervalo: a próxima começa 1 minuto depois. Trancado: já no fim dele.
    const horarios = [
      ...aptsForDay(d).filter((a) => a.status !== "CANCELLED").map((a) => ({ ini: minuto(a.startTime) - pausa, fim: minuto(a.endTime) + 1 })),
      ...blocksForDay(d).filter((b) => b.kind === "INTERVALO").map((b) => ({ ini: minuto(b.startTime), fim: minuto(b.endTime) + 1 })),
    ]
    const trancados = blocksForDay(d).filter((b) => b.kind === "TRANCADO").map((b) => ({ ini: minuto(b.startTime), fim: minuto(b.endTime) }))
    const ultimo = horarios.length > 0 ? Math.max(...horarios.map((h) => h.fim)) : null
    return { turnos, ocupados: [...horarios, ...trancados], ultimo, agora: ymd === hoje ? agora.getHours() * 60 + agora.getMinutes() : 0 }
  }

  /** Horário em que o atendimento cabe no dia (minutos), null se não cabe mais nada, undefined quando não dá para saber. */
  function cabeNoDia(ymd: string, duracao: number): number | null | undefined {
    const d = mapaDoDia(ymd)
    return d ? sugestaoNoDia(d.turnos, d.ocupados, d.ultimo, d.agora, duracao) : undefined
  }

  /** Agendamento novo que pega o almoço vai para o próximo horário da tarde, sem perguntar. Fim do expediente não mexe. */
  function semAlmoco(f: typeof form): typeof form {
    const dur = formDuration(f.startHour, f.endHour)
    const d = editingId || !f.date || !f.startHour || dur <= 0 ? null : mapaDoDia(f.date)
    const ini = d ? depoisDoAlmoco(d.turnos, d.ocupados, toMin(f.startHour), dur, d.agora) : null
    return ini === null ? f : { ...f, ...faixa(ini, dur), saiuDoAlmoco: fmtMin(ini) }
  }

  /** Primeiro dia depois de `ymd` (no mês aberto) em que o atendimento cabe. */
  function proximoDiaLivre(ymd: string, duracao: number) {
    const [y, m, dd] = ymd.split("-").map(Number)
    for (let i = 1; i <= 31; i++) {
      const date = toLocalDateStr(new Date(y, m - 1, dd + i))
      const ini = cabeNoDia(date, duracao)
      if (ini === undefined) return null
      if (ini !== null) return { date, ...faixa(ini, duracao) }
    }
    return null
  }

  /** Data e horário para um agendamento novo. `pular`: se o dia não tem mais espaço, vai para o próximo que tem. */
  function sugerirHorario(ymd: string, duracao: number, pular: boolean) {
    const ini = ymd ? cabeNoDia(ymd, duracao) : undefined
    if (typeof ini === "number") return { date: ymd, ...faixa(ini, duracao) }
    const outro = ini === null && pular ? proximoDiaLivre(ymd, duracao) : null
    if (outro) return outro
    const antigo = inicioSugerido(ymd)
    return antigo === null ? null : { date: ymd, ...faixa(antigo, duracao) }
  }

  /** Muda a duração. Se o horário ainda é o sugerido, procura de novo onde ela cabe; se ela digitou a hora, só o fim anda. */
  function comDuracao(f: typeof form, duracao: number): typeof form {
    const s = !editingId && f.diaPedido ? sugerirHorario(f.diaPedido, duracao, !f.diaFixo) : null
    return semAlmoco(s ? { ...f, ...s } : { ...f, endHour: endHourFor(f.startHour, duracao) })
  }

  function sugestaoIntervalo(ymd: string, duracao = 15) {
    const ini = inicioSugerido(ymd)
    return ini === null ? null : faixa(ini, duracao)
  }

  function openNew(day?: Date, mode: FormMode = "agendamento") {
    const d = day ?? selectedDay ?? today
    const dateStr = toLocalDateStr(d)

    // Agendamento novo: depois do último horário do dia, no próximo em que o atendimento cabe
    const { date, startHour, endHour } = sugerirHorario(dateStr, 60, true) ?? { date: dateStr, startHour: "09:00", endHour: "10:00" }

    setForm({ clientId: "", serviceId: "", title: "", diaPedido: dateStr, saiuDoAlmoco: "", diaFixo: false, date, startHour, endHour, motivo: "", perguntas: "", person2Name: "", person2BirthDate: "", notes: "", meetingLink: "", amountPaid: "", paymentStatus: "", deliveryFormat: "", extras: [] })
    setEditingId(null)
    setSelected(null)
    setShowNewClient(false)
    setShowPerson2(false)
    setShowPerson2Apt(false)
    setNewClient({ name: "", phone: "", email: "", birthDate: "", person2Name: "", person2BirthDate: "", tag: "" })
    setNewClientError(null)
    setClientTag("")
    setVozEscolha(null)
    setFormMode(mode)
    setEditingBlockId(null)
    // Intervalo novo segue a mesma regra do agendamento. Calcula sempre, pra valer também
    // quando ela troca pra aba "Intervalo" dentro do formulário.
    const sugestao = sugestaoIntervalo(dateStr)
    setBlockForm({ date: dateStr, startHour: sugestao?.startHour ?? "12:00", endHour: sugestao?.endHour ?? "13:00", note: "", days: [dateStr], extraDay: "" })
    setBlockError(null)
    setShowForm(true)
  }

  // Dia sem espaço: diz para onde o agendamento novo foi, ou oferece o próximo livre se ela escolheu a data
  const avisoDia = (() => {
    if (!showForm || editingId || formMode !== "agendamento" || !form.diaPedido) return null
    const br = (ymd: string) => ymd.split("-").reverse().slice(0, 2).join("/")
    if (form.date !== form.diaPedido) return { texto: `Dia ${br(form.diaPedido)} não tem mais espaço. Coloquei no próximo horário livre: ${br(form.date)} às ${form.startHour}.`, usar: null }
    const dur = formDuration(form.startHour, form.endHour)
    if (dur <= 0 || cabeNoDia(form.date, dur) !== null) return null
    const p = proximoDiaLivre(form.date, dur)
    if (!p) return { texto: "Esse atendimento não cabe mais nesse dia.", usar: null }
    return { texto: `Esse atendimento não cabe mais nesse dia. O próximo horário livre é ${br(p.date)} às ${p.startHour}.`, usar: () => setForm((f) => ({ ...f, ...p, diaPedido: p.date })) }
  })()

  function openEditBlock(b: Block) {
    const s = new Date(b.startTime)
    setEditingId(null)
    setSelected(null)
    setFormMode("intervalo")
    setEditingBlockId(b.id)
    setBlockForm({ date: toLocalDateStr(s), startHour: hhmm(s), endHour: hhmm(new Date(b.endTime)), note: b.note ?? "", days: [], extraDay: "" })
    setBlockError(null)
    setShowForm(true)
  }

  // ---- Duplicar e arrastar intervalos ----
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  )
  const [dragBlockId, setDragBlockId] = useState<string | null>(null)
  const [dropHint, setDropHint] = useState<{ id: string; side: "before" | "after" } | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 4500)
    return () => clearTimeout(t)
  }, [aviso])

  const minOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes()
  const durMin = (b: { startTime: string; endTime: string }) => Math.max(1, Math.round((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 60000))
  const ymdToDate = (ymd: string) => { const [y, m, d] = ymd.split("-").map(Number); return new Date(y, m - 1, d) }

  /** O que já ocupa o horário s–e no dia (atendimentos não cancelados, outros intervalos, dia trancado). */
  function conflitos(ymd: string, s: Date, e: Date, ignoreId: string): string[] {
    const d = ymdToDate(ymd)
    const out: string[] = []
    for (const x of blocksForDay(d)) {
      if (x.id === ignoreId || x.appointmentId === ignoreId) continue
      if (x.kind === "TRANCADO") out.push("de um dia trancado")
      else if (new Date(x.startTime) < e && new Date(x.endTime) > s) out.push(`do intervalo das ${hhmm(new Date(x.startTime))} às ${hhmm(new Date(x.endTime))}`)
    }
    for (const a of aptsForDay(d)) {
      if (a.id === ignoreId || a.status === "CANCELLED") continue
      if (new Date(a.startTime) < e && new Date(a.endTime) > s) out.push(`do atendimento de ${a.client.name} (${hhmm(new Date(a.startTime))} às ${hhmm(new Date(a.endTime))})`)
    }
    return out
  }

  /** Monta início/fim no dia `ymd` a partir do minuto de início; null se passaria da meia-noite. */
  function periodo(ymd: string, startMin: number, dur: number) {
    if (startMin < 0 || startMin + dur > 23 * 60 + 59) return null
    const s = new Date(`${ymd}T${fmtMin(startMin)}:00`)
    return { s, e: new Date(s.getTime() + dur * 60000) }
  }

  /** Cópia na hora, logo abaixo: começa 1 minuto depois do fim do original, com a mesma duração e observação. */
  async function duplicateBlock(b: Block) {
    const ymd = toLocalDateStr(new Date(b.startTime))
    const p = periodo(ymd, minOfDay(new Date(b.endTime)) + 1, durMin(b))
    if (!p) return setAviso("A cópia não cabe depois deste intervalo: passaria da meia-noite.")
    const c = conflitos(ymd, p.s, p.e, b.id)
    if (c.length && !confirm(`A cópia (das ${hhmm(p.s)} às ${hhmm(p.e)}) fica por cima ${c.join(", ")}. Duplicar mesmo assim?`)) return
    try {
      const res = await fetch("/api/bloqueios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "INTERVALO", note: b.note, periods: [{ startTime: p.s.toISOString(), endTime: p.e.toISOString() }] }),
      })
      if (!res.ok) throw new Error()
      await fetchAppointments()
      setAviso(`Intervalo duplicado: das ${hhmm(p.s)} às ${hhmm(p.e)}. Arraste para mudar o horário.`)
    } catch {
      setAviso("Não deu para duplicar. Tente de novo.")
    }
  }

  /** Muda o intervalo de dia/horário (a duração continua) e salva sozinho. */
  async function moveBlock(b: Block, ymd: string, startMin: number) {
    const p = periodo(ymd, startMin, durMin(b))
    if (!p) return setAviso("Não cabe aí: o intervalo passaria da meia-noite.")
    if (p.s.getTime() === new Date(b.startTime).getTime()) return
    const c = conflitos(ymd, p.s, p.e, b.id)
    if (c.length && !confirm(`Das ${hhmm(p.s)} às ${hhmm(p.e)} fica por cima ${c.join(", ")}. Mover mesmo assim?`)) return
    const antes = blocks
    setBlocks((bs) => bs.map((x) => (x.id === b.id ? { ...x, startTime: p.s.toISOString(), endTime: p.e.toISOString(), appointmentId: null } : x)))
    try {
      const res = await fetch(`/api/bloqueios/${b.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startTime: p.s.toISOString(), endTime: p.e.toISOString(), note: b.note }),
      })
      if (!res.ok) throw new Error()
      setAviso(`Intervalo movido: ${brDay(ymd)}, das ${hhmm(p.s)} às ${hhmm(p.e)}.`)
    } catch {
      setBlocks(antes)
      setAviso("Não deu para salvar o novo horário. Tente de novo.")
    }
  }

  /** Muda o agendamento de dia/horário (a duração continua) e salva sozinho. */
  async function moveApt(a: Appointment, ymd: string, startMin: number) {
    const p = periodo(ymd, startMin, durMin(a))
    if (!p) return setAviso("Não cabe aí: o atendimento passaria da meia-noite.")
    if (p.s.getTime() === new Date(a.startTime).getTime()) return
    const c = conflitos(ymd, p.s, p.e, a.id)
    const quando = `${brDay(ymd)}, das ${hhmm(p.s)} às ${hhmm(p.e)}`
    if (c.length) {
      if (!confirm(`${quando} fica por cima ${c.join(", ")}. Mover ${a.client.name} mesmo assim?`)) return
    } else if (a.status === "COMPLETED" && !confirm(`Esse atendimento já foi realizado. Mover ${a.client.name} para ${quando}?`)) return
    const antes = { startTime: a.startTime, endTime: a.endTime }
    const aplicar = (t: { startTime: string; endTime: string }) => {
      setAppointments((as) => as.map((x) => (x.id === a.id ? { ...x, ...t } : x)))
      setSelected((prev) => (prev && prev.id === a.id ? { ...prev, ...t } : prev))
    }
    const novo = { startTime: p.s.toISOString(), endTime: p.e.toISOString() }
    aplicar(novo)
    try {
      const res = await salvarHorario(`/api/agendamentos/${a.id}`, "PATCH", novo)
      if (!res) return aplicar(antes)
      if (!res.ok) throw new Error()
      // Se ela está com esse agendamento aberto para editar, o formulário acompanha
      if (editingId === a.id) setForm((f) => ({ ...f, date: ymd, startHour: hhmm(p.s), endHour: hhmm(p.e) }))
      setAviso(`${a.client.name}: ${quando}.`)
      await fetchAppointments() // a pausa dele andou junto
    } catch {
      aplicar(antes)
      setAviso("Não deu para salvar o novo horário. Tente de novo.")
    }
  }

  /**
   * Soltou perto de um horário da lista: calcula o horário novo do item e empurra os que ficam
   * embaixo dele só o necessário para ninguém ficar por cima de ninguém.
   */
  function planejar(itemId: string, targetId: string, side: "before" | "after") {
    const item = blocks.find((x) => x.id === itemId) ?? appointments.find((x) => x.id === itemId)
    // Soltou na pausa de um atendimento: entra depois dela, que não se separa dele
    const dono = blocks.find((x) => x.id === targetId)?.appointmentId
    if (dono) { targetId = dono; side = "after" }
    const t = blocks.find((x) => x.id === targetId) ?? appointments.find((x) => x.id === targetId)
    if (!item || !t) return null
    // O atendimento conta com a pausa dele, que o banco move junto
    const comPausa = (x: { id: string; startTime: string; endTime: string }) => {
      const p = blocks.find((b) => b.appointmentId === x.id && b.id !== itemId)
      return p && p.endTime > x.endTime ? durMin({ startTime: x.startTime, endTime: p.endTime }) : durMin(x)
    }
    const ymd = toLocalDateStr(new Date(t.startTime))
    if (dono === itemId) return { ymd, mudancas: [] }
    const dia = ymdToDate(ymd)
    const lista = [
      ...blocksForDay(dia).filter((b) => b.kind === "INTERVALO" && (!b.appointmentId || b.id === itemId)),
      ...aptsForDay(dia).filter((a) => a.status !== "CANCELLED" || a.id === targetId),
    ].map((x) => ({ id: x.id, ini: minOfDay(new Date(x.startTime)), dur: comPausa(x), real: durMin(x) }))
    const r = encaixar(lista, { id: itemId, dur: comPausa(item) }, targetId, side)
    return r && { ymd, mudancas: r.map((m) => ({ ...m, dur: m.id === itemId ? durMin(item) : lista.find((x) => x.id === m.id)!.real })) }
  }

  async function reorganizar(itemId: string, targetId: string, side: "before" | "after") {
    const plano = planejar(itemId, targetId, side)
    if (!plano) return setAviso("Não cabe aí: passaria da meia-noite.")
    const mud = plano.mudancas.flatMap((m) => {
      const bloco = blocks.find((x) => x.id === m.id)
      const apt = bloco ? undefined : appointments.find((x) => x.id === m.id)
      const p = periodo(plano.ymd, m.ini, m.dur)
      const orig = bloco ?? apt
      if (!p || !orig || new Date(orig.startTime).getTime() === p.s.getTime()) return []
      return [{ id: m.id, bloco, apt, p, nome: apt ? apt.client.name : "Intervalo", antes: hhmm(new Date(orig.startTime)) }]
    })
    if (mud.length === 0) return
    const outros = mud.filter((m) => m.id !== itemId)
    const feitos = mud.some((m) => m.apt?.status === "COMPLETED")
    if (outros.length || feitos) {
      const linhas = mud.map((m) => `${m.nome}: ${m.antes} → ${hhmm(m.p.s)}${m.apt?.status === "COMPLETED" ? " (já realizado)" : ""}`)
      if (!confirm(`Os horários vão ficar assim:\n\n${linhas.join("\n")}\n\nConfirma?`)) return
    }
    const novo = new Map(mud.map((m) => [m.id, { startTime: m.p.s.toISOString(), endTime: m.p.e.toISOString() }]))
    setBlocks((bs) => bs.map((x) => (novo.has(x.id) ? { ...x, ...novo.get(x.id)! } : x)))
    setAppointments((as) => as.map((x) => (novo.has(x.id) ? { ...x, ...novo.get(x.id)! } : x)))
    setSelected((prev) => (prev && novo.has(prev.id) ? { ...prev, ...novo.get(prev.id)! } : prev))
    try {
      // Um por vez: dois atendimentos da mesma cliente mexem na mesma ficha
      for (const m of mud) {
        const res = m.bloco
          ? await salvarHorario(`/api/bloqueios/${m.id}`, "PUT", { ...novo.get(m.id)!, note: m.bloco.note })
          : await salvarHorario(`/api/agendamentos/${m.id}`, "PATCH", novo.get(m.id)!)
        if (!res) {
          await fetchAppointments()
          return setAviso(`${m.nome} ficou no horário de antes, porque passaria do seu expediente. Confira a lista.`)
        }
        if (!res.ok) throw new Error()
      }
      const ed = mud.find((m) => m.apt && m.id === editingId)
      if (ed) setForm((f) => ({ ...f, date: plano.ymd, startHour: hhmm(ed.p.s), endHour: hhmm(ed.p.e) }))
      const eu = mud.find((m) => m.id === itemId) ?? mud[0]
      setAviso(`${eu.nome}: ${brDay(plano.ymd)}, das ${hhmm(eu.p.s)} às ${hhmm(eu.p.e)}.${outros.length ? " Os outros horários foram ajustados." : ""}`)
      await fetchAppointments() // as pausas andaram junto
    } catch {
      await fetchAppointments()
      setAviso("Não deu para salvar todos os horários. Confira a lista e tente de novo.")
    }
  }

  function dropSide(e: DragMoveEvent | DragEndEvent): "before" | "after" | null {
    const r = e.active.rect.current.translated
    if (!e.over || !String(e.over.id).startsWith("item:") || !r) return null
    return r.top + r.height / 2 < e.over.rect.top + e.over.rect.height / 2 ? "before" : "after"
  }

  function handleDragStart(e: DragStartEvent) {
    setDragBlockId(String(e.active.id).replace(/^(block|apt):/, ""))
  }

  function handleDragMove(e: DragMoveEvent) {
    const side = dropSide(e)
    const id = e.over ? String(e.over.id).replace(/^item:/, "") : ""
    setDropHint((h) => {
      if (!side || id === dragBlockId) return h ? null : h
      return h?.id === id && h.side === side ? h : { id, side }
    })
  }

  function handleDragEnd(e: DragEndEvent) {
    const side = dropSide(e)
    setDragBlockId(null)
    setDropHint(null)
    const b = blocks.find((x) => `block:${x.id}` === String(e.active.id))
    const a = b ? undefined : appointments.find((x) => `apt:${x.id}` === String(e.active.id))
    const item = b ?? a
    if (!item || !e.over) return
    const mover = (ymd: string, min: number) => (b ? moveBlock(b, ymd, min) : a && moveApt(a, ymd, min))
    const overId = String(e.over.id)
    if (overId.startsWith("day:")) {
      const ymd = overId.slice(4)
      setSelectedDay(ymdToDate(ymd))
      mover(ymd, minOfDay(new Date(item.startTime)))
      return
    }
    const targetId = overId.replace(/^item:/, "")
    if (targetId === item.id) return
    if (side) reorganizar(item.id, targetId, side)
  }

  /** Muda o "Das" mantendo a duração do intervalo (o "Até" anda junto). */
  function changeBlockStart(value: string) {
    setBlockForm((f) => {
      const dur = toMin(f.endHour) - toMin(f.startHour)
      if (!value || dur <= 0) return { ...f, startHour: value }
      const end = Math.min(toMin(value) + dur, 23 * 60 + 59)
      return { ...f, startHour: value, endHour: fmtMin(end) }
    })
  }

  /** Troca o dia do intervalo novo e refaz o início pra 1 minuto depois do último horário desse dia (a duração continua). */
  function changeBlockDate(value: string) {
    setBlockForm((f) => {
      if (editingBlockId) return { ...f, date: value }
      const dur = toMin(f.endHour) - toMin(f.startHour)
      const s = sugestaoIntervalo(value, dur > 0 ? dur : 15)
      return s ? { ...f, date: value, ...s } : { ...f, date: value }
    })
  }

  async function handleSaveBlock(e: React.FormEvent) {
    e.preventDefault()
    setBlockError(null)
    let periods: { startTime: string; endTime: string }[]
    if (formMode === "intervalo") {
      if (!blockForm.date) return setBlockError("Escolha o dia.")
      const s = new Date(`${blockForm.date}T${blockForm.startHour}:00`)
      const en = new Date(`${blockForm.date}T${blockForm.endHour}:00`)
      if (en <= s) return setBlockError("O horário final precisa ser depois do inicial.")
      periods = [{ startTime: s.toISOString(), endTime: en.toISOString() }]
    } else {
      if (blockForm.days.length === 0) return setBlockError("Escolha pelo menos um dia.")
      periods = blockForm.days.map((ymd) => {
        const [y, m, d] = ymd.split("-").map(Number)
        return { startTime: new Date(y, m - 1, d).toISOString(), endTime: new Date(y, m - 1, d + 1).toISOString() }
      })
    }
    setSaving(true)
    try {
      const res = editingBlockId
        ? await fetch(`/api/bloqueios/${editingBlockId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...periods[0], note: blockForm.note || null }),
          })
        : await fetch("/api/bloqueios", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind: formMode === "intervalo" ? "INTERVALO" : "TRANCADO", note: blockForm.note || null, periods }),
          })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setBlockError(err.error ?? "Não deu para salvar. Tente de novo.")
        return
      }
      setShowForm(false)
      setEditingBlockId(null)
      await fetchAppointments()
    } catch {
      setBlockError("Erro de conexão. Verifique sua internet e tente novamente.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteBlock(b: Block) {
    const msg = b.kind === "TRANCADO" ? "Destrancar este dia?" : "Remover este intervalo?"
    if (!confirm(msg)) return
    await fetch(`/api/bloqueios/${b.id}`, { method: "DELETE" })
    setBlocks((prev) => prev.filter((x) => x.id !== b.id))
  }

  function openEdit(apt: Appointment) {
    const start = new Date(apt.startTime)
    const end = new Date(apt.endTime)
    const dateStr = toLocalDateStr(start)
    const startHour = `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`
    const endHour = `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`
    setForm({
      clientId: apt.client.id,
      serviceId: apt.service?.id ?? "",
      title: apt.title,
      date: dateStr,
      startHour,
      endHour,
      diaPedido: "",
      saiuDoAlmoco: "",
      diaFixo: false,
      motivo: apt.motivo ?? "",
      perguntas: "",
      person2Name: "",
      person2BirthDate: "",
      notes: apt.notes ?? "",
      meetingLink: apt.meetingLink ?? "",
      amountPaid: apt.amountPaid != null ? String(apt.amountPaid) : "",
      paymentStatus: "",
      deliveryFormat: apt.deliveryFormat ?? "",
      extras: apt.extraServiceIds ?? [],
    })
    setEditingId(apt.id)
    // Perguntas ficam na ficha: busca as do dia deste agendamento
    perguntasLoadedFor.current = null
    fetch(`/api/agendamentos/${apt.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return
        perguntasLoadedFor.current = apt.id
        setForm((f) => ({ ...f, perguntas: f.perguntas || d.perguntas || "" }))
      })
      .catch(() => {})
    setShowNewClient(false)
    setShowPerson2(false)
    setShowPerson2Apt(false)
    setNewClient({ name: "", phone: "", email: "", birthDate: "", person2Name: "", person2BirthDate: "", tag: "" })
    setNewClientError(null)
    setClientTag(apt.client.tag ?? "")
    setFormMode("agendamento")
    setEditingBlockId(null)
    if (!apt.client.tag) {
      fetch(`/api/clientes/${apt.client.id}/etiquetas`)
        .then((r) => r.json())
        .then((labels) => {
          const first = Array.isArray(labels) ? labels.find((l: { name: string }) => l.name !== "__blacklist__") : null
          if (first) setClientTag(first.name)
        })
        .catch(() => {})
    }
    setShowForm(true)
  }

  async function onClientChange(clientId: string) {
    setForm((f) => ({ ...f, clientId }))
    const c = clients.find((x) => x.id === clientId)
    if (c?.tag) {
      setClientTag(c.tag)
    } else if (clientId) {
      try {
        const res = await fetch(`/api/clientes/${clientId}/etiquetas`)
        const labels = await res.json()
        const first = Array.isArray(labels) ? labels.find((l: { name: string }) => l.name !== "__blacklist__") : null
        setClientTag(first?.name ?? "")
      } catch {
        setClientTag("")
      }
    } else {
      setClientTag("")
    }
  }

  async function handleClientTagChange(newTag: string) {
    if (!form.clientId) return
    setSavingTag(true)
    try {
      const c = clients.find((x) => x.id === form.clientId)
      if (!c) return
      await fetch(`/api/clientes/${form.clientId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: c.name, phone: c.phone, tag: newTag || undefined }),
      })
      setClientTag(newTag)
      setClients((prev) => prev.map((x) => x.id === form.clientId ? { ...x, tag: newTag || null } : x))
    } finally {
      setSavingTag(false)
    }
  }

  function calcEndHour(startHour: string, duration: number): string {
    const [h, m] = startHour.split(":").map(Number)
    const end = new Date(0, 0, 0, h, m + duration)
    return `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`
  }

  // ── Agendamento por voz: preenche o formulário com o que ela falou (nada é salvo sozinho)
  const [vozEscolha, setVozEscolha] = useState<{ clientes: { id: string; name: string }[]; nomeNovo?: string; telefone?: string } | null>(null)

  function abrirClienteNova(nome: string, telefone?: string) {
    setForm((f) => ({ ...f, clientId: "" }))
    setShowNewClient(true)
    setNewClientError(null)
    setNewClient((p) => ({ ...p, name: nome, phone: telefone ?? p.phone }))
  }

  function aplicarFala(r: FalaAgendamento) {
    const svc = services.find((s) => s.id === r.servicoId)
    setForm((f) => {
      const date = r.data ?? f.date
      const durAtual = toMin(f.endHour) - toMin(f.startHour)
      const dur = svc && svc.duration > 0 ? svc.duration : durAtual > 0 ? durAtual : 60
      // sem hora falada: o próximo horário em que cabe nesse dia
      const comHora = r.hora
        ? semAlmoco({ ...f, date, startHour: r.hora, endHour: calcEndHour(r.hora, dur), diaPedido: "" })
        : comDuracao(r.data && !editingId ? { ...f, date, diaPedido: date, diaFixo: true } : { ...f, date }, dur)
      return {
        ...comHora,
        ...(svc ? { serviceId: svc.id, title: `Agendamento ${svc.name}`, amountPaid: svc.price > 0 ? String(svc.price) : "" } : {}),
      }
    })
    setVozEscolha(null)
    if (r.clientes.length === 1 && !r.nomeNovo) {
      onClientChange(r.clientes[0].id)
      setShowNewClient(false)
    } else if (r.clientes.length === 0 && r.nomeNovo) {
      abrirClienteNova(r.nomeNovo, r.telefone)
    } else if (r.clientes.length > 0) {
      setVozEscolha({ clientes: r.clientes, nomeNovo: r.nomeNovo, telefone: r.telefone })
    }
  }

  // Título "Agendamento LEITURA + 3 PERGUNTAS": refeito quando ainda é o automático; se ela escreveu outro, só acrescenta/tira o extra
  function tituloCom(title: string, mainId: string, extras: string[], mudou?: { nome: string; tirar?: boolean }) {
    const main = services.find((s) => s.id === mainId)
    if (!title || title.startsWith("Agendamento ")) {
      const nomes = [main?.name, ...extras.map((id) => services.find((s) => s.id === id)?.name)].filter(Boolean)
      return nomes.length ? `Agendamento ${nomes.join(" + ")}` : ""
    }
    if (!mudou) return title
    return mudou.tirar ? title.replace(` + ${mudou.nome}`, "") : `${title} + ${mudou.nome}`
  }

  function onServiceChange(serviceId: string) {
    const service = services.find((s) => s.id === serviceId)
    setForm((f) => {
      const extras = f.extras.map((id) => services.find((s) => s.id === id)).filter((s): s is Service => !!s)
      const dur = (service?.duration ?? 0) + extras.reduce((t, s) => t + (s.duration || 0), 0)
      const valor = (service?.price ?? 0) + extras.reduce((t, s) => t + (s.price || 0), 0)
      return {
        ...(dur > 0 ? comDuracao(f, dur) : f),
        serviceId,
        title: service || extras.length ? tituloCom("", serviceId, f.extras) : "",
        amountPaid: valor > 0 ? formatValor(valor) : "",
      }
    })
  }

  // "Incluir outro serviço": soma o tempo e o valor dele no agendamento
  function incluirExtra(id: string) {
    const s = services.find((x) => x.id === id)
    if (!s) return
    setForm((f) => {
      const extras = [...f.extras, id]
      const dur = formDuration(f.startHour, f.endHour) + (s.duration || 0)
      return {
        ...(s.duration > 0 && f.startHour ? comDuracao(f, dur) : f),
        extras,
        amountPaid: formatValor(lerValor(f.amountPaid) + (s.price || 0)),
        title: tituloCom(f.title, f.serviceId, extras, { nome: s.name }),
      }
    })
  }

  function tirarExtra(idx: number) {
    setForm((f) => {
      const s = services.find((x) => x.id === f.extras[idx])
      const extras = f.extras.filter((_, i) => i !== idx)
      if (!s) return { ...f, extras }
      const dur = formDuration(f.startHour, f.endHour) - (s.duration || 0)
      const valor = lerValor(f.amountPaid) - (s.price || 0)
      return {
        ...(s.duration > 0 && dur > 0 ? comDuracao(f, dur) : f),
        extras,
        amountPaid: valor > 0 ? formatValor(valor) : "",
        title: tituloCom(f.title, f.serviceId, extras, { nome: s.name, tirar: true }),
      }
    })
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    // Salvou com Enter no campo da hora: mostra o horário da tarde antes de gravar
    const ajustado = semAlmoco(form)
    if (ajustado !== form) { setForm(ajustado); return }
    setSaving(true)

    // Perguntas digitadas em "Observações" não vão para a ficha: oferece mover
    let perguntas = form.perguntas
    let notes = form.notes
    if (
      !perguntas.trim() &&
      /(^|\n)\s*[1-9]\s*[).-]/.test(notes) &&
      confirm("Parece que as perguntas foram escritas em Observações, e assim elas não vão para a ficha. Quer mover para o campo Perguntas?")
    ) {
      perguntas = notes
      notes = ""
    }

    const startTime = new Date(`${form.date}T${form.startHour}:00`)
    const endTime = new Date(`${form.date}T${form.endHour}:00`)

    // Avisa se o horário cai num intervalo ou num dia trancado
    try {
      const r = await fetch(`/api/bloqueios?from=${encodeURIComponent(startTime.toISOString())}&to=${encodeURIComponent(endTime.toISOString())}`)
      const hits: Block[] = r.ok ? ((await r.json()) as Block[]).filter((b) => !editingId || b.appointmentId !== editingId) : []
      if (hits.length > 0) {
        const b = hits[0]
        const what = b.kind === "TRANCADO"
          ? "Esse dia está trancado na agenda"
          : `Esse horário cai no intervalo das ${hhmm(new Date(b.startTime))} às ${hhmm(new Date(b.endTime))}`
        if (!confirm(`${what}. Agendar mesmo assim?`)) { setSaving(false); return }
      }
    } catch { /* sem conexão para checar: segue */ }

    const payload = {
      clientId: form.clientId,
      serviceId: form.serviceId || null,
      extraServiceIds: form.extras,
      title: form.title,
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      motivo: form.motivo || null,
      // Na edição, só mexe nas perguntas se elas foram carregadas (senão apagaria sem querer)
      ...(!editingId
        ? { perguntas: perguntas || null }
        : perguntasLoadedFor.current === editingId || perguntas
          ? { perguntas }
          : {}),
      person2Name: form.person2Name || null,
      person2BirthDate: form.person2BirthDate || null,
      notes: notes || null,
      meetingLink: form.meetingLink || null,
      amountPaid: form.amountPaid.trim() !== "" ? lerValor(form.amountPaid) : null,
      deliveryFormat: form.deliveryFormat || null,
      ...(!editingId && form.paymentStatus ? { paymentStatus: form.paymentStatus } : {}),
    }

    console.log("[agenda] handleSave payload:", JSON.stringify(payload))

    try {
      const res = editingId
        ? await salvarHorario(`/api/agendamentos/${editingId}`, "PUT", payload)
        : await salvarHorario("/api/agendamentos", "POST", payload)
      if (!res) { setSaving(false); return } // passava do expediente e ela preferiu trocar o horário

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        alert(err.error ?? "Erro ao salvar agendamento. Tente novamente.")
        setSaving(false)
        return
      }

      setShowForm(false)
      setEditingId(null)
      setSelected(null)
      setSelectedDay(startTime)
      await fetchAppointments()
    } catch {
      alert("Erro de conexão. Verifique sua internet e tente novamente.")
    } finally {
      setSaving(false)
    }
  }

  async function updateStatus(id: string, status: Appointment["status"], extra?: { cancellationReason?: string; amountPaid?: number }) {
    if (updatingStatus) return
    setUpdatingStatus(true)
    try {
      await fetch(`/api/agendamentos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, ...extra }),
      })
      // O painel continua aberto: só troca a etiqueta de status
      setSelected((prev) => (prev && prev.id === id ? { ...prev, status } : prev))
      setCancellationReason("")
      setShowCancel(false)
      await fetchAppointments()
    } finally {
      setUpdatingStatus(false)
    }
  }

  // Finalizar atendimento: Realizado + carimbo do dia + cartão na fila do WhatsApp
  async function finalizeAppointment(id: string) {
    if (updatingStatus) return
    setUpdatingStatus(true)
    try {
      const res = await fetch(`/api/agendamentos/${id}/finalizar`, { method: "POST" })
      const data = await res.json().catch(() => null)
      if (!res.ok) { setStampInfo({ id, text: data?.error ?? "Não consegui finalizar. Tente de novo." }); return }
      setSelected((prev) => (prev && prev.id === id ? { ...prev, status: "COMPLETED" } : prev))
      if (data?.pdf) setStampInfo({ id, text: "Finalizado. É PDF, então não conta carimbo e não vai cartão." })
      const s = data?.stamp as { position: number; of: number; created: boolean; queued: boolean; reason: string | null } | null
      if (s) {
        const base = `Cartão fidelidade: ${s.position} de ${s.of}.`
        const why: Record<string, string> = {
          "ja-tinha-carimbo-hoje": " Ela já ganhou o carimbo de hoje, então não vai outro cartão.",
          "envio-pausado": " O envio do cartão está pausado para esta cliente.",
          "sem-telefone": " A cliente não tem telefone, o cartão não foi enviado.",
          "modo-teste": " Carimbo guardado. O envio automático ainda está em teste, então não foi mensagem.",
        }
        setStampInfo({ id, text: base + (s.queued ? " O cartão já está saindo pelo WhatsApp (uns 20 segundos com o digitando)." : (why[s.reason ?? ""] ?? "")) })
      }
      await fetchAppointments()
      // Último atendimento do dia: abre o pop-up "Jornada concluída" para postar
      const apt = appointments.find((a) => a.id === id)
      if (apt) {
        const dia = diaBR(apt.startTime)
        const j = await fetch(`/api/jornada?data=${dia}`).then((r) => r.json()).catch(() => null)
        if (j?.concluida) setJornada(dia)
      }
    } finally {
      setUpdatingStatus(false)
    }
  }

  async function updateDeliveryFormat(id: string, value: string | null) {
    setSelected((prev) => prev ? { ...prev, deliveryFormat: value } : prev)
    setAppointments((prev) => prev.map((a) => a.id === id ? { ...a, deliveryFormat: value } : a))
    // Segura o "Finalizar atendimento" até salvar: o formato decide se vai cartão ou não
    setUpdatingStatus(true)
    try {
      await fetch(`/api/agendamentos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryFormat: value }),
      })
    } finally {
      setUpdatingStatus(false)
    }
  }

  async function updatePaymentStatus(id: string, value: string | null) {
    setSavingPayment(true)
    try {
      await fetch(`/api/agendamentos/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: value }),
      })
      setSelected((prev) => prev ? { ...prev, paymentStatus: value } : prev)
      setAppointments((prev) => prev.map((a) => a.id === id ? { ...a, paymentStatus: value } : a))
      setShowCustomPayment(false)
      setPaymentStatusInput("")
    } finally {
      setSavingPayment(false)
    }
  }

  async function handleCreateClient() {
    if (!newClient.name.trim()) {
      setNewClientError("Nome é obrigatório")
      return
    }
    setSavingClient(true)
    setNewClientError(null)
    try {
      const res = await planFetch("/api/clientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newClient.name.trim(),
          phone: newClient.phone.trim(),
          email: newClient.email.trim() || undefined,
          birthDate: newClient.birthDate || undefined,
          person2Name: newClient.person2Name.trim() || undefined,
          person2BirthDate: newClient.person2BirthDate || undefined,
          tag: newClient.tag || undefined,
        }),
      })
      if (!res.ok) {
        setSavingClient(false)
        return
      }
      const created: Client = await res.json()
      setClients((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
      onClientChange(created.id)
      setShowNewClient(false)
      setShowPerson2(false)
      setNewClient({ name: "", phone: "", email: "", birthDate: "", person2Name: "", person2BirthDate: "", tag: "" })
    } catch {
      setNewClientError("Erro ao criar cliente. Tente novamente.")
    } finally {
      setSavingClient(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remover este agendamento?")) return
    await fetch(`/api/agendamentos/${id}`, { method: "DELETE" })
    setSelected(null)
    fetchAppointments()
  }

  const selectedApts = aptsForSelected()
  const selectedBlocks = selectedDay ? blocksForDay(selectedDay) : []
  const selectedLocks = selectedBlocks.filter((b) => b.kind === "TRANCADO")
  const selectedBreaks = selectedBlocks.filter((b) => b.kind === "INTERVALO")

  return (
    <div className="flex h-full">
      {jornada && <JornadaModal data={jornada} onClose={() => setJornada(null)} />}
      {/* Calendário + lista do dia */}
      <DndContext
        sensors={sensors}
        collisionDetection={dropCollision}
        onDragStart={handleDragStart}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
        onDragCancel={() => { setDragBlockId(null); setDropHint(null) }}
      >
      <DragOverlay dropAnimation={null}>
        {(() => {
          const b = dragBlockId ? blocks.find((x) => x.id === dragBlockId) : null
          // Horário que vai ficar se soltar aqui
          const m = dragBlockId && dropHint ? planejar(dragBlockId, dropHint.id, dropHint.side)?.mudancas.find((x) => x.id === dragBlockId) : null
          const novo = m ? `${fmtMin(m.ini)} às ${fmtMin(m.ini + m.dur)}` : null
          const a = dragBlockId && !b ? appointments.find((x) => x.id === dragBlockId) : null
          if (a) return (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl border-2 border-[#ff02a6] bg-white dark:bg-[#1b1b2b] shadow-xl text-sm text-gray-700 dark:text-gray-200 cursor-grabbing">
              <span className={`font-mono font-bold shrink-0 ${novo ? "text-[#ff02a6]" : ""}`}>{novo ?? hhmm(new Date(a.startTime))}</span>
              <span className="truncate">{a.client.name}</span>
            </div>
          )
          return b ? (
            <div className="flex items-center gap-2 px-4 py-3 rounded-xl border-2 border-[#ff02a6] bg-white dark:bg-[#1b1b2b] shadow-xl text-sm text-gray-700 dark:text-gray-200 cursor-grabbing">
              <Coffee size={15} className="shrink-0" />
              Intervalo <span className={novo ? "font-bold text-[#ff02a6]" : ""}>{novo ?? `${hhmm(new Date(b.startTime))} às ${hhmm(new Date(b.endTime))}`}</span>
            </div>
          ) : null
        })()}
      </DragOverlay>
      {aviso && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm shadow-lg">
          {aviso}
        </div>
      )}
      <div className="flex-1 p-3 md:p-8 overflow-y-auto">
        {/* Cabeçalho */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 md:mb-6">
          <div className="flex items-center gap-2">
            <button onClick={prevMonth} className="p-1.5 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors text-gray-600 dark:text-gray-400">
              <ChevronLeft size={18} />
            </button>
            <h1 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white w-40 md:w-48 text-center">
              {MONTHS[month]} {year}
            </h1>
            <button onClick={nextMonth} className="p-1.5 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors text-gray-600 dark:text-gray-400">
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openNew()}
              className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-500 text-white px-3 py-2 md:px-4 rounded-lg text-sm font-medium transition-colors"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Novo agendamento</span>
              <span className="sm:hidden">Novo</span>
            </button>
            <button
              onClick={() => openNew(undefined, "intervalo")}
              className="flex items-center gap-1.5 border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-700 dark:text-[#aa55f9] hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.08)] px-3 py-2 md:px-4 rounded-lg text-sm font-medium transition-colors"
            >
              <Coffee size={16} />
              <span className="hidden sm:inline">Adicionar intervalo</span>
              <span className="sm:hidden">Intervalo</span>
            </button>
          </div>
        </div>

        {/* Grid do calendário */}
        <div className="bg-white dark:bg-[#13131f] border border-gray-200 dark:border-[rgba(170,85,249,0.15)] rounded-xl overflow-hidden mb-6">
          <div className="grid grid-cols-7 border-b border-gray-100 dark:border-[rgba(170,85,249,0.08)]">
            {DAYS.map((d) => (
              <div key={d} className="py-2 text-center text-xs font-medium text-gray-400 dark:text-gray-500">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day, i) => {
              if (!day) return <div key={`empty-${i}`} className="h-14 md:h-16 border-b border-r border-gray-50 dark:border-[rgba(255,255,255,0.03)]" />
              const apts = aptsForDay(day)
              const dayBlocks = blocksForDay(day)
              const isLocked = dayBlocks.some((b) => b.kind === "TRANCADO")
              const hasBreak = dayBlocks.some((b) => b.kind === "INTERVALO")
              const isToday = day.toDateString() === today.toDateString()
              const isSelected = selectedDay?.toDateString() === day.toDateString()
              return (
                <DroppableDay
                  key={day.toISOString()}
                  ymd={toLocalDateStr(day)}
                  onClick={() => setSelectedDay(day)}
                  className={`relative h-14 md:h-16 border-b border-r border-gray-50 dark:border-[rgba(255,255,255,0.03)] p-1 md:p-1.5 text-left transition-colors hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.06)] ${isSelected ? "bg-purple-50 dark:bg-[rgba(170,85,249,0.08)]" : isLocked ? "bg-gray-100 dark:bg-white/[0.04]" : ""}`}
                >
                  {(isLocked || hasBreak) && (
                    <span className="hidden md:flex absolute bottom-1 right-1 gap-0.5 text-gray-400 dark:text-gray-500">
                      {hasBreak && <Coffee size={11} />}
                      {isLocked && <Lock size={11} />}
                    </span>
                  )}
                  <span className={`text-sm font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                    isToday ? "bg-purple-600 text-white" : isSelected ? "text-purple-700 dark:text-[#aa55f9]" : "text-gray-700 dark:text-gray-300"
                  }`}>
                    {day.getDate()}
                  </span>
                  {apts.length > 0 && (
                    <div className="flex md:flex-wrap gap-0.5 mt-0.5 overflow-hidden">
                      {apts.slice(0, 12).map((a, i) => (
                        <div key={a.id} className={`w-1.5 h-1.5 shrink-0 rounded-full ${statusConfig[a.status].dot} ${i >= 4 ? "hidden md:block" : ""}`} />
                      ))}
                    </div>
                  )}
                  {apts.length > 0 && (
                    <span className="absolute top-1 right-1 text-[10px] md:text-xs font-medium text-gray-400 dark:text-gray-500 leading-none">
                      {apts.length}
                    </span>
                  )}
                </DroppableDay>
              )
            })}
          </div>
        </div>

        {/* Agendamentos do dia selecionado */}
        {selectedDay && (
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="font-semibold text-gray-900 dark:text-white min-w-0">
                {selectedDay.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
              </h2>
              <div className="flex items-center gap-3 shrink-0">
                {selectedApts.some((a) => a.status === "COMPLETED") && (
                  <button onClick={() => setJornada(diaBR(selectedApts[0].startTime))}
                    className="whitespace-nowrap text-sm text-fuchsia-600 dark:text-fuchsia-400 hover:brightness-110 font-medium">
                    ✨ Jornada
                  </button>
                )}
                <button
                  onClick={() => openNew(selectedDay)}
                  className="whitespace-nowrap text-sm text-purple-600 dark:text-[#aa55f9] hover:text-purple-500 font-medium"
                >
                  + Novo<span className="hidden sm:inline"> agendamento</span>
                </button>
              </div>
            </div>

            {selectedLocks.map((b) => (
              <div key={b.id} className="mb-2 flex items-center gap-3 p-3 rounded-xl border border-dashed border-gray-300 dark:border-white/15 bg-gray-50 dark:bg-white/[0.03]">
                <Lock size={16} className="text-gray-500 dark:text-gray-400 shrink-0" />
                <p className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                  <span className="font-medium">Agenda trancada neste dia</span>
                  {b.note && <span className="text-gray-500 dark:text-gray-400"> · {b.note}</span>}
                </p>
                <button onClick={() => handleDeleteBlock(b)} className="text-xs text-purple-600 dark:text-[#aa55f9] hover:text-purple-500 font-medium">
                  Destrancar
                </button>
              </div>
            ))}

            {selectedApts.length === 0 && selectedBreaks.length === 0 ? (
              <p className="text-gray-400 dark:text-gray-500 text-sm">Nenhum agendamento neste dia</p>
            ) : (
              <div className="space-y-2">
                {[
                  ...selectedBreaks.map((b) => ({ at: new Date(b.startTime).getTime(), block: b, apt: null })),
                  ...selectedApts.map((a) => ({ at: new Date(a.startTime).getTime(), block: null, apt: a })),
                ].sort((x, y) => x.at - y.at).map(({ block: b, apt }) => b ? (
                  <DropSlot key={b.id} id={b.id} side={dropHint?.id === b.id ? dropHint.side : null}>
                  <DraggableItem id={`block:${b.id}`}>
                    {({ handle }) => (
                  <div
                    {...handle}
                    title="Arraste para outro horário ou para outro dia do calendário"
                    style={{ WebkitTouchCallout: "none" }}
                    className="w-full flex items-center gap-3 md:gap-4 pl-2 pr-4 py-3 rounded-xl border border-dashed border-gray-300 dark:border-white/15 bg-gray-50 dark:bg-white/[0.03] cursor-grab active:cursor-grabbing select-none touch-manipulation"
                  >
                    <GripVertical size={15} className="text-gray-300 dark:text-gray-600 shrink-0 -mr-1 md:-mr-2" />
                    <div className="text-sm font-mono text-gray-500 dark:text-gray-400 font-bold w-12 shrink-0">{hhmm(new Date(b.startTime))}</div>
                    <div className="flex-1 min-w-0 flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                      <Coffee size={15} className="shrink-0" />
                      <span className="truncate">
                        Intervalo até {hhmm(new Date(b.endTime))}
                        {b.note && <span className="text-gray-400 dark:text-gray-500"> · {b.note}</span>}
                      </span>
                    </div>
                    <button onClick={() => duplicateBlock(b)} title="Duplicar intervalo (a cópia entra logo abaixo)" className="text-gray-400 hover:text-purple-600 dark:hover:text-[#aa55f9] shrink-0">
                      <Copy size={15} />
                    </button>
                    <button onClick={() => openEditBlock(b)} title="Editar intervalo" className="text-gray-400 hover:text-purple-600 dark:hover:text-[#aa55f9] shrink-0">
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => handleDeleteBlock(b)} title="Remover intervalo" className="text-gray-400 hover:text-red-500 shrink-0">
                      <Trash2 size={15} />
                    </button>
                  </div>
                    )}
                  </DraggableItem>
                  </DropSlot>
                ) : apt && (
                  <DropSlot key={apt.id} id={apt.id} side={dropHint?.id === apt.id ? dropHint.side : null}>
                  <DraggableItem id={`apt:${apt.id}`}>
                    {({ handle }) => (
                  <button
                    {...handle}
                    onClick={() => setSelected(apt)}
                    title="Arraste para outro horário ou para outro dia do calendário"
                    style={{ WebkitTouchCallout: "none" }}
                    className={`w-full flex items-center gap-3 md:gap-4 p-3 md:p-4 rounded-xl border text-left transition-colors cursor-grab active:cursor-grabbing select-none touch-manipulation ${
                      selected?.id === apt.id
                        ? "border-purple-300 bg-purple-50 dark:border-[rgba(170,85,249,0.4)] dark:bg-[rgba(170,85,249,0.1)]"
                        : "border-gray-200 bg-white hover:border-purple-200 dark:border-[rgba(170,85,249,0.12)] dark:bg-[#13131f] dark:hover:border-[rgba(170,85,249,0.3)]"
                    }`}
                  >
                    <GripVertical size={15} className="text-gray-300 dark:text-gray-600 shrink-0 -ml-1 -mr-1 md:-mr-2" />
                    <div className="text-sm font-mono text-purple-700 dark:text-[#aa55f9] font-bold w-12 shrink-0">
                      {new Date(apt.startTime).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white truncate">{apt.client.name}</p>
                      {apt.service && <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{apt.service.name}</p>}
                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusConfig[apt.status].color}`}>
                          {statusConfig[apt.status].label}
                        </span>
                        {apt.deliveryFormat && (
                          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-[rgba(170,85,249,0.15)] dark:text-[#c084fc] text-[10px] font-medium">
                            {apt.deliveryFormat}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                    )}
                  </DraggableItem>
                  </DropSlot>
                ))}
              </div>
            )}

            {selectedApts.length > 0 && (
              <p className="mt-3 text-right text-xs text-gray-500 dark:text-gray-400">
                Total de faturamento do dia:{" "}
                <span className="font-semibold text-purple-600 dark:text-[#aa55f9]">
                  {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
                    selectedApts
                      .filter((a) => a.paymentStatus === "Pago")
                      .reduce((s, a) => s + (a.amountPaid ?? 0), 0)
                  )}
                </span>
              </p>
            )}
            <WorkedHoursLine apts={selectedApts} />
          </div>
        )}
      </div>
      </DndContext>

      {/* Painel lateral — detalhe do agendamento */}
      {selected && (
        <div className="fixed inset-0 z-40 md:static md:inset-auto md:z-auto md:w-96 md:border-l border-gray-200 dark:border-[rgba(170,85,249,0.12)] bg-white dark:bg-[#0f0f1a] p-4 md:p-6 overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-semibold text-gray-900 dark:text-white">Detalhes</h2>
            <button onClick={() => setSelected(null)} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 px-2 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5">
              <X size={16} />
              <span className="md:hidden">Fechar</span>
            </button>
          </div>

          {/* Quem e quando */}
          <div className="-mt-3">
            <p className="text-lg font-semibold text-gray-900 dark:text-white leading-tight">{selected.client.name}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {new Date(selected.startTime).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })}
              {" · "}
              {new Date(selected.startTime).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
              {" – "}
              {new Date(selected.endTime).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>

          {/* Ações principais sempre no topo: ficha e editar */}
          <div className="grid grid-cols-2 gap-2 mt-4">
            <a
              href={`/dashboard/clientes/${selected.client.id}?tab=fichas`}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium bg-purple-600 text-white hover:opacity-90 transition-opacity"
            >
              <FileText size={14} />
              Abrir ficha
            </a>
            <button
              onClick={() => openEdit(selected)}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-700 dark:text-[#aa55f9] hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.08)] transition-colors"
            >
              <Pencil size={14} />
              Editar
            </button>
          </div>

          {/* Status em etiquetas pequenas (antes eram 4 botões grandes) */}
          <div className="mt-4">
            <p className="text-[10px] font-medium text-gray-400 dark:text-gray-600 uppercase tracking-wide mb-1.5">Status</p>
            <div className="flex flex-wrap gap-1.5">
              {/* "Faltou" e "Cancelado" saíram (ela não usa). Só aparecem em agendamento antigo que já esteja assim.
                  Para voltar com eles, é só incluir "NO_SHOW" e/ou "CANCELLED" na lista fixa abaixo. */}
              {([
                ...(selected.status === "NO_SHOW" ? ["NO_SHOW"] : []),
                ...(selected.status === "CANCELLED" ? ["CANCELLED"] : []),
                "SCHEDULED", "CONFIRMED",
                // "Realizado" não é etiqueta para clicar: vem do botão "Finalizar atendimento"
                ...(selected.status === "COMPLETED" ? ["COMPLETED"] : []),
                // "NO_SHOW", "CANCELLED",
              ] as Appointment["status"][]).map((st) => {
                const active = selected.status === st
                return (
                  <button
                    key={st}
                    disabled={updatingStatus}
                    onClick={() => {
                      if (active) return
                      if (st === "CANCELLED") { setShowCancel(true); return }
                      setShowCancel(false)
                      updateStatus(selected.id, st)
                    }}
                    className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-all disabled:opacity-50 ${
                      active
                        ? statusConfig[st].color + " border-current"
                        : "border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-500 hover:border-gray-300 dark:hover:border-white/20"
                    }`}
                  >
                    {statusConfig[st].label}
                  </button>
                )
              })}
            </div>
            {selected.status !== "COMPLETED" && selected.status !== "CANCELLED" && (
              <button
                disabled={updatingStatus}
                onClick={() => finalizeAppointment(selected.id)}
                className="w-full mt-3 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold bg-green-600 text-white hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <CheckCircle size={15} />
                {updatingStatus ? "Salvando..." : "Finalizar atendimento"}
              </button>
            )}
            {stampInfo && stampInfo.id === selected.id && (
              <p className="mt-2 text-xs rounded-lg px-3 py-2 bg-purple-50 dark:bg-[rgba(170,85,249,0.08)] text-purple-700 dark:text-[#aa55f9]">
                {stampInfo.text}
              </p>
            )}
            {showCancel && selected.status !== "CANCELLED" && (
              <div className="flex gap-1.5 mt-1.5">
                <input
                  autoFocus
                  value={cancellationReason}
                  onChange={(e) => setCancellationReason(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") updateStatus(selected.id, "CANCELLED", { cancellationReason: cancellationReason || undefined })
                    if (e.key === "Escape") setShowCancel(false)
                  }}
                  placeholder="Motivo do cancelamento (opcional)"
                  className="flex-1 text-xs border border-gray-200 dark:border-white/10 dark:bg-white/5 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-gray-300 dark:focus:border-white/20 dark:text-gray-200 dark:placeholder-gray-600"
                />
                <button
                  disabled={updatingStatus}
                  onClick={() => updateStatus(selected.id, "CANCELLED", { cancellationReason: cancellationReason || undefined })}
                  className="text-xs px-3 py-1.5 rounded-lg bg-red-600 text-white disabled:opacity-40"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap mt-3">
            {clientLabels.map((label) => (
              <span
                key={label.id}
                className="text-xs px-2.5 py-1 rounded-full font-medium border"
                style={{
                  background: label.color + "22",
                  color: label.color,
                  borderColor: label.color + "55",
                }}
              >
                {label.name}
              </span>
            ))}
          </div>

          {/* Formato de entrega (só deste agendamento) */}
          <div className="mt-3">
            <p className="text-[10px] font-medium text-gray-400 dark:text-gray-600 uppercase tracking-wide mb-1.5">Formato de entrega</p>
            <div className="flex flex-wrap gap-1.5">
              {DELIVERY_FORMATS.map((opt) => (
                <button
                  key={opt}
                  onClick={() => updateDeliveryFormat(selected.id, selected.deliveryFormat === opt ? null : opt)}
                  className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-all ${
                    selected.deliveryFormat === opt
                      ? DELIVERY_ACTIVE
                      : "border-gray-200 dark:border-[rgba(170,85,249,0.2)] text-gray-500 dark:text-gray-500 hover:border-gray-300"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Seletor de status de pagamento */}
          <div className="mt-3">
            <p className="text-[10px] font-medium text-gray-400 dark:text-gray-600 uppercase tracking-wide mb-1.5">Pagamento</p>
            <div className="flex flex-wrap gap-1.5">
              {PAYMENT_PRESETS.map((opt) => (
                <button
                  key={opt}
                  disabled={savingPayment}
                  onClick={() => updatePaymentStatus(selected.id, selected.paymentStatus === opt ? null : opt)}
                  className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-all ${
                    selected.paymentStatus === opt
                      ? (paymentStatusConfig[opt] ?? "") + " border-current"
                      : "border-gray-200 dark:border-white/10 text-gray-500 dark:text-gray-500 hover:border-gray-300 dark:hover:border-white/20"
                  }`}
                >
                  {opt}
                </button>
              ))}
              <button
                onClick={() => setShowCustomPayment((v) => !v)}
                className="text-xs px-2.5 py-1 rounded-full border border-dashed border-gray-300 dark:border-white/10 text-gray-400 dark:text-gray-600 hover:border-gray-400 dark:hover:border-white/20 transition-all"
              >
                + outro
              </button>
            </div>
            {showCustomPayment && (
              <div className="flex gap-1.5 mt-1.5">
                <input
                  autoFocus
                  value={paymentStatusInput}
                  onChange={(e) => setPaymentStatusInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && paymentStatusInput.trim()) {
                      updatePaymentStatus(selected.id, paymentStatusInput.trim())
                    }
                    if (e.key === "Escape") setShowCustomPayment(false)
                  }}
                  placeholder="Ex: Vai pagar dia 10"
                  className="flex-1 text-xs border border-gray-200 dark:border-white/10 dark:bg-white/5 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-gray-300 dark:focus:border-white/20 dark:text-gray-200 dark:placeholder-gray-600"
                />
                <button
                  disabled={!paymentStatusInput.trim() || savingPayment}
                  onClick={() => updatePaymentStatus(selected.id, paymentStatusInput.trim())}
                  className="text-xs px-3 py-1.5 rounded-lg bg-violet-600 text-white disabled:opacity-40"
                >
                  Ok
                </button>
              </div>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {/* Duração real (o fim conta nas horas trabalhadas) */}
            {selected.status !== "CANCELLED" && selected.status !== "NO_SHOW" && (
              <AppointmentDuration
                key={selected.id}
                id={selected.id}
                startTime={selected.startTime}
                endTime={selected.endTime}
                onSaved={(endTime) => {
                  const id = selected.id
                  setSelected((prev) => (prev && prev.id === id ? { ...prev, endTime } : prev))
                  setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, endTime } : a)))
                  fetchAppointments() // a pausa dele andou junto
                }}
              />
            )}
            <div className="flex items-start gap-3 text-sm">
              <Package size={15} className="text-gray-400 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                {selected.service && <p className="text-gray-700 dark:text-gray-300">{selected.service.name}</p>}
                {(selected.extraServiceIds ?? []).map((id, i) => (
                  <p key={`${id}-${i}`} className="text-gray-700 dark:text-gray-300">+ {services.find((s) => s.id === id)?.name ?? "Serviço"}</p>
                ))}
                {/* Pediu mais no meio do atendimento: abre a edição para incluir (soma tempo e valor) */}
                <button type="button" onClick={() => openEdit(selected)}
                  className="mt-0.5 text-xs font-medium text-purple-600 dark:text-[#aa55f9] hover:text-purple-500">
                  + Incluir serviço
                </button>
              </div>
            </div>
            {selected.meetingLink && (
              <div className="flex items-center gap-3 text-sm">
                <Link size={15} className="text-gray-400 shrink-0" />
                <a href={selected.meetingLink} target="_blank" rel="noopener noreferrer" className="text-purple-600 dark:text-[#aa55f9] hover:underline truncate">
                  Link da chamada
                </a>
              </div>
            )}
            {selected.motivo && (
              <div className="bg-purple-50 dark:bg-[rgba(170,85,249,0.08)] border border-purple-100 dark:border-[rgba(170,85,249,0.2)] rounded-lg p-3">
                <p className="text-xs font-semibold text-purple-600 dark:text-[#aa55f9] mb-1">Motivo</p>
                <p className="text-sm text-gray-700 dark:text-gray-300">{selected.motivo}</p>
              </div>
            )}
            {selected.notes && (
              <div className="bg-gray-50 dark:bg-[rgba(255,255,255,0.04)] rounded-lg p-3 text-sm text-gray-700 dark:text-gray-300">{selected.notes}</div>
            )}
            {selected.amountPaid != null && (
              <div className="text-sm font-medium text-green-700 dark:text-green-400">
                Valor pago: {formatCurrency(selected.amountPaid)}
              </div>
            )}
          </div>

          <button
            onClick={() => handleDelete(selected.id)}
            className="w-full mt-6 text-sm text-red-500 hover:text-red-700 dark:hover:text-red-400 transition-colors"
          >
            Remover agendamento
          </button>
        </div>
      )}

      {/* Modal novo agendamento */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-0 md:p-4">
          <div className="bg-white dark:bg-[#13131f] md:rounded-2xl shadow-xl dark:border dark:border-[rgba(170,85,249,0.15)] w-full max-w-lg h-full md:h-auto md:max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 z-10 bg-white dark:bg-[#13131f] flex items-center justify-between px-4 py-4 md:p-6 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
              <h2 className="font-semibold text-gray-900 dark:text-white">
                {editingId ? "Editar agendamento" : editingBlockId ? "Editar intervalo" : formMode === "intervalo" ? "Adicionar intervalo" : formMode === "trancar" ? "Trancar agenda" : "Novo agendamento"}
              </h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={18} />
              </button>
            </div>

            {!editingId && !editingBlockId && (
              <div className="px-4 md:px-6 pt-4">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-gray-100 dark:bg-white/5">
                  {([
                    ["agendamento", "Agendamento", Plus],
                    ["intervalo", "Intervalo", Coffee],
                    ["trancar", "Trancar agenda", Lock],
                  ] as const).map(([mode, label, Icon]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        // Se o dia foi trocado na aba Agendamento, o intervalo acompanha esse dia
                        if (mode === "intervalo" && form.date && form.date !== blockForm.date) changeBlockDate(form.date)
                        setFormMode(mode)
                        setBlockError(null)
                      }}
                      className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                        formMode === mode
                          ? "bg-white dark:bg-[#1f1f30] text-purple-700 dark:text-[#aa55f9] shadow-sm"
                          : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                      }`}
                    >
                      <Icon size={13} />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {formMode === "agendamento" ? (
            <form onSubmit={handleSave} className="p-4 md:p-6 space-y-4">
              {!editingId && (
                <div className="space-y-2">
                  <VozAgendamento clients={clients} services={services} onResult={aplicarFala} />
                  {vozEscolha && (
                    <div className="rounded-xl border border-purple-200 dark:border-[rgba(170,85,249,0.25)] bg-purple-50/70 dark:bg-[rgba(170,85,249,0.06)] p-3">
                      <p className="text-xs font-semibold text-purple-700 dark:text-[#cc88ff] mb-2">Qual cliente?</p>
                      <div className="flex flex-wrap gap-1.5">
                        {vozEscolha.clientes.map((c) => (
                          <button key={c.id} type="button"
                            onClick={() => { onClientChange(c.id); setShowNewClient(false); setVozEscolha(null) }}
                            className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/5 border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-gray-800 dark:text-gray-100 hover:border-purple-400">
                            {c.name}
                          </button>
                        ))}
                        {vozEscolha.nomeNovo && (
                          <button type="button"
                            onClick={() => { abrirClienteNova(vozEscolha.nomeNovo!, vozEscolha.telefone); setVozEscolha(null) }}
                            className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-purple-600 text-white hover:bg-purple-500">
                            + Cadastrar {vozEscolha.nomeNovo}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Cliente *</label>
                  {showNewClient ? (
                    <BackButton onClick={() => { setShowNewClient(false); setNewClientError(null) }}>Voltar</BackButton>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setShowNewClient(true); setNewClientError(null) }}
                      className="text-xs text-purple-600 dark:text-[#aa55f9] hover:text-purple-500 font-medium flex items-center gap-1"
                    >
                      + Nova cliente
                    </button>
                  )}
                </div>

                {showNewClient ? (
                  <div className="border border-purple-200 dark:border-[rgba(170,85,249,0.25)] bg-purple-50 dark:bg-[rgba(170,85,249,0.06)] rounded-xl p-4 space-y-3">
                    <p className="text-xs font-semibold text-purple-700 dark:text-[#aa55f9]">Pré-ficha da cliente</p>

                    {/* Etiqueta (topo) */}
                    <div className="flex flex-wrap gap-1.5">
                      {labels.map((l) => l.name).map((t) => {
                        const activeStyle = t === "Compradora"
                          ? "bg-green-100 text-green-700 border-green-400 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/50"
                          : t === "Paga-pouco"
                          ? "bg-pink-100 text-pink-700 border-pink-400 dark:bg-pink-500/20 dark:text-pink-400 dark:border-pink-500/50"
                          : "bg-red-100 text-red-700 border-red-400 dark:bg-red-500/20 dark:text-red-400 dark:border-red-500/50"
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setNewClient((p) => ({ ...p, tag: p.tag === t ? "" : t }))}
                            className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-colors ${
                              newClient.tag === t
                                ? activeStyle
                                : "border-gray-200 dark:border-[rgba(170,85,249,0.2)] text-gray-500 dark:text-gray-400 hover:border-gray-400"
                            }`}
                          >
                            {t}
                          </button>
                        )
                      })}
                    </div>

                    {/* Linha 1: Nome + Nascimento */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Nome *</label>
                        <input
                          value={newClient.name}
                          onChange={(e) => setNewClient((p) => ({ ...p, name: e.target.value }))}
                          placeholder="Nome completo"
                          className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Nascimento</label>
                        <CampoNascimento
                          value={newClient.birthDate}
                          onChange={(iso) => setNewClient((p) => ({ ...p, birthDate: iso }))}
                          className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                        />
                      </div>
                    </div>

                    {/* Linha 2: Botão segunda pessoa */}
                    <button
                      type="button"
                      onClick={() => setShowPerson2((v) => !v)}
                      className="flex items-center gap-1.5 text-xs text-purple-600 dark:text-[#aa55f9] hover:text-purple-500 font-medium"
                    >
                      {showPerson2 ? "− Remover segunda pessoa" : "+ Adicionar segunda pessoa"}
                    </button>

                    {/* Segunda pessoa */}
                    {showPerson2 && (
                      <div className="grid grid-cols-2 gap-2 border-t border-purple-100 dark:border-[rgba(170,85,249,0.15)] pt-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Nome da 2ª pessoa</label>
                          <input
                            value={newClient.person2Name}
                            onChange={(e) => setNewClient((p) => ({ ...p, person2Name: e.target.value }))}
                            placeholder="Nome completo"
                            className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Nascimento da 2ª pessoa</label>
                          <CampoNascimento
                            value={newClient.person2BirthDate}
                            onChange={(iso) => setNewClient((p) => ({ ...p, person2BirthDate: iso }))}
                            className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                          />
                        </div>
                      </div>
                    )}

                    {/* Linha 3: Telefone */}
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Telefone / WhatsApp <span className="text-gray-400 dark:text-gray-600">(opcional)</span></label>
                      <input
                        value={newClient.phone}
                        onChange={(e) => setNewClient((p) => ({ ...p, phone: e.target.value }))}
                        inputMode="tel"
                        placeholder="(00) 00000-0000"
                        className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600"
                      />
                    </div>

                    {newClientError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{newClientError}</p>
                    )}
                    <button
                      type="button"
                      onClick={handleCreateClient}
                      disabled={savingClient}
                      className="w-full bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white py-2 rounded-lg text-sm font-medium transition-colors"
                    >
                      {savingClient ? "Criando..." : "Criar e selecionar"}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <ClientSearchSelect
                      clients={clients}
                      value={form.clientId}
                      onChange={onClientChange}
                      className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[#1a1a2e] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                    />

                    {/* Etiqueta da cliente selecionada */}
                    {form.clientId && (
                      <div className="pt-0.5">
                        {clientTag ? (
                          <div className="flex items-center gap-2">
                            <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${TAG_COLORS[clientTag] ?? "bg-gray-100 text-gray-600 border-gray-200"}`}>
                              {clientTag}
                            </span>
                            <button
                              type="button"
                              disabled={savingTag}
                              onClick={() => setClientTag("__choosing__")}
                              className="text-xs text-gray-400 hover:text-purple-600 dark:hover:text-[#aa55f9] transition-colors disabled:opacity-50"
                            >
                              Trocar
                            </button>
                          </div>
                        ) : clientTag === "__choosing__" ? null : (
                          <div className="flex flex-wrap gap-1.5">
                            {labels.map((l) => l.name).map((t) => (
                              <button
                                key={t}
                                type="button"
                                disabled={savingTag}
                                onClick={() => handleClientTagChange(t)}
                                className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-colors disabled:opacity-60 border-gray-200 dark:border-[rgba(170,85,249,0.2)] text-gray-500 dark:text-gray-400 hover:border-gray-400`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        )}
                        {clientTag === "__choosing__" && (
                          <div className="flex flex-wrap gap-1.5">
                            {labels.map((l) => l.name).map((t) => (
                              <button
                                key={t}
                                type="button"
                                disabled={savingTag}
                                onClick={() => handleClientTagChange(t)}
                                className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-colors disabled:opacity-60 border-gray-200 dark:border-[rgba(170,85,249,0.2)] text-gray-500 dark:text-gray-400 hover:border-gray-400`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Segunda pessoa */}
              <div>
                <button
                  type="button"
                  onClick={() => { setShowPerson2Apt(!showPerson2Apt); if (showPerson2Apt) setForm({ ...form, person2Name: "", person2BirthDate: "" }) }}
                  className="flex items-center gap-1.5 text-sm text-purple-600 dark:text-purple-400 hover:underline"
                >
                  <span className="text-lg leading-none">{showPerson2Apt ? "−" : "+"}</span>
                  {showPerson2Apt ? "Remover pessoa adicional" : "Adicionar pessoa"}
                </button>
                {showPerson2Apt && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="col-span-2">
                      <input
                        value={form.person2Name}
                        onChange={(e) => setForm({ ...form, person2Name: e.target.value })}
                        className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                        placeholder="Nome da pessoa"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Data de nascimento (opcional)</label>
                      <CampoNascimento
                        value={form.person2BirthDate}
                        onChange={(iso) => setForm((f) => ({ ...f, person2BirthDate: iso }))}
                        className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Motivo */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Motivo do atendimento</label>
                <textarea
                  rows={2}
                  value={form.motivo}
                  onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600 resize-none"
                  placeholder="Por que a cliente está vindo? O que quer saber?"
                />
              </div>

              {/* Perguntas */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Perguntas <span className="text-gray-400 font-normal">(opcional)</span></label>
                <textarea
                  rows={3}
                  value={form.perguntas}
                  onChange={(e) => setForm({ ...form, perguntas: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600 resize-none"
                  placeholder={"1. Pergunta da cliente\n2. Pergunta da cliente"}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Serviço</label>
                <select
                  value={form.serviceId}
                  onChange={(e) => onServiceChange(e.target.value)}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[#1a1a2e] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                >
                  <option value="">Sem serviço específico</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                {/* Serviços incluídos junto: somam tempo e valor */}
                {form.extras.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {form.extras.map((id, i) => {
                      const s = services.find((x) => x.id === id)
                      return (
                        <div key={`${id}-${i}`} className="flex items-center gap-2 rounded-lg bg-purple-50 dark:bg-[rgba(170,85,249,0.1)] px-3 py-2 text-sm">
                          <Plus size={14} className="text-purple-500 shrink-0" />
                          <span className="flex-1 min-w-0 truncate text-gray-800 dark:text-gray-200">{s?.name ?? "Serviço removido"}</span>
                          {s && (
                            <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0">
                              {s.duration > 0 ? `${s.duration} min` : ""}{s.duration > 0 && s.price > 0 ? " · " : ""}{s.price > 0 ? formatCurrency(s.price) : ""}
                            </span>
                          )}
                          <button type="button" onClick={() => tirarExtra(i)} aria-label="Tirar serviço" className="p-0.5 text-gray-400 hover:text-rose-500 shrink-0">
                            <X size={14} />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
                <select
                  value=""
                  onChange={(e) => { if (e.target.value) incluirExtra(e.target.value) }}
                  className="mt-2 w-full border border-dashed border-purple-300 dark:border-[rgba(170,85,249,0.35)] bg-transparent dark:bg-[#1a1a2e] rounded-lg px-3 py-2 text-sm text-purple-700 dark:text-[#c084fc] focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                >
                  <option value="">+ Incluir outro serviço (soma tempo e valor)</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Título *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600"
                  placeholder="Ex: Leitura de Amor"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Data *</label>
                  <input
                    required
                    type="date"
                    value={form.date}
                    onChange={(e) => {
                      const date = e.target.value
                      setForm((f) => {
                        // Agendamento novo: ao trocar o dia, vai para o próximo horário em que cabe nele (a duração continua)
                        if (editingId) return { ...f, date }
                        const dur = toMin(f.endHour) - toMin(f.startHour)
                        return { ...f, date, diaPedido: date, diaFixo: true, ...sugerirHorario(date, dur > 0 ? dur : 60, false) }
                      })
                    }}
                    className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Início *</label>
                  <input
                    required
                    type="time"
                    value={form.startHour}
                    onBlur={() => setForm(semAlmoco)}
                    onChange={(e) => {
                      const startHour = e.target.value
                      setForm((f) => {
                        // O fim anda junto mantendo a duração que está no formulário (pode ter sido ajustada à mão)
                        const service = services.find((s) => s.id === f.serviceId)
                        const dur = formDuration(f.startHour, f.endHour) || (service && service.duration > 0 ? service.duration : 0)
                        const endHour = dur > 0 && startHour ? endHourFor(startHour, dur) : f.endHour
                        return { ...f, startHour, endHour, diaPedido: "" }
                      })
                    }}
                    className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Fim *</label>
                  <input
                    required
                    type="time"
                    value={form.endHour}
                    onBlur={() => setForm(semAlmoco)}
                    onChange={(e) => setForm({ ...form, endHour: e.target.value, diaPedido: "" })}
                    className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  />
                </div>
              </div>

              {!editingId && form.saiuDoAlmoco !== "" && form.saiuDoAlmoco === form.startHour && (
                <p className="text-xs text-purple-700 dark:text-[#c084fc] -mt-1">Pegava o seu almoço, então coloquei às {form.startHour}.</p>
              )}
              {avisoDia && (
                <p className="text-xs text-purple-700 dark:text-[#c084fc] -mt-1">
                  {avisoDia.texto}
                  {avisoDia.usar && (
                    <button type="button" onClick={avisoDia.usar} className="ml-1.5 underline font-medium">Usar esse horário</button>
                  )}
                </p>
              )}

              {/* Duração: muda o Fim. O Início só muda se for o sugerido e a nova duração não couber nele */}
              <div className="flex flex-wrap items-center gap-2 -mt-1">
                <label className="flex items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300">
                  Duração
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_DURATION_MIN}
                    value={formDuration(form.startHour, form.endHour) || ""}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10)
                      if (v > 0) setForm((f) => comDuracao(f, v))
                    }}
                    aria-label="Duração em minutos"
                    className="w-20 border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-2 py-1.5 text-sm text-right text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  />
                  <span className="text-xs text-gray-500 dark:text-gray-400">min</span>
                </label>
                {formDuration(form.startHour, form.endHour) >= 60 && (
                  <span className="text-xs text-gray-400">({durationLabel(formDuration(form.startHour, form.endHour))})</span>
                )}
                <span className="flex flex-wrap gap-1.5 ml-auto">
                  {[5, 10, 15, 30].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setForm((f) => comDuracao(f, formDuration(f.startHour, f.endHour) + s))}
                      className="text-xs px-2 py-0.5 rounded-full border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-700 dark:text-[#c084fc] hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.12)] transition-colors"
                    >
                      +{s} min
                    </button>
                  ))}
                </span>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Valor (R$)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.amountPaid}
                    onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
                    className="flex-1 min-w-0 border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600"
                    placeholder="0,00"
                  />
                  <button type="button" onClick={() => { setSomaAberta((v) => !v); setSomaTxt("") }} aria-label="Somar ao valor" title="Somar ao valor"
                    className={`shrink-0 w-11 rounded-lg border flex items-center justify-center transition-colors ${somaAberta ? "bg-purple-600 border-purple-600 text-white" : "border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-700 dark:text-[#c084fc] hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.08)]"}`}>
                    <Plus size={18} />
                  </button>
                </div>
                {somaAberta && (() => {
                  const somar = () => {
                    const v = lerValor(somaTxt)
                    if (v) setForm((f) => ({ ...f, amountPaid: formatValor(lerValor(f.amountPaid) + v) }))
                    setSomaAberta(false); setSomaTxt("")
                  }
                  return (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-sm text-gray-500 dark:text-gray-400 shrink-0">Somar R$</span>
                      <input
                        autoFocus
                        type="text"
                        inputMode="decimal"
                        value={somaTxt}
                        onChange={(e) => setSomaTxt(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); somar() } }}
                        placeholder="0,00"
                        className="flex-1 min-w-0 border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                      />
                      <button type="button" onClick={somar} className="shrink-0 bg-purple-600 hover:bg-purple-500 text-white rounded-lg px-3 py-2 text-sm font-medium">
                        Somar
                      </button>
                    </div>
                  )
                })()}
                {somaAberta && lerValor(somaTxt) > 0 && (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {formatCurrency(lerValor(form.amountPaid))} + {formatCurrency(lerValor(somaTxt))} = <b>{formatCurrency(lerValor(form.amountPaid) + lerValor(somaTxt))}</b>
                  </p>
                )}
              </div>

              {!editingId && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Pagamento</label>
                  <div className="flex flex-wrap gap-2">
                    {PAYMENT_PRESETS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, paymentStatus: f.paymentStatus === opt ? "" : opt }))}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${
                          form.paymentStatus === opt
                            ? opt === "Pago"
                              ? "bg-green-100 text-green-700 border-green-400 dark:bg-green-500/20 dark:text-green-400 dark:border-green-500/50"
                              : opt === "Pendente"
                              ? "bg-amber-100 text-amber-700 border-amber-400 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/50"
                              : "bg-slate-100 text-slate-600 border-slate-400 dark:bg-white/10 dark:text-gray-300 dark:border-white/20"
                            : "border-gray-200 dark:border-[rgba(170,85,249,0.2)] text-gray-500 dark:text-gray-500 hover:border-gray-300"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {form.paymentStatus && !PAYMENT_PRESETS.includes(form.paymentStatus) && (
                    <span className="mt-1.5 inline-block text-xs px-2.5 py-1 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400">
                      {form.paymentStatus}
                    </span>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Formato de entrega</label>
                <div className="flex flex-wrap gap-2">
                  {DELIVERY_FORMATS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, deliveryFormat: f.deliveryFormat === opt ? "" : opt }))}
                      className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${
                        form.deliveryFormat === opt
                          ? DELIVERY_ACTIVE
                          : "border-gray-200 dark:border-[rgba(170,85,249,0.2)] text-gray-500 dark:text-gray-500 hover:border-gray-300"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Link da chamada</label>
                <input
                  type="url"
                  value={form.meetingLink}
                  onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600"
                  placeholder="https://meet.google.com/... (opcional)"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Observações</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] dark:placeholder-gray-600 resize-none"
                  placeholder="opcional"
                />
              </div>

              <div className="sticky bottom-0 z-10 flex gap-3 -mx-4 md:-mx-6 -mb-4 md:-mb-6 px-4 md:px-6 py-3 md:pb-6 bg-white dark:bg-[#13131f] border-t border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 border border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-600 dark:text-gray-400 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors"
                >
                  {saving ? "Salvando..." : editingId ? "Salvar alterações" : "Agendar"}
                </button>
              </div>
            </form>
            ) : (
            <form onSubmit={handleSaveBlock} className="p-4 md:p-6 space-y-4">
              {formMode === "intervalo" ? (
                <>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Uma pausa no mesmo dia. O horário fica marcado como intervalo na agenda e não aparece no link de agendamento.
                  </p>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Dia</label>
                    <input type="date" value={blockForm.date} onChange={(e) => changeBlockDate(e.target.value)} className={BLOCK_INPUT} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Das</label>
                      <input type="time" value={blockForm.startHour} onChange={(e) => changeBlockStart(e.target.value)} className={BLOCK_INPUT} />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Até</label>
                      <input type="time" value={blockForm.endHour} onChange={(e) => setBlockForm({ ...blockForm, endHour: e.target.value })} className={BLOCK_INPUT} />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    O dia inteiro fica trancado: ninguém agenda pelo link e a agenda avisa se você tentar marcar.
                  </p>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Dias trancados</label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {blockForm.days.length === 0 && <span className="text-xs text-gray-400">Nenhum dia escolhido</span>}
                      {blockForm.days.map((d) => (
                        <span key={d} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 dark:bg-[rgba(170,85,249,0.15)] dark:text-[#aa55f9] font-medium">
                          {brDay(d)}
                          <button type="button" onClick={() => setBlockForm({ ...blockForm, days: blockForm.days.filter((x) => x !== d) })} className="hover:text-red-500">
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input type="date" value={blockForm.extraDay} onChange={(e) => setBlockForm({ ...blockForm, extraDay: e.target.value })} className={BLOCK_INPUT} />
                      <button
                        type="button"
                        disabled={!blockForm.extraDay}
                        onClick={() => setBlockForm((f) => ({
                          ...f,
                          days: f.days.includes(f.extraDay) ? f.days : [...f.days, f.extraDay].sort(),
                          extraDay: "",
                        }))}
                        className="shrink-0 px-3 rounded-lg border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-sm text-purple-600 dark:text-[#aa55f9] font-medium disabled:opacity-40"
                      >
                        + Adicionar dia
                      </button>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Observação</label>
                <input
                  value={blockForm.note}
                  onChange={(e) => setBlockForm({ ...blockForm, note: e.target.value })}
                  className={BLOCK_INPUT}
                  placeholder={formMode === "intervalo" ? "opcional, ex.: almoço" : "opcional, ex.: viagem"}
                />
              </div>

              {blockError && <p className="text-sm text-red-500">{blockError}</p>}

              <div className="sticky bottom-0 z-10 flex gap-3 -mx-4 md:-mx-6 -mb-4 md:-mb-6 px-4 md:px-6 py-3 md:pb-6 bg-white dark:bg-[#13131f] border-t border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 border border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-600 dark:text-gray-400 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors"
                >
                  {saving ? "Salvando..." : editingBlockId ? "Salvar alterações" : formMode === "intervalo" ? "Adicionar intervalo" : blockForm.days.length > 1 ? `Trancar ${blockForm.days.length} dias` : "Trancar agenda"}
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
