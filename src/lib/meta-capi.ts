import { createHash } from "crypto"
import { prisma } from "@/lib/prisma"

// SHA256 com lowercase + trim
function h(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex")
}

// Normaliza telefone BR para E.164 sem o + (ex: "5511999998888")
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.startsWith("55") && digits.length >= 12) return digits
  return "55" + digits
}

// Separa primeiro e último nome
function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/)
  return { fn: parts[0] ?? "", ln: parts.slice(1).join(" ") || parts[0] || "" }
}

// fbc = "fb.1.<timestamp do clique>.<fbclid>". A Meta só atribui clique de até 28 dias.
const FB_CLICK_WINDOW_MS = 28 * 24 * 60 * 60 * 1000
export function fbcIsFresh(fbc: string | null | undefined): boolean {
  const m = fbc?.match(/^fb\.\d+\.(\d{10,13})\./)
  if (!m) return false
  const ts = Number(m[1])
  const ms = ts < 1e12 ? ts * 1000 : ts
  return Date.now() - ms < FB_CLICK_WINDOW_MS
}

// Data de nascimento no formato que a Meta espera: YYYYMMDD (ex: 19971226)
function formatBirthDate(d: Date | string | null | undefined): string | undefined {
  if (!d) return undefined
  const date = typeof d === "string" ? new Date(d) : d
  if (isNaN(date.getTime())) return undefined
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, "0")
  const day = String(date.getUTCDate()).padStart(2, "0")
  return `${y}${m}${day}`
}

export interface CAPIEventPayload {
  appointmentId: string
  clientId: string
  clientName: string
  clientPhone: string
  clientEmail?: string | null
  clientBirthDate?: Date | string | null
  // Sinais de navegador capturados no agendamento (elevam a qualidade da correspondência)
  fbp?: string | null
  fbc?: string | null
  clientIp?: string | null
  clientUserAgent?: string | null
  amountPaid: number
  isFirstPurchase: boolean
  pixelId: string
  accessToken: string
  testEventCode?: string | null
}

export async function sendPurchaseEvent(payload: CAPIEventPayload): Promise<{ ok: boolean; error?: string; code?: number; raw?: string; events_received?: number; fbtrace_id?: string }> {
  const {
    appointmentId, clientId, clientName, clientPhone, clientEmail,
    amountPaid, isFirstPurchase, pixelId, accessToken, testEventCode,
  } = payload

  const { fn, ln } = splitName(clientName)
  const phoneNorm = normalizePhone(clientPhone)

  const userData: Record<string, unknown> = {
    // Telefone hasheado — principal para EMQ sem email
    ph: [h(phoneNorm)!],
    // external_id = ID estável do cliente no banco (hasheado por boas práticas)
    external_id: [h(clientId)!],
    // Nome separado
    fn: [h(fn)!],
    ln: [h(ln)!],
    // País fixo BR
    country: [h("br")!],
  }

  if (clientEmail) {
    userData.em = [h(clientEmail)!]
  }

  // Data de nascimento (db) — sinal extra de correspondência quando a cliente tem no cadastro
  const db = formatBirthDate(payload.clientBirthDate)
  if (db) {
    userData.db = [h(db)!]
  }

  // fbp / fbc — cookies do navegador da cliente capturados no agendamento. Strings simples, NÃO hasheadas.
  if (payload.fbp) userData.fbp = payload.fbp
  if (payload.fbc) userData.fbc = payload.fbc
  // IP e user agent — strings simples em user_data, ajudam a correspondência.
  if (payload.clientIp) userData.client_ip_address = payload.clientIp
  if (payload.clientUserAgent) userData.client_user_agent = payload.clientUserAgent

  const eventData: Record<string, unknown> = {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    event_id: `purchase_${appointmentId}`,  // deduplicação — único por agendamento
    action_source: "website",                // venda real (PIX/WhatsApp), tratada como conversão de site
    user_data: userData,
    custom_data: {
      currency: "BRL",
      value: amountPaid,
      order_type: isFirstPurchase ? "new_client" : "returning_client",
    },
  }

  const body: Record<string, unknown> = {
    data: [eventData],
    access_token: accessToken,
  }

  if (testEventCode) {
    body.test_event_code = testEventCode
  }

  const bodyStr = JSON.stringify(body)
  console.log("[meta-capi] PAYLOAD ENVIADO:", JSON.stringify({ ...body, access_token: "***" }))

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${pixelId}/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: bodyStr,
      }
    )

    const rawText = await res.text()
    console.log(`[meta-capi] STATUS HTTP: ${res.status}`)
    console.log("[meta-capi] RESPOSTA META:", rawText)

    let json: { events_received?: number; fbtrace_id?: string; error?: { message: string; code?: number } }
    try { json = JSON.parse(rawText) } catch { json = {} }

    if (!res.ok || json.error) {
      return { ok: false, error: json.error?.message ?? "Erro desconhecido", code: json.error?.code, raw: rawText }
    }

    return { ok: true, events_received: json.events_received, fbtrace_id: json.fbtrace_id }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro de rede"
    console.error("[meta-capi] Falha de rede:", msg)
    return { ok: false, error: msg }
  }
}

