// Planejamento de vendas (calculadora do Relatório financeiro).
// Caminho do dinheiro de quem vende leitura pelo WhatsApp:
//   anúncio → conversas → clientes novas (1ª leitura) → clientes que voltam (recompras) → faturamento → lucro.
// Só contas puras (sem React nem banco): a página, a API e os testes usam as mesmas regras.

import { monthKeyBR as monthKey } from "./client-cohorts"

// ── Entrada da simulação ──────────────────────────────────────────────────────

/** Um serviço no plano. Os pesos dizem quantas vendas de cada (ex.: a cada 10); viram % sozinhos. */
export type MixService = {
  id: string
  name: string
  price: number   // valor médio cobrado (R$)
  first: number   // peso nas primeiras compras (cliente nova)
  repeat: number  // peso nas recompras
}

export type PlanInput = {
  adSpend: number              // R$ por mês em anúncios
  costPerConversation: number  // R$ por conversa iniciada no WhatsApp
  closeRate: number            // % das conversas que compram a 1ª leitura
  growth: number               // % de aumento do anúncio a cada mês
  organicNew: number           // clientes novas por mês sem anúncio (indicação, perfil, grupo)
  services: MixService[]
  activeNow: number            // clientes que compraram no último mês (ponto de partida das recompras)
  returnRate: number           // % das clientes de um mês que compram de novo no mês seguinte
  purchasesPerReturn: number   // leituras por mês de quem volta
  saleFee: number              // % de taxas e impostos sobre cada venda
  fixedCosts: number           // R$ por mês de outras despesas
  months: number               // 1 a 12
  adSpendByMonth: Record<string, number> // anúncio escolhido à mão num mês ("0" = 1º mês)
}

export const EMPTY_PLAN: PlanInput = {
  adSpend: 0,
  costPerConversation: 0,
  closeRate: 0,
  growth: 0,
  organicNew: 0,
  services: [],
  activeNow: 0,
  returnRate: 0,
  purchasesPerReturn: 1,
  saleFee: 0,
  fixedCosts: 0,
  months: 6,
  adSpendByMonth: {},
}

export const MAX_MONTHS = 12

// ── Resultado ─────────────────────────────────────────────────────────────────

export type MonthResult = {
  index: number
  adSpend: number
  adSpendManual: boolean
  conversations: number
  newFromAds: number
  newOrganic: number
  newClients: number
  returning: number        // clientes que voltaram neste mês
  repeatPurchases: number  // leituras de recompra
  readings: number         // leituras vendidas (1ª leitura + recompras)
  active: number           // clientes que compraram no mês
  revenueNew: number
  revenueRepeat: number
  revenue: number
  fees: number
  fixedCosts: number
  costs: number            // anúncio + taxas + outras despesas
  profit: number
  cumulativeProfit: number
}

export type PlanTotals = {
  adSpend: number
  conversations: number
  newFromAds: number
  newOrganic: number
  newClients: number
  returning: number
  repeatPurchases: number
  readings: number
  revenueNew: number
  revenueRepeat: number
  revenue: number
  fees: number
  fixedCosts: number
  costs: number
  profit: number
  repeatShare: number      // % do faturamento que veio de recompras
  lastActive: number       // clientes que compraram no último mês do plano
}

export type PlanInsights = {
  ticketFirst: number
  ticketRepeat: number
  cac: number | null              // custo por cliente nova vinda do anúncio
  readingsPerYear: number         // leituras que uma cliente nova compra em 12 meses, em média
  clientValueYear: number         // quanto uma cliente nova deixa em 12 meses (1ª leitura + recompras)
  firstReturn: number | null      // R$ que voltam na 1ª leitura para cada R$ 1 de anúncio (já sem taxas)
  yearReturn: number | null       // idem, contando as recompras de 12 meses
  maxCostFirst: number | null     // custo por conversa máximo para empatar já na 1ª leitura
  maxCostYear: number | null      // idem, contando as recompras de 12 meses
  readingsToPayAd: number | null  // quantas leituras a cliente precisa comprar para pagar o anúncio dela
}

export type PlanResult = {
  months: MonthResult[]
  totals: PlanTotals
  insights: PlanInsights
}

// ── Ajudantes ─────────────────────────────────────────────────────────────────

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0)
const pos = (v: unknown) => Math.max(0, n(v))
const rate = (v: unknown) => Math.min(100, pos(v)) / 100

