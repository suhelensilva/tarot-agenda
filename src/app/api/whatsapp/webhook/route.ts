import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import {
  WHATSAPP_VERIFY_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID,
  verifyWebhookSignature,
  extractReferralMessages,
  type WaWebhookPayload,
} from "@/lib/whatsapp-cloud"

// Webhook da WhatsApp Cloud API (oficial). Precisa do corpo cru para a assinatura.
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * GET — verificação do webhook (a Meta chama uma vez ao configurar).
 * Responde o hub.challenge em texto puro quando o verify_token confere.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams
  const mode = params.get("hub.mode")
  const token = params.get("hub.verify_token")
  const challenge = params.get("hub.challenge")

  if (mode === "subscribe" && WHATSAPP_VERIFY_TOKEN && token === WHATSAPP_VERIFY_TOKEN) {
    return new Response(challenge ?? "", { status: 200, headers: { "Content-Type": "text/plain" } })
  }
  return new Response("Forbidden", { status: 403 })
}

/**
 * POST — recebimento de eventos. Confere a assinatura com o App Secret, acha a
 * usuária pelo phone_number_id e grava a origem do anúncio na 1ª mensagem com referral.
 * Sempre responde rápido; devolve 200 quando processou, 5xx só para a Meta reenviar.
 */
export async function POST(req: NextRequest) {
  // 1) Corpo cru + assinatura (tem de ser os bytes exatos que a Meta assinou)
  const raw = await req.text()
  const signature = req.headers.get("x-hub-signature-256")
  const sigValid = verifyWebhookSignature(raw, signature)
  // Diagnóstico (sem conteúdo sensível): prova que a Meta entregou e se a assinatura bateu.
  console.log("[whatsapp/webhook] POST recebido", { sigValid, hasSignature: Boolean(signature), rawLen: raw.length })
  if (!sigValid) {
    console.warn("[whatsapp/webhook] assinatura invalida — recusado (401)")
    return new Response("Invalid signature", { status: 401 })
  }

  // 2) Parse
  let payload: WaWebhookPayload
  try {
    payload = JSON.parse(raw)
  } catch {
    console.warn("[whatsapp/webhook] corpo nao e JSON valido (400)")
    return new Response("Bad request", { status: 400 })
  }

  // 3) Captura de origem (referral / ctwa_clid)
  const referrals = extractReferralMessages(payload)
  // Conta o total de mensagens no payload para distinguir "chegou sem referral" de "nao chegou".
  let totalMessages = 0
  for (const e of payload.entry ?? [])
    for (const c of e.changes ?? [])
      if (c.field === "messages") totalMessages += c.value?.messages?.length ?? 0
  console.log("[whatsapp/webhook] processando", {
    object: payload.object,
    totalMessages,
    comReferral: referrals.length,
    anuncios: referrals.map((r) => ({ sourceId: r.referral.source_id, temCtwaClid: Boolean(r.referral.ctwa_clid) })),
  })

  try {
    for (const r of referrals) {
      // Acha a dona do número que recebeu. Em coexistência é só a Suhelen por ora,
      // mas resolvemos pelo phone_number_id para já funcionar multi-conta.
      const phoneNumberId = r.phoneNumberId ?? WHATSAPP_PHONE_NUMBER_ID
      if (!phoneNumberId) continue

      const config = await prisma.whatsappConfig.findUnique({
        where: { cloudPhoneNumberId: phoneNumberId },
        select: { userId: true },
      })
      if (!config) {
        console.warn("[whatsapp/webhook] phone_number_id sem config:", phoneNumberId)
        continue
      }

      const ref = r.referral
      const firstMessageAt = r.timestamp ? new Date(Number(r.timestamp) * 1000) : new Date()

      // Primeiro toque: se já existe origem para esse telefone, não sobrescreve.
      try {
        await prisma.waLeadSource.create({
          data: {
            userId: config.userId,
            phone: r.from,
            cloudPhoneNumberId: phoneNumberId,
            profileName: r.profileName,
            ctwaClid: ref.ctwa_clid ?? null,
            sourceId: ref.source_id ?? null,
            sourceType: ref.source_type ?? null,
            sourceUrl: ref.source_url ?? null,
            headline: ref.headline ?? null,
            body: ref.body ?? null,
            mediaType: ref.media_type ?? null,
            raw: ref as object,
            firstMessageAt,
          },
        })
        console.log("[whatsapp/webhook] origem gravada", { sourceId: ref.source_id, temCtwaClid: Boolean(ref.ctwa_clid) })
      } catch {
        // Violação do único (userId, phone): já tinha origem, mantém a primeira.
        console.log("[whatsapp/webhook] origem ja existia (primeiro toque mantido)")
      }
    }
  } catch (err) {
    // Erro inesperado de banco: deixa a Meta reenviar.
    console.error("[whatsapp/webhook POST]", err)
    return new Response("Processing error", { status: 500 })
  }

  return NextResponse.json({ ok: true, received: referrals.length })
}
