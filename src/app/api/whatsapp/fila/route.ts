import { NextRequest, NextResponse, after } from "next/server"
import { prisma } from "@/lib/prisma"
import { sendImage, sendText } from "@/lib/evolution"
import { insideSendWindow, randomBetween } from "@/lib/wa-queue"
import { botPendencias } from "@/lib/bot"
import { agendarImagensDoDia, marcarResultado, QUEUE_KIND } from "@/lib/imagem-do-dia"

export const maxDuration = 300

// Cartão fidelidade e link de presente são reação ao atendimento que a cliente acabou de ter.
// A imagem do dia (grupo) também sai na hora, sem janela e sem intervalo: o horário dela é fixo.
const isReaction = (kind: string) => kind === "cartao" || kind === "presente" || kind === QUEUE_KIND
// Quantas reações saem por chamada (cartão + presente = 2). Limita a duração da função.
const MAX_REACOES_POR_CHAMADA = 3

type Conta = { instanceId: string }
type Msg = { id: string; phone: string; caption: string; mediaUrl: string | null; kind: string }

// Reserva a mensagem de forma atômica (pending -> sending) e manda. A reserva é o que
// impede envio em dobro quando o "finalizar" e o cron da VPS chamam juntos.
async function enviar(cfg: Conta, msg: Msg): Promise<string> {
  const claim = await prisma.waQueue.updateMany({
    where: { id: msg.id, status: "pending" },
    data: { status: "sending", attempts: { increment: 1 } },
  })
  if (claim.count === 0) return "ja-reservada"

  try {
    // Imagem do dia vai pro grupo no horário certo: sem "digitando…"
    const typing = msg.kind === QUEUE_KIND ? 0 : randomBetween(12_000, 18_000)
    if (msg.mediaUrl) await sendImage(cfg.instanceId, msg.phone, msg.mediaUrl, msg.caption, typing)
    else await sendText(cfg.instanceId, msg.phone, msg.caption, typing)
    await prisma.waQueue.update({ where: { id: msg.id }, data: { status: "sent", sentAt: new Date() } })
    if (msg.kind === QUEUE_KIND) await marcarResultado(msg.id, true)
    return `enviada:${msg.id}`
  } catch (e) {
    // Nunca reenvia sozinho: vai para o aviso do painel e ela decide se tenta de novo
    const error = e instanceof Error ? e.message.slice(0, 500) : String(e)
    await prisma.waQueue.update({ where: { id: msg.id }, data: { status: "failed", error } })
    if (msg.kind === QUEUE_KIND) await marcarResultado(msg.id, false, error)
    return `erro:${msg.id}`
  }
}

/**
 * Fila conta-gotas: o cron da VPS chama a cada minuto, e o "finalizar" chama na hora.
 *
 * Cartão e link de presente são reação ao atendimento que a cliente acabou de ter: saem
 * JUNTOS, um atrás do outro na MESMA chamada, sem janela de horário e sem o intervalo
 * anti-spam. Assim o link chega logo depois do cartão (segundos, não minutos).
 * O resto (aniversário) sai no máximo 1 por chamada, só de 9h às 20h e com intervalo
 * aleatório de 2 a 5 min entre uma mensagem e outra.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? ""
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const now = new Date()
  // Imagem do dia: na hora marcada (9h30), põe a de hoje na fila; sai logo abaixo.
  let imagemDoDia: Record<string, string> = {}
  try { imagemDoDia = await agendarImagensDoDia(now) } catch (e) { imagemDoDia = { erro: String(e).slice(0, 200) } }
  // Bot do atendimento: lembretes e conversas que ficaram no meio. Depois da resposta, para não segurar a fila.
  after(() => botPendencias().catch((e) => console.error("[bot] pendencias", String(e).slice(0, 200))))
  const configs = await prisma.whatsappConfig.findMany({ where: { connected: true } })
  const results: Record<string, string> = {}

  for (const cfg of configs) {
    const pending = await prisma.waQueue.findMany({
      where: { userId: cfg.userId, status: "pending", notBefore: { lte: now } },
      orderBy: { notBefore: "asc" },
      take: 30,
    })
    if (!pending.length) { results[cfg.userId] = "fila-vazia"; continue }

    // Reação: manda todas as prontas de uma vez (cartão + presente juntos), sem intervalo.
    const reacoes = pending.filter((m) => isReaction(m.kind)).slice(0, MAX_REACOES_POR_CHAMADA)
    if (reacoes.length) {
      const enviados: string[] = []
      for (const m of reacoes) enviados.push(await enviar(cfg, m))
      results[cfg.userId] = `reacao:${enviados.join("|")}`
      continue
    }

    // Sem reação pendente: processa só 1 mensagem pausada (aniversário), com janela e intervalo.
    if (cfg.queueNextAt && cfg.queueNextAt > now) { results[cfg.userId] = "aguardando-intervalo"; continue }
    const msg = pending.find((m) => insideSendWindow(m.phone, now))
    if (!msg) { results[cfg.userId] = "fora-do-horario"; continue }

    // Trava a conta: só uma chamada por vez manda e serve de intervalo entre as pausadas.
    const lock = await prisma.whatsappConfig.updateMany({
      where: { id: cfg.id, OR: [{ queueNextAt: null }, { queueNextAt: { lte: now } }] },
      data: { queueNextAt: new Date(Date.now() + 2 * 60_000) },
    })
    if (lock.count === 0) { results[cfg.userId] = "outra-chamada-enviando"; continue }

    results[cfg.userId] = await enviar(cfg, msg)

    await prisma.whatsappConfig.update({
      where: { id: cfg.id },
      data: { queueNextAt: new Date(Date.now() + randomBetween(2 * 60_000, 5 * 60_000)) },
    })
  }

  return NextResponse.json({ ok: true, results, imagemDoDia })
}