// ===========================================================================
// CAPI para Click-to-WhatsApp (CTWA) — Conversions API for Business Messaging
// ---------------------------------------------------------------------------
// Devolve a venda concluída pra Meta ligada ao clique no anúncio (ctwa_clid),
// pra campanha MESSAGING_PURCHASE_CONVERSION atribuir a compra. Spec oficial:
// action_source "business_messaging" + messaging_channel "whatsapp",
// user_data.ctwa_clid (texto puro, sem hash) + whatsapp_business_account_id + ph (hash).
// A Meta NÃO deduplica eventos de business_messaging, então a idempotência é nossa
// (appointments.capiSentAt). Doc: developers.facebook.com/documentation/ads-commerce/
// conversions-api/business-messaging
// ===========================================================================

const CAPI_GRAPH_VERSION = "v21.0"

interface CtwaConfig {
  token: string
  datasetId: string
  wabaId: string
  ownerUserId: string
  testEventCode?: string
}

// Configuração vem de env (token permanente de System User). Se faltar qualquer
// peça, o envio é no-op — seguro pra deploy antes do token estar provisionado.
function ctwaConfig(): CtwaConfig | null {
  const token = process.env.META_CAPI_TOKEN
  const datasetId = process.env.META_CAPI_DATASET_ID
  const wabaId = process.env.META_CAPI_WABA_ID
  const ownerUserId = process.env.META_CAPI_OWNER_USER_ID
  if (!token || !datasetId || !wabaId || !ownerUserId) return null
  return {
    token, datasetId, wabaId, ownerUserId,
    testEventCode: process.env.META_CAPI_TEST_EVENT_CODE || undefined,
  }
}