export function clampMonths(v: number) {
  return Math.min(MAX_MONTHS, Math.max(1, Math.round(n(v)) || 1))
}

/** Valor médio de uma venda pelo peso de cada serviço. Sem peso nenhum = 0. */
export function mixTicket(services: MixService[], kind: "first" | "repeat") {
  let weight = 0
  let sum = 0
  for (const s of services) {
    const w = pos(s[kind])
    weight += w
    sum += w * pos(s.price)
  }
  return weight > 0 ? sum / weight : 0
}

/** % de cada serviço dentro da coluna (1ª compra ou recompra). */
export function mixShare(services: MixService[], kind: "first" | "repeat", id: string) {
  const total = services.reduce((s, x) => s + pos(x[kind]), 0)
  const mine = services.find((x) => x.id === id)
  return total > 0 && mine ? (pos(mine[kind]) / total) * 100 : 0
}

/** Anúncio do mês i: o escolhido à mão ou o valor base com o aumento mensal. */
export function adSpendFor(p: PlanInput, i: number) {
  const manual = p.adSpendByMonth?.[String(i)]
  if (typeof manual === "number" && Number.isFinite(manual)) return { value: Math.max(0, manual), manual: true }
  return { value: pos(p.adSpend) * Math.pow(1 + n(p.growth) / 100, i), manual: false }
}

// ── Simulação mês a mês ───────────────────────────────────────────────────────
//
// Por mês:
//   conversas      = anúncio ÷ custo por conversa
//   clientes novas = conversas × % que fecham + clientes sem anúncio
//   voltaram       = clientes que compraram no mês anterior × % que voltam
//   recompras      = voltaram × leituras por mês de quem volta
//   faturamento    = novas × valor da 1ª leitura + recompras × valor da recompra
//   lucro          = faturamento − anúncio − taxas − outras despesas
// O mês 1 parte das "clientes que compraram no último mês".

export function simulate(p: PlanInput): PlanResult {
  const months = clampMonths(p.months)
  const ticketFirst = mixTicket(p.services ?? [], "first")
  const ticketRepeat = mixTicket(p.services ?? [], "repeat")
  const close = rate(p.closeRate)
  const ret = rate(p.returnRate)
  const fee = rate(p.saleFee)
  const cpc = pos(p.costPerConversation)
  const perReturn = pos(p.purchasesPerReturn)
  const organic = pos(p.organicNew)
  const fixed = pos(p.fixedCosts)

  const rows: MonthResult[] = []
  let prevActive = pos(p.activeNow)
  let cumulative = 0

  for (let i = 0; i < months; i++) {
    const ad = adSpendFor(p, i)
    const conversations = cpc > 0 ? ad.value / cpc : 0
    const newFromAds = conversations * close
    const newClients = newFromAds + organic
    const returning = prevActive * ret
    const repeatPurchases = returning * perReturn
    const revenueNew = newClients * ticketFirst
    const revenueRepeat = repeatPurchases * ticketRepeat
    const revenue = revenueNew + revenueRepeat
    const fees = revenue * fee
    const costs = ad.value + fees + fixed
    const profit = revenue - costs
    cumulative += profit
    const active = newClients + returning

    rows.push({
      index: i,
      adSpend: ad.value,
      adSpendManual: ad.manual,
      conversations,
      newFromAds,
      newOrganic: organic,
      newClients,
      returning,
      repeatPurchases,
      readings: newClients + repeatPurchases,
      active,
      revenueNew,
      revenueRepeat,
      revenue,
      fees,
      fixedCosts: fixed,
      costs,
      profit,
      cumulativeProfit: cumulative,
    })
    prevActive = active
  }

  const sum = (k: keyof MonthResult) => rows.reduce((s, r) => s + (r[k] as number), 0)
  const revenue = sum("revenue")
  const revenueRepeat = sum("revenueRepeat")
  const totals: PlanTotals = {
    adSpend: sum("adSpend"),
    conversations: sum("conversations"),
    newFromAds: sum("newFromAds"),
    newOrganic: sum("newOrganic"),
    newClients: sum("newClients"),
    returning: sum("returning"),
    repeatPurchases: sum("repeatPurchases"),
    readings: sum("readings"),
    revenueNew: sum("revenueNew"),
    revenueRepeat,
    revenue,
    fees: sum("fees"),
    fixedCosts: sum("fixedCosts"),
    costs: sum("costs"),
    profit: sum("profit"),
    repeatShare: revenue > 0 ? (revenueRepeat / revenue) * 100 : 0,
    lastActive: rows[rows.length - 1]?.active ?? 0,
  }

  return { months: rows, totals, insights: insightsFor(p, ticketFirst, ticketRepeat) }
}

