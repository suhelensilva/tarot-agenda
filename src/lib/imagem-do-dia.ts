// Imagem do dia: uma imagem por dia, mandada num grupo do WhatsApp num horário fixo.
// Quem dispara é a fila (/api/whatsapp/fila), que o cron da VPS chama a cada minuto.

import { prisma } from "@/lib/prisma"
import { intlPhone } from "@/lib/wa-queue"

export const QUEUE_KIND = "imagem-dia"
const TZ = "America/Sao_Paulo"

/** Dia (YYYY-MM-DD) e hora (HH:MM) agora, no horário de Brasília. */
export function brNow(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now).map((x) => [x.type, x.value]),
  )
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}

/** Soma dias numa data YYYY-MM-DD. */
export function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

type Settings = { userId: string; groupJid: string | null; testMode: boolean; testPhone: string | null; defaultCaption: string }

/** Para onde vai: o grupo (automático) ou o número de teste (botão de teste, não gasta a imagem). */
export function destino(s: Settings, teste = false): string | null {
  if (teste) return s.testPhone ? intlPhone(s.testPhone) : null
  return s.groupJid
}

/** Põe a imagem na fila (uma vez só: a troca scheduled -> queued é atômica). */
export async function enfileirar(img: { id: string; userId: string; imageUrl: string; caption: string }, s: Settings, phone: string, marcarComoEnviada = true) {
  if (marcarComoEnviada) {
    const claim = await prisma.dailyImage.updateMany({ where: { id: img.id, status: "scheduled" }, data: { status: "queued" } })
    if (claim.count === 0) return null
  }
  const q = await prisma.waQueue.create({
    data: {
      userId: img.userId, phone, kind: QUEUE_KIND,
      caption: img.caption || s.defaultCaption || "",
      mediaUrl: img.imageUrl,
    },
  })
  if (marcarComoEnviada) await prisma.dailyImage.update({ where: { id: img.id }, data: { queueId: q.id } })
  return q.id
}

/**
 * Chamado a cada minuto pela fila. Para cada conta ligada:
 * - entre o horário (9h30) e o limite (12h): põe a imagem de hoje na fila;
 * - passou do limite e não saiu (VPS fora do ar): marca como pulada, pra não chegar "bom dia" de tarde.
 */
export async function agendarImagensDoDia(now = new Date()) {
  const { date, time } = brNow(now)
  const contas = await prisma.dailyImageSettings.findMany({ where: { enabled: true } })
  const out: Record<string, string> = {}

  for (const s of contas) {
    if (time < s.sendTime) { out[s.userId] = "cedo"; continue }
    const img = await prisma.dailyImage.findUnique({ where: { userId_date: { userId: s.userId, date } } })
    if (!img) { out[s.userId] = "sem-imagem-hoje"; continue }
    if (img.status !== "scheduled") { out[s.userId] = img.status; continue }

    if (time >= s.lateLimit) {
      await prisma.dailyImage.updateMany({
        where: { id: img.id, status: "scheduled" },
        data: { status: "skipped", error: `Não saiu até ${s.lateLimit} (servidor fora do ar?)` },
      })
      out[s.userId] = "pulada"
      continue
    }

    const phone = destino(s)
    if (!phone) {
      await prisma.dailyImage.update({ where: { id: img.id }, data: { status: "failed", error: "Nenhum grupo escolhido" } })
      out[s.userId] = "sem-destino"
      continue
    }
    const qid = await enfileirar(img, s, phone)
    out[s.userId] = qid ? `na-fila:${qid}` : "ja-na-fila"
  }
  return out
}

/** Depois que a fila tenta mandar, atualiza a imagem do dia correspondente. */
export async function marcarResultado(queueId: string, ok: boolean, error?: string) {
  await prisma.dailyImage.updateMany({
    where: { queueId },
    data: ok ? { status: "sent", sentAt: new Date(), error: null } : { status: "failed", error: error?.slice(0, 500) ?? "erro" },
  })
}
