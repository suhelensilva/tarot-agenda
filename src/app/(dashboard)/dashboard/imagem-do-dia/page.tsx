"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  ImageIcon, Upload, Send, FlaskConical, Save, RefreshCw, ChevronLeft, ChevronRight,
  Trash2, X, AlertTriangle, CheckCircle2, Clock, Users, Plus,
} from "lucide-react"

type Settings = {
  enabled: boolean
  groupJid: string | null
  groupName: string | null
  sendTime: string
  lateLimit: string
  defaultCaption: string
  testMode: boolean
  testPhone: string | null
}
type DailyImage = {
  id: string
  date: string
  imageUrl: string
  caption: string
  status: "scheduled" | "queued" | "sent" | "failed" | "skipped"
  sentAt: string | null
  error: string | null
}
type Group = { id: string; name: string; size: number | null }
type Pendente = { file: File; date: string | null; preview: string }

const STATUS: Record<DailyImage["status"], { label: string; cls: string }> = {
  scheduled: { label: "Agendada", cls: "bg-purple-100 text-purple-700 dark:bg-[rgba(170,85,249,0.15)] dark:text-[#c79bff]" },
  queued: { label: "Saindo", cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  sent: { label: "Enviada", cls: "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300" },
  failed: { label: "Falhou", cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300" },
  skipped: { label: "Pulada", cls: "bg-gray-200 text-gray-600 dark:bg-white/10 dark:text-gray-300" },
}
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"]
const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"]

function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
function fmt(date: string) {
  const [y, m, d] = date.split("-")
  return `${d}/${m}/${y}`
}

/** Tenta achar a data no nome do arquivo: 2027-01-31, 2027_01_31, 31-01-2027, 31.01.2027 */
function dataDoNome(name: string): string | null {
  let m = name.match(/(20\d{2})[-_.](\d{2})[-_.](\d{2})/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  m = name.match(/(\d{2})[-_.](\d{2})[-_.](20\d{2})/)
  if (m) return `${m[3]}-${m[2]}-${m[1]}`
  return null
}

/** Reduz pra no máximo 1080px de largura em JPG: fica leve e com boa qualidade no celular. */
async function reduzir(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1080 / bmp.width)
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao converter"))), "image/jpeg", 0.86))
}

async function subir(file: File): Promise<string> {
  const blob = await reduzir(file)
  const fd = new FormData()
  fd.append("file", new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }))
  fd.append("folder", "imagem-do-dia")
  const r = await fetch("/api/upload", { method: "POST", body: fd })
  const d = await r.json()
  if (!r.ok) throw new Error(d.error ?? "Erro no upload")
  return d.url
}

const card = "bg-white dark:bg-[rgba(255,255,255,0.03)] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-5"
const input = "w-full rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-sm text-gray-900 dark:text-white outline-none focus:border-purple-400"
const btn = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-opacity hover:opacity-85 disabled:opacity-50"
const btnMain = `${btn} bg-purple-600 text-white`
const btnSoft = `${btn} bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200`

