"use client"

// Integrações → Anúncios da Meta: cola o token (usuário do sistema com ads_read) e escolhe as contas
// que entram no Planejamento de vendas. Depois de salvo, o token não volta para a tela.

import { useEffect, useState } from "react"
import Link from "next/link"
import { BarChart3, Eye, EyeOff, Loader2, Check, Copy, ChevronDown, ChevronUp, Unplug, KeyRound, Calculator } from "lucide-react"

export type MetaAdsAccount = { id: string; name: string; status: number }
export type MetaAdsState = {
  connected: boolean
  needsTable?: boolean
  adAccountIds?: string[]
  accounts?: MetaAdsAccount[]
  error?: string
}

const SQL = `CREATE TABLE IF NOT EXISTS meta_ads_connections (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "accessToken" TEXT NOT NULL,
  "adAccountIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE meta_ads_connections ENABLE ROW LEVEL SECURITY;`

const STATUS: Record<number, string> = {
  1: "Ativa", 2: "Desativada", 3: "Pagamento pendente", 7: "Em análise", 9: "Em carência", 100: "Fechando", 101: "Fechada",
}

const btnPrimary = "flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
const btnGhost = "flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[rgba(255,255,255,0.1)] hover:bg-gray-50 dark:hover:bg-white/5 px-3 py-2 rounded-lg transition-colors disabled:opacity-50"

export function MetaAdsCard() {
  const [state, setState] = useState<MetaAdsState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let alive = true
    fetch("/api/integracoes/meta-ads", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: MetaAdsState) => { if (alive) setState(d) })
      .catch(() => { if (alive) setError("Não foi possível carregar a ligação com a Meta.") })
    return () => { alive = false }
  }, [])

  async function send(method: "PUT" | "DELETE", body?: object) {
    setBusy(true)
    setError("")
    try {
      const r = await fetch("/api/integracoes/meta-ads", {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      })
      const d = await r.json()
      if (!r.ok) {
        setError(d.error ?? "Não foi possível salvar.")
        if (d.needsTable) setState({ connected: false, needsTable: true })
        return false
      }
      setState(d)
      return true
    } catch {
      setError("Erro de conexão. Tente de novo.")
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <MetaAdsCardView
      state={state}
      busy={busy}
      error={error}
      onConnect={(token) => send("PUT", { accessToken: token })}
      onSaveAccounts={(ids) => send("PUT", { adAccountIds: ids })}
      onDisconnect={() => (confirm("Desligar a Meta do Planejamento de vendas? O token salvo é apagado.") ? send("DELETE") : Promise.resolve(false))}
    />
  )
}

