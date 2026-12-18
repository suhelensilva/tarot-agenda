"use client"

import { useEffect, useState, useCallback, useMemo } from "react"
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts"
import {
  TrendingUp, TrendingDown, DollarSign, ArrowUpRight, ArrowDownRight,
  Plus, Trash2, Pencil, X, Check, Calendar, ArrowLeftRight, Calculator, ChevronDown,
} from "lucide-react"
import Link from "next/link"
import { formatCurrency, formatDate } from "@/lib/utils"
import { PlanGate } from "@/components/plan-gate"
import { groupExpenses, type ExpenseGroup } from "@/lib/expense-groups"
import type { DiasFortes, DiaForca } from "@/lib/dias-fortes"

// ── Types ─────────────────────────────────────────────────────────────────────

type Period     = "today" | "week" | "month" | "semester" | "year" | "custom"
type Summary    = { totalRevenue: number; totalExpenses: number; profit: number; profitMargin: number; revenueDelta: number | null; expensesDelta: number | null }
type ChartPoint = { label: string; revenue: number; expenses: number; profit: number }
type ExpenseCat = { category: string; amount: number }
type Transaction = { id: string; type: "revenue" | "expense"; description: string; category: string; amount: number; date: string }
type ClientStat  = { id: string; name: string; sessions: number; totalRevenue: number }
type Expense     = { id: string; description: string; category: string; amount: number; date: string }

/** Data de hoje no horário de Brasília, formato YYYY-MM-DD */
const todayBR = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })
type CohortRow   = { key: string; label?: string; newCount: number; newRevenue: number; recurringCount: number; recurringRevenue: number; recurringPct: number }
type TopMonth    = { key: string; label: string; revenue: number }
type ReportData  = { summary: Summary & { totalSessions: number }; chartData: ChartPoint[]; expenseBreakdown: ExpenseCat[]; transactions: Transaction[]; clientStats: ClientStat[]; cohort?: { months: CohortRow[]; total: CohortRow }; topMonths?: TopMonth[]; strongDays?: { tudo: DiasFortes | null; recente: DiasFortes | null }; dailyAverage?: { daysTotal: number; daysWithSales: number }; period?: { start: string; end: string } }

// ── Constants ─────────────────────────────────────────────────────────────────

const PERIOD_LABELS: Record<Period, string> = { week: "Semanal", month: "Mensal", semester: "Semestral", year: "Anual", today: "Hoje", custom: "Personalizado" }

const EXPENSE_CATEGORIES = ["Aluguel","Taxa de plataforma","Taxa de cartão","Marketing","Materiais","Cursos / Formação","Transporte","Internet","Outros"]

const PIE_COLORS = ["#a855f7","#6366f1","#ec4899","#f59e0b","#10b981","#3b82f6","#ef4444","#8b5cf6","#14b8a6"]

