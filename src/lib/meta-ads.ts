// Leitura dos anúncios da Meta (Marketing API) para o Planejamento de vendas.
// Só lê: investimento, conversas iniciadas no WhatsApp e compras que a Meta viu, mês a mês.
// O token (usuário do sistema com ads_read) vai no cabeçalho, nunca na URL.

export const GRAPH_VERSION = "v23.0"
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`

/** Mesma métrica da coluna "Conversas por mensagem iniciadas" do Gerenciador. */
export const CONVERSATION_ACTION = "onsite_conversion.messaging_conversation_started_7d"
/** Compras que a própria Meta identificou na conversa ("compras por mensagem"). */
export const PURCHASE_ACTION = "onsite_conversion.purchase"

export type AdAccount = { id: string; name: string; status: number }
export type InsightRow = { date_start?: string; spend?: string; actions?: { action_type?: string; value?: string }[] }
export type MetaMonth = { key: string; spend: number; conversations: number; purchases: number }

export class MetaError extends Error {
  code?: number
  constructor(message: string, code?: number) {
    super(message)
    this.code = code
  }
}

type GraphErrorBody = { message?: string; code?: number }

/** Erro da Meta → frase que dá para entender. */
export function friendlyMetaError(err: GraphErrorBody | undefined): MetaError {
  const code = err?.code
  if (code === 190) return new MetaError("O token da Meta venceu ou não vale mais. Gere outro e cole em Integrações.", code)
  if (code === 10 || code === 294 || (code != null && code >= 200 && code < 300)) {
    return new MetaError("O token não tem permissão para ler os anúncios (ads_read) dessa conta.", code)
  }
  if (code === 4 || code === 17 || code === 613 || code === 80004) {
    return new MetaError("A Meta pediu uma pausa (muitas consultas). Tente de novo em alguns minutos.", code)
  }
  return new MetaError(err?.message ? `A Meta respondeu: ${err.message}` : "Não foi possível falar com a Meta.", code)
}

async function graph<T>(path: string, token: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${GRAPH}/${path}`)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  let res: Response
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    })
  } catch {
    throw new MetaError("Não foi possível falar com a Meta agora. Tente de novo daqui a pouco.")
  }
  const body = (await res.json().catch(() => ({}))) as { error?: GraphErrorBody } & T
  if (!res.ok || body.error) throw friendlyMetaError(body.error)
  return body
}

/** Contas de anúncio que o token enxerga. Status 1 = ativa. */
export async function listAdAccounts(token: string): Promise<AdAccount[]> {
  type R = { data?: { account_id?: string; name?: string; account_status?: number }[] }
  const r = await graph<R>("me/adaccounts", token, { fields: "account_id,name,account_status", limit: "200" })
  return (r.data ?? [])
    .filter((a) => a.account_id)
    .map((a) => ({ id: a.account_id!, name: a.name || a.account_id!, status: a.account_status ?? 0 }))
}

/** Soma por mês (YYYY-MM) as linhas de várias contas. */
export function sumByMonth(rows: InsightRow[]): MetaMonth[] {
  const map = new Map<string, MetaMonth>()
  for (const r of rows) {
    const key = (r.date_start ?? "").slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(key)) continue
    const m = map.get(key) ?? { key, spend: 0, conversations: 0, purchases: 0 }
    m.spend += Number(r.spend) || 0
    for (const a of r.actions ?? []) {
      const v = Number(a.value) || 0
      if (a.action_type === CONVERSATION_ACTION) m.conversations += v
      else if (a.action_type === PURCHASE_ACTION) m.purchases += v
    }
    map.set(key, m)
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
}

/** Soma por dia (YYYY-MM-DD) as linhas de várias contas. */
export function sumByDay(rows: InsightRow[]): MetaMonth[] {
  const map = new Map<string, MetaMonth>()
  for (const r of rows) {
    const key = (r.date_start ?? "").slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue
    const m = map.get(key) ?? { key, spend: 0, conversations: 0, purchases: 0 }
    m.spend += Number(r.spend) || 0
    for (const a of r.actions ?? []) {
      const v = Number(a.value) || 0
      if (a.action_type === CONVERSATION_ACTION) m.conversations += v
      else if (a.action_type === PURCHASE_ACTION) m.purchases += v
    }
    map.set(key, m)
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
}

/** Investimento por dia, somando as contas escolhidas. */
export async function dailyInsights(token: string, accountIds: string[], since: string, until: string) {
  const results = await Promise.allSettled(
    accountIds.map((id) =>
      graph<{ data?: InsightRow[] }>(`act_${id}/insights`, token, {
        fields: "spend,actions,date_start",
        level: "account",
        time_increment: "1",
        time_range: JSON.stringify({ since, until }),
        limit: "90",
      }),
    ),
  )
  const rows: InsightRow[] = []
  const failed: { id: string; error: string }[] = []
  results.forEach((r, i) => {
    if (r.status === "fulfilled") rows.push(...(r.value.data ?? []))
    else failed.push({ id: accountIds[i], error: r.reason instanceof Error ? r.reason.message : "Erro ao ler a conta." })
  })
  return { days: sumByDay(rows), failed }
}

/** Investimento, conversas e compras por mês, somando as contas escolhidas. */
export async function monthlyInsights(token: string, accountIds: string[], since: string, until: string) {
  const results = await Promise.allSettled(
    accountIds.map((id) =>
      graph<{ data?: InsightRow[] }>(`act_${id}/insights`, token, {
        fields: "spend,actions",
        level: "account",
        time_increment: "monthly",
        time_range: JSON.stringify({ since, until }),
        limit: "50",
      }),
    ),
  )
  const rows: InsightRow[] = []
  const failed: { id: string; error: string }[] = []
  results.forEach((r, i) => {
    if (r.status === "fulfilled") rows.push(...(r.value.data ?? []))
    else failed.push({ id: accountIds[i], error: r.reason instanceof Error ? r.reason.message : "Erro ao ler a conta." })
  })
  return { months: sumByMonth(rows), failed }
}
