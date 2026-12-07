"use client"

// Planejamento de vendas: calculadora para quem vende leitura (serviço) com anúncio e recompras.
// As contas ficam em @/lib/planejamento (testadas à parte); aqui é só a tela.

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import {
  ArrowLeft, Megaphone, MessageCircle, UserPlus, Wallet, Repeat, Users, BookHeart, PiggyBank, Receipt,
  Heart, Sparkles, Info, Plus, X, RotateCcw, CalendarCheck, TrendingUp, TrendingDown, HandCoins,
  ChevronRight, ChevronDown, Undo2, Gem, Target, Coins,
} from "lucide-react"
import {
  type PlanInput, type MixService, type RealNumbers, type PlanResult, type MonthResult,
  EMPTY_PLAN, simulate, mixShare, mixTicket, applyRealNumbers, normalizePlan, parseBR,
} from "@/lib/planejamento"

// ── Visual ────────────────────────────────────────────────────────────────────

const card = "relative rounded-3xl border border-purple-100/80 dark:border-[rgba(170,85,249,0.16)] bg-white dark:bg-[#110d22] shadow-[0_8px_30px_rgba(124,58,237,0.07)] dark:shadow-[0_0_40px_rgba(168,85,247,0.06)]"
const fieldBox = "flex items-center gap-1 rounded-xl border border-purple-100 dark:border-[rgba(170,85,249,0.2)] bg-white dark:bg-[#1a1530] px-2.5 focus-within:ring-2 focus-within:ring-purple-400 transition-shadow"
const chip = (on: boolean) =>
  `px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
    on
      ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_0_14px_rgba(192,38,211,0.35)]"
      : "bg-purple-50/70 dark:bg-white/5 text-gray-600 dark:text-gray-300 hover:bg-purple-100 dark:hover:bg-white/10"
  }`
const axisTick = { fontSize: 11, fill: "rgba(140,140,170,0.85)" }

const NEW_COLOR = "#8b5cf6"
const REPEAT_COLOR = "#ec4899"
const PROFIT_COLOR = "#10b981"
const AD_COLOR = "#f43f5e"

// ── Formatos ──────────────────────────────────────────────────────────────────

const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]

function brl(v: number, cents = true) {
  const x = Number.isFinite(v) && Math.abs(v) >= 0.005 ? v : 0
  return new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: "BRL",
    minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0,
  }).format(cents ? x : Math.round(x))
}
const int = (v: number) => Math.round(Number.isFinite(v) ? v : 0).toLocaleString("pt-BR")
const dec = (v: number, digits = 1) => (Number.isFinite(v) ? v : 0).toLocaleString("pt-BR", { maximumFractionDigits: digits })
const pct = (v: number) => `${dec(v)}%`
/** "1 leitura", "1,4 leituras" (singular só quando aparece 1) */
const qty = (v: number, one: string, many: string) => `${dec(v)} ${dec(v) === "1" ? one : many}`
const kfmt = (v: number) => (Math.abs(v) >= 1000 ? `R$${dec(v / 1000)}k` : `R$${Math.round(v)}`)

/** Mês atual (YYYY-MM) no relógio de Brasília. */
function currentMonthKey() {
  const w = new Date(Date.now() - 3 * 3600_000)
  return `${w.getUTCFullYear()}-${String(w.getUTCMonth() + 1).padStart(2, "0")}`
}

function monthLabels(start: string, count: number) {
  const [y, m] = (start || currentMonthKey()).split("-").map(Number)
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i, 1))
    return `${MONTHS_SHORT[d.getUTCMonth()]}/${String(d.getUTCFullYear()).slice(2)}`
  })
}

/** ["2026-09","2026-10","2026-11"] → "setembro, outubro e novembro" */
function monthsText(keys: string[]) {
  const names = keys.map((k) => MONTHS_LONG[Number(k.split("-")[1]) - 1] ?? k)
  if (names.length <= 1) return names[0] ?? ""
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `s${Date.now()}${Math.random()}`
}

// ── Guardar no aparelho ───────────────────────────────────────────────────────

const STORAGE_VERSION = 1

function readSaved(key: string): PlanInput | null {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const data = JSON.parse(raw)
    return data && data.v === STORAGE_VERSION ? normalizePlan(data.plan) : null
  } catch {
    return null
  }
}

// ── Tela ──────────────────────────────────────────────────────────────────────

type Props = {
  /** Chave do localStorage (uma por conta). */
  storageKey: string
  /** Busca os números reais da agenda. Precisa ser estável (função fora do componente ou useCallback). */
  loadReal: () => Promise<RealNumbers | null>
}

