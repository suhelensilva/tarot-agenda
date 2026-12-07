"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import {
  ArrowLeft, Phone, Mail, Calendar, Edit2, Trash2, X, MessageCircle, Link2, Send, BookOpen, Package,
} from "lucide-react"
import { formatPhone, formatDate, formatCurrency } from "@/lib/utils"
import { type FichaProfile } from "@/components/ficha-preview"
import ClientFichasView from "@/components/client-fichas-view"

// ─── Types ────────────────────────────────────────────────────────────────────

type Service = { id: string; name: string; price: number; active: boolean }
type ServiceFull = { id: string; name: string; description: string | null; price: number; duration: number; imageUrl: string | null }
type Label = { id: string; name: string; color: string; _count?: { members: number } }

type Appointment = {
  id: string
  title: string | null
  startTime: string
  endTime: string
  status: "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED"
  notes: string | null
  motivo: string | null
  amountPaid: number | null
  paymentStatus: string | null
  service: { id: string; name: string; price: number } | null
}

/** Valor devido de um atendimento pendente: o valor lançado ou, se vazio, o preço do serviço. */
function pendingValue(a: Appointment) {
  return a.amountPaid && a.amountPaid > 0 ? a.amountPaid : a.service?.price ?? 0
}

type ClientDetail = {
  id: string
  name: string
  phone: string
  email: string | null
  birthDate: string | null
  notes: string | null
  person2Name: string | null
  person2BirthDate: string | null
  createdAt: string
  appointments: Appointment[]
}

type FormData = {
  name: string
  phone: string
  email: string
  birthDate: string
  notes: string
  person2Name: string
  person2BirthDate: string
}

type TabPerfil = "dados" | "fichas" | "atendimentos"
type PaymentLink = { id: string; name: string; url: string }
type LoyaltyCard = { slot: number; imageUrl: string }

const LABEL_PALETTE = [
  "#8b5cf6","#ec4899","#ef4444","#f97316",
  "#eab308","#22c55e","#3b82f6","#06b6d4",
]

const emptyForm: FormData = { name: "", phone: "", email: "", birthDate: "", notes: "", person2Name: "", person2BirthDate: "" }

// ─── Status badge helper ──────────────────────────────────────────────────────

const STATUS_CONFIG = {
  SCHEDULED: { label: "Agendado", cls: "bg-gray-100 text-gray-600" },
  CONFIRMED: { label: "Confirmado", cls: "bg-blue-100 text-blue-700" },
  COMPLETED: { label: "Concluído", cls: "bg-green-100 text-green-700" },
  NO_SHOW: { label: "Faltou", cls: "bg-orange-100 text-orange-700" },
  CANCELLED: { label: "Cancelado", cls: "bg-red-100 text-red-700" },
} as const

// ─── Age calc ─────────────────────────────────────────────────────────────────