// ── Leituras de tráfego para quem vende serviço ───────────────────────────────

/** Leituras que uma cliente nova compra em 12 meses: a 1ª + as recompras dos 11 meses seguintes. */
export function readingsInYear(returnRate: number, purchasesPerReturn: number) {
  const ret = rate(returnRate)
  let stay = 0
  let p = 1
  for (let k = 1; k <= 11; k++) { p *= ret; stay += p }
  return 1 + pos(purchasesPerReturn) * stay
}

function insightsFor(p: PlanInput, ticketFirst: number, ticketRepeat: number): PlanInsights {
  const close = rate(p.closeRate)
  const fee = rate(p.saleFee)
  const cpc = pos(p.costPerConversation)
  const netFirst = ticketFirst * (1 - fee)
  const netRepeat = ticketRepeat * (1 - fee)

  const readingsPerYear = readingsInYear(p.returnRate, p.purchasesPerReturn)
  const repeatPerYear = readingsPerYear - 1
  const clientValueYear = ticketFirst + ticketRepeat * repeatPerYear
  const netValueYear = netFirst + netRepeat * repeatPerYear

  const cac = cpc > 0 && close > 0 ? cpc / close : null

  let readingsToPayAd: number | null = null
  if (cac != null) {
    if (netFirst >= cac) readingsToPayAd = 1
    else if (netRepeat > 0) readingsToPayAd = 1 + Math.ceil((cac - netFirst) / netRepeat - 1e-9)
  }

  return {
    ticketFirst,
    ticketRepeat,
    cac,
    readingsPerYear,
    clientValueYear,
    firstReturn: cac ? netFirst / cac : null,
    yearReturn: cac ? netValueYear / cac : null,
    maxCostFirst: close > 0 ? netFirst * close : null,
    maxCostYear: close > 0 ? netValueYear * close : null,
    readingsToPayAd,
  }
}

// ── Números reais da agenda (botão "Usar meus números") ───────────────────────

/** Mês anterior/seguinte de uma chave YYYY-MM. */
export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
}

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR")
const AD_WORDS = /\b(trafego|anuncio|anuncios|ads|meta|facebook|instagram|insta|impulsion\w*|patrocin\w*|campanha\w*)\b/

/** Despesa de anúncio: "Tráfego", "tráfego 10/11", "Anúncio Instagram", "Meta Ads"... ou categoria Marketing. */
export function isAdExpense(description: string, category?: string | null) {
  return AD_WORDS.test(norm(description)) || norm(category ?? "") === "marketing"
}

export type PaidAppointment = {
  clientId: string
  paidAt: Date            // dia em que entrou no financeiro (paidAt ou, sem ele, o dia do atendimento)
  amount: number
  serviceId: string | null
}

export type ExpenseItem = { description: string; category: string | null; amount: number; date: Date }
export type ServiceItem = { id: string; name: string; price: number; active: boolean }

export type RealNumbers = {
  hasData: boolean
  months: string[]              // meses usados na média (YYYY-MM), do mais antigo ao mais novo
  revenuePerMonth: number
  adSpendPerMonth: number
  otherCostsPerMonth: number
  newPerMonth: number
  activeNow: number             // clientes que compraram no último mês fechado
  returnRate: number            // % (recorrentes do mês ÷ clientes que compraram no mês anterior)
  purchasesPerReturn: number    // leituras por mês de cada cliente que voltou
  realCac: number | null        // anúncio ÷ clientes novas (inclui as que vieram sem anúncio)
  ticketFirst: number
  ticketRepeat: number
  services: MixService[]
  /** Anúncios da Meta nos mesmos meses (quando a conta está ligada em Integrações). */
  meta?: MetaNumbers | null
}

