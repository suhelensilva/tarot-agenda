"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Plus, X, Package, Clock, Tag, FolderOpen, Pencil, Trash2, ImageIcon, LayoutGrid, List, Eye, EyeOff } from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import { usePlanFetch } from "@/components/upgrade-provider"

type Category = {
  id: string
  name: string
  services: { id: string }[]
}

type Service = {
  id: string
  name: string
  description: string | null
  price: number
  duration: number
  type: "ONE_TIME" | "MONTHLY" | "RECURRING"
  active: boolean
  showOnPublicLink: boolean
  imageUrl: string | null
  categoryId: string | null
  category: { id: string; name: string } | null
  _count: { appointments: number }
}

type FormData = {
  name: string
  description: string
  price: string
  free: boolean
  duration: string
  type: "ONE_TIME" | "MONTHLY" | "RECURRING"
  categoryId: string
  imageUrl: string
  showOnPublicLink: boolean
}

const empty: FormData = {
  name: "", description: "", price: "", free: false,
  duration: "60", type: "ONE_TIME", categoryId: "", imageUrl: "",
  showOnPublicLink: true,
}

const typeLabel = { ONE_TIME: "Avulso", MONTHLY: "Mensal", RECURRING: "Recorrente" }
const typeBadge = {
  ONE_TIME: "bg-blue-100 text-blue-700",
  MONTHLY: "bg-green-100 text-green-700",
  RECURRING: "bg-orange-100 text-orange-700",
}

