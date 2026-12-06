import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { sendImage, sendText } from "@/lib/evolution"
import { insideSendWindow, randomBetween } from "@/lib/wa-queue"

export const maxDuration = 60

/**
 * Fila conta-gotas: o cron da VPS chama a cada minuto.
 * Manda no máximo 1 mensagem por conta por chamada, com "digitando…" de 12 a 18 s,
 * e depois espera um intervalo aleatório de 2 a 5 min antes da próxima.
 * Só manda entre 9h e 20h no horário da cliente.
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
    if (cfg.queueNextAt && cfg.queueNextAt > now) { results[cfg.userId] = "aguardando-intervalo"; continue }

    const pending = await prisma.waQueue.findMany({
      where: { userId: cfg.userId, status: "pending", notBefore: { lte: now } },
      orderBy: { notBefore: "asc" },
      take: 30,
    })
    const msg = pending.find((m) => insideSendWindow(m.phone, now))
    if (!msg) { results[cfg.userId] = pending.length ? "fora-do-horario" : "fila-vazia"; continue }

    try {
      const typing = randomBetween(12_000, 18_000)
      if (msg.mediaUrl) await sendImage(cfg.instanceId, msg.phone, msg.mediaUrl, msg.caption, typing)
      else await sendText(cfg.instanceId, msg.phone, msg.caption, typing)
      await prisma.waQueue.update({ where: { id: msg.id }, data: { status: "sent", sentAt: new Date(), attempts: { increment: 1 } } })
      results[cfg.userId] = `enviada:${msg.id}`
    } catch (e) {
      const attempts = msg.attempts + 1
      await prisma.waQueue.update({
        where: { id: msg.id },
        data: {
          attempts,
          error: e instanceof Error ? e.message.slice(0, 500) : String(e),
          status: attempts >= 3 ? "failed" : "pending",
          notBefore: new Date(Date.now() + 5 * 60_000),
        },
      })
      results[cfg.userId] = `erro:${msg.id}`
    }

    await prisma.whatsappConfig.update({
      where: { id: cfg.id },
      data: { queueNextAt: new Date(Date.now() + randomBetween(2 * 60_000, 5 * 60_000)) },
    })
  }

  return NextResponse.json({ ok: true, results })
}
