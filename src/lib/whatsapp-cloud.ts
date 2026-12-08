/**
 * Cliente da WhatsApp Cloud API (oficial, Meta Graph).
 * Docs: https://developers.facebook.com/docs/whatsapp/cloud-api
 *
 * Esta é a via oficial, em coexistência com o app WhatsApp Business no celular.
 * Serve para (1) receber mensagens via webhook e capturar a origem do anúncio
 * (referral / ctwa_clid) e, numa fase seguinte, (2) enviar templates.
 */

import { createHmac, timingSafeEqual } from "crypto"

const GRAPH_VERSION = "v21.0"

/** Token permanente do System User (nunca commitar; vem do ambiente). */
export const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN ?? ""
/** phone_number_id da Meta (o número da dona na API oficial). */
export const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID ?? ""
/** Token que a gente escolhe e repete no painel da Meta para validar o webhook. */
export const WHATSAPP_VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN ?? ""
/** App Secret do app da Meta — usado para conferir a assinatura dos webhooks. */
export const WHATSAPP_APP_SECRET = process.env.WHATSAPP_APP_SECRET ?? ""

/** Tem o mínimo para enviar pela Cloud API? */
export function isConfigured() {
  return Boolean(WHATSAPP_TOKEN && WHATSAPP_PHONE_NUMBER_ID)
}

/** Dá para validar webhook recebido? */
export function canReceiveWebhook() {
  return Boolean(WHATSAPP_VERIFY_TOKEN)
}

export function graphUrl(path: string) {
  return `https://graph.facebook.com/${GRAPH_VERSION}/${path}`
}

/**
 * Confere a assinatura `X-Hub-Signature-256` do webhook contra o corpo cru.
 * A Meta assina os bytes exatos do corpo com HMAC-SHA256 usando o App Secret.
 * Comparação em tempo constante para não vazar informação por tempo de resposta.
 *
 * Sem App Secret configurado, retorna false (melhor recusar do que aceitar sem checar).
 */
export function verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!WHATSAPP_APP_SECRET) return false
  if (!signatureHeader) return false

  const [scheme, provided] = signatureHeader.split("=")
  if (scheme !== "sha256" || !provided) return false

  const expected = createHmac("sha256", WHATSAPP_APP_SECRET).update(rawBody, "utf8").digest("hex")

  // Precisam ter o mesmo tamanho para o timingSafeEqual não estourar
  const a = Buffer.from(expected, "hex")
  const b = Buffer.from(provided, "hex")
  if (a.length !== b.length) return false
  try {
    return timingSafeEqual(a, b)
  } catch {
    return false
  }
}

// ---- Tipos do payload do webhook (só o que a gente usa) ----

export interface WaReferral {
  source_url?: string
  source_id?: string
  source_type?: string
  headline?: string
  body?: string
  media_type?: string
  image_url?: string
  video_url?: string
  thumbnail_url?: string
  ctwa_clid?: string
  welcome_message?: unknown
}

interface WaIncomingMessage {
  from?: string
  id?: string
  timestamp?: string
  type?: string
  referral?: WaReferral
  text?: { body?: string }
}

interface WaContact {
  wa_id?: string
  profile?: { name?: string }
}

interface WaChangeValue {
  messaging_product?: string
  metadata?: { display_phone_number?: string; phone_number_id?: string }
  contacts?: WaContact[]
  messages?: WaIncomingMessage[]
}

interface WaChange {
  field?: string
  value?: WaChangeValue
}

interface WaEntry {
  id?: string
  changes?: WaChange[]
}

export interface WaWebhookPayload {
  object?: string
  entry?: WaEntry[]
}

/** Uma mensagem recebida que trouxe origem de anúncio (referral). */
export interface IncomingReferral {
  phoneNumberId: string | null
  displayPhoneNumber: string | null
  from: string // telefone de quem mandou (só dígitos, formato internacional)
  profileName: string | null
  messageId: string | null
  timestamp: string | null
  referral: WaReferral
}

/**
 * Varre o payload do webhook e devolve só as mensagens que vieram de um clique
 * em anúncio (têm o objeto `referral`). É o que interessa para a atribuição.
 */
export function extractReferralMessages(payload: WaWebhookPayload): IncomingReferral[] {
  const out: IncomingReferral[] = []
  if (payload.object !== "whatsapp_business_account") return out

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages") continue
      const value = change.value
      if (!value?.messages?.length) continue

      const phoneNumberId = value.metadata?.phone_number_id ?? null
      const displayPhoneNumber = value.metadata?.display_phone_number ?? null
      const contactName = value.contacts?.[0]?.profile?.name ?? null

      for (const msg of value.messages) {
        if (!msg.referral || !msg.from) continue
        out.push({
          phoneNumberId,
          displayPhoneNumber,
          from: msg.from.replace(/\D/g, ""),
          profileName: contactName,
          messageId: msg.id ?? null,
          timestamp: msg.timestamp ?? null,
          referral: msg.referral,
        })
      }
    }
  }

  return out
}