function calcAge(birthDate: string): number {
  const bd = new Date(birthDate)
  const today = new Date()
  let age = today.getFullYear() - bd.getFullYear()
  const m = today.getMonth() - bd.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--
  return age
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ClienteDetailPage() {
  const params = useParams()
  const id = params.id as string
  const router = useRouter()
  const searchParams = useSearchParams()

  const [client, setClient] = useState<ClientDetail | null>(null)
  const [loadingClient, setLoadingClient] = useState(true)

  // Etiquetas
  const [clientLabels, setClientLabels]   = useState<Label[]>([])
  const [allLabels, setAllLabels]         = useState<Label[]>([])
  const [showLabelPicker, setShowLabelPicker] = useState(false)
  const [newLabelName, setNewLabelName]   = useState("")
  const [newLabelColor, setNewLabelColor] = useState(LABEL_PALETTE[0])
  const [savingLabel, setSavingLabel]     = useState(false)
  const labelPickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (labelPickerRef.current && !labelPickerRef.current.contains(e.target as Node)) {
        setShowLabelPicker(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const [services, setServices] = useState<Service[]>([])
  const [profile, setProfile] = useState<FichaProfile>({ logoUrl: null, reportBg: null, signature: null, slogan: null, reportTitleFont: null, reportTitleColor: null, reportSignatureFont: null, reportSignatureColor: null, reportFont: null, reportTextColor: null, reportAccentColor: null })
  const [fichasCounts, setFichasCounts] = useState<{ internal: number; reports: number } | null>(null)
  const handleFichasCount = useCallback((i: number, r: number) => {
    setFichasCounts({ internal: i, reports: r })
  }, [])

  const initialTab = (searchParams.get("tab") as TabPerfil | null) ?? "dados"
  const [tab, setTab] = useState<TabPerfil>(initialTab)

  // Edit modal
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [saving, setSaving] = useState(false)

  // Drawer leituras
  const [showLeituras, setShowLeituras] = useState(false)
  const [leituras, setLeituras] = useState<ServiceFull[]>([])
  const [leiturasLoading, setLeiturasLoading] = useState(false)
  const [leiturasLightbox, setLeiturasLightbox] = useState<string | null>(null)

  async function openLeituras() {
    setShowLeituras(true)
    if (leituras.length > 0) return
    setLeiturasLoading(true)
    try {
      const res = await fetch("/api/servicos")
      const data = await res.json()
      setLeituras(data.filter((s: ServiceFull & { active: boolean }) => s.active))
    } finally {
      setLeiturasLoading(false)
    }
  }

  // WhatsApp modal
  const [showWhatsModal, setShowWhatsModal] = useState(false)
  const [whatsMode, setWhatsMode] = useState<"free" | "payment" | "loyalty">("free")
  const [whatsMsg, setWhatsMsg] = useState("")
  const [paymentLinks, setPaymentLinks] = useState<PaymentLink[]>([])
  const [selectedLink, setSelectedLink] = useState<PaymentLink | null>(null)
  const [loyaltyCards, setLoyaltyCards] = useState<LoyaltyCard[]>([])
  const [selectedCard, setSelectedCard] = useState<LoyaltyCard | null>(null)
  const [copiedCard, setCopiedCard] = useState(false)

  // ── Fetch client ──────────────────────────────────────────────────────────

  const fetchClient = useCallback(async () => {
    setLoadingClient(true)
    try {
      const res = await fetch(`/api/clientes/${id}`)
      const data = await res.json()
      setClient(data)
    } catch (e) {
      console.error("fetchClient error:", e)
    } finally {
      setLoadingClient(false)
    }
  }, [id])

  const fetchLabels = useCallback(async () => {
    const [clientRes, allRes] = await Promise.all([
      fetch(`/api/clientes/${id}/etiquetas`),
      fetch("/api/etiquetas"),
    ])
    setClientLabels(await clientRes.json())
    setAllLabels(await allRes.json())
  }, [id])

  useEffect(() => { fetchClient() }, [fetchClient])
  useEffect(() => { fetchLabels() }, [fetchLabels])

  async function addLabel(listId: string) {
    await fetch(`/api/clientes/${id}/etiquetas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listId }),
    })
    fetchLabels()
  }

  async function removeLabel(listId: string) {
    await fetch(`/api/clientes/${id}/etiquetas`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listId }),
    })
    fetchLabels()
  }

  async function createAndAddLabel() {
    if (!newLabelName.trim()) return
    setSavingLabel(true)
    try {
      const res = await fetch("/api/etiquetas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newLabelName.trim(), color: newLabelColor }),
      })
      const label = await res.json()
      await fetch(`/api/clientes/${id}/etiquetas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listId: label.id }),
      })
      setNewLabelName("")
      setNewLabelColor(LABEL_PALETTE[0])
      setShowLabelPicker(false)
      fetchLabels()
    } finally {
      setSavingLabel(false)
    }
  }

  // ── Fetch services + profile ──────────────────────────────────────────────

  useEffect(() => {
    fetch(`/api/fichas?clientId=${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (!Array.isArray(d)) return
        setFichasCounts({
          internal: d.filter((f: { type: string }) => f.type === "INTERNAL").length,
          reports: d.filter((f: { type: string }) => f.type === "REPORT").length,
        })
      })
      .catch(() => {})
  }, [id])

  useEffect(() => {
    fetch("/api/servicos").then((r) => r.json()).then((d) => setServices(Array.isArray(d) ? d : [])).catch(() => {})
    fetch("/api/perfil").then((r) => r.json()).then((d) => {
      if (!d || d.error) return
      setProfile({
        logoUrl: d.logoUrl ?? null,
        reportBg: d.reportBg ?? null,
        signature: d.signature ?? null,
        slogan: d.slogan ?? null,
        reportTitleFont: d.reportTitleFont ?? null,
        reportTitleColor: d.reportTitleColor ?? null,
        reportSignatureFont: d.reportSignatureFont ?? null,
        reportSignatureColor: d.reportSignatureColor ?? null,
        reportFont: d.reportFont ?? null,
        reportTextColor: d.reportTextColor ?? null,
        reportAccentColor: d.reportAccentColor ?? null,
      })
    }).catch(() => {})
  }, [])

  // ── Edit ──────────────────────────────────────────────────────────────────

  function openEdit() {
    if (!client) return
    setForm({
      name: client.name,
      phone: client.phone,
      email: client.email ?? "",
      birthDate: client.birthDate ? client.birthDate.slice(0, 10) : "",
      notes: client.notes ?? "",
      person2Name: client.person2Name ?? "",
      person2BirthDate: client.person2BirthDate ? client.person2BirthDate.slice(0, 10) : "",
    })
    setShowForm(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await fetch(`/api/clientes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          person2Name: form.person2Name || undefined,
          person2BirthDate: form.person2BirthDate || undefined,
        }),
      })
      setShowForm(false)
      fetchClient()
    } catch (e) {
      console.error("handleSave error:", e)
    } finally {
      setSaving(false)
    }
  }

  // ── WhatsApp modal ────────────────────────────────────────────────────────

  function openWhatsModal() {
    setWhatsMode("free")
    setWhatsMsg("")
    setSelectedLink(null)
    setSelectedCard(null)
    setShowWhatsModal(true)
    fetch("/api/links-pagamento")
      .then((r) => r.json())
      .then((d) => setPaymentLinks(Array.isArray(d) ? d : []))
      .catch(() => {})
    fetch("/api/perfil")
      .then((r) => r.json())
      .then((d) => setLoyaltyCards(Array.isArray(d.loyaltyCards) ? d.loyaltyCards : []))
      .catch(() => {})
  }

  async function copyCardImage(imageUrl: string) {
    try {
      // 1. Baixa o blob da imagem
      const res  = await fetch(imageUrl)
      const blob = await res.blob()

      // 2. Chrome só aceita image/png no ClipboardItem.
      //    Se a imagem for JPEG (ou outro formato), converte pra PNG via canvas.
      let pngBlob = blob
      if (blob.type !== "image/png") {
        const objUrl = URL.createObjectURL(blob)
        const img    = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image()
          el.onload  = () => resolve(el)
          el.onerror = reject
          el.src     = objUrl
        })
        const canvas    = document.createElement("canvas")
        canvas.width    = img.naturalWidth
        canvas.height   = img.naturalHeight
        canvas.getContext("2d")!.drawImage(img, 0, 0)
        URL.revokeObjectURL(objUrl)
        pngBlob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(b => b ? resolve(b) : reject(new Error("toBlob falhou")), "image/png")
        )
      }

      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })])
      setCopiedCard(true)
      setTimeout(() => setCopiedCard(false), 2500)
    } catch {
      // Fallback apenas se o navegador não suportar clipboard de imagem
      alert("Não foi possível copiar. Baixando a imagem...")
      const a = document.createElement("a")
      a.href = imageUrl
      a.download = "cartao-fidelidade.jpg"
      a.click()
    }
  }

  function sendWhatsApp() {
    if (!client) return
    const phone = client.phone.replace(/\D/g, "")
    let text = whatsMsg.trim()
    if (whatsMode === "payment" && selectedLink) {
      text = text ? `${text}\n\n${selectedLink.url}` : selectedLink.url
    }
    if (whatsMode === "loyalty" && selectedCard) {
      const sessionText = `Sessão ${selectedCard.slot} registrada! 🌟`
      text = text ? `${text}\n\n${sessionText}` : sessionText
      // Não copia aqui — o clipboard precisa de foco na página e window.open() tira o foco.
      // A usuária deve clicar em "📋 Copiar" antes de clicar em Abrir WhatsApp.
    }
    const url = `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ""}`
    window.open(url, "_blank")
    setShowWhatsModal(false)
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  async function handleDelete() {
    if (!confirm("Tem certeza que quer remover este cliente? Todos os dados associados serão excluídos.")) return
    try {
      await fetch(`/api/clientes/${id}`, { method: "DELETE" })
      router.push("/dashboard/clientes")
    } catch (e) {
      console.error("handleDelete error:", e)
    }
  }

  // ── Sorted data ───────────────────────────────────────────────────────────

  const sortedAppointments = client
    ? [...client.appointments].sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())
    : []

  const pendingAppointments = sortedAppointments
    .filter((a) => a.paymentStatus === "Pendente" && a.status !== "CANCELLED")
    .reverse() // mais antigo primeiro
  const pendingTotal = pendingAppointments.reduce((s, a) => s + pendingValue(a), 0)

  const pendingBox = pendingAppointments.length > 0 && (
    <div className="bg-amber-50 dark:bg-[rgba(251,191,36,0.08)] border border-amber-200 dark:border-[rgba(251,191,36,0.3)] rounded-xl p-4">
      <p className="text-xs text-amber-700 dark:text-amber-400 font-semibold uppercase tracking-wide mb-2">
        Pagamento pendente · {pendingAppointments.length} {pendingAppointments.length === 1 ? "atendimento" : "atendimentos"}
      </p>
      <ul className="space-y-1">
        {pendingAppointments.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-gray-700 dark:text-gray-300 truncate">
              Atendimento do dia {new Date(a.startTime).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })}
              <span className="text-gray-400 dark:text-gray-500"> · {a.title ?? a.service?.name ?? "Atendimento"}</span>
            </span>
            <span className="shrink-0 font-medium text-amber-700 dark:text-amber-400">{formatCurrency(pendingValue(a))}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between mt-3 pt-2 border-t border-amber-200 dark:border-[rgba(251,191,36,0.2)] text-sm font-semibold">
        <span className="text-gray-900 dark:text-white">Total pendente</span>
        <span className="text-amber-700 dark:text-amber-400">{formatCurrency(pendingTotal)}</span>
      </div>
    </div>
  )

  // ── Render ────────────────────────────────────────────────────────────────

  if (loadingClient) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400">
        Carregando...
      </div>
    )
  }

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <p className="text-gray-500">Cliente não encontrada.</p>
        <button
          onClick={() => router.push("/dashboard/clientes")}
          className="text-purple-600 hover:underline text-sm"
        >
          Voltar para Clientes
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* Back button */}
      <div className="px-4 md:px-8 pt-4 md:pt-6 pb-0 shrink-0">
        <button
          onClick={() => router.push("/dashboard/clientes")}
          className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-[#aa55f9] transition-colors mb-6"
        >
          <ArrowLeft size={15} /> Clientes
        </button>
      </div>

      {/* Header */}
      <div className="px-4 md:px-8 pb-0 shrink-0">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-purple-100 dark:bg-[rgba(170,85,249,0.15)] flex items-center justify-center text-purple-700 dark:text-[#aa55f9] font-bold text-2xl shrink-0">
              {client.name[0].toUpperCase()}
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{client.name}</h1>
                {clientLabels.map((lbl) => (
                  <span
                    key={lbl.id}
                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full border"
                    style={{ background: lbl.color + "22", color: lbl.color, borderColor: lbl.color + "55" }}
                  >
                    {lbl.name}
                  </span>
                ))}
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                {client.birthDate && (
                  <span>{calcAge(client.birthDate)} anos · {formatDate(client.birthDate)} · </span>
                )}
                <span>{formatPhone(client.phone)}</span>
                {client.email && <span> · {client.email}</span>}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={openLeituras}
              className="flex items-center gap-1.5 text-sm text-purple-600 dark:text-[#aa55f9] hover:text-purple-700 border border-purple-200 dark:border-[rgba(170,85,249,0.3)] hover:border-purple-400 dark:hover:border-[rgba(170,85,249,0.5)] rounded-lg px-3 py-2 transition-colors"
            >
              <BookOpen size={14} /> Leituras
            </button>
            <button
              onClick={openEdit}
              className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300 hover:text-purple-600 dark:hover:text-[#aa55f9] border border-gray-200 dark:border-[rgba(255,255,255,0.08)] hover:border-purple-300 dark:hover:border-[rgba(170,85,249,0.3)] rounded-lg px-3 py-2 transition-colors"
            >
              <Edit2 size={14} /> Editar
            </button>
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 text-sm text-red-400 hover:text-red-600 border border-red-100 dark:border-red-500/20 hover:border-red-300 rounded-lg px-3 py-2 transition-colors"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-6 border-b border-gray-200 dark:border-[rgba(170,85,249,0.12)]">
          {(["dados", "fichas", "atendimentos"] as const).map((t) => {
            const labels: Record<TabPerfil, string> = {
              dados: "Dados",
              fichas: "Fichas & Relatórios",
              atendimentos: "Atendimentos",
            }
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors -mb-px ${
                  tab === t ? "border-purple-600 text-purple-700 dark:border-[#aa55f9] dark:text-[#aa55f9]" : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                }`}
              >
                {labels[t]}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto px-4 md:px-8 py-4 md:py-6">

        {/* ── Tab: Dados ── */}
        {tab === "dados" && (
          <div className="max-w-lg space-y-5">

            {pendingBox}

            {/* Contact card */}
            <div className="bg-white dark:bg-[#13131f] border border-gray-200 dark:border-[rgba(170,85,249,0.15)] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                <Phone size={15} className="text-gray-400 shrink-0" />
                <span className="text-gray-700 dark:text-gray-300">{formatPhone(client.phone)}</span>
                <button
                  onClick={openWhatsModal}
                  className="ml-auto flex items-center gap-1 text-xs text-green-600 dark:text-green-400 hover:text-green-500 font-medium border border-green-200 dark:border-green-500/30 hover:border-green-400 rounded-md px-2 py-0.5 transition-colors"
                >
                  <MessageCircle size={12} /> WhatsApp
                </button>
              </div>
              {client.email && (
                <div className="flex items-center gap-3 text-sm">
                  <Mail size={15} className="text-gray-400 shrink-0" />
                  <span className="text-gray-700 dark:text-gray-300">{client.email}</span>
                </div>
              )}
              {client.birthDate && (
                <div className="flex items-center gap-3 text-sm">
                  <Calendar size={15} className="text-gray-400 shrink-0" />
                  <span className="text-gray-700 dark:text-gray-300">{formatDate(client.birthDate)}</span>
                  <span className="text-gray-400 dark:text-gray-500 text-xs ml-1">({calcAge(client.birthDate)} anos)</span>
                </div>
              )}
            </div>

            {/* Segunda pessoa */}
            {client.person2Name && (
              <div className="bg-indigo-50 dark:bg-[rgba(99,102,241,0.08)] border border-indigo-100 dark:border-[rgba(99,102,241,0.2)] rounded-xl p-4 space-y-1.5">
                <p className="text-xs text-indigo-600 dark:text-indigo-400 mb-1.5 font-semibold uppercase tracking-wide">Segunda pessoa</p>
                <div className="flex items-center gap-3 text-sm">
                  <span className="font-medium text-gray-900 dark:text-white">{client.person2Name}</span>
                  {client.person2BirthDate && (
                    <span className="text-gray-500 dark:text-gray-400 text-xs">
                      {formatDate(client.person2BirthDate)} · {calcAge(client.person2BirthDate)} anos
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Notes */}
            {client.notes && (
              <div className="bg-amber-50 dark:bg-[rgba(251,191,36,0.08)] border border-amber-100 dark:border-[rgba(251,191,36,0.2)] rounded-xl p-4">
                <p className="text-xs text-amber-600 dark:text-amber-400 mb-1.5 font-semibold uppercase tracking-wide">Observações</p>
                <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">{client.notes}</p>
              </div>
            )}

            {/* Etiquetas */}
            <div className="bg-white dark:bg-[#13131f] border border-gray-200 dark:border-[rgba(170,85,249,0.15)] rounded-xl p-4">
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Etiquetas</p>
              <div className="flex flex-wrap gap-2">
                {clientLabels.map((lbl) => (
                  <span
                    key={lbl.id}
                    className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border"
                    style={{ background: lbl.color + "22", color: lbl.color, borderColor: lbl.color + "55" }}
                  >
                    {lbl.name}
                    <button
                      type="button"
                      onClick={() => removeLabel(lbl.id)}
                      className="opacity-60 hover:opacity-100 transition-opacity ml-0.5"
                      title="Remover etiqueta"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
                <div className="relative" ref={labelPickerRef}>
                  <button
                    type="button"
                    onClick={() => setShowLabelPicker((v) => !v)}
                    className="text-xs px-2.5 py-1 rounded-full border border-dashed border-gray-300 dark:border-[rgba(170,85,249,0.3)] text-gray-400 dark:text-gray-500 hover:border-purple-400 dark:hover:border-[rgba(170,85,249,0.6)] hover:text-purple-500 dark:hover:text-[#aa55f9] transition-colors"
                  >
                    + Adicionar
                  </button>
                  {showLabelPicker && (
                    <div className="absolute left-0 top-8 z-20 bg-white dark:bg-[#1a1a2e] border border-gray-200 dark:border-[rgba(170,85,249,0.2)] rounded-xl shadow-xl p-3 w-56">
                      {/* Etiquetas existentes */}
                      {allLabels.filter((l) => !clientLabels.find((cl) => cl.id === l.id)).length > 0 && (
                        <div className="mb-3">
                          <p className="text-xs text-gray-400 dark:text-gray-500 font-medium mb-2">Suas etiquetas</p>
                          <div className="space-y-1">
                            {allLabels
                              .filter((l) => !clientLabels.find((cl) => cl.id === l.id))
                              .map((lbl) => (
                                <button
                                  key={lbl.id}
                                  type="button"
                                  onClick={() => { addLabel(lbl.id); setShowLabelPicker(false) }}
                                  className="w-full text-left flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                                >
                                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: lbl.color }} />
                                  <span className="text-sm text-gray-700 dark:text-gray-300 truncate">{lbl.name}</span>
                                </button>
                              ))}
                          </div>
                        </div>
                      )}
                      {/* Criar nova */}
                      <div className="border-t border-gray-100 dark:border-white/5 pt-3">
                        <p className="text-xs text-gray-400 dark:text-gray-500 font-medium mb-2">Criar nova etiqueta</p>
                        <input
                          value={newLabelName}
                          onChange={(e) => setNewLabelName(e.target.value)}
                          placeholder="Nome da etiqueta"
                          className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-white/5 rounded-lg px-2.5 py-1.5 text-xs text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-400 mb-2"
                          onKeyDown={(e) => e.key === "Enter" && createAndAddLabel()}
                        />
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {LABEL_PALETTE.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setNewLabelColor(c)}
                              className="w-5 h-5 rounded-full border-2 transition-all"
                              style={{
                                background: c,
                                borderColor: newLabelColor === c ? "#fff" : "transparent",
                                boxShadow: newLabelColor === c ? `0 0 0 2px ${c}` : "none",
                              }}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={createAndAddLabel}
                          disabled={!newLabelName.trim() || savingLabel}
                          className="w-full text-xs font-medium py-1.5 rounded-lg disabled:opacity-40 text-white transition-colors"
                          style={{ background: newLabelColor }}
                        >
                          {savingLabel ? "Criando..." : "Criar e adicionar"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-purple-50 dark:bg-[rgba(170,85,249,0.1)] rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-purple-700 dark:text-[#aa55f9]">{client.appointments.length}</p>
                <p className="text-xs text-purple-500 dark:text-purple-400 mt-1">Atendimentos</p>
              </div>
              <div className="bg-indigo-50 dark:bg-[rgba(99,102,241,0.1)] rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-400">
                  {fichasCounts ? `${fichasCounts.internal}/${fichasCounts.reports}` : "–"}
                </p>
                <p className="text-xs text-indigo-500 dark:text-indigo-400 mt-1">Fichas / Relatórios</p>
              </div>
              <div className="bg-gray-50 dark:bg-[rgba(255,255,255,0.04)] rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Cadastrada em</p>
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mt-1">{formatDate(client.createdAt)}</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Tab: Fichas & Relatórios ── */}
        {tab === "fichas" && (
          <ClientFichasView
            clientId={id}
            clientName={client.name}
            clientBirthDate={client.birthDate}
            services={services}
            profile={profile}
            onCountChange={handleFichasCount}
          />
        )}

        {/* ── Tab: Atendimentos ── */}
        {tab === "atendimentos" && (
          <div className="max-w-2xl">
            {pendingBox && <div className="mb-4">{pendingBox}</div>}
            {sortedAppointments.length === 0 ? (
              <div className="text-center py-16">
                <Calendar size={40} className="mx-auto text-gray-300 mb-3" />
                <p className="text-gray-500 font-medium">Nenhum atendimento registrado</p>
              </div>
            ) : (
              <div className="space-y-2">
                {sortedAppointments.map((a) => {
                  const start = new Date(a.startTime)
                  const end = new Date(a.endTime)
                  const status = STATUS_CONFIG[a.status]
                  return (
                    <div key={a.id} className="p-4 border border-gray-200 dark:border-[rgba(170,85,249,0.12)] rounded-xl bg-white dark:bg-[#13131f]">
                      <div className="flex items-center gap-4">
                        <div className="shrink-0 text-center min-w-[56px]">
                          <p className="text-sm font-bold text-gray-900 dark:text-white">{start.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">{start.getFullYear()}</p>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white text-sm truncate">
                            {a.title ?? a.service?.name ?? "Atendimento"}
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                            {start.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                            {" – "}
                            {end.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${status.cls}`}>
                            {status.label}
                          </span>
                          {a.paymentStatus === "Pendente" && a.status !== "CANCELLED" ? (
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                              Pendente · {formatCurrency(pendingValue(a))}
                            </span>
                          ) : a.amountPaid != null && a.amountPaid > 0 && (
                            <span className="text-xs text-green-600 dark:text-green-400 font-medium">{formatCurrency(a.amountPaid)}</span>
                          )}
                        </div>
                      </div>
                      {a.motivo && (
                        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 italic border-t border-gray-100 dark:border-[rgba(255,255,255,0.05)] pt-2">
                          {a.motivo}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Edit modal ── */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#13131f] dark:border dark:border-[rgba(170,85,249,0.15)] rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
              <h2 className="font-semibold text-gray-900 dark:text-white">Editar cliente</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nome *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  placeholder="Nome completo"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Telefone / WhatsApp <span className="text-gray-400 dark:text-gray-600 font-normal">(opcional)</span></label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  inputMode="tel"
                  placeholder="(11) 99999-9999"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  placeholder="opcional"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Data de nascimento</label>
                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                />
              </div>
              {/* Segunda pessoa */}
              <div className="border border-gray-100 dark:border-[rgba(170,85,249,0.1)] rounded-xl p-4 space-y-3">
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Segunda pessoa (opcional)</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nome</label>
                    <input
                      value={form.person2Name}
                      onChange={(e) => setForm({ ...form, person2Name: e.target.value })}
                      className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                      placeholder="Nome da 2ª pessoa"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nascimento</label>
                    <input
                      type="date"
                      value={form.person2BirthDate}
                      onChange={(e) => setForm({ ...form, person2BirthDate: e.target.value })}
                      className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Observações</label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] resize-none"
                  placeholder="Anotações sobre a cliente..."
                />
              </div>

              <div className="flex gap-3 pt-2">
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
                  {saving ? "Salvando..." : "Salvar alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── WhatsApp modal ── */}
      {showWhatsModal && client && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#13131f] dark:border dark:border-[rgba(170,85,249,0.15)] rounded-2xl shadow-xl w-full max-w-md">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
              <div className="flex items-center gap-2">
                <MessageCircle size={18} className="text-green-500" />
                <h2 className="font-semibold text-gray-900 dark:text-white text-sm">Enviar WhatsApp</h2>
                <span className="text-xs text-gray-400 dark:text-gray-500">— {client.name}</span>
              </div>
              <button onClick={() => setShowWhatsModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Tipo de mensagem */}
              <div>
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">O que vai enviar?</p>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { mode: "free",    icon: <MessageCircle size={14} />, label: "Mensagem", color: "purple" },
                    { mode: "payment", icon: <Link2 size={14} />,         label: "Pagamento", color: "green" },
                    { mode: "loyalty", icon: <span className="text-sm">🎁</span>, label: "Fidelidade", color: "amber" },
                  ] as const).map(({ mode, icon, label, color }) => (
                    <button
                      key={mode}
                      onClick={() => { setWhatsMode(mode); setSelectedLink(null); setSelectedCard(null) }}
                      className={`flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                        whatsMode === mode
                          ? color === "green"  ? "bg-green-50 dark:bg-green-500/10 border-green-400 text-green-700 dark:text-green-400"
                          : color === "amber"  ? "bg-amber-50 dark:bg-amber-500/10 border-amber-400 text-amber-700 dark:text-amber-400"
                          :                     "bg-purple-50 dark:bg-purple-500/10 border-purple-400 text-purple-700 dark:text-purple-400"
                          : "border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-500 dark:text-gray-400 hover:border-gray-300"
                      }`}
                    >
                      {icon}
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selecionar link de pagamento */}
              {whatsMode === "payment" && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Selecionar link</p>
                  {paymentLinks.length === 0 ? (
                    <p className="text-sm text-gray-400 dark:text-gray-500 italic">
                      Nenhum link cadastrado.{" "}
                      <a href="/dashboard/configuracoes" target="_blank" className="text-purple-500 underline">Cadastrar em Configurações</a>
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {paymentLinks.map((l) => (
                        <button
                          key={l.id}
                          onClick={() => setSelectedLink(selectedLink?.id === l.id ? null : l)}
                          className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-colors ${
                            selectedLink?.id === l.id
                              ? "bg-green-50 dark:bg-green-500/10 border-green-400 text-green-700 dark:text-green-300"
                              : "border-gray-200 dark:border-[rgba(255,255,255,0.08)] hover:border-green-300 dark:hover:border-green-500/40"
                          }`}
                        >
                          <Link2 size={14} className={selectedLink?.id === l.id ? "text-green-500" : "text-gray-400"} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{l.name}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{l.url}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Cartão Fidelidade */}
              {whatsMode === "loyalty" && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Selecionar sessão</p>
                  {loyaltyCards.length === 0 ? (
                    <p className="text-sm text-gray-400 dark:text-gray-500 italic">
                      Nenhum cartão cadastrado.{" "}
                      <a href="/dashboard/configuracoes" target="_blank" className="text-purple-500 underline">Cadastrar em Configurações</a>
                    </p>
                  ) : (
                    <div className="grid grid-cols-5 gap-2">
                      {loyaltyCards.map((card) => (
                        <button
                          key={card.slot}
                          onClick={() => setSelectedCard(selectedCard?.slot === card.slot ? null : card)}
                          className={`relative rounded-xl overflow-hidden border-2 transition-all ${
                            selectedCard?.slot === card.slot
                              ? "border-amber-400 shadow-lg scale-105"
                              : "border-transparent hover:border-amber-300"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={card.imageUrl} alt={`Sessão ${card.slot}`} className="w-full aspect-square object-cover" />
                          <span className="absolute bottom-0 inset-x-0 bg-black/50 text-white text-[10px] font-bold text-center py-0.5">
                            Sessão {card.slot}
                          </span>
                          {selectedCard?.slot === card.slot && (
                            <span className="absolute top-1 right-1 bg-amber-400 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">✓</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedCard && (
                    <div className="mt-2 flex items-center gap-2">
                      <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1 flex-1">
                        {copiedCard ? "✅ Copiada! Agora clique em Abrir WhatsApp e cole." : "🎁 1º copie a imagem, depois abra o WhatsApp e cole."}
                      </p>
                      <button
                        type="button"
                        onClick={() => copyCardImage(selectedCard.imageUrl)}
                        className="shrink-0 text-xs px-2.5 py-1 rounded-lg font-medium transition
                          bg-amber-100 hover:bg-amber-200 text-amber-700
                          dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-400"
                      >
                        {copiedCard ? "✓ Copiado!" : "📋 Copiar"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Mensagem */}
              <div>
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                  {whatsMode === "payment" ? "Mensagem (opcional)" : "Mensagem"}
                </p>
                <textarea
                  rows={4}
                  value={whatsMsg}
                  onChange={(e) => setWhatsMsg(e.target.value)}
                  placeholder={
                    whatsMode === "payment"
                      ? `Olá ${client.name}! Segue o link para pagamento da sua sessão:`
                      : `Olá ${client.name}!`
                  }
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-xl px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 resize-none focus:outline-none focus:ring-2 focus:ring-green-400 dark:focus:ring-green-500/40"
                />
              </div>

              {/* Preview do link que será enviado */}
              {whatsMode === "payment" && selectedLink && (
                <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/30 rounded-xl px-3 py-2.5 text-xs text-green-700 dark:text-green-400 break-all">
                  <span className="font-semibold">Link que será enviado: </span>{selectedLink.url}
                </div>
              )}

              {/* Botão enviar */}
              <button
                onClick={sendWhatsApp}
                disabled={(whatsMode === "payment" && !selectedLink) || (whatsMode === "loyalty" && !selectedCard)}
                className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white py-2.5 rounded-xl text-sm font-semibold transition-colors"
              >
                <Send size={15} /> Abrir WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Drawer Leituras ── */}
      {showLeituras && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowLeituras(false)} />
          <div className="relative bg-white dark:bg-[#13131f] border-l border-gray-200 dark:border-[rgba(170,85,249,0.15)] w-80 max-w-full h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)] shrink-0">
              <div className="flex items-center gap-2">
                <BookOpen size={16} className="text-purple-600 dark:text-[#aa55f9]" />
                <h2 className="font-semibold text-gray-900 dark:text-white text-sm">Leituras disponíveis</h2>
              </div>
              <button onClick={() => setShowLeituras(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-4 space-y-3">
              {leiturasLoading ? (
                <p className="text-sm text-gray-400 text-center py-8">Carregando...</p>
              ) : leituras.length === 0 ? (
                <p className="text-sm text-gray-400 italic text-center py-8">Nenhum serviço cadastrado</p>
              ) : (
                leituras.map((s) => (
                  <div key={s.id} className="border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-xl overflow-hidden">
                    {s.imageUrl ? (
                      <div
                        className="w-full aspect-video overflow-hidden cursor-zoom-in"
                        onClick={() => setLeiturasLightbox(s.imageUrl!)}
                      >
                        <img src={s.imageUrl} alt={s.name} className="w-full h-full object-cover hover:scale-105 transition-transform duration-200" />
                      </div>
                    ) : (
                      <div className="w-full aspect-video bg-purple-50 dark:bg-[rgba(170,85,249,0.07)] flex items-center justify-center">
                        <Package size={28} className="text-purple-200 dark:text-[rgba(170,85,249,0.3)]" />
                      </div>
                    )}
                    <div className="p-3">
                      <p className="font-medium text-sm text-gray-900 dark:text-white">{s.name}</p>
                      {s.description && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-3">{s.description}</p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox leituras */}
      {leiturasLightbox && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4" onClick={() => setLeiturasLightbox(null)}>
          <button className="absolute top-4 right-4 text-white/70 hover:text-white" onClick={() => setLeiturasLightbox(null)}>
            <X size={28} />
          </button>
          <img
            src={leiturasLightbox}
            alt=""
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

    </div>
  )
}
