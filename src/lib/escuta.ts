import { prisma } from "@/lib/prisma"
import { chaveTelefone, lerEntrada, type EvoEvento } from "@/lib/bot"

// Segundo bot da Suhelen: SÓ ESCUTA. Não responde, não muda o bot de atendimento e não decide nada.
// Guarda por alguns dias as mensagens de quem já é cliente (conversa de família não entra), para
// ela pedir "arruma as perguntas da fulana". Quem lê: scripts/perguntas.mts.

const DIAS = 7

export async function escutar(ev: EvoEvento) {
  if (ev.event !== "messages.upsert" || !ev.instance || !ev.data?.key?.id) return
  const { key, message, messageTimestamp } = ev.data
  const jid = [key.remoteJid, key.remoteJidAlt].find((j) => j?.endsWith("@s.whatsapp.net"))
  const entrada = jid ? lerEntrada(message) : null
  if (!jid || !entrada) return // grupo, status, figurinha, reação
  const phone = jid.split("@")[0].split(":")[0]

  const cfg = await prisma.whatsappConfig.findUnique({ where: { instanceId: ev.instance }, select: { userId: true } })
  if (!cfg) return
  // O telefone no cadastro pode ter traço e espaço: compara o final e depois o número todo
  const candidatas = await prisma.client.findMany({
    where: { userId: cfg.userId, phone: { contains: phone.slice(-4) } },
    select: { id: true, phone: true },
    orderBy: { createdAt: "asc" },
  })
  const cliente = candidatas.find((c) => chaveTelefone(c.phone) === chaveTelefone(phone))
  if (!cliente) return

  await prisma.waEscuta.createMany({
    data: [{
      id: key.id as string, userId: cfg.userId, clientId: cliente.id, fromMe: Boolean(key.fromMe),
      tipo: entrada.editada ? "editada" : entrada.tipo, texto: entrada.texto,
      em: messageTimestamp ? new Date(Number(messageTimestamp) * 1000) : new Date(),
    }],
    skipDuplicates: true,
  })
  await prisma.waEscuta.deleteMany({ where: { em: { lt: new Date(Date.now() - DIAS * 86_400_000) } } })
}