export type MetaNumbers =
  | {
      ok: true
      accounts: number                   // contas de anúncio somadas
      adSpendPerMonth: number
      conversationsPerMonth: number
      costPerConversation: number | null
      purchasesPerMonth: number          // compras que a Meta viu na conversa
      closeRate: number | null           // % = clientes novas da agenda ÷ conversas da Meta
    }
  | { ok: false; error: string }

export const OTHER_SERVICE_ID = "outros"

/**
 * Média dos últimos `windowSize` meses fechados (o mês atual fica de fora).
 * Cliente nova = 1º mês em que pagou algo (com todo o histórico); recorrente = pagou de novo em mês seguinte.
 */
export function realNumbers(input: {
  paid: PaidAppointment[]
  expenses: ExpenseItem[]
  services: ServiceItem[]
  now: Date
  windowSize?: number
  /** Se fornecido, ignora a janela e usa exatamente esses meses (pode incluir o mês atual). */
  specificMonths?: string[]
}): RealNumbers {
  const size = Math.max(1, input.windowSize ?? 3)
  const current = monthKey(input.now)
  const paid = input.paid.filter((a) => a.amount > 0)

  // Mês de entrada de cada cliente (histórico completo)
  const firstMonth = new Map<string, string>()
  for (const a of paid) {
    const k = monthKey(a.paidAt)
    const cur = firstMonth.get(a.clientId)
    if (!cur || k < cur) firstMonth.set(a.clientId, k)
  }

  let months: string[]
  if (input.specificMonths) {
    months = [...input.specificMonths].sort()
  } else {
    // Janela: últimos meses fechados, sem os meses antes da conta ter qualquer movimento
    const firstActivity = [
      ...paid.map((a) => monthKey(a.paidAt)),
      ...input.expenses.map((e) => monthKey(e.date)),
    ].filter((k) => k <= current).sort()[0]
    months = []
    for (let i = size; i >= 1; i--) {
      const k = shiftMonth(current, -i)
      if (firstActivity && k >= firstActivity) months.push(k)
    }
    // Inclui o mês atual apenas quando windowSize=0 (sinaliza "mês corrente")
    if (input.windowSize === 0) months.push(current)
  }
  const inWindow = new Set(months)

  // Por mês: quem comprou, quem era nova, quantas compras de recorrentes
  type M = { active: Set<string>; fresh: Set<string>; back: Set<string>; backPurchases: number; revenue: number }
  const byMonth = new Map<string, M>()
  const get = (k: string) => {
    let m = byMonth.get(k)
    if (!m) byMonth.set(k, (m = { active: new Set(), fresh: new Set(), back: new Set(), backPurchases: 0, revenue: 0 }))
    return m
  }
  for (const a of paid) {
    const k = monthKey(a.paidAt)
    const m = get(k)
    m.active.add(a.clientId)
    m.revenue += a.amount
    if (firstMonth.get(a.clientId) === k) m.fresh.add(a.clientId)
    else { m.back.add(a.clientId); m.backPurchases += 1 }
  }

  // Serviços: 1ª compra de cada cliente nova da janela e as demais compras (recompras)
  const firstAppt = new Map<string, PaidAppointment>()
  for (const a of paid) {
    if (!inWindow.has(monthKey(a.paidAt))) continue
    if (firstMonth.get(a.clientId) !== monthKey(a.paidAt)) continue
    const cur = firstAppt.get(a.clientId)
    if (!cur || a.paidAt < cur.paidAt) firstAppt.set(a.clientId, a)
  }
  const known = new Map(input.services.map((s) => [s.id, s]))
  type Agg = { first: number; repeat: number; amount: number; count: number }
  const agg = new Map<string, Agg>()
  const add = (id: string, isFirst: boolean, amount: number) => {
    const g = agg.get(id) ?? { first: 0, repeat: 0, amount: 0, count: 0 }
    if (isFirst) g.first += 1
    else g.repeat += 1
    g.amount += amount
    g.count += 1
    agg.set(id, g)
  }
  const firstIds = new Set([...firstAppt.values()])
  for (const a of paid) {
    if (!inWindow.has(monthKey(a.paidAt))) continue
    const id = a.serviceId && known.has(a.serviceId) ? a.serviceId : OTHER_SERVICE_ID
    add(id, firstIds.has(a), a.amount)
  }

  const services: MixService[] = []
  for (const s of input.services) {
    const g = agg.get(s.id)
    if (!g && !s.active) continue
    services.push({
      id: s.id,
      name: s.name,
      price: g && g.count > 0 ? g.amount / g.count : s.price,
      first: g?.first ?? 0,
      repeat: g?.repeat ?? 0,
    })
  }
  const other = agg.get(OTHER_SERVICE_ID)
  if (other) services.push({ id: OTHER_SERVICE_ID, name: "Outros atendimentos", price: other.amount / other.count, first: other.first, repeat: other.repeat })
  services.sort((a, b) => (b.first + b.repeat) - (a.first + a.repeat))

  // Médias
  const count = months.length
  let newSum = 0, revenueSum = 0, backSum = 0, backPurchases = 0, prevActiveSum = 0, backWithPrev = 0
  for (const k of months) {
    const m = byMonth.get(k)
    const prev = byMonth.get(shiftMonth(k, -1))
    newSum += m?.fresh.size ?? 0
    revenueSum += m?.revenue ?? 0
    backSum += m?.back.size ?? 0
    backPurchases += m?.backPurchases ?? 0
    if (prev && prev.active.size > 0) {
      prevActiveSum += prev.active.size
      backWithPrev += m?.back.size ?? 0
    }
  }

  let adSum = 0, otherSum = 0
  for (const e of input.expenses) {
    if (!inWindow.has(monthKey(e.date))) continue
    if (isAdExpense(e.description, e.category)) adSum += e.amount
    else otherSum += e.amount
  }

  const per = (v: number) => (count > 0 ? v / count : 0)
  const newPerMonth = per(newSum)
  const adSpendPerMonth = per(adSum)
  const last = months.length ? byMonth.get(months[months.length - 1]) : undefined

  return {
    hasData: count > 0 && paid.some((a) => inWindow.has(monthKey(a.paidAt))),
    months,
    revenuePerMonth: per(revenueSum),
    adSpendPerMonth,
    otherCostsPerMonth: per(otherSum),
    newPerMonth,
    activeNow: last?.active.size ?? 0,
    returnRate: prevActiveSum > 0 ? Math.min(100, (backWithPrev / prevActiveSum) * 100) : 0,
    purchasesPerReturn: backSum > 0 ? backPurchases / backSum : 1,
    realCac: newPerMonth > 0 && adSpendPerMonth > 0 ? adSpendPerMonth / newPerMonth : null,
    ticketFirst: mixTicket(services, "first"),
    ticketRepeat: mixTicket(services, "repeat"),
    services,
  }
}