export default function ImagemDoDiaPage() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [images, setImages] = useState<DailyImage[]>([])
  const [today, setToday] = useState("")
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [loadingGroups, setLoadingGroups] = useState(false)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [month, setMonth] = useState<{ y: number; m: number } | null>(null)
  const [aberto, setAberto] = useState<string | null>(null)

  // Upload em lote
  const fileRef = useRef<HTMLInputElement>(null)
  const [modo, setModo] = useState<"nome" | "sequencia">("nome")
  const [inicio, setInicio] = useState("")
  const [pendentes, setPendentes] = useState<Pendente[]>([])
  const [enviando, setEnviando] = useState<{ feitas: number; total: number } | null>(null)

  type Dados = { settings: Settings; images: DailyImage[]; today: string }
  const buscar = (): Promise<Dados> => fetch("/api/imagem-do-dia", { cache: "no-store" }).then((r) => r.json())
  async function carregar() { aplicar(await buscar()) }
  function aplicar(d: Dados) {
    setSettings(d.settings)
    setImages(d.images)
    setToday(d.today)
    setInicio((v) => v || d.today)
    setMonth((v) => v ?? { y: Number(d.today.slice(0, 4)), m: Number(d.today.slice(5, 7)) - 1 })
  }
  useEffect(() => {
    let ativo = true
    buscar().then((d) => { if (ativo) aplicar(d) }).catch(() => {})
    return () => { ativo = false }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const porDia = useMemo(() => new Map(images.map((i) => [i.date, i])), [images])
  const hoje = porDia.get(today)
  const faltando = useMemo(() => {
    if (!today) return []
    const out: string[] = []
    for (let i = 0; i < 14; i++) { const d = addDays(today, i); if (!porDia.has(d)) out.push(d) }
    return out
  }, [porDia, today])
  const ultimoDia = images.length ? images[images.length - 1].date : null

  function aviso(ok: boolean, text: string) {
    setMsg({ ok, text })
    setTimeout(() => setMsg(null), 6000)
  }

  async function salvar(patch: Partial<Settings>) {
    setSaving(true)
    try {
      const r = await fetch("/api/imagem-do-dia", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setSettings(d)
      aviso(true, "Salvo")
    } catch (e) {
      aviso(false, e instanceof Error ? e.message : "Erro ao salvar")
    } finally { setSaving(false) }
  }

  async function buscarGrupos() {
    setLoadingGroups(true)
    try {
      const r = await fetch("/api/imagem-do-dia/grupos", { cache: "no-store" })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setGroups(d.groups)
    } catch (e) {
      aviso(false, e instanceof Error ? e.message : "Erro ao buscar grupos")
    } finally { setLoadingGroups(false) }
  }

  async function mandar(date: string, teste: boolean) {
    if (!teste && !confirm("Mandar a imagem de hoje no grupo agora? Ela não sai de novo às " + settings?.sendTime + ".")) return
    const r = await fetch("/api/imagem-do-dia/enviar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, teste }) })
    const d = await r.json()
    if (!r.ok) return aviso(false, d.error ?? "Erro")
    aviso(true, teste ? "Teste na fila: chega no seu número em instantes" : "Saindo no grupo agora")
    setTimeout(carregar, 4000)
  }

  function escolherArquivos(files: FileList | null) {
    if (!files?.length) return
    const lista = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }))
    setPendentes(lista.map((file) => ({ file, date: null, preview: URL.createObjectURL(file) })))
  }

  // Qual dia cada arquivo vai ocupar
  const distribuidos: Pendente[] = useMemo(() => {
    if (modo === "nome") return pendentes.map((p) => ({ ...p, date: dataDoNome(p.file.name) }))
    return pendentes.map((p, i) => ({ ...p, date: inicio ? addDays(inicio, i) : null }))
  }, [pendentes, modo, inicio])
  const semData = distribuidos.filter((p) => !p.date).length
  const sobrescreve = distribuidos.filter((p) => p.date && porDia.has(p.date)).length

  async function salvarLote() {
    const validos = distribuidos.filter((p) => p.date)
    if (!validos.length) return
    setEnviando({ feitas: 0, total: validos.length })
    const items: { date: string; imageUrl: string }[] = []
    try {
      for (const p of validos) {
        items.push({ date: p.date!, imageUrl: await subir(p.file) })
        setEnviando({ feitas: items.length, total: validos.length })
      }
      const r = await fetch("/api/imagem-do-dia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      aviso(true, `${d.salvas} imagens agendadas` + (d.travadas.length ? `. ${d.travadas.length} dias já tinham sido enviados e ficaram como estavam` : ""))
      pendentes.forEach((p) => URL.revokeObjectURL(p.preview))
      setPendentes([])
      if (fileRef.current) fileRef.current.value = ""
      await carregar()
    } catch (e) {
      aviso(false, (e instanceof Error ? e.message : "Erro") + ` (subiram ${items.length} de ${validos.length})`)
    } finally { setEnviando(null) }
  }

  if (!settings || !month) return <div className="p-8 text-sm text-gray-500">Carregando…</div>

  // Grade do mês
  const primeiro = new Date(Date.UTC(month.y, month.m, 1))
  const diasNoMes = new Date(Date.UTC(month.y, month.m + 1, 0)).getUTCDate()
  const celulas: (string | null)[] = Array(primeiro.getUTCDay()).fill(null)
  for (let d = 1; d <= diasNoMes; d++) celulas.push(`${month.y}-${String(month.m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`)
  const mudarMes = (n: number) => setMonth((v) => { if (!v) return v; const t = v.m + n; return { y: v.y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 } })

  const sel = aberto ? porDia.get(aberto) : null

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-[rgba(170,85,249,0.15)] flex items-center justify-center">
            <ImageIcon size={20} className="text-purple-600 dark:text-[#aa55f9]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Imagem do dia</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">Uma imagem por dia no grupo do WhatsApp, às {settings.sendTime}</p>
          </div>
        </div>
        <button
          onClick={() => {
            if (!settings.enabled && !settings.groupJid) return aviso(false, "Escolha o grupo antes de ligar")
            salvar({ enabled: !settings.enabled })
          }}
          disabled={saving}
          className={`${btn} ${settings.enabled ? "bg-green-600 text-white" : "bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-gray-200"}`}
        >
          <span className={`w-2 h-2 rounded-full ${settings.enabled ? "bg-white" : "bg-gray-400"}`} />
          {settings.enabled ? "Ligado: envia todo dia" : "Desligado"}
        </button>
      </div>

      {msg && (
        <div className={`rounded-xl px-4 py-2.5 text-sm ${msg.ok ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-300" : "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300"}`}>
          {msg.text}
        </div>
      )}

      {faltando.length > 0 && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            {faltando[0] === today ? <b>Hoje está sem imagem. </b> : null}
            Faltam imagens em {faltando.length} dos próximos 14 dias
            {faltando.length <= 6 ? `: ${faltando.map(fmt).join(", ")}` : ` (a partir de ${fmt(faltando[0])})`}. Dia sem imagem não envia nada.
          </div>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {/* Hoje */}
        <div className={card}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-gray-900 dark:text-white">Hoje, {today && fmt(today)}</h2>
            {hoje && <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS[hoje.status].cls}`}>{STATUS[hoje.status].label}</span>}
          </div>
          {hoje ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={hoje.imageUrl} alt="Imagem de hoje" className="w-full max-h-72 object-contain rounded-xl bg-gray-50 dark:bg-white/5" />
              {hoje.error && <p className="mt-2 text-xs text-red-600 dark:text-red-300">{hoje.error}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => mandar(today, true)} className={btnSoft}><FlaskConical size={15} /> Teste no meu número</button>
                {hoje.status === "scheduled" && (
                  <button onClick={() => mandar(today, false)} className={btnMain}><Send size={15} /> Mandar agora no grupo</button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-500 dark:text-gray-400">Sem imagem pra hoje.</p>
              <button onClick={() => setAberto(today)} className={`${btnSoft} mt-3`}><Upload size={15} /> Colocar imagem</button>
            </>
          )}
        </div>

        {/* Configuração */}
        <div className={card}>
          <h2 className="font-semibold text-gray-900 dark:text-white mb-3">Configuração</h2>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400 flex items-center gap-1"><Users size={13} /> Grupo</label>
              <div className="mt-1 flex gap-2">
                {groups ? (
                  <select
                    className={input}
                    value={settings.groupJid ?? ""}
                    onChange={(e) => {
                      const g = groups.find((x) => x.id === e.target.value)
                      salvar({ groupJid: g?.id ?? null, groupName: g?.name ?? null })
                    }}
                  >
                    <option value="">Escolha o grupo…</option>
                    {groups.map((g) => <option key={g.id} value={g.id}>{g.name}{g.size ? ` (${g.size})` : ""}</option>)}
                  </select>
                ) : (
                  <div className={`${input} text-gray-600 dark:text-gray-300`}>{settings.groupName ?? "Nenhum grupo escolhido"}</div>
                )}
                <button onClick={buscarGrupos} disabled={loadingGroups} className={btnSoft} title="Buscar grupos do WhatsApp">
                  <RefreshCw size={15} className={loadingGroups ? "animate-spin" : ""} /> {groups ? "" : "Trocar"}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400 flex items-center gap-1"><Clock size={13} /> Horário</label>
                <input type="time" className={`${input} mt-1`} value={settings.sendTime} onChange={(e) => setSettings({ ...settings, sendTime: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 dark:text-gray-400" title="Se o servidor ficar fora do ar e a imagem não sair até esse horário, ela é pulada">Se atrasar, mandar até</label>
                <input type="time" className={`${input} mt-1`} value={settings.lateLimit} onChange={(e) => setSettings({ ...settings, lateLimit: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Legenda padrão (opcional, vai junto com a imagem)</label>
              <textarea rows={2} className={`${input} mt-1`} value={settings.defaultCaption} onChange={(e) => setSettings({ ...settings, defaultCaption: e.target.value })} placeholder="Ex.: Bom dia! Sua mensagem de hoje" />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Meu número (para os testes)</label>
              <input className={`${input} mt-1`} value={settings.testPhone ?? ""} onChange={(e) => setSettings({ ...settings, testPhone: e.target.value || null })} placeholder="(11) 99999-9999" />
            </div>
            <button
              onClick={() => salvar({ sendTime: settings.sendTime, lateLimit: settings.lateLimit, defaultCaption: settings.defaultCaption, testPhone: settings.testPhone })}
              disabled={saving}
              className={btnMain}
            >
              <Save size={15} /> Salvar
            </button>
          </div>
        </div>
      </div>

      {/* Subir imagens */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-semibold text-gray-900 dark:text-white">Subir imagens</h2>
          {ultimoDia && <span className="text-xs text-gray-500 dark:text-gray-400">Tem imagem agendada até {fmt(ultimoDia)}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-700 dark:text-gray-300">
          <label className="flex items-center gap-2">
            <input type="radio" checked={modo === "nome"} onChange={() => setModo("nome")} /> Pela data no nome do arquivo <span className="text-xs text-gray-400">(2027-01-31.jpg)</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={modo === "sequencia"} onChange={() => setModo("sequencia")} /> Em sequência, um por dia, a partir de
            <input type="date" className="rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 px-2 py-1 text-sm" value={inicio} onChange={(e) => { setInicio(e.target.value); setModo("sequencia") }} />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => escolherArquivos(e.target.files)} />
          <button onClick={() => fileRef.current?.click()} className={btnSoft}><Upload size={15} /> Escolher imagens</button>
          {pendentes.length > 0 && (
            <button onClick={salvarLote} disabled={!!enviando || distribuidos.every((p) => !p.date)} className={btnMain}>
              {enviando ? `Subindo ${enviando.feitas} de ${enviando.total}…` : `Agendar ${distribuidos.length - semData} imagens`}
            </button>
          )}
        </div>
        {pendentes.length > 0 && (
          <>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              {modo === "sequencia" ? "Ordem pelo nome do arquivo (001, 002, 003…). " : ""}
              {semData > 0 && <span className="text-red-600 dark:text-red-300">{semData} sem data no nome (ficam de fora). </span>}
              {sobrescreve > 0 && <span className="text-amber-600 dark:text-amber-300">{sobrescreve} vão trocar a imagem que já estava no dia. </span>}
            </p>
            <div className="mt-2 grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-72 overflow-y-auto">
              {distribuidos.map((p, i) => (
                <div key={i} className="text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.preview} alt="" className={`w-full aspect-square object-cover rounded-lg ${p.date ? "" : "opacity-40"}`} />
                  <div className={`text-[11px] mt-0.5 ${p.date ? "text-gray-600 dark:text-gray-300" : "text-red-500"}`}>{p.date ? fmt(p.date).slice(0, 5) : "sem data"}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Calendário */}
      <div className={card}>
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => mudarMes(-1)} className={btnSoft}><ChevronLeft size={16} /></button>
          <h2 className="font-semibold text-gray-900 dark:text-white">{MESES[month.m]} {month.y}</h2>
          <button onClick={() => mudarMes(1)} className={btnSoft}><ChevronRight size={16} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {SEMANA.map((s, i) => <div key={i} className="text-[11px] font-semibold text-gray-400">{s}</div>)}
          {celulas.map((d, i) => {
            if (!d) return <div key={i} />
            const img = porDia.get(d)
            const passado = d < today
            const vazio = !img && !passado
            return (
              <button
                key={i}
                onClick={() => (img || vazio) && setAberto(d)}
                title={vazio ? `Colocar imagem no dia ${fmt(d)}` : undefined}
                className={`relative aspect-square rounded-lg overflow-hidden border text-left ${
                  d === today ? "border-purple-500 border-2" : "border-gray-100 dark:border-white/10"
                } ${vazio ? "bg-amber-50/60 dark:bg-amber-500/5 hover:opacity-70" : "bg-gray-50 dark:bg-white/5"} ${img || vazio ? "cursor-pointer" : "cursor-default"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img && <img src={img.imageUrl} alt="" className={`absolute inset-0 w-full h-full object-cover ${passado ? "opacity-60" : ""}`} />}
                <span className={`absolute top-0.5 left-1 text-[11px] font-semibold ${img ? "text-white drop-shadow" : "text-gray-400"}`}>{Number(d.slice(8))}</span>
                {vazio && <Plus size={18} className="absolute inset-0 m-auto text-gray-400" />}
                {img?.status === "sent" && <CheckCircle2 size={14} className="absolute bottom-0.5 right-0.5 text-green-400 drop-shadow" />}
                {(img?.status === "failed" || img?.status === "skipped") && <AlertTriangle size={14} className="absolute bottom-0.5 right-0.5 text-red-400 drop-shadow" />}
              </button>
            )
          })}
        </div>
      </div>

      {sel && (
        <DiaModal
          img={sel}
          isToday={sel.date === today}
          onClose={() => setAberto(null)}
          onTeste={() => mandar(sel.date, true)}
          onChanged={async (t) => { if (t) aviso(true, t); await carregar() }}
          onError={(t) => aviso(false, t)}
        />
      )}
      {aberto && !sel && (
        <NovaImagemModal
          key={aberto}
          date={aberto}
          isToday={aberto === today}
          settings={settings}
          onClose={() => setAberto(null)}
          onSaved={async () => { await carregar(); setAberto(null); aviso(true, `Imagem colocada no dia ${fmt(aberto)}`) }}
        />
      )}
    </div>
  )
}