export default function ServicosPage() {
  const [services, setServices] = useState<Service[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)

  // Service form
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [form, setForm] = useState<FormData>(empty)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Category management
  const [showCatForm, setShowCatForm] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [catName, setCatName] = useState("")
  const [savingCat, setSavingCat] = useState(false)
  const [creatingInlineCat, setCreatingInlineCat] = useState(false)
  const [inlineCatName, setInlineCatName] = useState("")

  // Collapsed categories
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  // View mode
  const [viewMode, setViewMode] = useState<"card" | "list">("card")
  const planFetch = usePlanFetch()

  // Lightbox
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  const fetchAll = useCallback(async () => {
    setLoading(true)
    const [sRes, cRes] = await Promise.all([
      fetch("/api/servicos"),
      fetch("/api/categorias"),
    ])
    const [sData, cData] = await Promise.all([sRes.json(), cRes.json()])
    setServices(Array.isArray(sData) ? sData : [])
    setCategories(Array.isArray(cData) ? cData : [])
    setLoading(false)
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  // ── Image upload ────────────────────────────────────────────────────────────

  async function handleImageUpload(file: File) {
    setUploading(true)
    setUploadError(null)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("folder", "servicos")
      const res = await planFetch("/api/upload", { method: "POST", body: fd })
      const data = await res.json()
      if (data.url) {
        setForm((f) => ({ ...f, imageUrl: data.url }))
      } else {
        setUploadError(data.error || "Erro ao enviar foto")
      }
    } catch {
      setUploadError("Erro ao enviar foto")
    } finally {
      setUploading(false)
    }
  }

  // ── Service form ────────────────────────────────────────────────────────────

  function openNew() {
    setEditing(null)
    setForm({ ...empty, categoryId: "__select__" })
    setCreatingInlineCat(false)
    setShowForm(true)
  }

  function openEdit(s: Service) {
    setEditing(s)
    setForm({
      name: s.name,
      description: s.description ?? "",
      price: s.price === 0 ? "" : String(s.price),
      free: s.price === 0,
      duration: String(s.duration),
      type: s.type,
      categoryId: s.categoryId ?? "",
      imageUrl: s.imageUrl ?? "",
      showOnPublicLink: s.showOnPublicLink,
    })
    setCreatingInlineCat(false)
    setShowForm(true)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const payload = {
      name: form.name,
      description: form.description || undefined,
      price: form.free ? 0 : parseFloat(form.price),
      duration: parseInt(form.duration),
      type: form.type,
      categoryId: form.categoryId && form.categoryId !== "__select__" ? form.categoryId : null,
      imageUrl: form.imageUrl || null,
      showOnPublicLink: form.showOnPublicLink,
    }
    const url = editing ? `/api/servicos/${editing.id}` : "/api/servicos"
    const method = editing ? "PUT" : "POST"
    const res = await planFetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
    setSaving(false)
    if (res.ok) {
      setShowForm(false)
      fetchAll()
    }
  }

  async function handleDeactivate(id: string) {
    if (!confirm("Desativar este serviço?")) return
    await fetch(`/api/servicos/${id}`, { method: "DELETE" })
    fetchAll()
  }

  async function handleReactivate(id: string) {
    await fetch(`/api/servicos/${id}`, { method: "PATCH" })
    fetchAll()
  }

  async function handlePermanentDelete(id: string) {
    if (!confirm("Excluir permanentemente?")) return
    await fetch(`/api/servicos/${id}?permanent=true`, { method: "DELETE" })
    fetchAll()
  }

  async function handleTogglePublic(id: string, current: boolean) {
    await fetch(`/api/servicos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showOnPublicLink: !current }),
    })
    fetchAll()
  }

  // ── Category form ───────────────────────────────────────────────────────────

  function openNewCat() {
    setEditingCat(null)
    setCatName("")
    setShowCatForm(true)
  }

  function openEditCat(c: Category) {
    setEditingCat(c)
    setCatName(c.name)
    setShowCatForm(true)
  }

  async function handleSaveCat(e: React.FormEvent) {
    e.preventDefault()
    setSavingCat(true)
    if (editingCat) {
      await fetch(`/api/categorias/${editingCat.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName }),
      })
    } else {
      const res = await planFetch("/api/categorias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName }),
      })
      if (!res.ok) {
        setSavingCat(false)
        return
      }
    }
    setSavingCat(false)
    setShowCatForm(false)
    fetchAll()
  }

  /** Cria a categoria direto da janela do produto e já deixa ela escolhida. */
  async function createInlineCat() {
    const name = inlineCatName.trim()
    if (!name) return
    setSavingCat(true)
    try {
      const res = await planFetch("/api/categorias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      })
      if (!res.ok) return
      const cat = await res.json()
      setCategories((prev) => [...prev, { ...cat, services: [] }].sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" })))
      setForm((f) => ({ ...f, categoryId: cat.id }))
      setCreatingInlineCat(false)
    } finally {
      setSavingCat(false)
    }
  }

  async function handleDeleteCat(c: Category) {
    const msg = c.services.length > 0
      ? `Excluir categoria "${c.name}"? Os ${c.services.length} serviço(s) vinculados ficarão sem categoria.`
      : `Excluir categoria "${c.name}"?`
    if (!confirm(msg)) return
    await fetch(`/api/categorias/${c.id}`, { method: "DELETE" })
    fetchAll()
  }

  // ── Group services ──────────────────────────────────────────────────────────

  // Sempre da leitura mais barata para a mais cara (empate: nome)
  const byPrice = (a: Service, b: Service) =>
    (Number(a.price) || 0) - (Number(b.price) || 0) || a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" })
  const active = services.filter((s) => s.active).sort(byPrice)
  const inactive = services.filter((s) => !s.active).sort(byPrice)

  // Group active by category
  const grouped: { id: string | null; name: string; services: Service[] }[] = []

  categories.forEach((cat) => {
    const svcs = active.filter((s) => s.categoryId === cat.id)
    if (svcs.length > 0) grouped.push({ id: cat.id, name: cat.name, services: svcs })
  })

  const uncategorized = active.filter((s) => !s.categoryId)
  if (uncategorized.length > 0) grouped.push({ id: null, name: "Sem categoria", services: uncategorized })

  function toggleCollapse(key: string) {
    setCollapsed((prev) => {
      const isOpen = prev[key] === false
      // Fecha tudo, e se estava fechado abre só esse
      const next: Record<string, boolean> = {}
      Object.keys(prev).forEach(k => { next[k] = true })
      if (!isOpen) next[key] = false
      return next
    })
  }

  return (
    <div className="p-4 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-5 md:mb-6">
        <div className="min-w-0">
          <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">Serviços</h1>
          <p className="text-gray-500 text-xs md:text-sm mt-0.5 whitespace-nowrap">{active.length} serviço{active.length !== 1 ? "s" : ""} ativo{active.length !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
          {/* View toggle */}
          <div className="flex items-center border border-gray-200 dark:border-[rgba(170,85,249,0.25)] rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode("card")}
              className={`p-2 transition-colors ${viewMode === "card" ? "bg-purple-600 text-white" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"}`}
              title="Cards"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-2 transition-colors ${viewMode === "list" ? "bg-purple-600 text-white" : "text-gray-400 hover:text-gray-600 hover:bg-gray-50"}`}
              title="Lista"
            >
              <List size={15} />
            </button>
          </div>
          <button
            onClick={openNewCat}
            title="Nova categoria"
            className="flex items-center gap-2 border border-gray-200 dark:border-[rgba(170,85,249,0.25)] text-gray-600 dark:text-gray-300 hover:border-purple-300 hover:text-purple-600 p-2 md:px-3 md:py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
          >
            <FolderOpen size={15} /> <span className="hidden md:inline">Nova categoria</span>
          </button>
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 md:gap-2 bg-purple-600 hover:bg-purple-500 text-white px-3 md:px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus size={16} /> <span className="md:hidden">Novo</span><span className="hidden md:inline">Novo serviço</span>
          </button>
        </div>
      </div>


      {/* Categories chips — abas */}
      {(categories.length > 0 || uncategorized.length > 0) && (
        <div className="flex flex-wrap gap-2 mb-6">
          {categories.map((c) => {
            const isOpen = collapsed[c.id] === false
            return (
              <div key={c.id} className={`group flex items-center gap-2 rounded-full px-4 py-1.5 shadow-sm transition-all cursor-pointer select-none border ${isOpen ? "bg-purple-600 border-purple-600" : "bg-white dark:bg-[rgba(170,85,249,0.08)] border-purple-200 dark:border-[rgba(170,85,249,0.25)] hover:border-purple-400 dark:hover:border-[rgba(170,85,249,0.5)]"}`}
                onClick={() => toggleCollapse(c.id)}
              >
                <span className={`text-sm font-medium ${isOpen ? "text-white" : "text-purple-600 dark:text-[#aa55f9]"}`}>{c.name}</span>
                <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${isOpen ? "bg-white/20 text-white" : "bg-purple-100 dark:bg-[rgba(170,85,249,0.2)] text-purple-500 dark:text-[#aa55f9]"}`}>{c.services.length}</span>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1" onClick={e => e.stopPropagation()}>
                  <button onClick={() => openEditCat(c)} className={`p-1 rounded-full transition-colors ${isOpen ? "text-white/70 hover:text-white hover:bg-white/20" : "text-purple-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.15)]"}`}><Pencil size={11} /></button>
                  <button onClick={() => handleDeleteCat(c)} className={`p-1 rounded-full transition-colors ${isOpen ? "text-white/70 hover:text-white hover:bg-white/20" : "text-purple-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"}`}><Trash2 size={11} /></button>
                </div>
              </div>
            )
          })}
          {uncategorized.length > 0 && (
            <div className={`flex items-center gap-2 rounded-full px-4 py-1.5 shadow-sm transition-all cursor-pointer select-none border ${collapsed["uncategorized"] === false ? "bg-purple-600 border-purple-600" : "bg-white dark:bg-[rgba(170,85,249,0.08)] border-purple-200 dark:border-[rgba(170,85,249,0.25)] hover:border-purple-400 dark:hover:border-[rgba(170,85,249,0.5)]"}`}
              onClick={() => toggleCollapse("uncategorized")}
            >
              <span className={`text-sm font-medium ${collapsed["uncategorized"] === false ? "text-white" : "text-purple-600 dark:text-[#aa55f9]"}`}>Sem categoria</span>
              <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${collapsed["uncategorized"] === false ? "bg-white/20 text-white" : "bg-purple-100 dark:bg-[rgba(170,85,249,0.2)] text-purple-500 dark:text-[#aa55f9]"}`}>{uncategorized.length}</span>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="text-center text-gray-400 py-12">Carregando...</div>
      ) : services.length === 0 ? (
        <div className="text-center py-16">
          <Package size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-gray-500 font-medium">Nenhum serviço cadastrado</p>
          <p className="text-gray-400 text-sm mt-1">Cadastre seus serviços para usar nos agendamentos</p>
        </div>
      ) : (
        <div className="space-y-6">

          {/* Active services grouped by category */}
          {grouped.map((group) => {
            const key = group.id ?? "uncategorized"
            const isCollapsed = collapsed[key] !== false
            if (isCollapsed) return null
            return (
              <div key={key} className="mb-6">
                <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-4">{group.name}</h2>
                {(
                  viewMode === "card" ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {group.services.map((s) => (
                        <ServiceCard key={s.id} service={s} onEdit={() => openEdit(s)} onDeactivate={() => handleDeactivate(s.id)} onTogglePublic={() => handleTogglePublic(s.id, s.showOnPublicLink)} onImageClick={setLightboxUrl} />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {group.services.map((s) => (
                        <ServiceRow key={s.id} service={s} onEdit={() => openEdit(s)} onDeactivate={() => handleDeactivate(s.id)} onTogglePublic={() => handleTogglePublic(s.id, s.showOnPublicLink)} onImageClick={setLightboxUrl} />
                      ))}
                    </div>
                  )
                )}
              </div>
            )
          })}

          {/* Inactive */}
          {inactive.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-400 dark:text-gray-500 mb-3">Desativados</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {inactive.map((s) => (
                  <div key={s.id} className="bg-gray-50 dark:bg-[rgba(255,255,255,0.03)] border border-gray-100 dark:border-[rgba(255,255,255,0.06)] rounded-xl p-5">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-500 dark:text-gray-400 truncate">{s.name}</p>
                        <p className="text-sm text-gray-400 dark:text-gray-500 mt-0.5">
                          {s.price === 0 ? "Gratuito" : formatCurrency(s.price)} · {s.duration} min
                        </p>
                      </div>
                      <span className="text-xs font-medium px-2 py-1 rounded-full bg-gray-200 dark:bg-white/10 text-gray-500 dark:text-gray-400 ml-2 shrink-0">Inativo</span>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => handleReactivate(s.id)} className="flex-1 text-sm border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-600 dark:text-[#aa55f9] hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.08)] py-1.5 rounded-lg transition-colors font-medium">Reativar</button>
                      <button onClick={() => handlePermanentDelete(s.id)} className="flex-1 text-sm border border-red-100 dark:border-red-500/20 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 py-1.5 rounded-lg transition-colors">Excluir</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Category modal ── */}
      {showCatForm && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#13131f] dark:border dark:border-[rgba(170,85,249,0.15)] rounded-2xl shadow-xl w-full max-w-sm">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
              <h2 className="font-semibold text-gray-900 dark:text-white">{editingCat ? "Editar categoria" : "Nova categoria"}</h2>
              <button onClick={() => setShowCatForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveCat} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nome da categoria *</label>
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  placeholder="Ex: Tarot Terapêutico, Rituais..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCatForm(false)} className="flex-1 border border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-600 dark:text-gray-400 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">Cancelar</button>
                <button type="submit" disabled={savingCat} className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                  {savingCat ? "Salvando..." : editingCat ? "Salvar" : "Criar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Service modal ── */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#13131f] dark:border dark:border-[rgba(170,85,249,0.15)] rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)] sticky top-0 bg-white dark:bg-[#13131f] z-10">
              <h2 className="font-semibold text-gray-900 dark:text-white">{editing ? "Editar serviço" : "Novo serviço"}</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><X size={18} /></button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">

              {/* Imagem */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Foto do serviço</label>
                <div
                  onClick={() => fileRef.current?.click()}
                  className="w-40 aspect-square mx-auto border-2 border-dashed border-gray-200 dark:border-[rgba(170,85,249,0.2)] rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-purple-300 dark:hover:border-[rgba(170,85,249,0.4)] hover:bg-purple-50/30 dark:hover:bg-[rgba(170,85,249,0.05)] transition-colors overflow-hidden relative"
                >
                  {form.imageUrl ? (
                    <>
                      <img src={form.imageUrl} alt="" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/0 hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                          e.stopPropagation()
                          setForm((f) => ({ ...f, imageUrl: "" }))
                          if (fileRef.current) fileRef.current.value = ""
                        }}
                          className="flex items-center gap-1.5 bg-red-500 hover:bg-red-600 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                        >
                          <X size={13} /> Remover foto
                        </button>
                      </div>
                    </>
                  ) : uploading ? (
                    <p className="text-sm text-purple-500">Enviando...</p>
                  ) : (
                    <>
                      <ImageIcon size={24} className="text-gray-300 mb-1" />
                      <p className="text-xs text-gray-400">Clique para adicionar foto</p>
                    </>
                  )}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    if (f.size > 5 * 1024 * 1024) {
                      setUploadError("Imagem muito grande. O tamanho máximo é 5MB. Reduza e tente novamente.")
                      return
                    }
                    handleImageUpload(f)
                  }}
                />
                {uploadError && (
                  <p className="text-xs text-red-500 mt-1">{uploadError}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nome do serviço *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                  placeholder="Ex: Leitura de Amor, Mapa Astral..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] resize-none"
                  placeholder="opcional"
                />
              </div>

              {/* Categoria */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Categoria</label>
                <select
                  value={creatingInlineCat ? "__create__" : form.categoryId}
                  onChange={(e) => {
                    if (e.target.value === "__create__") { setCreatingInlineCat(true); setInlineCatName(""); return }
                    setCreatingInlineCat(false)
                    setForm({ ...form, categoryId: e.target.value })
                  }}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[#1a1a2e] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                >
                  <option value="__select__" disabled>Selecione uma categoria</option>
                  <option value="__create__">+ Criar categoria</option>
                  <option value="">Sem categoria</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                {creatingInlineCat && (
                  <div className="flex gap-2 mt-2">
                    <input
                      autoFocus
                      value={inlineCatName}
                      onChange={(e) => setInlineCatName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createInlineCat() } }}
                      placeholder="Nome da nova categoria"
                      className="flex-1 border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    />
                    <button type="button" onClick={createInlineCat} disabled={!inlineCatName.trim() || savingCat}
                      className="px-3 py-2 rounded-lg text-sm font-medium text-white bg-purple-600 hover:bg-purple-500 disabled:opacity-50">
                      {savingCat ? "Criando..." : "Criar"}
                    </button>
                    <button type="button" onClick={() => setCreatingInlineCat(false)} className="px-2 text-gray-400 hover:text-gray-600">
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Preço (R$) *</label>
                  <div className="flex gap-2 mb-2">
                    <button type="button" onClick={() => setForm({ ...form, free: false, price: "" })}
                      className={`flex-1 text-xs font-medium py-1.5 rounded-lg border transition-colors ${!form.free ? "bg-purple-600 text-white border-purple-600" : "text-gray-500 dark:text-gray-400 border-gray-200 dark:border-[rgba(255,255,255,0.08)] hover:border-purple-300 hover:text-purple-600"}`}>
                      Pago
                    </button>
                    <button type="button" onClick={() => setForm({ ...form, free: true, price: "" })}
                      className={`flex-1 text-xs font-medium py-1.5 rounded-lg border transition-colors ${form.free ? "bg-green-500 text-white border-green-500" : "text-gray-500 dark:text-gray-400 border-gray-200 dark:border-[rgba(255,255,255,0.08)] hover:border-green-400 hover:text-green-600"}`}>
                      Gratuito
                    </button>
                  </div>
                  <input
                    required={!form.free}
                    disabled={form.free}
                    type="number" min="0" step="0.01"
                    value={form.free ? "" : form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)] disabled:bg-gray-50 dark:disabled:bg-white/[0.02] disabled:text-gray-400 dark:disabled:text-gray-600 disabled:cursor-not-allowed"
                    placeholder={form.free ? "Gratuito" : "0,00"}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Duração (min) *</label>
                  <input
                    required type="number" min="1"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-purple-400 dark:focus:ring-[rgba(170,85,249,0.4)]"
                    placeholder="60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(["ONE_TIME", "MONTHLY", "RECURRING"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setForm({ ...form, type: t })}
                      className={`py-2 rounded-lg text-sm font-medium border transition-colors ${form.type === t ? "bg-purple-600 text-white border-purple-600" : "border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-600 dark:text-gray-400 hover:border-purple-300"}`}>
                      {typeLabel[t]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visibilidade no link público */}
              <div className="flex items-center justify-between p-3 rounded-xl border border-gray-100 dark:border-[rgba(170,85,249,0.15)] bg-gray-50/50 dark:bg-[rgba(255,255,255,0.03)]">
                <div className="flex items-center gap-2">
                  {form.showOnPublicLink
                    ? <Eye size={15} className="text-purple-500 dark:text-[#aa55f9]" />
                    : <EyeOff size={15} className="text-gray-400 dark:text-gray-500" />}
                  <div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Visível no link público</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      {form.showOnPublicLink ? "Aparece para clientes no link de agendamento" : "Oculto no link de agendamento"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, showOnPublicLink: !f.showOnPublicLink }))}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    form.showOnPublicLink ? "bg-purple-500 dark:bg-[#aa55f9]" : "bg-gray-200 dark:bg-gray-700"
                  }`}
                >
                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transform transition-transform ${
                    form.showOnPublicLink ? "translate-x-4.5" : "translate-x-0.5"
                  }`} />
                </button>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 border border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-600 dark:text-gray-400 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">Cancelar</button>
                <button type="submit" disabled={saving || uploading} className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium transition-colors">
                  {saving ? "Salvando..." : editing ? "Salvar" : "Criar serviço"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            className="absolute top-4 right-4 text-white/70 hover:text-white"
            onClick={() => setLightboxUrl(null)}
          >
            <X size={28} />
          </button>
          <img
            src={lightboxUrl}
            alt=""
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}

// ── ServiceRow (list view) ─────────────────────────────────────────────────────

function ServiceRow({ service: s, onEdit, onDeactivate, onTogglePublic, onImageClick }: {
  service: Service
  onEdit: () => void
  onDeactivate: () => void
  onTogglePublic: () => void
  onImageClick?: (url: string) => void
}) {
  return (
    <div className="bg-white dark:bg-[#13131f] border border-gray-200 dark:border-[rgba(170,85,249,0.15)] rounded-xl flex items-center gap-4 px-4 py-3 hover:border-purple-200 hover:bg-purple-50/30 dark:hover:border-[rgba(170,85,249,0.3)] dark:hover:bg-[rgba(170,85,249,0.04)] transition-colors">
      {/* Thumb */}
      {s.imageUrl ? (
        <img
          src={s.imageUrl} alt={s.name}
          className="w-10 h-10 rounded-lg object-cover shrink-0 cursor-zoom-in"
          onClick={(e) => { e.stopPropagation(); onImageClick?.(s.imageUrl!) }}
        />
      ) : (
        <div className="w-10 h-10 rounded-lg bg-purple-50 dark:bg-[rgba(170,85,249,0.1)] flex items-center justify-center shrink-0">
          <Package size={18} className="text-purple-300 dark:text-[rgba(170,85,249,0.5)]" />
        </div>
      )}

      {/* Name + description */}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-900 dark:text-white truncate">{s.name}</p>
        {s.description && <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{s.description}</p>}
      </div>

      {/* Price */}
      <div className="shrink-0 text-sm font-semibold text-gray-900 dark:text-white w-24 text-right">
        {s.price === 0 ? <span className="text-green-600 dark:text-green-400">Gratuito</span> : formatCurrency(s.price)}
      </div>

      {/* Duration */}
      <div className="shrink-0 flex items-center gap-1 text-sm text-gray-400 dark:text-gray-500 w-16">
        <Clock size={13} />
        {s.duration}min
      </div>

      {/* Type badge */}
      <span className={`shrink-0 text-xs font-medium px-2 py-1 rounded-full ${typeBadge[s.type]}`}>
        {typeLabel[s.type]}
      </span>

      {/* Public link toggle */}
      <button
        onClick={onTogglePublic}
        title={s.showOnPublicLink ? "Ocultar do link público" : "Mostrar no link público"}
        className={`shrink-0 p-1.5 rounded-md transition-colors ${
          s.showOnPublicLink
            ? "text-purple-500 dark:text-[#aa55f9] hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.1)]"
            : "text-gray-300 dark:text-gray-600 hover:text-gray-500 hover:bg-gray-50 dark:hover:bg-white/5"
        }`}
      >
        {s.showOnPublicLink ? <Eye size={14} /> : <EyeOff size={14} />}
      </button>

      {/* Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <button onClick={onEdit} className="p-1.5 text-gray-400 hover:text-purple-600 dark:hover:text-[#aa55f9] rounded-md hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.1)] transition-colors" title="Editar">
          <Pencil size={14} />
        </button>
        <button onClick={onDeactivate} className="p-1.5 text-gray-400 hover:text-red-500 rounded-md hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors" title="Desativar">
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  )
}

// ── ServiceCard ────────────────────────────────────────────────────────────────

function ServiceCard({ service: s, onEdit, onDeactivate, onTogglePublic, onImageClick }: {
  service: Service
  onEdit: () => void
  onDeactivate: () => void
  onTogglePublic: () => void
  onImageClick?: (url: string) => void
}) {
  return (
    <div className="bg-white dark:bg-[#13131f] border border-gray-200 dark:border-[rgba(170,85,249,0.15)] rounded-xl overflow-hidden">
      {s.imageUrl && (
        <div className="w-full aspect-square overflow-hidden cursor-zoom-in" onClick={() => onImageClick?.(s.imageUrl!)}>
          <img src={s.imageUrl} alt={s.name} className="w-full h-full object-cover hover:scale-105 transition-transform duration-200" />
        </div>
      )}
      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-gray-900 dark:text-white truncate">{s.name}</p>
            {s.description && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">{s.description}</p>}
          </div>
          <div className="flex items-center gap-1.5 ml-2 shrink-0">
            {s.price === 0 && <span className="text-xs font-medium px-2 py-1 rounded-full bg-green-100 text-green-700">Gratuito</span>}
            <span className={`text-xs font-medium px-2 py-1 rounded-full ${typeBadge[s.type]}`}>{typeLabel[s.type]}</span>
          </div>
        </div>

        <div className="flex items-center gap-4 mb-4">
          <div className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300">
            <Tag size={13} className="text-gray-400" />
            {s.price === 0
              ? <span className="font-semibold text-green-600 dark:text-green-400">Gratuito</span>
              : <span className="font-semibold text-gray-900 dark:text-white">{formatCurrency(s.price)}</span>}
          </div>
          <div className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
            <Clock size={13} className="text-gray-400" />
            {s.duration} min
          </div>
          <div className="text-sm text-gray-400 dark:text-gray-500">{s._count.appointments} atend.</div>
        </div>

        <div className="flex gap-2 mb-3">
          <button onClick={onEdit} className="flex-1 text-sm border border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 py-1.5 rounded-lg transition-colors">Editar</button>
          <button onClick={onDeactivate} className="flex-1 text-sm border border-red-100 dark:border-red-500/20 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 py-1.5 rounded-lg transition-colors">Desativar</button>
        </div>

        {/* Public link toggle */}
        <button
          onClick={onTogglePublic}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border transition-colors text-left ${
            s.showOnPublicLink
              ? "border-purple-100 dark:border-[rgba(170,85,249,0.2)] bg-purple-50/50 dark:bg-[rgba(170,85,249,0.06)] hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.1)]"
              : "border-gray-100 dark:border-[rgba(255,255,255,0.06)] bg-gray-50/50 dark:bg-[rgba(255,255,255,0.02)] hover:bg-gray-50 dark:hover:bg-white/5"
          }`}
        >
          <span className={`flex items-center gap-1.5 text-xs font-medium ${
            s.showOnPublicLink ? "text-purple-600 dark:text-[#aa55f9]" : "text-gray-400 dark:text-gray-500"
          }`}>
            {s.showOnPublicLink ? <Eye size={12} /> : <EyeOff size={12} />}
            {s.showOnPublicLink ? "Visível no link público" : "Oculto no link público"}
          </span>
          <div className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
            s.showOnPublicLink ? "bg-purple-500 dark:bg-[#aa55f9]" : "bg-gray-200 dark:bg-gray-700"
          }`}>
            <span className={`inline-block h-3 w-3 rounded-full bg-white shadow-sm transform transition-transform ${
              s.showOnPublicLink ? "translate-x-3.5" : "translate-x-0.5"
            }`} />
          </div>
        </button>
      </div>
    </div>
  )
}