/** Primeiro e último dia (YYYY-MM-DD) de uma lista de meses YYYY-MM. */
export function monthRange(months: string[]) {
  if (months.length === 0) return null
  const sorted = [...months].sort()
  const [y, m] = sorted[sorted.length - 1].split("-").map(Number)
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { since: `${sorted[0]}-01`, until: `${sorted[sorted.length - 1]}-${String(lastDay).padStart(2, "0")}` }
}

/**
 * Junta os anúncios da Meta (média dos mesmos meses da agenda) aos números reais.
 * % que fecham = clientes novas da agenda ÷ conversas da Meta. O custo por cliente nova passa a usar o gasto da Meta.
 */
export function withMeta(
  real: RealNumbers,
  months: { key: string; spend: number; conversations: number; purchases: number }[],
  accounts: number,
): RealNumbers {
  const count = real.months.length
  const inWindow = months.filter((m) => real.months.includes(m.key))
  const per = (k: "spend" | "conversations" | "purchases") => (count > 0 ? inWindow.reduce((s, m) => s + m[k], 0) / count : 0)
  const spend = per("spend")
  const conversations = per("conversations")
  return {
    ...real,
    realCac: spend > 0 && real.newPerMonth > 0 ? spend / real.newPerMonth : real.realCac,
    meta: {
      ok: true,
      accounts,
      adSpendPerMonth: spend,
      conversationsPerMonth: conversations,
      costPerConversation: conversations > 0 ? spend / conversations : null,
      purchasesPerMonth: per("purchases"),
      closeRate: conversations > 0 ? Math.min(100, (real.newPerMonth / conversations) * 100) : null,
    },
  }
}

