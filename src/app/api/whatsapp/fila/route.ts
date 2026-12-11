import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { sendImage, sendText } from "@/lib/evolution"
import { insideSendWindow, randomBetween } from "@/lib/wa-queue"

export const maxDuration = 60

// Cartão fidelidade e link de presente são reação ao atendimento que a cliente acabou de ter.
const isReaction = (kind: string) => kind === "cartao" || kind === "presente"

/**
 * Fila conta-gotas: o cron da VPS chama a cada minuto.
 * Manda no máximo 1 mensagem por conta por chamada, com "digitando…" de 12 a 18 s.
 *
 * Cartão e link de presente (reação) têm prioridade, saem sem janela de horário e SEM o
 * intervalo anti-spam: fluem ~1 por minuto pelo próprio cron, então o presente chega no
 * máximo ~1 min depois do cartão.
 * O resto (aniversário) só sai de 9h às 20h e espera um intervalo aleatório de 2 a 5 min
 * entre uma mensagem e outra.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? ""
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const now = new Date()
  const configs = await prisma.whatsappConfig.findMany({ where: { connected: true } })
  const results: Record<string, string> = {}

  for (const cfg of configs) {
    const pending = await prisma.waQueue.findMany({
      where: { userId: cfg.userId, status: "pending", notBefore: { lte: now } },
      orderBy: { notBefore: "asc" },
      take: 30,
    })
    if (!pending.length) { results[cfg.userId] = "fila-vazia"; continue }

    // Reação (cartão/presente) tem prioridade e ignora janela e intervalo.
    // Aniversário só entra fora do intervalo anti-spam e dentro da janela 9h-20h.
    const paced = Boolean(cfg.queueNextAt && cfg.queueNextAt > now)
    const reaction = pending.find((m) => isReaction(m.kind))
    const other = paced ? undefined : pending.find((m) => insideSendWindow(m.phone, now))
    const msg = reaction ?? other
    if (!msg) { results[cfg.userId] = paced ? "aguardando-intervalo" : "fora-do-horario"; continue }

    // Trava a conta só para as mensagens pausadas (o "finalizar" e o cron da VPS chamam juntos):
    // evita duas chamadas mandarem ao mesmo tempo e serve de intervalo. A reação não passa por
    // aqui pra não ficar presa ao intervalo; ela conta só com a reserva atômica abaixo.
    if (!isReaction(msg.kind)) {
      const lock = await prisma.whatsappConfig.updateMany({
        where: { id: cfg.id, OR: [{ queueNextAt: null }, { queueNextAt: { lte: now } }] },
        data: { queueNextAt: new Date(Date.now() + 2 * 60_000) },
      })
      if (lock.count === 0) { results[cfg.userId] = "outra-chamada-enviando"; continue }
    }

    // Reserva a mensagem: se outra chamada já pegou, não manda (impede envio em dobro)
    const claim = await prisma.waQueue.updateMany({
      where: { id: msg.id, status: "pending" },
      data: { status: "sending", attempts: { increment: 1 } },
    })
    if (claim.count === 0) { results[cfg.userId] = "ja-reservada"; continue }

    try {
      const typing = randomBetween(12_000, 18_000)
      if (msg.mediaUrl) await sendImage(cfg.instanceId, msg.phone, msg.mediaUrl, msg.caption, typing)
      else await sendText(cfg.instanceId, msg.phone, msg.caption, typing)
      await prisma.waQueue.update({ where: { id: msg.id }, data: { status: "sent", sentAt: new Date() } })
      results[cfg.userId] = `enviada:${msg.id}`
    } catch (e) {
      // Nunca reenvia sozinho: vai para o aviso do painel e ela decide se tenta de novo
      await prisma.waQueue.update({
        where: { id: msg.id },
        data: { status: "failed", error: e instanceof Error ? e.message.slice(0, 500) : String(e) },
      })
      results[cfg.userId] = `erro:${msg.id}`
    }

    // Só as mensagens pausadas (aniversário) espaçam 2-5 min. A reação não mexe no intervalo:
    // flui ~1 por minuto pelo próprio cron, então o presente chega logo depois do cartão.
    if (!isReaction(msg.kind)) {
      await prisma.whatsappConfig.update({
        where: { id: cfg.id },
        data: { queueNextAt: new Date(Date.now() + randomBetween(2 * 60_000, 5 * 60_000)) },
      })
    }
  }

  return NextResponse.json({ ok: true, results })
}