async function sendCtwaPurchaseEvent(opts: {
  cfg: CtwaConfig
  appointmentId: string
  amount: number
  phoneHash: string
  ctwaClid?: string | null
  name?: string | null
  email?: string | null
  birthDate?: Date | string | null
  externalId?: string | null
}): Promise<{ ok: boolean; error?: string; code?: number; raw?: string; events_received?: number; fbtrace_id?: string }> {
  const userData: Record<string, unknown> = {
    // Liga o evento ao número de negócio / Página (deriva a Página p/ aceitar o evento)
    whatsapp_business_account_id: opts.cfg.wabaId,
    // Telefone hasheado — correspondência extra
    ph: [opts.phoneHash],
    // País fixo BR
    country: [h("br")!],
    // Gênero: a Suhelen só atende mulheres, então toda cliente é feminino ("f"), hasheado.
    ge: [h("f")!],
  }
  // ctwa_clid em TEXTO PURO (não hashear) — é o que atribui ao anúncio de WhatsApp
  if (opts.ctwaClid) userData.ctwa_clid = opts.ctwaClid
  // Chaves de correspondência extras (hasheadas) — quanto mais casar, melhor o EMQ.
  if (opts.externalId) userData.external_id = [h(opts.externalId)!]
  if (opts.email) userData.em = [h(opts.email)!]
  if (opts.name) {
    const { fn, ln } = splitName(opts.name)
    if (fn) userData.fn = [h(fn)!]
    if (ln) userData.ln = [h(ln)!]
  }
  const db = formatBirthDate(opts.birthDate)
  if (db) userData.db = [h(db)!]

  const event: Record<string, unknown> = {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    event_id: `purchase_${opts.appointmentId}`, // rastreio nosso (a Meta não deduplica business_messaging)
    action_source: "business_messaging",
    messaging_channel: "whatsapp",
    user_data: userData,
    custom_data: {
      currency: "BRL",
      value: opts.amount,
      order_id: opts.appointmentId,
    },
  }

  const body: Record<string, unknown> = {
    data: [event],
    access_token: opts.cfg.token,
  }
  if (opts.cfg.testEventCode) body.test_event_code = opts.cfg.testEventCode

  console.log("[meta-capi-ctwa] PAYLOAD:", JSON.stringify({
    ...body,
    access_token: "***",
    data: [{ ...event, user_data: { ...userData, ctwa_clid: opts.ctwaClid ? "***" : undefined, ph: ["***"] } }],
  }))

  try {
    const res = await fetch(
      `https://graph.facebook.com/${CAPI_GRAPH_VERSION}/${opts.cfg.datasetId}/events`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    )
    const rawText = await res.text()
    console.log(`[meta-capi-ctwa] STATUS ${res.status}:`, rawText)
    let json: { events_received?: number; fbtrace_id?: string; error?: { message: string; code?: number } }
    try { json = JSON.parse(rawText) } catch { json = {} }
    if (!res.ok || json.error) {
      return { ok: false, error: json.error?.message ?? "Erro desconhecido", code: json.error?.code, raw: rawText }
    }
    return { ok: true, events_received: json.events_received, fbtrace_id: json.fbtrace_id }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro de rede"
    console.error("[meta-capi-ctwa] Falha de rede:", msg)
    return { ok: false, error: msg }
  }
}

/**
 * Dispara o Purchase CTWA de um atendimento pago. Idempotente (capiSentAt só em sucesso).
 * A Meta EXIGE ctwa_clid em eventos business_messaging (recusa sem ele), então só envia
 * vendas que vieram de anúncio — origem casada por telefone em wa_lead_sources. Vendas sem
 * ctwa_clid são puladas (não atribuiriam de qualquer jeito). No-op se a env CAPI não estiver
 * configurada.
 */
export async function fireCtwaPurchase(appointmentId: string): Promise<unknown> {
  const cfg = ctwaConfig()
  if (!cfg) return { skipped: "capi nao configurado" }
  try {
    const apt = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      select: {
        id: true, userId: true, amountPaid: true, capiSentAt: true,
        client: { select: { id: true, name: true, phone: true, email: true, birthDate: true } },
      },
    })
    if (!apt) return { skipped: "appointment nao encontrado" }
    if (apt.userId !== cfg.ownerUserId) return { skipped: "outro owner" }
    if (apt.capiSentAt) return { skipped: "ja enviado" }
    const amount = apt.amountPaid ?? 0
    if (amount <= 0) return { skipped: "sem valor" }

    const phoneNorm = normalizePhone(apt.client.phone)
    // ctwa_clid do primeiro toque de anúncio desse telefone
    const lead = await prisma.waLeadSource.findFirst({
      where: { userId: apt.userId, phone: phoneNorm, ctwaClid: { not: null } },
      orderBy: { firstMessageAt: "asc" },
      select: { ctwaClid: true },
    })

    // A Meta exige ctwa_clid em eventos business_messaging; sem origem de anúncio, pula.
    if (!lead?.ctwaClid) {
      console.log("[meta-capi-ctwa] sem ctwa_clid, pulando", { appointmentId: apt.id })
      return { skipped: "sem ctwa_clid" }
    }

    const res = await sendCtwaPurchaseEvent({
      cfg,
      appointmentId: apt.id,
      amount,
      phoneHash: h(phoneNorm)!,
      ctwaClid: lead.ctwaClid,
      name: apt.client.name,
      email: apt.client.email,
      birthDate: apt.client.birthDate,
      externalId: apt.client.id,
    })

    // capiSentAt só em SUCESSO — uma falha transitória pode retentar numa próxima virada pra Pago.
    if (res.ok) {
      await prisma.appointment.update({ where: { id: apt.id }, data: { capiSentAt: new Date() } })
    }
    return { fired: true, hadCtwaClid: true, ok: res.ok, error: res.error }
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
}