/**
 * Plano com os números reais por cima.
 * Sem a Meta ligada, custo por conversa e % que fecham ficam como estão (vêm do Gerenciador de Anúncios).
 * Com a Meta: investimento e custo por conversa vêm dela, e % que fecham = (novas da agenda − novas sem anúncio do plano) ÷ conversas.
 */
export function applyRealNumbers(p: PlanInput, r: RealNumbers): PlanInput {
  const anySales = r.services.some((s) => s.first + s.repeat > 0)
  const meta = r.meta?.ok ? r.meta : null
  const traffic: Partial<PlanInput> = {}
  if (meta) {
    if (meta.adSpendPerMonth > 0) traffic.adSpend = round2(meta.adSpendPerMonth)
    if (meta.costPerConversation != null) traffic.costPerConversation = round2(meta.costPerConversation)
    if (meta.conversationsPerMonth > 0) {
      const fromAds = Math.max(0, r.newPerMonth - pos(p.organicNew))
      traffic.closeRate = round1(Math.min(100, (fromAds / meta.conversationsPerMonth) * 100))
    }
  }
  return {
    ...p,
    adSpend: r.adSpendPerMonth > 0 ? round2(r.adSpendPerMonth) : p.adSpend,
    ...traffic,
    adSpendByMonth: {},
    services: r.services.map((s) => ({
      ...s,
      price: round2(s.price),
      // sem nenhuma venda na janela: todos com o mesmo peso, para o valor médio não ficar zerado
      first: anySales ? s.first : 1,
      repeat: anySales ? s.repeat : 1,
    })),
    activeNow: r.activeNow,
    returnRate: round1(r.returnRate),
    purchasesPerReturn: round1(r.purchasesPerReturn) || 1,
    fixedCosts: round2(r.otherCostsPerMonth),
  }
}

const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100

// ── Plano salvo no aparelho ───────────────────────────────────────────────────

/** Lê um plano salvo (localStorage) sem confiar no formato: campo estranho vira o padrão. */
export function normalizePlan(raw: unknown): PlanInput {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const num = (v: unknown, def: number) => (typeof v === "number" && Number.isFinite(v) ? v : def)

  const seen = new Set<string>()
  const services: MixService[] = []
  if (Array.isArray(o.services)) {
    o.services.forEach((s, i) => {
      if (!s || typeof s !== "object") return
      const x = s as Record<string, unknown>
      let id = typeof x.id === "string" && x.id ? x.id : `s${i}`
      if (seen.has(id)) id = `${id}-${i}`
      seen.add(id)
      services.push({
        id,
        name: typeof x.name === "string" ? x.name.slice(0, 80) : "",
        price: num(x.price, 0),
        first: num(x.first, 0),
        repeat: num(x.repeat, 0),
      })
    })
  }

  const adSpendByMonth: Record<string, number> = {}
  if (o.adSpendByMonth && typeof o.adSpendByMonth === "object") {
    for (const [k, v] of Object.entries(o.adSpendByMonth as Record<string, unknown>)) {
      if (/^\d+$/.test(k) && Number(k) < MAX_MONTHS && typeof v === "number" && Number.isFinite(v)) adSpendByMonth[k] = v
    }
  }

  return {
    adSpend: num(o.adSpend, 0),
    costPerConversation: num(o.costPerConversation, 0),
    closeRate: num(o.closeRate, 0),
    growth: num(o.growth, 0),
    organicNew: num(o.organicNew, 0),
    services,
    activeNow: num(o.activeNow, 0),
    returnRate: num(o.returnRate, 0),
    purchasesPerReturn: num(o.purchasesPerReturn, 1),
    saleFee: num(o.saleFee, 0),
    fixedCosts: num(o.fixedCosts, 0),
    months: clampMonths(num(o.months, 6)),
    adSpendByMonth,
  }
}

// ── Números digitados (padrão brasileiro) ─────────────────────────────────────

/** "1.500,50" → 1500.5 · "4,5" → 4.5 · "4.5" → 4.5 · "1.500" → 1500 · "R$ 97" → 97. Vazio/inválido = 0. */
export function parseBR(text: string) {
  let s = String(text ?? "").replace(/[^\d.,-]/g, "")
  if (!s) return 0
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".")
  else if (!/^-?\d+\.\d{1,2}$/.test(s)) s = s.replace(/\./g, "")
  const v = Number(s)
  return Number.isFinite(v) ? v : 0
}