export function MetaAdsCardView({ state, busy, error, onConnect, onSaveAccounts, onDisconnect }: {
  state: MetaAdsState | null
  busy: boolean
  error: string
  onConnect: (token: string) => Promise<boolean>
  onSaveAccounts: (ids: string[]) => Promise<boolean>
  onDisconnect: () => Promise<boolean>
}) {
  const [token, setToken] = useState("")
  const [show, setShow] = useState(false)
  const [changing, setChanging] = useState(false)
  const [selected, setSelected] = useState<string[] | null>(null)
  const [howOpen, setHowOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const saved = state?.adAccountIds ?? []
  const chosen = selected ?? saved
  const dirty = selected != null && (selected.length !== saved.length || selected.some((id) => !saved.includes(id)))
  const showTokenForm = !!state && !state.needsTable && (!state.connected || changing)

  async function connect() {
    if (await onConnect(token.trim())) {
      setToken("")
      setShow(false)
      setChanging(false)
      setSelected(null)
    }
  }

  function toggle(id: string) {
    setSelected((cur) => {
      const base = cur ?? saved
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id]
    })
  }

  return (
    <div className="bg-white dark:bg-[#13131f] border border-gray-200 dark:border-[rgba(170,85,249,0.15)] rounded-xl p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 w-9 h-9 rounded-lg flex items-center justify-center shrink-0">
          <BarChart3 size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold text-gray-900 dark:text-white">Anúncios da Meta</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">Só leitura: puxa investimento, conversas e custo por conversa para o Planejamento de vendas</p>
        </div>
        {state?.connected && !state.error && (
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-full shrink-0">
            <Check size={12} /> Ligada
          </span>
        )}
      </div>

      {!state && (
        <div className="flex items-center gap-2 text-sm text-gray-400"><Loader2 size={15} className="animate-spin" /> Carregando…</div>
      )}

      {state?.needsTable && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-4 space-y-2">
          <p className="text-sm text-amber-800 dark:text-amber-200">
            Falta criar a tabela no banco: no Supabase, abra o <b>SQL Editor</b>, cole o comando abaixo e clique em Run. Depois recarregue esta página.
          </p>
          <pre className="text-[11px] leading-relaxed bg-white/80 dark:bg-black/30 text-gray-700 dark:text-gray-300 rounded-md p-3 overflow-x-auto">{SQL}</pre>
          <button onClick={() => { navigator.clipboard.writeText(SQL); setCopied(true); setTimeout(() => setCopied(false), 2000) }} className={btnGhost}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copiado" : "Copiar comando"}
          </button>
        </div>
      )}

      {state?.connected && state.error && (
        <p className="text-sm text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 rounded-lg px-3 py-2">{state.error}</p>
      )}

      {state?.connected && !changing && (state.accounts?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Contas que entram na conta do Planejamento</p>
          <div className="divide-y divide-gray-100 dark:divide-[rgba(255,255,255,0.06)] border border-gray-100 dark:border-[rgba(255,255,255,0.06)] rounded-lg">
            {state.accounts!.map((a) => (
              <label key={a.id} className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                <input type="checkbox" checked={chosen.includes(a.id)} onChange={() => toggle(a.id)} className="accent-blue-600 w-4 h-4" />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm text-gray-800 dark:text-gray-100 truncate">{a.name}</span>
                  <span className="block text-[11px] text-gray-400 font-mono">{a.id}</span>
                </span>
                <span className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${a.status === 1 ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400" : "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-gray-400"}`}>
                  {STATUS[a.status] ?? "Outro"}
                </span>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button onClick={async () => { if (await onSaveAccounts(chosen)) setSelected(null) }} disabled={busy || !dirty} className={btnPrimary}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Salvar contas
            </button>
            <Link href="/dashboard/relatorios/planejamento" className={btnGhost}><Calculator size={14} /> Abrir o Planejamento</Link>
          </div>
        </div>
      )}

      {showTokenForm && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Token da Meta (com permissão ads_read)</label>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <input value={token} onChange={(e) => setToken(e.target.value)} type={show ? "text" : "password"} placeholder="Cole aqui o token" autoComplete="off" spellCheck={false}
                className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] dark:text-gray-200 dark:placeholder-gray-600 rounded-lg px-3 py-2 pr-10 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400" />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Esconder token" : "Mostrar token"} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <button onClick={connect} disabled={busy || token.trim().length < 20} className={btnPrimary}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />} {state?.connected ? "Trocar token" : "Ligar"}
            </button>
            {changing && <button onClick={() => { setChanging(false); setToken("") }} className={btnGhost}>Cancelar</button>}
          </div>
          <p className="text-xs text-gray-400">O token fica guardado criptografado e não aparece mais aqui depois de salvo.</p>

          <button onClick={() => setHowOpen((v) => !v)} className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 pt-1">
            {howOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />} Como gerar o token
          </button>
          {howOpen && (
            <ol className="list-decimal pl-5 space-y-1.5 text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              <li>Em <b>business.facebook.com</b>, abra Configurações do negócio → Usuários → <b>Usuários do sistema</b> → Adicionar (pode ser Funcionário).</li>
              <li>No usuário criado, clique em <b>Atribuir ativos</b> → Contas de anúncios → marque as contas que você usa, com permissão de ver o desempenho.</li>
              <li>Clique em <b>Gerar novo token</b> → escolha um app (se não tiver, crie um em developers.facebook.com, tipo Empresa) → validade <b>Nunca</b> → marque <b>ads_read</b> → Gerar.</li>
              <li>Copie o token e cole aqui. Conta de outro portfólio só aparece se também for atribuída a esse usuário do sistema.</li>
            </ol>
          )}
        </div>
      )}

      {error && <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}

      {state?.connected && !changing && (
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-100 dark:border-[rgba(255,255,255,0.06)]">
          <button onClick={() => setChanging(true)} disabled={busy} className={`${btnGhost} mt-3`}><KeyRound size={14} /> Trocar token</button>
          <button onClick={() => onDisconnect()} disabled={busy} className={`${btnGhost} mt-3 text-rose-600 dark:text-rose-300`}><Unplug size={14} /> Desligar</button>
        </div>
      )}
    </div>
  )
}