// ── Tooltip customizado ───────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null
  const labels: Record<string, string> = { revenue: "Receita", expenses: "Despesas", profit: "Lucro" }
  return (
    <div className="bg-[#1a1a2e] border border-[rgba(170,85,249,0.3)] rounded-xl p-3 shadow-xl min-w-[140px]">
      <p className="text-xs text-gray-400 mb-2 font-medium">{label}</p>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-xs text-gray-300">
            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: p.color }} />
            {labels[p.name] ?? p.name}
          </span>
          <span className="text-xs font-bold text-white">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function RelatoriosPage() {
  const [period, setPeriod]     = useState<Period>("month")
  const [customFrom, setFrom]   = useState("")
  const [customTo, setTo]       = useState("")
  const [data, setData]         = useState<ReportData | null>(null)
  const [loading, setLoading]   = useState(true)
  const [showExpForm, setExpForm] = useState(false)
  const [editingExp, setEditExp]  = useState<Expense | null>(null)

  const [expDesc, setExpDesc] = useState("")
  const [expCat, setExpCat]   = useState("Outros")
  const [expAmt, setExpAmt]   = useState("")
  const [expDate, setExpDate] = useState(() => todayBR())
  const [savingExp, setSavExp] = useState(false)

  const [allExpenses, setAllExpenses] = useState<Expense[]>([])
  const [loadingAllExp, setLoadingAllExp] = useState(true)
  const [syncingMeta, setSyncingMeta] = useState(false)
  const [histOpen, setHistOpen] = useState(false)
  const [expListOpen, setExpListOpen] = useState(false)

  const loadAllExpenses = useCallback(async () => {
    setLoadingAllExp(true)
    try { const r = await fetch("/api/despesas"); setAllExpenses(await r.json()) }
    finally { setLoadingAllExp(false) }
  }, [])

  useEffect(() => { loadAllExpenses() }, [loadAllExpenses])

  // Gráfico "para onde foi o dinheiro": despesas do período escolhido ou de todo o histórico
  const [expScope, setExpScope] = useState<"period" | "all">("period")
  const scopedExpenses = useMemo(() => {
    if (expScope === "all" || !data?.period) return allExpenses
    const s = new Date(data.period.start).getTime()
    const e = new Date(data.period.end).getTime()
    return allExpenses.filter((x) => { const t = new Date(x.date).getTime(); return t >= s && t <= e })
  }, [allExpenses, expScope, data])
  const expGroups = useMemo(() => groupExpenses(scopedExpenses), [scopedExpenses])
  const expGroupsTotal = expGroups.reduce((s, g) => s + g.amount, 0)

  const buildUrl = useCallback(() => {
    let url = `/api/relatorios?period=${period}`
    if (period === "custom" && customFrom && customTo) url += `&from=${customFrom}&to=${customTo}`
    return url
  }, [period, customFrom, customTo])

  const load = useCallback(async () => {
    setLoading(true)
    try { const r = await fetch(buildUrl()); setData(await r.json()) }
    finally { setLoading(false) }
  }, [buildUrl])

  useEffect(() => { if (period !== "custom") load() }, [period, load])

  function openNewExp() {
    setEditExp(null); setExpDesc(""); setExpCat("Outros")
    setExpAmt(""); setExpDate(todayBR()); setExpForm(true)
  }
  function openEditExp(e: Expense) {
    setEditExp(e); setExpDesc(e.description); setExpCat(e.category)
    setExpAmt(String(e.amount)); setExpDate(e.date.slice(0, 10)); setExpForm(true)
  }
  async function handleSaveExp(ev: React.FormEvent) {
    ev.preventDefault(); setSavExp(true)
    const body = { description: expDesc, category: expCat, amount: parseFloat(expAmt.replace(",",".")), date: expDate }
    if (editingExp) await fetch(`/api/despesas/${editingExp.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    else await fetch("/api/despesas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    setSavExp(false); setExpForm(false); load(); loadAllExpenses()
  }
  async function handleDeleteExp(id: string) {
    if (!confirm("Remover despesa?")) return
    await fetch(`/api/despesas/${id}`, { method: "DELETE" }); load(); loadAllExpenses()
  }

  return (
    <PlanGate feature="relatorios" message="Relatórios e métricas estão disponíveis a partir do plano Pró.">
      <div className="p-4 lg:p-8 space-y-6">

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">Relatório Financeiro</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Acompanhe receitas, despesas e lucro</p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <Link href="/dashboard/relatorios/planejamento"
              className="flex items-center gap-2 border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-600 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.1)] justify-center px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap">
              <Calculator size={15} /> Planejar vendas
            </Link>
            <Link href="/dashboard/relatorios/comparar"
              className="flex items-center gap-2 border border-purple-200 dark:border-[rgba(170,85,249,0.3)] text-purple-600 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.1)] justify-center px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap">
              <ArrowLeftRight size={15} /> Comparar períodos
            </Link>
            <button
              onClick={async () => {
                setSyncingMeta(true)
                try {
                  // Puxa desde o dia 1 do mês atual até hoje
                  const hoje = new Date()
                  const y = hoje.getFullYear(), m = String(hoje.getMonth()+1).padStart(2,"0"), d = String(hoje.getDate()).padStart(2,"0")
                  const since = `${y}-${m}-01`, until = `${y}-${m}-${d}`
                  const r = await fetch("/api/despesas/sync-meta", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ since, until }) })
                  const json = await r.json()
                  if (!r.ok) { alert(json.error ?? "Erro ao sincronizar."); return }
                  const msg = json.created || json.updated
                    ? `Sincronizado! ${json.created} dia(s) criado(s), ${json.updated} atualizado(s).`
                    : "Nenhum gasto encontrado para o mês atual na Meta."
                  alert(msg)
                  loadAllExpenses(); load()
                } catch { alert("Erro ao conectar.") }
                finally { setSyncingMeta(false) }
              }}
              disabled={syncingMeta}
              title="Importar gasto do mês atual direto da Meta Ads"
              className="flex items-center gap-2 border border-blue-200 dark:border-blue-700 text-blue-600 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 justify-center px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {syncingMeta ? "Sincronizando..." : "⬇ Meta Ads"}
            </button>
            <button onClick={openNewExp}
              className="flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-sm whitespace-nowrap">
              <Plus size={15} /> Registrar despesa
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all ${
                period === p
                  ? "bg-purple-600 text-white shadow-sm"
                  : "bg-white dark:bg-[#13131f] border border-gray-200 dark:border-[rgba(170,85,249,0.15)] text-gray-600 dark:text-gray-400 hover:border-purple-300 dark:hover:border-[rgba(170,85,249,0.4)]"
              }`}>{PERIOD_LABELS[p]}</button>
          ))}
          {period === "custom" && (
            <div className="flex items-center gap-2 ml-1">
              <input type="date" value={customFrom} onChange={(e) => setFrom(e.target.value)}
                className="border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[#13131f] dark:text-white rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
              <span className="text-gray-400 text-sm">até</span>
              <input type="date" value={customTo} onChange={(e) => setTo(e.target.value)}
                className="border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[#13131f] dark:text-white rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
              <button onClick={load} disabled={!customFrom || !customTo}
                className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white px-4 py-1.5 rounded-lg text-sm font-semibold">Buscar</button>
            </div>
          )}
        </div>

        {loading && !data ? (
          <div className="flex items-center justify-center h-60">
            <div className="w-8 h-8 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" />
          </div>
        ) : data ? (
          <>
            {/* ── 4 Cards gradiente ──────────────────────────────────────── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <GradCard label="Receita total"      value={formatCurrency(data.summary.totalRevenue)}  delta={data.summary.revenueDelta}  gradient="from-teal-400 via-cyan-400 to-sky-500"        icon={<DollarSign size={18}/>} />
              <GradCard label="Entradas"           value={`${data.summary.totalSessions} sessões`} subValue={formatCurrency(data.summary.totalRevenue)} gradient="from-violet-400 via-purple-500 to-indigo-500" icon={<ArrowUpRight size={18}/>} />
              <GradCard label="Saídas"             value={formatCurrency(data.summary.totalExpenses)} delta={data.summary.expensesDelta} deltaInvert gradient="from-rose-400 via-pink-500 to-fuchsia-500"   icon={<ArrowDownRight size={18}/>} />
              <GradCard label="Lucro líquido"      value={formatCurrency(data.summary.profit)}        subValue={`Margem ${data.summary.profitMargin.toFixed(1)}%`} gradient="from-amber-400 via-orange-400 to-rose-400" icon={<TrendingUp size={18}/>} />
            </div>

            {/* ── Linha 2: área grande + donut ───────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

              {/* AreaChart — 2/3 */}
              <div className="lg:col-span-2 bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-4 sm:mb-6">
                  <div>
                    <h2 className="font-semibold text-gray-900 dark:text-white text-base">Faturamento</h2>
                    <p className="text-xs text-gray-400 mt-0.5">Receita, despesas e lucro no período</p>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4 text-[11px] text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-violet-500 inline-block"/>Receita</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block"/>Despesas</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block"/>Lucro</span>
                  </div>
                </div>

                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={data.chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.45}/>
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="gradExp" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.3}/>
                        <stop offset="100%" stopColor="#f43f5e" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="gradProf" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34d399" stopOpacity={0.3}/>
                        <stop offset="100%" stopColor="#34d399" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(150,150,180,0.08)" vertical={false}/>
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "rgba(150,150,180,0.6)" }} axisLine={false} tickLine={false} dy={6}/>
                    <YAxis tickFormatter={(v) => v === 0 ? "0" : `R$${(v/1000).toFixed(0)}k`} tick={{ fontSize: 10, fill: "rgba(150,150,180,0.5)" }} axisLine={false} tickLine={false} width={48}/>
                    <Tooltip content={<ChartTooltip />} cursor={{ stroke: "rgba(170,85,249,0.3)", strokeWidth: 1, strokeDasharray: "4 4" }}/>
                    <Area type="monotone" dataKey="revenue"  stroke="#8b5cf6" strokeWidth={2.5} fill="url(#gradRev)"  dot={false} activeDot={{ r: 5, fill: "#8b5cf6", stroke: "#fff", strokeWidth: 2 }}/>
                    <Area type="monotone" dataKey="expenses" stroke="#f43f5e" strokeWidth={2}   fill="url(#gradExp)"  dot={false} activeDot={{ r: 4, fill: "#f43f5e", stroke: "#fff", strokeWidth: 2 }} strokeDasharray="6 3"/>
                    <Area type="monotone" dataKey="profit"   stroke="#34d399" strokeWidth={2}   fill="url(#gradProf)" dot={false} activeDot={{ r: 4, fill: "#34d399", stroke: "#fff", strokeWidth: 2 }}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Donut — 1/3 */}
              <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col">
                <div className="mb-4">
                  <h2 className="font-semibold text-gray-900 dark:text-white text-base">Despesas</h2>
                  <p className="text-xs text-gray-400 mt-0.5">Pelo nome da despesa</p>
                </div>

                {data.expenseBreakdown.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500 gap-2">
                    <div className="w-16 h-16 rounded-full border-4 border-dashed border-gray-200 dark:border-gray-700" />
                    <p className="text-xs text-center">Nenhuma despesa<br/>no período</p>
                  </div>
                ) : (
                  <DonutSection data={data.expenseBreakdown} total={data.summary.totalExpenses} />
                )}
              </div>
            </div>

            {/* ── Linha 3: margem + mini gauge ───────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Gauge de lucro */}
              <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col items-center justify-center">
                <h2 className="font-semibold text-gray-900 dark:text-white text-base mb-1 w-full">Margem de lucro</h2>
                <p className="text-xs text-gray-400 mb-4 w-full">Score do período</p>
                <GaugeChart value={Math.max(0, Math.min(100, data.summary.profitMargin))} />
              </div>

              {/* Barras composição — 2/3 */}
              <div className="lg:col-span-2 bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
                <h2 className="font-semibold text-gray-900 dark:text-white text-base mb-1">Composição da receita</h2>
                <p className="text-xs text-gray-400 mb-5">Como a receita bruta se distribui</p>

                <div className="space-y-5">
                  <MarginBar label="Lucro líquido" value={data.summary.profit}        total={data.summary.totalRevenue} color="bg-gradient-to-r from-emerald-400 to-teal-500" colorText="text-emerald-500"/>
                  <MarginBar label="Despesas"      value={data.summary.totalExpenses} total={data.summary.totalRevenue} color="bg-gradient-to-r from-rose-400 to-pink-500"    colorText="text-rose-400"/>
                </div>

                <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4 pt-5 border-t border-gray-100 dark:border-[rgba(170,85,249,0.08)]">
                  <MiniStat label="Receita bruta"  value={formatCurrency(data.summary.totalRevenue)}  color="text-violet-500"/>
                  <MiniStat label="Total despesas" value={formatCurrency(data.summary.totalExpenses)} color="text-rose-400"/>
                  <MiniStat label="Margem"         value={`${data.summary.profitMargin.toFixed(1)}%`} color="text-emerald-500"/>
                </div>
              </div>
            </div>

            {/* ── Média diária ────────────────────────────────────────────── */}
            {data.dailyAverage && (
              <MediaDiaria
                receita={data.summary.totalRevenue}
                diasTotal={data.dailyAverage.daysTotal}
                diasComVenda={data.dailyAverage.daysWithSales}
              />
            )}

            {/* ── 3 melhores meses ────────────────────────────────────────── */}
            {data.topMonths && data.topMonths.length > 0 && (
              <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
                <h2 className="font-semibold text-gray-900 dark:text-white text-base mb-1">Seus 3 melhores meses</h2>
                <p className="text-xs text-gray-400 mb-5">Maior faturamento de todo o histórico</p>
                <div className="space-y-5">
                  {data.topMonths.map((m, i) => (
                    <div key={m.key}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="flex items-center gap-2.5 text-sm text-gray-700 dark:text-gray-200">
                          <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold bg-violet-100 text-violet-700 dark:bg-[rgba(170,85,249,0.18)] dark:text-[#cc88ff]">
                            {i + 1}º
                          </span>
                          <span className="capitalize">{m.label}</span>
                        </span>
                        <span className="text-sm font-semibold text-violet-500">{formatCurrency(m.revenue)}</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-gray-100 dark:bg-white/5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-700"
                          style={{ width: `${(m.revenue / data.topMonths![0].revenue) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── Dias mais fortes e mais fracos ──────────────────────────── */}
            {data.strongDays?.tudo && <StrongDays dados={data.strongDays} />}

            {/* ── Clientes novas x recorrentes ────────────────────────────── */}
            {data.cohort && (
              <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
                <h2 className="font-semibold text-gray-900 dark:text-white text-base">Clientes novas x recorrentes</h2>
                <p className="text-xs text-gray-400 mt-0.5 mb-4">Nova = primeiro atendimento pago naquele mês. Recorrente = já tinha pago antes.</p>
                {data.cohort.months.length === 0 ? (
                  <p className="text-sm text-gray-400 py-6 text-center">Nenhum atendimento pago no período</p>
                ) : (
                  <>
                  <div className="md:hidden space-y-2">
                    {[...data.cohort.months].reverse().map((r) => (
                      <div key={r.key} className="rounded-xl border border-gray-100 dark:border-[rgba(170,85,249,0.1)] p-3">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white capitalize">{r.label ?? r.key}</p>
                          <p className="text-xs text-gray-500">{r.recurringPct.toFixed(0)}% recorrentes</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-2">
                            <p className="text-gray-500 dark:text-gray-400">Novas</p>
                            <p className="font-semibold text-emerald-600 dark:text-emerald-400">{r.newCount} · {formatCurrency(r.newRevenue)}</p>
                          </div>
                          <div className="rounded-lg bg-violet-50 dark:bg-violet-500/10 px-2.5 py-2">
                            <p className="text-gray-500 dark:text-gray-400">Recorrentes</p>
                            <p className="font-semibold text-violet-600 dark:text-violet-400">{r.recurringCount} · {formatCurrency(r.recurringRevenue)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                    {data.cohort.months.length > 1 && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 pt-1">
                        <span className="font-semibold text-gray-900 dark:text-white">Total do período:</span>{" "}
                        {data.cohort.total.newCount} novas ({formatCurrency(data.cohort.total.newRevenue)}) · {data.cohort.total.recurringCount} recorrentes ({formatCurrency(data.cohort.total.recurringRevenue)}) · {data.cohort.total.recurringPct.toFixed(0)}%
                      </p>
                    )}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-[11px] text-gray-400 dark:text-gray-500 font-medium border-b border-gray-100 dark:border-[rgba(170,85,249,0.08)]">
                          <th className="text-left font-medium py-2 pr-3">Mês</th>
                          <th className="text-right font-medium py-2 px-3">Clientes novas</th>
                          <th className="text-right font-medium py-2 px-3">Faturamento novas</th>
                          <th className="text-right font-medium py-2 px-3">Clientes recorrentes</th>
                          <th className="text-right font-medium py-2 px-3">Faturamento recorrentes</th>
                          <th className="text-right font-medium py-2 pl-3">% recorrentes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...data.cohort.months].reverse().map((r) => (
                          <tr key={r.key} className="border-b border-gray-50 dark:border-[rgba(255,255,255,0.04)]">
                            <td className="py-2.5 pr-3 text-gray-700 dark:text-gray-300 capitalize">{r.label ?? r.key}</td>
                            <td className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400 font-medium">{r.newCount}</td>
                            <td className="py-2.5 px-3 text-right text-gray-900 dark:text-white">{formatCurrency(r.newRevenue)}</td>
                            <td className="py-2.5 px-3 text-right text-violet-600 dark:text-violet-400 font-medium">{r.recurringCount}</td>
                            <td className="py-2.5 px-3 text-right text-gray-900 dark:text-white">{formatCurrency(r.recurringRevenue)}</td>
                            <td className="py-2.5 pl-3 text-right text-gray-500">{r.recurringPct.toFixed(0)}%</td>
                          </tr>
                        ))}
                        {data.cohort.months.length > 1 && (
                          <tr className="font-semibold">
                            <td className="pt-3 pr-3 text-gray-900 dark:text-white">Total do período</td>
                            <td className="pt-3 px-3 text-right text-emerald-600 dark:text-emerald-400">{data.cohort.total.newCount}</td>
                            <td className="pt-3 px-3 text-right text-gray-900 dark:text-white">{formatCurrency(data.cohort.total.newRevenue)}</td>
                            <td className="pt-3 px-3 text-right text-violet-600 dark:text-violet-400">{data.cohort.total.recurringCount}</td>
                            <td className="pt-3 px-3 text-right text-gray-900 dark:text-white">{formatCurrency(data.cohort.total.recurringRevenue)}</td>
                            <td className="pt-3 pl-3 text-right text-gray-500">{data.cohort.total.recurringPct.toFixed(0)}%</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </div>
            )}

            {/* ── Linha 4: histórico + clientes ──────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

              {/* Transações — 2/3 */}
              <div className="lg:col-span-2 bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
                <button onClick={() => setHistOpen((v) => !v)} className="w-full flex items-center justify-between text-left">
                  <div>
                    <h2 className="font-semibold text-gray-900 dark:text-white text-base">Histórico</h2>
                    <p className="text-xs text-gray-400 mt-0.5">Entradas e saídas no período · {data.transactions.length}</p>
                  </div>
                  <ChevronDown size={18} className={`text-gray-400 transition-transform ${histOpen ? "rotate-180" : ""}`} />
                </button>

                {!histOpen ? null : data.transactions.length === 0 ? (
                  <div className="flex flex-col items-center py-12 text-gray-400 mt-4">
                    <p className="text-sm">Nenhuma transação no período</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-[auto_1fr_auto_auto_auto] items-center text-[11px] text-gray-400 dark:text-gray-500 font-medium pb-2.5 border-b border-gray-100 dark:border-[rgba(170,85,249,0.08)] gap-3 px-1 mb-1 mt-4">
                      <span/>
                      <span>Descrição</span>
                      <span className="hidden sm:block">Categoria</span>
                      <span className="hidden sm:block">Data</span>
                      <span className="text-right">Valor</span>
                    </div>
                    {data.transactions.map((t) => (
                      <TxRow key={t.id} t={t}
                        onEdit={t.type==="expense" ? () => openEditExp(t as unknown as Expense) : undefined}
                        onDelete={t.type==="expense" ? () => handleDeleteExp(t.id) : undefined}
                      />
                    ))}
                  </>
                )}
              </div>

              {/* Top clientes — 1/3 */}
              <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
                <h2 className="font-semibold text-gray-900 dark:text-white text-base mb-1">Top clientes</h2>
                <p className="text-xs text-gray-400 mb-4">Quem mais investiu · {PERIOD_LABELS[period].toLowerCase()}</p>

                {data.clientStats.length === 0 ? (
                  <div className="flex flex-col items-center py-10 text-gray-400">
                    <p className="text-sm text-center">Nenhum cliente<br/>no período</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.clientStats.map((c, i) => (
                      <div key={c.id} className="flex items-center gap-3 group">
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0"
                          style={{ background: `linear-gradient(135deg, ${PIE_COLORS[i % PIE_COLORS.length]}33, ${PIE_COLORS[i % PIE_COLORS.length]}22)`, color: PIE_COLORS[i % PIE_COLORS.length] }}>
                          {i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{c.name}</p>
                          <div className="flex items-center gap-1 mt-0.5">
                            <div className="flex-1 h-1 bg-gray-100 dark:bg-[rgba(255,255,255,0.07)] rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all duration-700"
                                style={{
                                  width: `${Math.min(100, (c.totalRevenue / (data.clientStats[0]?.totalRevenue || 1)) * 100)}%`,
                                  backgroundColor: PIE_COLORS[i % PIE_COLORS.length],
                                }}/>
                            </div>
                            <span className="text-[10px] text-gray-400 shrink-0">{c.sessions}x</span>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white shrink-0">{formatCurrency(c.totalRevenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : null}

        {/* ── Todas as despesas ──────────────────────────────────────── */}
        <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-gray-900 dark:text-white text-base">Todas as despesas</h2>
              <p className="text-xs text-gray-400 mt-0.5">Histórico completo de despesas registradas</p>
            </div>
            <button onClick={openNewExp}
              className="flex items-center gap-1.5 text-xs font-medium text-rose-600 border border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-900/20 px-3 py-1.5 rounded-lg transition-colors">
              <Plus size={13} /> Nova despesa
            </button>
          </div>

          {loadingAllExp ? (
            <div className="flex justify-center py-10">
              <div className="w-6 h-6 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" />
            </div>
          ) : allExpenses.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-gray-400">
              <p className="text-sm">Nenhuma despesa registrada ainda</p>
            </div>
          ) : (
            <>
              {/* Para onde foi o dinheiro: soma pelo nome da despesa */}
              <div className="mb-6 pb-6 border-b border-gray-100 dark:border-[rgba(170,85,249,0.08)]">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Para onde foi o dinheiro</h3>
                    <p className="text-xs text-gray-400 mt-0.5">Somado pelo nome da despesa. Tudo que for tráfego entra em Meta Ads</p>
                  </div>
                  <div className="flex items-center gap-1 bg-gray-50 dark:bg-white/5 rounded-full p-1">
                    {([["period", PERIOD_LABELS[period]], ["all", "Tudo"]] as const).map(([k, label]) => (
                      <button key={k} onClick={() => setExpScope(k)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          expScope === k ? "bg-purple-600 text-white" : "text-gray-500 dark:text-gray-400 hover:text-purple-600"
                        }`}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                {expGroups.length === 0 ? (
                  <p className="text-sm text-gray-400 py-8 text-center">Nenhuma despesa neste período</p>
                ) : (
                  <ExpenseAllocation items={expGroups} total={expGroupsTotal} />
                )}
              </div>

              <button onClick={() => setExpListOpen((v) => !v)} className="w-full flex items-center justify-between text-left">
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Lista de despesas</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{allExpenses.length} despesa{allExpenses.length !== 1 ? "s" : ""} · Total: <span className="font-semibold text-rose-400">{formatCurrency(allExpenses.reduce((s, e) => s + e.amount, 0))}</span></p>
                </div>
                <ChevronDown size={18} className={`text-gray-400 transition-transform ${expListOpen ? "rotate-180" : ""}`} />
              </button>
              {expListOpen && (
              <div className="divide-y mt-3 divide-gray-50 dark:divide-[rgba(255,255,255,0.04)]">
                {allExpenses.map((e) => (
                  <div key={e.id} className="flex items-center gap-3 px-1 py-3 hover:bg-gray-50 dark:hover:bg-[rgba(255,255,255,0.02)] rounded-lg transition-colors">
                    <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-500/10 flex items-center justify-center shrink-0">
                      <ArrowDownRight size={14} className="text-rose-400" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 dark:text-white truncate">{e.description}</p>
                      <p className="text-xs text-gray-400 truncate">{e.category} · {formatDate(e.date)}</p>
                    </div>
                    <span className="text-sm font-semibold text-rose-400 whitespace-nowrap shrink-0">−{formatCurrency(e.amount)}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditExp(e)}
                        className="p-1.5 rounded-lg text-purple-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-[rgba(170,85,249,0.15)] transition-colors"
                        title="Editar"
                      >
                        <Pencil size={14}/>
                      </button>
                      <button
                        onClick={() => handleDeleteExp(e.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
                        title="Remover"
                      >
                        <Trash2 size={14}/>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              )}
            </>
          )}
        </div>

      </div>

      {/* Modal despesa */}
      {showExpForm && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#13131f] dark:border dark:border-[rgba(170,85,249,0.15)] rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
              <h2 className="font-semibold text-gray-900 dark:text-white">{editingExp ? "Editar despesa" : "Nova despesa"}</h2>
              <button onClick={() => setExpForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><X size={17}/></button>
            </div>
            <form onSubmit={handleSaveExp} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Descrição *</label>
                <input required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="Ex: Aluguel da sala"
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400"/>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Categoria</label>
                  <select value={expCat} onChange={(e) => setExpCat(e.target.value)}
                    className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[#13131f] dark:text-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                    {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Valor (R$) *</label>
                  <input required value={expAmt} onChange={(e) => setExpAmt(e.target.value)} placeholder="0,00" inputMode="decimal"
                    className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[rgba(255,255,255,0.05)] rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-400"/>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Data</label>
                <input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)}
                  className="w-full border border-gray-200 dark:border-[rgba(170,85,249,0.2)] dark:bg-[#13131f] dark:text-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"/>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => setExpForm(false)}
                  className="flex-1 border border-gray-200 dark:border-[rgba(255,255,255,0.08)] text-gray-600 dark:text-gray-400 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-white/5">Cancelar</button>
                <button type="submit" disabled={savingExp}
                  className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-2">
                  {savingExp ? "Salvando…" : <><Check size={14}/> {editingExp ? "Salvar" : "Adicionar"}</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PlanGate>
  )
}

// ── GradCard ──────────────────────────────────────────────────────────────────

function GradCard({ label, value, subValue, delta, deltaInvert, gradient, icon }: {
  label: string; value: string; subValue?: string; delta?: number | null
  deltaInvert?: boolean; gradient: string; icon: React.ReactNode
}) {
  const isPositive = delta != null ? (deltaInvert ? delta < 0 : delta > 0) : null
  return (
    <div className={`relative overflow-hidden rounded-2xl p-3.5 sm:p-5 md:p-4 xl:p-5 bg-gradient-to-br ${gradient} text-white shadow-lg`}>
      <div className="absolute -right-4 -top-4 w-28 h-28 rounded-full bg-white/10"/>
      <div className="absolute -right-2 -bottom-8 w-20 h-20 rounded-full bg-white/10"/>
      <div className="relative">
        <div className="flex items-center justify-between mb-2 sm:mb-3">
          <p className="text-xs sm:text-sm font-medium text-white/80">{label}</p>
          <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4 sm:[&>svg]:w-[18px] sm:[&>svg]:h-[18px]">{icon}</div>
        </div>
        <p className="text-base sm:text-2xl md:text-lg xl:text-2xl font-bold leading-tight whitespace-nowrap">{value}</p>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 mt-1 sm:mt-1.5 min-h-[18px]">
          {subValue && <p className="text-[11px] sm:text-xs text-white/70">{subValue}</p>}
          {delta != null && (
            <div className="flex items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-white/90">
              {isPositive ? <TrendingUp size={11}/> : <TrendingDown size={11}/>}
              {Math.abs(delta).toFixed(1)}% vs ant.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Dias mais fortes e mais fracos ───────────────────────────────────────────

function StrongDays({ dados }: { dados: { tudo: DiasFortes | null; recente: DiasFortes | null } }) {
  const [escopo, setEscopo] = useState<"recente" | "tudo">(dados.recente ? "recente" : "tudo")
  const d = dados[escopo] ?? dados.tudo!
  const ordena = (l: DiaForca[]) => [...l].filter((x) => x.dias > 0).sort((a, b) => b.media - a.media)
  const semana = ordena(d.semana), mes = ordena(d.mes)
  const nomes = (l: DiaForca[]) => l.map((x) => x.label).join(" e ")
  const diasTxt = (l: DiaForca[]) => "Dias " + l.map((x) => x.label).join(", ")
  return (
    <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h2 className="font-semibold text-gray-900 dark:text-white text-base">Dias mais fortes e mais fracos</h2>
        <div className="flex shrink-0 rounded-lg bg-gray-100 dark:bg-white/5 p-0.5 text-xs font-medium">
          {([["recente", "3 meses"], ["tudo", "Tudo"]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setEscopo(k)} disabled={!dados[k]}
              className={`px-2.5 py-1 rounded-md transition ${escopo === k ? "bg-violet-600 text-white" : "text-gray-500 dark:text-gray-400"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-gray-400 mb-4">
        Quanto você fatura, em média, em cada dia. {escopo === "recente" ? "Últimos 3 meses (mostra a tendência atual)." : `Desde ${formatDate(d.desde)}.`}
      </p>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-6">
        <div className="rounded-xl bg-emerald-500/10 px-3 py-2.5">
          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Mais vendem</p>
          <p className="text-sm font-semibold text-gray-900 dark:text-white leading-snug">{nomes(semana.slice(0, 2))}</p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{diasTxt(mes.slice(0, 3))}</p>
        </div>
        <div className="rounded-xl bg-rose-500/10 px-3 py-2.5">
          <p className="text-[11px] font-medium text-rose-500">Menos vendem</p>
          <p className="text-sm font-semibold text-gray-900 dark:text-white leading-snug">{nomes(semana.slice(-2).reverse())}</p>
          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{diasTxt(mes.slice(-3).reverse())}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <ColunasSemana itens={d.semana} ranking={semana} />
        <CalendarioMes itens={d.mes} ranking={mes} />
      </div>
    </div>
  )
}

const tipoDia = (ranking: DiaForca[], label: string, n: number) => {
  const i = ranking.findIndex((x) => x.label === label)
  if (i < 0) return null
  return i < n ? "forte" : i >= ranking.length - n ? "fraco" : null
}
const moedaCurta = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1).replace(".", ",")}k` : Math.round(v).toString())

// Colunas em pé, de segunda a domingo
function ColunasSemana({ itens, ranking }: { itens: DiaForca[]; ranking: DiaForca[] }) {
  const ordem = [1, 2, 3, 4, 5, 6, 0].map((i) => itens[i])
  const max = Math.max(...itens.map((x) => x.media), 1)
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Dia da semana</p>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 items-end h-44">
        {ordem.map((x) => {
          const tipo = tipoDia(ranking, x.label, 2)
          return (
            <div key={x.label} className="flex flex-col items-center justify-end h-full gap-1">
              <span className={`text-[10px] sm:text-[11px] font-semibold ${tipo === "forte" ? "text-emerald-500" : tipo === "fraco" ? "text-rose-400" : "text-gray-500 dark:text-gray-400"}`}>
                {moedaCurta(x.media)}
              </span>
              <div className={`w-full rounded-t-lg transition-all duration-700 ${
                tipo === "forte" ? "bg-gradient-to-t from-emerald-500 to-teal-300" : tipo === "fraco" ? "bg-gradient-to-t from-rose-500 to-pink-300" : "bg-gradient-to-t from-violet-600 to-fuchsia-400"
              }`} style={{ height: `${Math.max(6, (x.media / max) * 100)}%` }} />
            </div>
          )
        })}
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mt-1.5">
        {ordem.map((x) => (
          <span key={x.label} className="text-[11px] text-center text-gray-500 dark:text-gray-400">{x.label.slice(0, 3)}</span>
        ))}
      </div>
      <p className="text-[11px] text-gray-400 mt-2 text-center">Média faturada em cada dia (R$)</p>
    </div>
  )
}

// Calendário de 1 a 31: quanto mais forte a cor, mais aquele dia do mês vende
function CalendarioMes({ itens, ranking }: { itens: DiaForca[]; ranking: DiaForca[] }) {
  const [sel, setSel] = useState<string | null>(null)
  const vals = itens.filter((x) => x.dias > 0).map((x) => x.media)
  const max = Math.max(...vals, 1), min = Math.min(...vals, 0)
  const s = itens.find((x) => x.label === sel)
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">Dia do mês</p>
      <div className="grid grid-cols-7 gap-1.5">
        {itens.map((x) => {
          const tipo = tipoDia(ranking, x.label, 3)
          const t = max > min ? (x.media - min) / (max - min) : 0
          return (
            <button key={x.label} type="button" onClick={() => setSel((v) => (v === x.label ? null : x.label))}
              className={`aspect-square rounded-lg flex items-center justify-center text-xs font-semibold transition ${
                sel === x.label ? "scale-110 shadow-lg shadow-violet-500/40 z-10" : ""
              } ${tipo === "forte" ? "ring-2 ring-emerald-400" : tipo === "fraco" ? "ring-2 ring-rose-400" : ""} ${
                t > 0.45 ? "text-white" : "text-gray-700 dark:text-gray-200"
              }`}
              style={{ backgroundColor: `rgba(139, 61, 237, ${0.08 + t * 0.85})` }}>
              {x.label}
            </button>
          )
        })}
      </div>
      <div className="mt-3 min-h-[2.25rem] text-center">
        {s ? (
          <p className="text-sm text-gray-700 dark:text-gray-200">
            Dia <b>{s.label}</b>: <b className="text-violet-500">{formatCurrency(s.media)}</b> em média
            <span className="text-xs text-gray-400"> · {s.vendas.toFixed(1).replace(".", ",")} vendas</span>
          </p>
        ) : (
          <div className="flex items-center justify-center gap-3 text-[11px] text-gray-400">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded ring-2 ring-emerald-400" /> mais vendem</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded ring-2 ring-rose-400" /> menos vendem</span>
            <span>Toque num dia</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Para onde foram as despesas (rosca grande + lista) ────────────────────────

// Tons do sistema: roxos e rosas, do mais forte ao mais claro
const ALLOC_COLORS = ["#7c3aed", "#aa55f9", "#c084fc", "#d946ef", "#ec4899", "#f0abfc", "#6366f1", "#e9d5ff", "#a78bfa", "#f9a8d4"]

function ExpenseAllocation({ items, total }: { items: ExpenseGroup[]; total: number }) {
  // Fatia tocada: o centro da rosca mostra ela (em vez de uma caixinha por cima do total)
  const [sel, setSel] = useState<number | null>(null)
  const s = sel !== null ? items[sel] : null
  const alternar = (i: number) => setSel((v) => (v === i ? null : i))
  return (
    <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8 items-center">
      <div className="relative w-56 h-56 mx-auto [&_*]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={items} dataKey="amount" nameKey="name" innerRadius="66%" outerRadius="100%"
              paddingAngle={items.length > 1 ? 2 : 0} strokeWidth={0} startAngle={90} endAngle={-270}
              onClick={(_, i) => alternar(i)} className="cursor-pointer outline-none">
              {items.map((_, i) => (
                <Cell key={i} fill={ALLOC_COLORS[i % ALLOC_COLORS.length]} fillOpacity={sel === null || sel === i ? 1 : 0.25} className="outline-none" />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-10 text-center">
          {s ? (
            <>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-tight line-clamp-2">{s.name}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white leading-tight mt-0.5">{formatCurrency(s.amount)}</p>
              <p className="text-xs text-violet-500 dark:text-[#aa55f9] mt-0.5">{total > 0 ? ((s.amount / total) * 100).toFixed(0) : 0}% do total</p>
            </>
          ) : (
            <>
              <p className="text-xl font-bold text-gray-900 dark:text-white leading-tight">{formatCurrency(total)}</p>
              <p className="text-xs text-violet-500 dark:text-[#aa55f9] mt-0.5">Total de despesas</p>
            </>
          )}
        </div>
      </div>
      <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
        {items.map((d, i) => (
          <div key={d.name} onClick={() => alternar(i)}
            className={`grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 sm:gap-4 rounded-lg px-2 py-1.5 cursor-pointer transition ${
              sel === i ? "bg-violet-500/10" : sel !== null ? "opacity-50" : ""
            }`}>
            <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: ALLOC_COLORS[i % ALLOC_COLORS.length] }} />
            <span className="text-sm text-gray-700 dark:text-gray-200 truncate">
              {d.name}
              {d.count > 1 && <span className="text-xs text-gray-400 ml-1.5">{d.count}x</span>}
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400 w-12 text-right">{total > 0 ? ((d.amount / total) * 100).toFixed(0) : 0}%</span>
            <span className="text-sm font-semibold text-gray-900 dark:text-white w-28 text-right">{formatCurrency(d.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── DonutSection ──────────────────────────────────────────────────────────────

function DonutSection({ data, total }: { data: ExpenseCat[]; total: number }) {
  const [sel, setSel] = useState<number | null>(null)
  const s = sel !== null ? data[sel] : null
  const alternar = (i: number) => setSel((v) => (v === i ? null : i))
  return (
    <div className="flex flex-col items-center gap-5 flex-1">
      <div className="relative w-44 h-44 [&_*]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={52} outerRadius={72}
              paddingAngle={3} dataKey="amount" strokeWidth={0}
              onClick={(_, i) => alternar(i)} className="cursor-pointer outline-none">
              {data.map((_, i) => (
                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} fillOpacity={sel === null || sel === i ? 1 : 0.25} className="outline-none"/>
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        {/* Centro do donut: total, ou a fatia tocada */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-12 text-center">
          <p className="text-[10px] text-gray-400 dark:text-gray-500 leading-tight line-clamp-2">{s ? s.category : "Total"}</p>
          <p className="text-sm font-bold text-gray-900 dark:text-white mt-0.5 leading-tight">
            {formatCurrency(s ? s.amount : total)}
          </p>
        </div>
      </div>

      <div className="w-full space-y-0.5">
        {data.slice(0, 5).map((d, i) => (
          <div key={i} onClick={() => alternar(i)}
            className={`flex items-center gap-2.5 rounded-md px-1.5 py-1 cursor-pointer transition ${sel === i ? "bg-violet-500/10" : sel !== null ? "opacity-50" : ""}`}>
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length]}}/>
            <span className="text-xs text-gray-600 dark:text-gray-400 flex-1 truncate">{d.category}</span>
            <span className="text-xs font-semibold text-gray-800 dark:text-white">{((d.amount/total)*100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── GaugeChart (SVG semicírculo) ──────────────────────────────────────────────

function GaugeChart({ value }: { value: number }) {
  // Semicírculo de -180° a 0° (arco de 180°)
  const R = 70; const CX = 90; const CY = 90
  const startAngle = Math.PI      // 180°
  const endAngle   = 0            // 0° (arco de 180°)
  const angle = startAngle - (value / 100) * Math.PI  // ponto atual

  function polarToXY(a: number) {
    return { x: CX + R * Math.cos(a), y: CY - R * Math.sin(a) }
  }

  const bgStart = polarToXY(startAngle)
  const bgEnd   = polarToXY(endAngle)
  const fgEnd   = polarToXY(angle)
  const needle  = polarToXY(angle)

  const score  = Math.round(value)
  const label  = value >= 70 ? "Excelente" : value >= 40 ? "Bom" : value >= 20 ? "Regular" : "Atenção"
  const color  = value >= 70 ? "#34d399" : value >= 40 ? "#a855f7" : value >= 20 ? "#f59e0b" : "#f43f5e"

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 180 100" className="w-52 max-w-full">
        <defs>
          <linearGradient id="gaugeBg" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.25}/>
            <stop offset="50%" stopColor="#f59e0b" stopOpacity={0.25}/>
            <stop offset="100%" stopColor="#34d399" stopOpacity={0.25}/>
          </linearGradient>
          <linearGradient id="gaugeFg" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f43f5e"/>
            <stop offset="50%" stopColor="#f59e0b"/>
            <stop offset="100%" stopColor="#34d399"/>
          </linearGradient>
        </defs>

        {/* Trilha de fundo */}
        <path
          d={`M ${bgStart.x} ${bgStart.y} A ${R} ${R} 0 0 1 ${bgEnd.x} ${bgEnd.y}`}
          fill="none" stroke="url(#gaugeBg)" strokeWidth="12" strokeLinecap="round"
        />

        {/* Arco preenchido */}
        {value > 0 && (
          <path
            d={`M ${bgStart.x} ${bgStart.y} A ${R} ${R} 0 ${value >= 50 ? 0 : 0} 1 ${fgEnd.x} ${fgEnd.y}`}
            fill="none" stroke="url(#gaugeFg)" strokeWidth="12" strokeLinecap="round"
          />
        )}

        {/* Ponteiro */}
        <circle cx={needle.x} cy={needle.y} r="5" fill={color} stroke="white" strokeWidth="2"/>

        {/* Ticks */}
        {[0, 25, 50, 75, 100].map((t) => {
          const a = startAngle - (t / 100) * Math.PI
          const inner = { x: CX + (R - 10) * Math.cos(a), y: CY - (R - 10) * Math.sin(a) }
          const outer = { x: CX + (R + 6)  * Math.cos(a), y: CY - (R + 6)  * Math.sin(a) }
          return <line key={t} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="rgba(150,150,180,0.3)" strokeWidth="1.5"/>
        })}

        {/* Labels dos ticks */}
        <text x={CX - R - 8} y={CY + 8} fontSize="9" fill="rgba(150,150,180,0.6)" textAnchor="middle">0</text>
        <text x={CX + R + 8} y={CY + 8} fontSize="9" fill="rgba(150,150,180,0.6)" textAnchor="middle">100</text>
      </svg>

      {/* Valor central */}
      <div className="text-center -mt-2">
        <p className="text-4xl font-extrabold text-gray-900 dark:text-white leading-none">{score}<span className="text-lg font-medium text-gray-400">%</span></p>
        <p className="text-sm font-semibold mt-1" style={{ color }}>{label}</p>
      </div>
    </div>
  )
}

// ── MarginBar ─────────────────────────────────────────────────────────────────

function MarginBar({ label, value, total, color, colorText }: { label: string; value: number; total: number; color: string; colorText: string }) {
  const pct = total > 0 ? Math.max(0, (value / total) * 100) : 0
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-2">
        <span className="text-gray-600 dark:text-gray-400 font-medium">{label}</span>
        <div className="text-right">
          <span className={`font-bold ${colorText}`}>{formatCurrency(Math.max(0, value))}</span>
          <span className="text-xs text-gray-400 ml-2">{pct.toFixed(1)}%</span>
        </div>
      </div>
      <div className="w-full h-3 bg-gray-100 dark:bg-[rgba(255,255,255,0.07)] rounded-full overflow-hidden">
        <div className={`${color} h-full rounded-full transition-all duration-700`} style={{ width: `${pct}%` }}/>
      </div>
    </div>
  )
}

// ── MiniStat ──────────────────────────────────────────────────────────────────

function MiniStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="text-center">
      <p className={`text-sm sm:text-xl font-bold whitespace-nowrap ${color}`}>{value}</p>
      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{label}</p>
    </div>
  )
}

// ── TxRow ─────────────────────────────────────────────────────────────────────

function TxRow({ t, onEdit, onDelete }: { t: Transaction; onEdit?: () => void; onDelete?: () => void }) {
  const isRev  = t.type === "revenue"
  const dateStr = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(t.date))

  return (
    <div className="grid grid-cols-[auto_1fr_auto_auto_auto] items-center py-3 border-b border-gray-50 dark:border-[rgba(255,255,255,0.04)] gap-3 px-1 group hover:bg-gray-50/60 dark:hover:bg-[rgba(170,85,249,0.04)] rounded-lg transition-colors">
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
        isRev ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500" : "bg-rose-50 dark:bg-rose-500/10 text-rose-400"
      }`}>
        {isRev ? <ArrowUpRight size={13}/> : <ArrowDownRight size={13}/>}
      </div>

      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-800 dark:text-white truncate">{t.description}</p>
        <p className="text-xs text-gray-400 truncate">{t.category}</p>
      </div>

      <span className="text-xs text-gray-400 whitespace-nowrap hidden sm:flex items-center gap-1">
        <Calendar size={9}/>{dateStr}
      </span>

      <span className={`text-sm font-semibold whitespace-nowrap ${isRev ? "text-emerald-500" : "text-rose-400"}`}>
        {isRev ? "+" : "−"}{formatCurrency(t.amount)}
      </span>

      <div className="hidden sm:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {onEdit   && <button onClick={onEdit}   className="p-1 text-gray-300 hover:text-purple-500"><Pencil  size={11}/></button>}
        {onDelete && <button onClick={onDelete} className="p-1 text-gray-300 hover:text-rose-500"> <Trash2   size={11}/></button>}
      </div>
    </div>
  )
}

/** Média diária do período: dias corridos ou só os dias que tiveram venda (escolha guardada no aparelho). */
function MediaDiaria({ receita, diasTotal, diasComVenda }: { receita: number; diasTotal: number; diasComVenda: number }) {
  const [soComVenda, setSoComVenda] = useState(false)
  useEffect(() => {
    setSoComVenda(localStorage.getItem("relatorio-media-so-com-venda") === "1")
  }, [])
  const alternar = () => {
    const v = !soComVenda
    setSoComVenda(v)
    localStorage.setItem("relatorio-media-so-com-venda", v ? "1" : "0")
  }
  const dias = soComVenda ? diasComVenda : diasTotal
  const media = dias > 0 ? receita / dias : 0
  return (
    <div className="bg-white dark:bg-[#0f0f1a] border border-gray-100 dark:border-[rgba(170,85,249,0.12)] rounded-2xl p-4 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-gray-900 dark:text-white text-base mb-1">Média diária</h2>
          <p className="text-xs text-gray-400">
            {soComVenda
              ? `Receita dividida pelos ${diasComVenda} ${diasComVenda === 1 ? "dia que teve" : "dias que tiveram"} venda`
              : `Receita dividida pelos ${diasTotal} ${diasTotal === 1 ? "dia" : "dias"} do período (até hoje)`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer select-none">
          <input type="checkbox" checked={soComVenda} onChange={alternar} className="accent-violet-600 w-4 h-4" />
          Não contar dias sem venda
        </label>
      </div>
      <p className="mt-4 text-3xl font-bold text-violet-600 dark:text-[#cc88ff]">{formatCurrency(media)}</p>
      <p className="mt-1 text-xs text-gray-400">
        {diasComVenda} de {diasTotal} {diasTotal === 1 ? "dia" : "dias"} com venda
      </p>
    </div>
  )
}