export function PlanejamentoVendas({ storageKey, loadReal }: Props) {
  const [plan, setPlan] = useState<PlanInput>(EMPTY_PLAN)
  const [real, setReal] = useState<RealNumbers | null>(null)
  const [ready, setReady] = useState(false)
  const [startKey, setStartKey] = useState("")
  const [notice, setNotice] = useState("")
  const [loadingMonth, setLoadingMonth] = useState(false)
  const [specificMonth, setSpecificMonth] = useState("")

  // Abre com o plano salvo; na primeira vez, já preenchido com os números reais
  useEffect(() => {
    let alive = true
    ;(async () => {
      const saved = readSaved(storageKey)
      let r: RealNumbers | null = null
      try { r = await loadReal() } catch { r = null }
      if (!alive) return
      setStartKey(currentMonthKey())
      setReal(r)
      if (saved) setPlan(saved)
      else if (r) {
        setPlan(applyRealNumbers(EMPTY_PLAN, r))
        if (r.hasData) {
          setNotice(r.meta?.ok
            ? `Já preenchi com a média de ${monthsText(r.months)}: agenda e anúncios da Meta.`
            : `Já preenchi com a média de ${monthsText(r.months)}. Falta o custo por conversa e quantas fecham: esses estão no Gerenciador de Anúncios (ou ligue a Meta em Integrações).`)
        }
      }
      setReady(true)
    })()
    return () => { alive = false }
  }, [storageKey, loadReal])

  // Salva sozinho a cada mudança
  useEffect(() => {
    if (!ready) return
    const t = window.setTimeout(() => {
      try { window.localStorage.setItem(storageKey, JSON.stringify({ v: STORAGE_VERSION, plan })) } catch { /* aparelho sem espaço: segue sem salvar */ }
    }, 300)
    return () => window.clearTimeout(t)
  }, [plan, ready, storageKey])

  const result = useMemo(() => simulate(plan), [plan])
  const labels = useMemo(() => monthLabels(startKey, result.months.length), [startKey, result.months.length])

  const update = (patch: Partial<PlanInput>) => setPlan((p) => ({ ...p, ...patch }))

  function applyReal() {
    if (!real) return
    setPlan((p) => applyRealNumbers(p, real))
    setNotice(real.meta?.ok
      ? `Pronto: números de ${monthsText(real.months)} da agenda e da Meta no plano.`
      : `Pronto: números de ${monthsText(real.months)} no plano. Custo por conversa e quantas fecham ficaram como estavam.`)
  }

  async function applyMonth(month: string) {
    setLoadingMonth(true)
    try {
      const res = await fetch(`/api/relatorios/planejamento?month=${month}`, { cache: "no-store" })
      if (!res.ok) return
      const r: RealNumbers = await res.json()
      if (!r.hasData) { setNotice("Nenhum dado encontrado para esse mês."); return }
      setPlan((p) => applyRealNumbers(p, r))
      const label = month === "current" ? "mês atual" : monthsText(r.months)
      setNotice(r.meta?.ok
        ? `Pronto: números de ${label} da agenda e da Meta no plano.`
        : `Pronto: números de ${label} no plano.`)
    } finally {
      setLoadingMonth(false)
    }
  }

  function restart() {
    if (!confirm("Apagar o que você preencheu e começar de novo?")) return
    setPlan(real ? applyRealNumbers(EMPTY_PLAN, real) : EMPTY_PLAN)
    setNotice("")
  }

  function setMonthAd(i: number, value: number | null) {
    setPlan((p) => {
      const next = { ...p.adSpendByMonth }
      if (value == null) delete next[String(i)]
      else next[String(i)] = value
      return { ...p, adSpendByMonth: next }
    })
  }

  const { totals, insights } = result
  const months = result.months.length
  const trafficMissing = plan.adSpend > 0 && (plan.costPerConversation <= 0 || plan.closeRate <= 0)

  return (
    <div className="p-4 lg:p-8 space-y-4 sm:space-y-5">

      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div className="space-y-2">
          <Link href="/dashboard/relatorios" className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 transition shadow-[0_0_16px_rgba(192,38,211,0.3)]">
            <ArrowLeft size={14} /> Relatório financeiro
          </Link>
          <div>
            <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-transparent">Planejamento de vendas</h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">Anúncio, clientes novas e quem volta: veja quanto entra mês a mês.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          {real?.hasData && (
            <button onClick={applyReal} disabled={loadingMonth}
              className="flex items-center justify-center gap-1.5 sm:gap-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60 text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition shadow-[0_0_20px_rgba(192,38,211,0.3)]">
              <Sparkles size={14} /> Média histórica
            </button>
          )}
          {real?.hasData && (
            <button onClick={() => applyMonth("current")} disabled={loadingMonth}
              className="flex items-center justify-center gap-1.5 sm:gap-2 border border-purple-300 dark:border-[rgba(170,85,249,0.4)] text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.1)] disabled:opacity-60 px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-colors">
              <CalendarCheck size={14} /> Mês atual
            </button>
          )}
          {real?.hasData && (
            <div className="flex items-center justify-between gap-1.5 border border-purple-200 dark:border-[rgba(170,85,249,0.3)] rounded-2xl px-3 py-1.5 min-w-0">
              <input
                type="month"
                value={specificMonth}
                onChange={(e) => setSpecificMonth(e.target.value)}
                aria-label="Escolher um mês"
                className="bg-transparent text-xs sm:text-sm text-gray-700 dark:text-gray-200 outline-none min-w-0 w-full sm:w-auto"
              />
              <button
                onClick={() => specificMonth && applyMonth(specificMonth)}
                disabled={!specificMonth || loadingMonth}
                className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-800 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                Usar
              </button>
            </div>
          )}
          <button onClick={restart}
            className="flex items-center justify-center gap-1.5 sm:gap-2 border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-600 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.1)] px-3 sm:px-4 py-2 sm:py-2.5 rounded-2xl text-xs sm:text-sm font-semibold transition-colors">
            <RotateCcw size={14} /> Recomeçar
          </button>
        </div>
      </div>

      {!ready ? (
        <div className="flex items-center justify-center h-60">
          <div className="w-9 h-9 rounded-full border-2 border-fuchsia-500 border-t-transparent animate-spin" />
        </div>
      ) : (
        <>
          {notice && (
            <div className="flex items-start gap-3 rounded-2xl border border-fuchsia-200/70 dark:border-fuchsia-500/20 bg-gradient-to-r from-violet-50 to-fuchsia-50 dark:from-violet-500/10 dark:to-fuchsia-500/10 px-4 py-3 text-sm text-gray-700 dark:text-gray-200">
              <Sparkles size={16} className="text-fuchsia-500 shrink-0 mt-0.5" />
              <p className="flex-1">{notice}</p>
              <button onClick={() => setNotice("")} aria-label="Fechar aviso" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><X size={15} /></button>
            </div>
          )}

          {/* Período + números grandes */}
          <div className="space-y-1.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 sm:mr-1">
              Planejar os próximos <span className="sm:hidden text-gray-400">· a partir de {labels[0]}</span>
            </p>
            <div className="grid grid-cols-4 gap-1.5 sm:flex sm:gap-2">
              {[3, 6, 9, 12].map((m) => (
                <button key={m} onClick={() => update({ months: m })} className={chip(months === m)}>{m} meses</button>
              ))}
            </div>
            <span className="hidden sm:inline text-xs text-gray-400 ml-1">a partir de {labels[0]}</span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            <KpiCard label={`Faturamento em ${months} ${months === 1 ? "mês" : "meses"}`} value={brl(totals.revenue, false)}
              sub={`${brl(totals.revenue / months, false)} por mês em média`} grad="from-violet-500 via-purple-500 to-fuchsia-500" icon={<Wallet size={18} />} />
            <KpiCard label={totals.profit < 0 ? "Prejuízo no período" : "Lucro no período"} value={brl(totals.profit, false)}
              sub="depois de anúncio, taxas e despesas"
              grad={totals.profit < 0 ? "from-rose-500 via-red-500 to-orange-400" : "from-emerald-400 via-teal-500 to-cyan-500"}
              icon={totals.profit < 0 ? <TrendingDown size={18} /> : <TrendingUp size={18} />} />
            <KpiCard label="Clientes novas" value={int(totals.newClients)}
              sub={`${int(totals.newFromAds)} pelo anúncio · ${int(totals.newOrganic)} sem anúncio`} grad="from-indigo-500 via-violet-500 to-sky-500" icon={<UserPlus size={18} />} />
            <KpiCard label="Leituras vendidas" value={int(totals.readings)}
              sub={`${pct(totals.repeatShare)} do faturamento vem de quem volta`} grad="from-fuchsia-500 via-pink-500 to-amber-400" icon={<BookHeart size={18} />} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-5 items-start">

            {/* ── Coluna dos números ───────────────────────────────────── */}
            <div className="space-y-4">
              {real?.hasData && <RealCard real={real} onApply={applyReal} />}

              <StepCard n={1} icon={<Megaphone size={16} />} title="Anúncios" subtitle="O que entra pelo tráfego pago" grad="from-violet-500 to-indigo-500">
                <Field label="Investimento por mês" hint="Quanto você coloca nos anúncios por mês.">
                  <NumField value={plan.adSpend} onChange={(v) => update({ adSpend: v })} prefix="R$" decimals={2} ariaLabel="Investimento por mês" />
                </Field>
                <Field label="Custo por conversa" hint="No Gerenciador de Anúncios é o 'custo por conversa por mensagem iniciada'.">
                  <NumField value={plan.costPerConversation} onChange={(v) => update({ costPerConversation: v })} prefix="R$" decimals={2} ariaLabel="Custo por conversa" />
                </Field>
                <Field label="Conversas que viram cliente" hint="De cada 100 pessoas que chamam no WhatsApp pelo anúncio, quantas compram a primeira leitura.">
                  <PercentSlider value={plan.closeRate} onChange={(v) => update({ closeRate: v })} ariaLabel="Conversas que viram cliente" />
                </Field>
                <Field label="Aumentar o anúncio todo mês" hint="Para simular escala: 10% quer dizer que cada mês investe 10% a mais que o anterior. Dá para mudar um mês direto na tabela.">
                  <NumField value={plan.growth} onChange={(v) => update({ growth: v })} suffix="%" decimals={1} ariaLabel="Aumento mensal do anúncio" className="w-28" />
                </Field>
                {trafficMissing ? (
                  <p className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs leading-relaxed px-3 py-2.5">
                    Coloque o custo por conversa e quantas fecham para ver as clientes que o anúncio traz (ou ligue a Meta em Integrações e use &quot;Usar meus números&quot;). Sem isso, o anúncio entra só como gasto.
                  </p>
                ) : result.months[0] && plan.adSpend > 0 ? (
                  <p className="rounded-2xl bg-violet-50/80 dark:bg-white/5 text-violet-700 dark:text-violet-200 text-xs leading-relaxed px-3 py-2.5">
                    No 1º mês: <b>{int(result.months[0].conversations)}</b> conversas viram <b>{int(result.months[0].newFromAds)}</b> clientes novas
                    {insights.cac != null && <> · <b>{brl(insights.cac)}</b> por cliente</>}
                  </p>
                ) : null}
              </StepCard>

              <StepCard n={2} icon={<Heart size={16} />} title="Sem anúncio" subtitle="Indicação, perfil e grupos" grad="from-pink-500 to-rose-400">
                <Field label="Clientes novas por mês sem anúncio" hint="Clientes novas que chegam sem você pagar anúncio: indicação, perfil do Instagram, grupos.">
                  <NumField value={plan.organicNew} onChange={(v) => update({ organicNew: v })} decimals={1} ariaLabel="Clientes novas sem anúncio" className="w-28" />
                </Field>
              </StepCard>

              <StepCard n={3} icon={<Gem size={16} />} title="Serviços" subtitle="Quanto cada leitura pesa nas vendas" grad="from-fuchsia-500 to-purple-500" collapsible>
                <ServicesEditor services={plan.services} onChange={(services) => update({ services })} />
              </StepCard>

              <StepCard n={4} icon={<Repeat size={16} />} title="Quem volta" subtitle="As recompras" grad="from-purple-500 to-pink-500">
                <Field label="Clientes que compraram no último mês" hint="Quantas clientes diferentes pagaram alguma leitura no mês passado. É delas que saem as recompras do 1º mês.">
                  <NumField value={plan.activeNow} onChange={(v) => update({ activeNow: v })} decimals={0} ariaLabel="Clientes que compraram no último mês" className="w-28" />
                </Field>
                <Field label="Voltam no mês seguinte" hint="De cada 100 clientes que compraram num mês, quantas compram de novo no mês seguinte. No 'Usar meus números' entra também quem some e volta depois.">
                  <PercentSlider value={plan.returnRate} onChange={(v) => update({ returnRate: v })} ariaLabel="Voltam no mês seguinte" />
                </Field>
                <Field label="Leituras por mês de quem volta" hint="Quem volta faz quantas leituras no mês, em média. Ex.: 1,5 quer dizer que metade faz duas.">
                  <NumField value={plan.purchasesPerReturn} onChange={(v) => update({ purchasesPerReturn: v })} decimals={1} ariaLabel="Leituras por mês de quem volta" className="w-28" />
                </Field>
              </StepCard>

              <StepCard n={5} icon={<Receipt size={16} />} title="Custos" subtitle="O que sai além do anúncio" grad="from-amber-400 to-rose-400">
                <Field label="Taxas e impostos sobre a venda" hint="Maquininha, plataforma ou imposto por venda. Pix direto na sua conta = 0.">
                  <NumField value={plan.saleFee} onChange={(v) => update({ saleFee: v })} suffix="%" decimals={1} ariaLabel="Taxas e impostos" className="w-28" />
                </Field>
                <Field label="Outras despesas por mês" hint="Tudo que não é anúncio: aluguel, internet, ferramentas, materiais.">
                  <NumField value={plan.fixedCosts} onChange={(v) => update({ fixedCosts: v })} prefix="R$" decimals={2} ariaLabel="Outras despesas por mês" />
                </Field>
              </StepCard>
            </div>

            {/* ── Coluna dos resultados ────────────────────────────────── */}
            <div className="space-y-5 min-w-0">
              <FlowCard plan={plan} result={result} months={months} />
              <ChartCard rows={result.months} labels={labels} />
              <InsightsCard plan={plan} result={result} real={real} />
            </div>
          </div>

          <MonthTable rows={result.months} labels={labels} totals={totals} onAdSpend={setMonthAd} />

          <p className="text-xs text-gray-400 text-center pb-2">É uma estimativa: as contas usam os números exatos e a tela arredonda. O plano fica salvo neste aparelho.</p>
        </>
      )}
    </div>
  )
}