function DiaModal({ img, isToday, onClose, onTeste, onChanged, onError }: {
  img: DailyImage
  isToday: boolean
  onClose: () => void
  onTeste: () => void
  onChanged: (msg?: string) => Promise<void>
  onError: (msg: string) => void
}) {
  const [caption, setCaption] = useState(img.caption)
  const [busy, setBusy] = useState(false)
  const trocarRef = useRef<HTMLInputElement>(null)
  const travada = img.status === "sent" || img.status === "queued"

  async function salvarLegenda() {
    setBusy(true)
    await fetch("/api/imagem-do-dia", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: img.date, caption }) })
    await onChanged("Legenda salva")
    setBusy(false)
  }
  async function trocar(file?: File) {
    if (!file) return
    setBusy(true)
    try {
      const url = await subir(file)
      const r = await fetch("/api/imagem-do-dia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ date: img.date, imageUrl: url, caption }] }) })
      if (!r.ok) throw new Error((await r.json()).error)
      await onChanged("Imagem trocada")
    } catch (e) { onError(e instanceof Error ? e.message : "Erro") } finally { setBusy(false) }
  }
  async function remover() {
    if (!confirm(`Tirar a imagem do dia ${fmt(img.date)}? Nesse dia não vai nada pro grupo.`)) return
    setBusy(true)
    await fetch(`/api/imagem-do-dia?date=${img.date}`, { method: "DELETE" })
    await onChanged("Imagem removida")
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-white dark:bg-[#1a1324] rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 dark:text-white">{fmt(img.date)}{isToday ? " (hoje)" : ""}</h3>
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS[img.status].cls}`}>{STATUS[img.status].label}</span>
            <button onClick={onClose} className="text-gray-400 hover:opacity-70"><X size={18} /></button>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img.imageUrl} alt="" className="w-full max-h-80 object-contain rounded-xl bg-gray-50 dark:bg-white/5" />
        {img.error && <p className="text-xs text-red-600 dark:text-red-300">{img.error}</p>}
        <div>
          <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Legenda deste dia (vazia = usa a padrão)</label>
          <textarea rows={2} className={`${input} mt-1`} value={caption} onChange={(e) => setCaption(e.target.value)} disabled={travada} />
        </div>
        <div className="flex flex-wrap gap-2">
          {!travada && <button onClick={salvarLegenda} disabled={busy} className={btnMain}><Save size={15} /> Salvar legenda</button>}
          <button onClick={onTeste} className={btnSoft}><FlaskConical size={15} /> Teste no meu número</button>
          {!travada && (
            <>
              <input ref={trocarRef} type="file" accept="image/*" className="hidden" onChange={(e) => trocar(e.target.files?.[0])} />
              <button onClick={() => trocarRef.current?.click()} disabled={busy} className={btnSoft}><Upload size={15} /> Trocar</button>
              <button onClick={remover} disabled={busy} className={`${btn} text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10`}><Trash2 size={15} /> Remover</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** Dia vazio do calendário: escolhe uma imagem, confere e salva só naquele dia. */
function NovaImagemModal({ date, isToday, settings, onClose, onSaved }: {
  date: string
  isToday: boolean
  settings: Settings
  onClose: () => void
  onSaved: () => Promise<void>
}) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [caption, setCaption] = useState("")
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  function escolher(f?: File) {
    if (!f) return
    setErro(null)
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }
  async function salvar() {
    if (!file) return
    setBusy(true)
    setErro(null)
    try {
      const imageUrl = await subir(file)
      const r = await fetch("/api/imagem-do-dia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: [{ date, imageUrl, caption }] }) })
      if (!r.ok) throw new Error((await r.json()).error)
      await onSaved()
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao subir a imagem")
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => !busy && onClose()}>
      <div className="w-full max-w-md bg-white dark:bg-[#1a1324] rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 dark:text-white">{fmt(date)}{isToday ? " (hoje)" : ""}</h3>
          <button onClick={onClose} disabled={busy} className="text-gray-400 hover:opacity-70"><X size={18} /></button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { escolher(e.target.files?.[0]); e.target.value = "" }} />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="w-full rounded-xl border border-dashed border-gray-300 dark:border-white/15 bg-gray-50 dark:bg-white/5 overflow-hidden hover:opacity-85"
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="w-full max-h-80 object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-2 py-12 text-sm text-gray-500 dark:text-gray-400"><Upload size={22} /> Escolher imagem</span>
          )}
        </button>
        <div>
          <label className="text-xs font-medium text-gray-500 dark:text-gray-400">Legenda deste dia (vazia = usa a padrão)</label>
          <textarea rows={2} maxLength={1000} className={`${input} mt-1`} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </div>
        {isToday && settings.enabled && (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            Se já passou das {settings.sendTime}, ela sai no grupo assim que salvar. Depois das {settings.lateLimit}, não sai mais hoje.
          </p>
        )}
        {erro && <p className="text-xs text-red-600 dark:text-red-300">{erro}</p>}
        <button onClick={salvar} disabled={!file || busy} className={btnMain}><Save size={15} /> {busy ? "Subindo…" : "Salvar neste dia"}</button>
      </div>
    </div>
  )
}