// ── Cartões grandes ───────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, grad, icon }: { label: string; value: string; sub: string; grad: string; icon: React.ReactNode }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 md:p-4 xl:p-5 bg-gradient-to-br ${grad} text-white shadow-lg`}>
      <div className="absolute -right-5 -top-5 w-28 h-28 rounded-full bg-white/10" />
      <div className="absolute -right-2 -bottom-9 w-20 h-20 rounded-full bg-white/10" />
      <div className="relative">
        <div className="flex items-start justify-between gap-2 mb-2 sm:mb-3">
          <p className="text-[11px] sm:text-sm font-medium text-white/85 leading-snug">{label}</p>
          <div className="hidden sm:flex w-9 h-9 shrink-0 rounded-xl bg-white/20 backdrop-blur-sm items-center justify-center">{icon}</div>
        </div>
        <p className="text-lg sm:text-2xl md:text-lg xl:text-2xl font-bold leading-tight tabular-nums whitespace-nowrap">{value}</p>
        <p className="text-[10px] sm:text-xs text-white/75 mt-1 sm:mt-1.5 leading-snug">{sub}</p>
      </div>
    </div>
  )
}

// ── Campos ────────────────────────────────────────────────────────────────────

function StepCard({ n, icon, title, subtitle, grad, children, collapsible = false }: {
  n: number; icon: React.ReactNode; title: string; subtitle: string; grad: string; children: React.ReactNode; collapsible?: boolean
}) {
  const [open, setOpen] = useState(!collapsible)
  const Head = collapsible ? "button" : "div"
  return (
    <section className={`${card} p-4 sm:p-5`}>
      <Head {...(collapsible ? { type: "button" as const, onClick: () => setOpen((v) => !v) } : {})}
        className={`w-full text-left flex items-center gap-3 ${open ? "mb-4" : ""}`}>
        <div className={`relative w-10 h-10 rounded-2xl bg-gradient-to-br ${grad} text-white flex items-center justify-center shadow-[0_6px_18px_rgba(139,92,246,0.25)]`}>
          {icon}
          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-[#110d22] text-[10px] font-bold text-purple-600 dark:text-purple-300 flex items-center justify-center border border-purple-100 dark:border-[rgba(170,85,249,0.3)]">{n}</span>
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold text-gray-900 dark:text-white text-base leading-tight">{title}</h2>
          <p className="text-xs text-gray-400">{subtitle}</p>
        </div>
        {collapsible && <ChevronDown size={18} className={`text-gray-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />}
      </Head>
      {open && <div className="space-y-3.5">{children}</div>}
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
        {hint && <Hint text={hint} />}
      </div>
      {children}
    </div>
  )
}

function Hint({ text }: { text: string }) {
  return (
    <span className="relative inline-flex group">
      <button type="button" aria-label={text} className="text-gray-300 hover:text-purple-500 focus-visible:text-purple-500 dark:text-gray-600 dark:hover:text-purple-300 focus:outline-none">
        <Info size={13} />
      </button>
      <span role="tooltip"
        className="pointer-events-none absolute left-0 bottom-full mb-2 w-60 max-w-[calc(100vw-5rem)] rounded-xl bg-[#1a1a2e] text-white text-xs leading-relaxed px-3 py-2 shadow-xl z-30 hidden group-hover:block group-focus-within:block">
        {text}
      </span>
    </span>
  )
}

/** Campo de número no jeito brasileiro (1.500,50). Mostra formatado e deixa digitar livre. */
function NumField({ value, onChange, prefix, suffix, decimals = 2, ariaLabel, className = "", compact = false, center = false }: {
  value: number; onChange: (v: number) => void; prefix?: string; suffix?: string; decimals?: number
  ariaLabel: string; className?: string; compact?: boolean; center?: boolean
}) {
  const [text, setText] = useState<string | null>(null)
  const pretty = (v: number) => (v ? v.toLocaleString("pt-BR", { minimumFractionDigits: prefix ? decimals : 0, maximumFractionDigits: decimals }) : "")
  return (
    <label className={`${fieldBox} ${compact ? "py-1" : "py-2"} ${className}`}>
      {prefix && <span className="text-xs text-gray-400 shrink-0">{prefix}</span>}
      <input
        inputMode="decimal"
        aria-label={ariaLabel}
        placeholder="0"
        value={text ?? pretty(value)}
        onFocus={(e) => { setText(pretty(value)); e.currentTarget.select() }}
        onChange={(e) => { setText(e.target.value); onChange(Math.max(0, parseBR(e.target.value))) }}
        onBlur={() => setText(null)}
        className={`w-full min-w-0 bg-transparent text-sm font-semibold tabular-nums text-gray-900 dark:text-white focus:outline-none ${center ? "text-center" : ""}`}
      />
      {suffix && <span className="text-xs text-gray-400 shrink-0">{suffix}</span>}
    </label>
  )
}

function PercentSlider({ value, onChange, ariaLabel }: { value: number; onChange: (v: number) => void; ariaLabel: string }) {
  const v = Math.min(100, Math.max(0, value))
  return (
    <div className="flex items-center gap-3">
      <input type="range" min={0} max={100} step={1} value={Math.round(v)} aria-label={ariaLabel}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-fuchsia-500 cursor-pointer" />
      <NumField value={value} onChange={(x) => onChange(Math.min(100, x))} suffix="%" decimals={1} ariaLabel={ariaLabel} className="w-24" />
    </div>
  )
}

// ── Serviços ──────────────────────────────────────────────────────────────────

const svcGrid = "grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2"

function ServicesEditor({ services, onChange }: { services: MixService[]; onChange: (s: MixService[]) => void }) {
  const set = (id: string, patch: Partial<MixService>) => onChange(services.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const remove = (id: string) => onChange(services.filter((s) => s.id !== id))
  // começa sem peso: só entra na conta depois que ela coloca o valor e o peso
  const add = () => onChange([...services, { id: newId(), name: "", price: 0, first: 0, repeat: 0 }])
  const ticketFirst = mixTicket(services, "first")
  const ticketRepeat = mixTicket(services, "repeat")

  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-400 leading-relaxed">
        Diga quantas vendas de cada leitura a cada 10 (ou qualquer número): a porcentagem sai sozinha. Cliente nova costuma começar por uma leitura mais em conta, e quem volta compra outras.
      </p>
      {services.length > 0 && (
        <div className={`${svcGrid} text-[11px] font-medium text-gray-400 px-2.5 pt-1`}>
          <span>Valor</span>
          <span className="text-center">1ª compra</span>
          <span className="text-center">Recompra</span>
        </div>
      )}
      {services.map((s) => (
        <div key={s.id} className="rounded-2xl bg-purple-50/60 dark:bg-white/[0.03] px-2.5 py-2 space-y-1.5">
          <div className="flex items-center gap-1">
            <input value={s.name} onChange={(e) => set(s.id, { name: e.target.value })} placeholder="Nome da leitura" aria-label="Nome da leitura"
              className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-gray-800 dark:text-gray-100 rounded-lg px-1.5 py-0.5 -ml-1.5 hover:bg-white/70 dark:hover:bg-white/5 focus:bg-white dark:focus:bg-[#1a1530] focus:outline-none focus:ring-2 focus:ring-purple-400 truncate" />
            <button onClick={() => remove(s.id)} aria-label={`Tirar ${s.name || "leitura"}`}
              className="p-1 rounded-lg text-gray-300 hover:text-rose-500 hover:bg-rose-50 dark:text-gray-600 dark:hover:bg-rose-500/10 transition-colors">
              <X size={14} />
            </button>
          </div>
          <div className={`${svcGrid} items-start`}>
            <NumField value={s.price} onChange={(v) => set(s.id, { price: v })} prefix="R$" decimals={2} ariaLabel={`Valor de ${s.name || "leitura"}`} compact />
            <Weight value={s.first} share={mixShare(services, "first", s.id)} onChange={(v) => set(s.id, { first: v })} ariaLabel={`Peso na 1ª compra: ${s.name || "leitura"}`} />
            <Weight value={s.repeat} share={mixShare(services, "repeat", s.id)} onChange={(v) => set(s.id, { repeat: v })} ariaLabel={`Peso na recompra: ${s.name || "leitura"}`} />
          </div>
        </div>
      ))}
      <button onClick={add}
        className="w-full flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-600 dark:text-purple-300 text-xs font-semibold py-2 hover:bg-purple-50 dark:hover:bg-white/5 transition-colors">
        <Plus size={13} /> Adicionar leitura
      </button>
      <div className="grid grid-cols-2 gap-2 pt-1">
        <div className="rounded-2xl bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-500/10 dark:to-indigo-500/10 px-3 py-2.5">
          <p className="text-[11px] text-gray-500 dark:text-gray-400">Valor médio da 1ª leitura</p>
          <p className="text-base font-bold text-violet-700 dark:text-violet-300 tabular-nums">{brl(ticketFirst)}</p>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-fuchsia-50 to-pink-50 dark:from-fuchsia-500/10 dark:to-pink-500/10 px-3 py-2.5">
          <p className="text-[11px] text-gray-500 dark:text-gray-400">Valor médio da recompra</p>
          <p className="text-base font-bold text-fuchsia-700 dark:text-fuchsia-300 tabular-nums">{brl(ticketRepeat)}</p>
        </div>
      </div>
    </div>
  )
}

function Weight({ value, share, onChange, ariaLabel }: { value: number; share: number; onChange: (v: number) => void; ariaLabel: string }) {
  return (
    <div className="flex flex-col items-stretch gap-0.5">
      <NumField value={value} onChange={onChange} decimals={1} ariaLabel={ariaLabel} compact center />
      <span className="text-[10px] text-center text-gray-400 tabular-nums">{dec(share, 0)}%</span>
    </div>
  )
}

// ── Números reais ─────────────────────────────────────────────────────────────

function RealCard({ real, onApply }: { real: RealNumbers; onApply: () => void }) {
  const meta = real.meta?.ok ? real.meta : null
  const metaRows: [string, string][] = meta ? [
    ["Investimento", `${brl(meta.adSpendPerMonth, false)}/mês`],
    ["Conversas", `${int(meta.conversationsPerMonth)}/mês`],
    ["Custo por conversa", meta.costPerConversation != null ? brl(meta.costPerConversation) : "sem conversas"],
    ["Clientes novas ÷ conversas", meta.closeRate != null ? pct(meta.closeRate) : "sem conversas"],
    ...(meta.purchasesPerMonth > 0 ? [["Compras que a Meta viu", `${dec(meta.purchasesPerMonth)}/mês`] as [string, string]] : []),
  ] : []
  const rows: [string, string][] = [
    ["Faturamento", `${brl(real.revenuePerMonth, false)}/mês`],
    meta
      ? ["Anúncio (Meta)", `${brl(meta.adSpendPerMonth, false)}/mês`]
      : ["Anúncio (despesas de tráfego)", real.adSpendPerMonth > 0 ? `${brl(real.adSpendPerMonth, false)}/mês` : "nenhuma lançada"],
    ["Clientes novas", `${dec(real.newPerMonth)}/mês`],
    ["Custo por cliente nova", real.realCac != null ? brl(real.realCac) : "sem anúncio lançado"],
    ["Clientes no último mês", int(real.activeNow)],
    ["Voltam no mês seguinte", pct(real.returnRate)],
    ["Leituras de quem volta", `${dec(real.purchasesPerReturn)}/mês`],
    ["1ª leitura · recompra", `${brl(real.ticketFirst, false)} · ${brl(real.ticketRepeat, false)}`],
  ]
  return (
    <section className={`${card} p-4 sm:p-5 overflow-hidden`}>
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500" />
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-violet-100 dark:bg-[rgba(170,85,249,0.15)] text-violet-600 dark:text-[#cc88ff] flex items-center justify-center">
            <CalendarCheck size={17} />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900 dark:text-white text-base leading-tight">Seus números reais</h2>
            <p className="text-xs text-gray-400">Média de {monthsText(real.months)}</p>
          </div>
        </div>
        <Hint text="Vem da sua agenda: atendimentos pagos e despesas do Relatório financeiro. Anúncio = despesas com nome de tráfego, anúncio, Meta ou Instagram, ou na categoria Marketing." />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
        {rows.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[11px] text-gray-400 truncate">{k}</dt>
            <dd className="text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      {meta && (
        <div className="mt-4 pt-3 border-t border-purple-100/70 dark:border-[rgba(170,85,249,0.1)]">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-300 mb-2.5">
            <Megaphone size={13} /> Anúncios da Meta · {meta.accounts} {meta.accounts === 1 ? "conta" : "contas"}
            <Hint text="Investimento e conversas por mensagem iniciadas, somando as contas ligadas em Integrações. Clientes novas ÷ conversas usa todas as clientes novas da agenda." />
          </p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            {metaRows.map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11px] text-gray-400 truncate">{k}</dt>
                <dd className="text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {real.meta && !real.meta.ok && (
        <p className="mt-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs leading-relaxed px-3 py-2">
          Meta: {real.meta.error} <Link href="/dashboard/integracoes" className="underline font-medium">Abrir Integrações</Link>
        </p>
      )}
      {!real.meta && (
        <Link href="/dashboard/integracoes" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-300 hover:underline">
          <Megaphone size={12} /> Ligar os anúncios da Meta para puxar conversas e custo por conversa
        </Link>
      )}
      <button onClick={onApply}
        className="mt-4 w-full flex items-center justify-center gap-1.5 rounded-2xl bg-violet-50 dark:bg-white/5 text-violet-700 dark:text-violet-200 text-xs font-semibold py-2 hover:bg-violet-100 dark:hover:bg-white/10 transition-colors">
        <Sparkles size={13} /> Usar no plano
      </button>
    </section>
  )
}

// ── Caminho do dinheiro ───────────────────────────────────────────────────────

function FlowCard({ plan, result, months }: { plan: PlanInput; result: PlanResult; months: number }) {
  const { totals, insights } = result
  const per = (v: number) => v / months
  return (
    <section className={`${card} p-4 sm:p-5 md:p-6`}>
      <div className="flex flex-wrap items-end justify-between gap-2 mb-5">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-white text-base">O caminho do dinheiro</h2>
          <p className="text-xs text-gray-400 mt-0.5">Somando os {months} {months === 1 ? "mês" : "meses"} do plano</p>
        </div>
      </div>

      <div className="md:overflow-x-auto cmp-scroll md:pb-2 md:-mx-1 md:px-1">
        <div className="md:min-w-[500px] space-y-6">
          <Lane title="Clientes novas" dot="bg-violet-500">
            <FlowStep icon={<Megaphone size={22} />} grad="from-violet-500 to-indigo-500" title="Anúncio" value={brl(totals.adSpend, false)}
              sub={plan.growth > 0 ? `+${dec(plan.growth)}% ao mês` : `${brl(per(totals.adSpend), false)}/mês`} />
            <FlowArrow label={plan.costPerConversation > 0 ? `${brl(plan.costPerConversation)} por conversa` : "custo por conversa?"} warn={plan.costPerConversation <= 0 && plan.adSpend > 0} />
            <FlowStep icon={<MessageCircle size={22} />} grad="from-indigo-500 to-sky-500" title="Conversas" value={int(totals.conversations)} sub={`${int(per(totals.conversations))}/mês`} />
            <FlowArrow label={`${pct(plan.closeRate)} fecham`} warn={plan.closeRate <= 0 && plan.adSpend > 0} />
            <FlowStep icon={<UserPlus size={22} />} grad="from-sky-500 to-violet-500" title="Clientes novas" value={int(totals.newClients)}
              sub={totals.newOrganic > 0 ? `${int(totals.newOrganic)} sem anúncio` : `${int(per(totals.newClients))}/mês`} />
            <FlowArrow label={`${brl(insights.ticketFirst)} cada`} />
            <FlowStep icon={<Wallet size={22} />} grad="from-violet-600 to-fuchsia-500" title="Faturamento" value={brl(totals.revenueNew, false)} sub="1ª leitura" />
          </Lane>

          <Lane title="Quem volta" dot="bg-pink-500">
            <FlowStep icon={<Users size={22} />} grad="from-purple-500 to-pink-500" title="Clientes" value={`${int(plan.activeNow)} hoje`} sub="+ as novas de cada mês" />
            <FlowArrow label={`${pct(plan.returnRate)} voltam por mês`} />
            <FlowStep icon={<Repeat size={22} />} grad="from-pink-500 to-rose-400" title="Voltaram" value={int(totals.returning)} sub="somando os meses" />
            <FlowArrow label={`${qty(plan.purchasesPerReturn, "leitura", "leituras")} cada`} />
            <FlowStep icon={<BookHeart size={22} />} grad="from-rose-400 to-amber-400" title="Recompras" value={`${int(totals.repeatPurchases)} leituras`} sub={`${int(per(totals.repeatPurchases))}/mês`} />
            <FlowArrow label={`${brl(insights.ticketRepeat)} cada`} />
            <FlowStep icon={<Wallet size={22} />} grad="from-fuchsia-500 to-pink-500" title="Faturamento" value={brl(totals.revenueRepeat, false)} sub="recompras" />
          </Lane>
        </div>
      </div>

      {/* Soma final */}
      <div className="mt-6 pt-5 border-t border-purple-100/70 dark:border-[rgba(170,85,249,0.1)] flex flex-wrap items-center justify-center gap-2">
        <SumPill icon={<Wallet size={14} />} label="Faturamento" value={brl(totals.revenue, false)} tone="violet" />
        <Op>−</Op>
        <SumPill icon={<Megaphone size={14} />} label="Anúncio" value={brl(totals.adSpend, false)} tone="rose" />
        {totals.fees > 0 && <><Op>−</Op><SumPill icon={<Receipt size={14} />} label="Taxas" value={brl(totals.fees, false)} tone="rose" /></>}
        {totals.fixedCosts > 0 && <><Op>−</Op><SumPill icon={<Coins size={14} />} label="Outras despesas" value={brl(totals.fixedCosts, false)} tone="rose" /></>}
        <Op>=</Op>
        <SumPill icon={<PiggyBank size={14} />} label={totals.profit < 0 ? "Prejuízo" : "Lucro"} value={brl(totals.profit, false)} tone={totals.profit < 0 ? "loss" : "profit"} big />
      </div>
    </section>
  )
}

function Lane({ title, dot, children }: { title: string; dot: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400 mb-3">
        <span className={`w-2.5 h-2.5 rounded-full ${dot}`} /> {title}
      </p>
      <div className="flex flex-col md:flex-row md:items-start">{children}</div>
    </div>
  )
}

function FlowStep({ icon, grad, title, value, sub }: { icon: React.ReactNode; grad: string; title: string; value: string; sub?: string }) {
  return (
    <div className="flex md:flex-col items-center gap-3 md:gap-0 md:text-center md:flex-1 md:min-w-[84px]">
      <div className={`w-10 h-10 md:w-14 md:h-14 shrink-0 rounded-full bg-gradient-to-br ${grad} text-white flex items-center justify-center shadow-[0_8px_22px_rgba(139,92,246,0.28)] ring-2 md:ring-4 ring-purple-50 dark:ring-white/5 [&_svg]:size-[18px] md:[&_svg]:size-[22px]`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0 flex items-center justify-between gap-2 md:flex-none md:flex-col md:gap-0">
        <div className="min-w-0 md:contents">
          <p className="md:order-1 md:mt-2 text-[13px] font-bold text-gray-900 dark:text-white leading-tight">{title}</p>
          {sub && <p className="md:order-3 text-[10px] text-gray-400 leading-snug mt-0.5">{sub}</p>}
        </div>
        <p className="md:order-2 text-[13px] font-semibold text-gray-600 dark:text-gray-300 tabular-nums leading-tight md:mt-0.5 whitespace-nowrap">{value}</p>
      </div>
    </div>
  )
}

function FlowArrow({ label, warn = false }: { label: string; warn?: boolean }) {
  return (
    <div className="flex md:flex-col items-center gap-3 md:gap-0 shrink-0 md:w-[60px] md:pt-3 pl-[19px] md:pl-0">
      <span className="md:hidden h-6 border-l-2 border-dotted border-purple-300 dark:border-purple-500/60" aria-hidden />
      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full text-center leading-tight ${
        warn ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300" : "bg-purple-50 text-purple-600 dark:bg-white/5 dark:text-purple-300"
      }`}>{label}</span>
      <span className="hidden mt-1 md:flex items-center text-purple-300 dark:text-purple-500/60" aria-hidden>
        <span className="w-8 border-t-2 border-dotted border-current" />
        <ChevronRight size={14} className="-ml-1" />
      </span>
    </div>
  )
}

function Op({ children }: { children: React.ReactNode }) {
  return <span className="text-lg font-bold text-gray-300 dark:text-gray-600 px-0.5">{children}</span>
}

function SumPill({ icon, label, value, tone, big = false }: {
  icon: React.ReactNode; label: string; value: string; tone: "violet" | "rose" | "profit" | "loss"; big?: boolean
}) {
  const tones = {
    violet: "bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-200",
    rose: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300",
    profit: "bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-[0_6px_18px_rgba(16,185,129,0.3)]",
    loss: "bg-gradient-to-r from-rose-500 to-orange-400 text-white shadow-[0_6px_18px_rgba(244,63,94,0.3)]",
  }
  return (
    <div className={`flex items-center gap-2 rounded-2xl px-3 ${big ? "py-2.5" : "py-2"} ${tones[tone]}`}>
      {icon}
      <div className="leading-tight">
        <p className={`text-[10px] ${tone === "profit" || tone === "loss" ? "text-white/85" : "opacity-75"}`}>{label}</p>
        <p className={`${big ? "text-base" : "text-sm"} font-bold tabular-nums`}>{value}</p>
      </div>
    </div>
  )
}

// ── Gráfico mês a mês ─────────────────────────────────────────────────────────

type ChartRow = { label: string; revenueNew: number; revenueRepeat: number; profit: number; adSpend: number }

function ChartCard({ rows, labels }: { rows: MonthResult[]; labels: string[] }) {
  const data: ChartRow[] = rows.map((r, i) => ({
    label: labels[i] ?? `M${i + 1}`,
    revenueNew: r.revenueNew,
    revenueRepeat: r.revenueRepeat,
    profit: r.profit,
    adSpend: r.adSpend,
  }))
  return (
    <section className={`${card} p-4 sm:p-5 md:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-white text-base">Mês a mês</h2>
          <p className="text-xs text-gray-400 mt-0.5">Faturamento de quem chega e de quem volta, com o lucro de cada mês</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 dark:text-gray-400">
          <LegendDot color={NEW_COLOR} label="Clientes novas" />
          <LegendDot color={REPEAT_COLOR} label="Recompras" />
          <LegendDot color={PROFIT_COLOR} label="Lucro" line />
          <LegendDot color={AD_COLOR} label="Anúncio" line dashed />
        </div>
      </div>
      <ResponsiveContainer width="100%" height={260}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="plNew" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
            <linearGradient id="plRep" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f9a8d4" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(150,150,180,0.12)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} dy={6} />
          <YAxis tickFormatter={kfmt} tick={{ ...axisTick, fontSize: 10 }} axisLine={false} tickLine={false} width={54} />
          <Tooltip content={<PlanTooltip />} cursor={{ fill: "rgba(170,85,249,0.06)" }} />
          <Bar dataKey="revenueNew" stackId="fat" fill="url(#plNew)" maxBarSize={46} />
          <Bar dataKey="revenueRepeat" stackId="fat" fill="url(#plRep)" radius={[8, 8, 0, 0]} maxBarSize={46} />
          <Line dataKey="profit" type="monotone" stroke={PROFIT_COLOR} strokeWidth={2.5} dot={{ r: 3, fill: PROFIT_COLOR, strokeWidth: 0 }} activeDot={{ r: 5 }} />
          <Line dataKey="adSpend" type="monotone" stroke={AD_COLOR} strokeWidth={2} strokeDasharray="5 4" dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </section>
  )
}

function LegendDot({ color, label, line = false, dashed = false }: { color: string; label: string; line?: boolean; dashed?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      {line
        ? <span className="w-4 border-t-2" style={{ borderColor: color, borderStyle: dashed ? "dashed" : "solid" }} />
        : <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />}
      {label}
    </span>
  )
}

function PlanTooltip({ active, payload, label }: { active?: boolean; payload?: { payload: ChartRow }[]; label?: string }) {
  if (!active || !payload?.length) return null
  const r = payload[0].payload
  const items: [string, string, number][] = [
    [NEW_COLOR, "Clientes novas", r.revenueNew],
    [REPEAT_COLOR, "Recompras", r.revenueRepeat],
    [AD_COLOR, "Anúncio", r.adSpend],
    [PROFIT_COLOR, r.profit < 0 ? "Prejuízo" : "Lucro", r.profit],
  ]
  return (
    <div className="bg-[#1a1a2e] border border-[rgba(170,85,249,0.3)] rounded-xl p-3 shadow-xl min-w-[170px]">
      <p className="text-xs text-gray-400 mb-2 font-medium">{label}</p>
      {items.map(([color, name, v]) => (
        <div key={name} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs text-gray-300">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: color }} />{name}
          </span>
          <span className="text-xs font-bold text-white tabular-nums">{brl(v, false)}</span>
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 mt-1.5 pt-1.5 border-t border-white/10">
        <span className="text-xs text-gray-300">Faturamento</span>
        <span className="text-xs font-bold text-white tabular-nums">{brl(r.revenueNew + r.revenueRepeat, false)}</span>
      </div>
    </div>
  )
}

// ── O que os números dizem ────────────────────────────────────────────────────

function InsightsCard({ plan, result, real }: { plan: PlanInput; result: PlanResult; real: RealNumbers | null }) {
  const i = result.insights
  const cpc = plan.costPerConversation
  const realLine = real?.hasData && real.realCac != null
    ? `Na sua agenda (${monthsText(real.months)}): ${brl(real.realCac)} por cliente nova, contando também as que vieram sem anúncio.`
    : undefined

  // Quando o anúncio se paga
  let payTone: Tone = "neutral"
  let payText = "Preencha o custo por conversa e quantas fecham."
  if (i.cac != null) {
    const need = i.readingsToPayAd
    if (need === 1) { payTone = "good"; payText = "O anúncio se paga já na 1ª leitura." }
    else if (need != null && i.readingsPerYear >= need) { payTone = "warn"; payText = `Se paga na ${need}ª leitura da cliente. Em média ela faz ${dec(i.readingsPerYear)} em 12 meses.` }
    else if (need != null) { payTone = "bad"; payText = `Não se paga em 12 meses: a cliente precisaria fazer ${need} leituras e faz ${dec(i.readingsPerYear)} em média.` }
    else { payTone = "bad"; payText = "A 1ª leitura não paga o anúncio e não há recompra no plano." }
  }

  // Seu custo por conversa x o máximo
  let cpcTone: Tone = "neutral"
  let cpcText = plan.closeRate > 0 ? "Coloque seu custo por conversa para comparar." : "Preencha quantas conversas fecham."
  if (cpc > 0 && i.maxCostFirst != null && i.maxCostYear != null) {
    if (cpc <= i.maxCostFirst) { cpcTone = "good"; cpcText = `Seu custo de ${brl(cpc)} está abaixo: cada conversa já dá lucro na 1ª leitura.` }
    else if (cpc <= i.maxCostYear) { cpcTone = "warn"; cpcText = `Seu custo de ${brl(cpc)} só se paga com as recompras.` }
    else { cpcTone = "bad"; cpcText = `Seu custo de ${brl(cpc)} está acima do que a cliente devolve em 12 meses.` }
  }

  return (
    <section className={`${card} p-4 sm:p-5 md:p-6`}>
      <h2 className="font-semibold text-gray-900 dark:text-white text-base">O que esses números dizem</h2>
      <p className="text-xs text-gray-400 mt-0.5 mb-4">Tráfego olhado do jeito de quem vende leitura: a cliente não compra uma vez só</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Insight icon={<Target size={16} />} grad="from-violet-500 to-indigo-500" title="Custo por cliente nova"
          value={i.cac != null ? brl(i.cac) : "Falta preencher"}
          text={i.cac != null ? `${brl(cpc)} por conversa ÷ ${pct(plan.closeRate)} que fecham.` : "Custo por conversa ÷ conversas que fecham."}
          extra={realLine} />
        <Insight icon={<Gem size={16} />} grad="from-fuchsia-500 to-pink-500" title="Uma cliente vale, em 12 meses"
          value={brl(i.clientValueYear)}
          text={`1ª leitura de ${brl(i.ticketFirst)} + ${qty(i.readingsPerYear - 1, "recompra", "recompras")} em média (${brl(i.ticketRepeat)} cada).`} />
        <Insight icon={<HandCoins size={16} />} grad="from-emerald-400 to-teal-500" title="Retorno do anúncio"
          value={i.yearReturn != null ? `${brl(i.yearReturn)} por R$ 1` : "Falta preencher"}
          text={i.firstReturn != null ? `Contando as recompras de 12 meses. Só na 1ª leitura: ${brl(i.firstReturn)} por R$ 1. Já sem as taxas.` : "Quanto volta para cada R$ 1 colocado no anúncio."}
          badge={{ tone: payTone, text: payText }} />
        <Insight icon={<MessageCircle size={16} />} grad="from-sky-500 to-violet-500" title="Até quanto pagar por conversa"
          value={i.maxCostFirst != null ? brl(i.maxCostFirst) : "Falta preencher"}
          text={i.maxCostYear != null ? `Para empatar já na 1ª leitura. Contando as recompras de 12 meses: até ${brl(i.maxCostYear)}.` : "O máximo por conversa para o anúncio se pagar."}
          badge={{ tone: cpcTone, text: cpcText }} />
      </div>
    </section>
  )
}

type Tone = "good" | "warn" | "bad" | "neutral"
const TONES: Record<Tone, string> = {
  good: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
  warn: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
  bad: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
  neutral: "bg-gray-50 text-gray-500 dark:bg-white/5 dark:text-gray-400",
}

function Insight({ icon, grad, title, value, text, extra, badge }: {
  icon: React.ReactNode; grad: string; title: string; value: string; text: string; extra?: string; badge?: { tone: Tone; text: string }
}) {
  return (
    <div className="rounded-2xl border border-purple-100/70 dark:border-[rgba(170,85,249,0.12)] bg-gradient-to-br from-white to-purple-50/40 dark:from-white/[0.02] dark:to-white/[0.01] p-4">
      <div className="flex items-center gap-2.5 mb-2">
        <span className={`w-8 h-8 rounded-xl bg-gradient-to-br ${grad} text-white flex items-center justify-center`}>{icon}</span>
        <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">{title}</p>
      </div>
      <p className="text-xl font-bold text-gray-900 dark:text-white tabular-nums">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">{text}</p>
      {extra && <p className="text-xs text-violet-600 dark:text-violet-300 mt-1.5 leading-relaxed">{extra}</p>}
      {badge && <p className={`text-xs font-medium rounded-xl px-2.5 py-1.5 mt-2.5 leading-relaxed ${TONES[badge.tone]}`}>{badge.text}</p>}
    </div>
  )
}

// ── Tabela ────────────────────────────────────────────────────────────────────

function MonthTable({ rows, labels, totals, onAdSpend }: {
  rows: MonthResult[]; labels: string[]; totals: PlanResult["totals"]; onAdSpend: (i: number, v: number | null) => void
}) {
  const th = "text-right font-medium py-2 px-2 whitespace-nowrap"
  const td = "py-2 px-2 text-right tabular-nums whitespace-nowrap"
  return (
    <section className={`${card} p-4 sm:p-5 md:p-6`}>
      <h2 className="font-semibold text-gray-900 dark:text-white text-base">Tabela mês a mês</h2>
      <p className="hidden md:block text-xs text-gray-400 mt-0.5 mb-4">Quer mudar o anúncio de um mês só (uma promoção, uma data forte)? Mude direto na coluna Anúncio.</p>
      <p className="md:hidden text-xs text-gray-400 mt-0.5 mb-3">Toque num mês para ver os detalhes e mudar o anúncio daquele mês.</p>
      <MobileMonths rows={rows} labels={labels} totals={totals} onAdSpend={onAdSpend} />

      <div className="hidden md:block overflow-x-auto cmp-scroll -mx-1 px-1">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] text-gray-400 dark:text-gray-500 border-b border-purple-100/70 dark:border-[rgba(170,85,249,0.1)]">
              <th className="text-left font-medium py-2 pr-2">Mês</th>
              <th className="text-left font-medium py-2 px-2">Anúncio</th>
              <th className={th}>Conversas</th>
              <th className={th}>Novas</th>
              <th className={th}>Voltaram</th>
              <th className={th}>Leituras</th>
              <th className={th}>Faturamento</th>
              <th className={th}>Lucro</th>
              <th className={`${th} pr-0`}>Acumulado</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.index} className="border-b border-purple-50 dark:border-white/[0.04]">
                <td className="py-2 pr-2 text-gray-700 dark:text-gray-300 font-medium whitespace-nowrap">{labels[i]}</td>
                <td className="py-1.5 px-2">
                  <div className="flex items-center gap-1">
                    <div className={`w-[118px] rounded-xl ${r.adSpendManual ? "ring-2 ring-fuchsia-400/60" : ""}`}>
                      <NumField value={r.adSpend} onChange={(v) => onAdSpend(i, v)} prefix="R$" decimals={2} ariaLabel={`Anúncio em ${labels[i]}`} compact />
                    </div>
                    {r.adSpendManual && (
                      <button onClick={() => onAdSpend(i, null)} title="Voltar ao valor do plano" aria-label={`Voltar o anúncio de ${labels[i]} ao valor do plano`}
                        className="p-1 rounded-lg text-fuchsia-500 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-500/10">
                        <Undo2 size={13} />
                      </button>
                    )}
                  </div>
                </td>
                <td className={`${td} text-gray-600 dark:text-gray-300`}>{int(r.conversations)}</td>
                <td className={`${td} text-violet-600 dark:text-violet-300 font-medium`}>{int(r.newClients)}</td>
                <td className={`${td} text-pink-600 dark:text-pink-300 font-medium`}>{int(r.returning)}</td>
                <td className={`${td} text-gray-600 dark:text-gray-300`}>{int(r.readings)}</td>
                <td className={`${td} text-gray-900 dark:text-white font-semibold`}>{brl(r.revenue, false)}</td>
                <td className={`${td} font-semibold ${r.profit < 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}`}>{brl(r.profit, false)}</td>
                <td className={`${td} pr-0 ${r.cumulativeProfit < 0 ? "text-rose-500" : "text-gray-500 dark:text-gray-400"}`}>{brl(r.cumulativeProfit, false)}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className="pt-3 pr-2 text-gray-900 dark:text-white">Total</td>
              <td className="pt-3 px-2 text-gray-900 dark:text-white tabular-nums whitespace-nowrap">{brl(totals.adSpend, false)}</td>
              <td className={`${td} pt-3 text-gray-700 dark:text-gray-200`}>{int(totals.conversations)}</td>
              <td className={`${td} pt-3 text-violet-600 dark:text-violet-300`}>{int(totals.newClients)}</td>
              <td className={`${td} pt-3 text-pink-600 dark:text-pink-300`}>{int(totals.returning)}</td>
              <td className={`${td} pt-3 text-gray-700 dark:text-gray-200`}>{int(totals.readings)}</td>
              <td className={`${td} pt-3 text-gray-900 dark:text-white`}>{brl(totals.revenue, false)}</td>
              <td className={`${td} pt-3 ${totals.profit < 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400"}`}>{brl(totals.profit, false)}</td>
              <td className={`${td} pt-3 pr-0`} />
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}

// Celular: lista simples (mês, faturamento, lucro). Tocar abre os detalhes do mês.
function MobileMonths({ rows, labels, totals, onAdSpend }: {
  rows: MonthResult[]; labels: string[]; totals: PlanResult["totals"]; onAdSpend: (i: number, v: number | null) => void
}) {
  const [open, setOpen] = useState<number | null>(null)
  const money = (v: number) => (v < 0 ? "text-rose-500" : "text-emerald-600 dark:text-emerald-400")
  const line = "grid grid-cols-[3.25rem_1fr_1fr_1rem] items-center gap-2"
  return (
    <div className="md:hidden">
      <div className={`${line} text-[11px] font-medium text-gray-400 pb-2 border-b border-purple-100/70 dark:border-[rgba(170,85,249,0.1)]`}>
        <span>Mês</span>
        <span className="text-right">Faturamento</span>
        <span className="text-right">Lucro</span>
        <span />
      </div>
      {rows.map((r, i) => {
        const isOpen = open === i
        return (
          <div key={r.index} className="border-b border-purple-50 dark:border-white/[0.05]">
            <button onClick={() => setOpen(isOpen ? null : i)} className={`${line} w-full py-3 text-left`}>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{labels[i]}</span>
              <span className="text-sm font-semibold text-right tabular-nums text-gray-900 dark:text-white">{brl(r.revenue, false)}</span>
              <span className={`text-sm font-semibold text-right tabular-nums ${money(r.profit)}`}>{brl(r.profit, false)}</span>
              <ChevronDown size={15} className={`text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>
            {isOpen && (
              <div className="mb-3 rounded-2xl bg-purple-50/60 dark:bg-white/[0.03] px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-gray-500 dark:text-gray-400">Anúncio</span>
                  <div className="flex items-center gap-1">
                    {r.adSpendManual && (
                      <button onClick={() => onAdSpend(i, null)} aria-label={`Voltar o anúncio de ${labels[i]} ao valor do plano`}
                        className="p-1 rounded-lg text-fuchsia-500 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-500/10">
                        <Undo2 size={13} />
                      </button>
                    )}
                    <div className={`w-[120px] rounded-xl ${r.adSpendManual ? "ring-2 ring-fuchsia-400/60" : ""}`}>
                      <NumField value={r.adSpend} onChange={(v) => onAdSpend(i, v)} prefix="R$" decimals={2} ariaLabel={`Anúncio em ${labels[i]}`} compact />
                    </div>
                  </div>
                </div>
                {([
                  ["Conversas", int(r.conversations)],
                  ["Clientes novas", int(r.newClients)],
                  ["Clientes que voltaram", int(r.returning)],
                  ["Leituras vendidas", int(r.readings)],
                  ["Lucro somado até aqui", brl(r.cumulativeProfit, false)],
                ] as const).map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between py-1.5 border-t border-purple-100/60 dark:border-white/[0.05]">
                    <span className="text-gray-500 dark:text-gray-400">{k}</span>
                    <span className="font-semibold tabular-nums text-gray-800 dark:text-gray-100">{v}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
      <div className={`${line} pt-3`}>
        <span className="text-sm font-bold text-gray-900 dark:text-white">Total</span>
        <span className="text-sm font-bold text-right tabular-nums text-gray-900 dark:text-white">{brl(totals.revenue, false)}</span>
        <span className={`text-sm font-bold text-right tabular-nums ${money(totals.profit)}`}>{brl(totals.profit, false)}</span>
        <span />
      </div>
      <p className="text-[11px] text-gray-400 mt-1">Anúncio no período: {brl(totals.adSpend, false)}</p>
    </div>
  )
}