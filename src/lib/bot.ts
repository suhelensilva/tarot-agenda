import { prisma } from "@/lib/prisma"
import { sendText, sendTyping } from "@/lib/evolution"
import { intlPhone, localHour, randomBetween } from "@/lib/wa-queue"
import { horariosLivres, lembrete, normalizar, responder, type Contexto, type Entrada, type Estado, type Saida } from "@/lib/bot-fluxo"

// Liga as regras da conversa (bot-fluxo) ao WhatsApp e à agenda.
// MODO DE TESTE: só existe resposta para número que está em testPhones. Para qualquer
// outro, nada é gravado, registrado nem respondido.

const ESPERA_MS = 8_000 // silêncio antes de responder, para ler tudo que ela mandou em pedaços
const TRAVA_MS = 4 * 60_000
const LIMITE_MS = 200_000 // para antes do limite da função; o resto o cron retoma

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Mesmo número com ou sem 55 e com ou sem o nono dígito. */
export function chaveTelefone(raw: string) {
  const d = intlPhone(raw)
  if (!d.startsWith("55") || d.length < 12) return d
  return d.slice(2, 4) + d.slice(-8)
}

type EvoMsg = {
  key?: { remoteJid?: string; remoteJidAlt?: string; fromMe?: boolean; id?: string }
  message?: Record<string, unknown> & {
    conversation?: string
    extendedTextMessage?: { text?: string }
    imageMessage?: { caption?: string }
    documentMessage?: { caption?: string }
  }
  messageTimestamp?: number | string
}
export type EvoEvento = { event?: string; instance?: string; data?: EvoMsg }

function lerEntrada(m: EvoMsg["message"]): Entrada | null {
  if (!m) return null
  const texto = m.conversation ?? m.extendedTextMessage?.text
  if (texto) return { texto, tipo: "texto" }
  if (m.audioMessage) return { texto: "", tipo: "audio" }
  if (m.imageMessage) return { texto: m.imageMessage.caption ?? "", tipo: "imagem" }
  if (m.documentMessage || m.documentWithCaptionMessage) return { texto: m.documentMessage?.caption ?? "", tipo: "documento" }
  if (m.reactionMessage || m.protocolMessage || m.stickerMessage) return null
  return { texto: "", tipo: "outro" }
}

/** Recebe um aviso da Evolution. Devolve o que processar depois da resposta, ou null para ignorar. */
export async function receber(ev: EvoEvento): Promise<{ chatId: string; em: Date } | null> {
  if (ev.event !== "messages.upsert" || !ev.instance || !ev.data?.key?.id) return null
  const { key, message, messageTimestamp } = ev.data
  const jid = [key.remoteJid, key.remoteJidAlt].find((j) => j?.endsWith("@s.whatsapp.net"))
  if (!jid) return null // grupo, status ou contato sem número
  const phone = jid.split("@")[0].split(":")[0]

  const cfg = await prisma.whatsappConfig.findUnique({ where: { instanceId: ev.instance }, select: { userId: true } })
  if (!cfg) return null
  const settings = await prisma.waBotSettings.findUnique({ where: { userId: cfg.userId } })
  if (!settings?.enabled || !settings.testPhones.some((p) => chaveTelefone(p) === chaveTelefone(phone))) return null

  // Mensagem velha entregue numa reconexão não deve abrir conversa
  if (messageTimestamp && Date.now() - Number(messageTimestamp) * 1000 > 5 * 60_000) return null
  const entrada = lerEntrada(message)
  if (!entrada) return null
  const id = key.id as string
  const onde = { userId_phone: { userId: cfg.userId, phone } }

  if (key.fromMe) {
    // Texto que não saiu do bot = ela mesma escreveu: o bot sai da conversa
    const chat = await prisma.waBotChat.findUnique({ where: onde })
    if (!chat || chat.outbox.some((o) => normalizar(o) === normalizar(entrada.texto))) return null
    const estado = chat.state as Estado
    if (estado.passo && estado.motivo !== "a Suhelen assumiu") {
      await prisma.waBotChat.update({
        where: { id: chat.id },
        data: { state: { ...estado, passo: "humano", motivo: "a Suhelen assumiu" }, inbox: [], remindAt: null },
      })
    }
    return null
  }

  const em = new Date()
  // No teste a conversa só começa (ou recomeça) com "testar bot": quem testa também fala
  // com ela normalmente, e o bot não pode entrar nessas conversas.
  // "testar bot" abre como quem veio do Além dos Sentimentos; o que vier depois vira a primeira
  // mensagem ("testar bot quero saber mais sobre isso").
  const teste = normalizar(entrada.texto).match(/^testar bot\b\s*(.*)$/)
  const comeca = Boolean(teste)
  if (comeca) await prisma.waBotChat.deleteMany({ where: { userId: cfg.userId, phone } })
  const chat = comeca
    ? (entrada.texto = teste?.[1] || "oi, quero saber da Além dos Sentimentos", await prisma.waBotChat.create({ data: { userId: cfg.userId, phone, state: { passo: "inicio" } } }))
    : await prisma.waBotChat.findUnique({ where: onde })
  if (!chat || ["humano", "fim"].includes((chat.state as Estado).passo)) return null
  // Num comando só, para duas mensagens juntas não se atropelarem
  const gravou = await prisma.$executeRaw`
    update wa_bot_chats set
      "inbox" = "inbox" || ${JSON.stringify([{ ...entrada, em: em.toISOString() }])}::jsonb,
      "seenIds" = (array_append("seenIds", ${id}::text))[greatest(1, cardinality("seenIds") - 28):],
      "lastInboundAt" = ${em}, "remindAt" = null, "updatedAt" = ${em}
    where "id" = ${chat.id} and not (${id}::text = any("seenIds"))`
  return gravou ? { chatId: chat.id, em } : null
}

async function contexto(userId: string, phone: string, s: { serviceId: string | null; pixKey: string | null }): Promise<Contexto> {
  const agora = new Date()
  const ate = new Date(agora.getTime() + 15 * 86400_000)
  const [expediente, apts, blocos, servico, origens] = await Promise.all([
    prisma.availability.findMany({ where: { userId } }),
    prisma.appointment.findMany({ where: { userId, status: { not: "CANCELLED" }, endTime: { gt: agora }, startTime: { lt: ate } }, select: { startTime: true, endTime: true } }),
    prisma.agendaBlock.findMany({ where: { userId, endTime: { gt: agora }, startTime: { lt: ate } }, select: { startTime: true, endTime: true } }),
    s.serviceId ? prisma.service.findFirst({ where: { id: s.serviceId, userId }, select: { duration: true } }) : null,
    // A Meta grava o número às vezes sem o nono dígito: procura pelo final e confere depois
    prisma.waLeadSource.findMany({ where: { userId, phone: { endsWith: phone.slice(-8) } }, select: { phone: true, headline: true, body: true } }),
  ])
  const origem = origens.find((o) => chaveTelefone(o.phone) === chaveTelefone(phone))
  return {
    agora,
    anuncio: origem ? `${origem.headline ?? ""} ${origem.body ?? ""}` : null,
    horaLocal: localHour(phone, agora),
    foraDoBrasil: !phone.startsWith("55"),
    livres: horariosLivres(expediente, [...apts, ...blocos], servico?.duration ?? 60, agora),
    chavePix: s.pixKey ?? "(TESTE: aqui vai a sua chave Pix)",
  }
}

/** Manda uma por vez, com "digitando". Para na hora se ela assumir a conversa. */
async function enviar(chat: { id: string; userId: string; phone: string }, r: Saida) {
  const gravou = await prisma.waBotChat.updateMany({
    where: { id: chat.id, NOT: { state: { path: ["passo"], equals: "humano" } } }, // ela assumiu agora: não mexe
    data: { state: r.estado, remindAt: r.lembrarEmMin ? new Date(Date.now() + r.lembrarEmMin * 60_000) : null },
  })
  if (!gravou.count || !r.mensagens.length) return
  const cfg = await prisma.whatsappConfig.findUnique({ where: { userId: chat.userId }, select: { instanceId: true } })
  if (!cfg) return
  for (const texto of r.mensagens) {
    if (texto !== r.mensagens[0]) await dormir(randomBetween(2_000, 4_000)) // respiro entre uma e outra
    // O "digitando" é separado do envio para dar tempo de desistir: a checagem é logo antes de mandar
    const digitando = Math.min(12_000, 2_500 + texto.length * 50) + randomBetween(0, 1_500)
    void sendTyping(cfg.instanceId, chat.phone, digitando)
    await dormir(digitando)
    const atual = await prisma.waBotChat.findUnique({ where: { id: chat.id }, select: { state: true, outbox: true } })
    if (!atual) return // recomeçou o teste no meio
    const e = atual.state as Estado
    if (e.passo === "humano" && (r.estado.passo !== "humano" || e.motivo !== r.estado.motivo)) return
    // Guarda antes de mandar: o aviso da própria mensagem pode chegar antes da resposta do envio
    await prisma.waBotChat.update({ where: { id: chat.id }, data: { outbox: [...atual.outbox, texto].slice(-30) } })
    await sendText(cfg.instanceId, chat.phone, texto)
  }
  // Por SQL para não apagar o "a Suhelen assumiu" que pode ter chegado no meio
  await prisma.$executeRaw`update wa_bot_chats set "state" = "state" || ${JSON.stringify({ perguntouEm: new Date().toISOString() })}::jsonb where "id" = ${chat.id}`
}

/** Espera ela terminar de escrever e responde. Só uma execução por conversa de cada vez. */
export async function processar(chatId: string, em?: Date) {
  const fim = Date.now() + LIMITE_MS
  if (em) {
    await dormir(ESPERA_MS)
    const c = await prisma.waBotChat.findUnique({ where: { id: chatId }, select: { lastInboundAt: true } })
    if (!c || (c.lastInboundAt && c.lastInboundAt > em)) return // chegou outra: ela cuida
  }
  const agora = new Date()
  const trava = await prisma.waBotChat.updateMany({
    where: { id: chatId, OR: [{ lockedUntil: null }, { lockedUntil: { lt: agora } }] },
    data: { lockedUntil: new Date(agora.getTime() + TRAVA_MS) },
  })
  if (!trava.count) return // quem está com a trava lê a caixa de novo antes de sair

  try {
    while (Date.now() < fim) {
      const chat = await prisma.waBotChat.findUnique({ where: { id: chatId } })
      const inbox = (chat?.inbox ?? []) as (Entrada & { em?: string })[]
      if (!chat || !inbox.length) return
      const quieta = Date.now() - (chat.lastInboundAt?.getTime() ?? 0)
      if (quieta < ESPERA_MS) { await dormir(ESPERA_MS - quieta); continue }
      // Tira só as que foram lidas; o que chegou agora fica para a próxima volta
      await prisma.$executeRaw`
        update wa_bot_chats set "inbox" = coalesce(
          (select jsonb_agg(v order by n) from jsonb_array_elements("inbox") with ordinality x(v, n) where n > ${inbox.length}::int), '[]'::jsonb)
        where "id" = ${chatId}`
      const s = await prisma.waBotSettings.findUnique({ where: { userId: chat.userId } })
      if (!s?.enabled) return
      const estado = chat.state as Estado
      const lidas = inbox.map((e) => ({ ...e, antes: Boolean(estado.perguntouEm && e.em && e.em < estado.perguntouEm) }))
      await enviar(chat, responder(estado, lidas, await contexto(chat.userId, chat.phone, s)))
    }
  } catch (e) {
    // Não tenta de novo sozinho: melhor ela assumir do que a pessoa receber em dobro
    const erro = e instanceof Error ? e.message.slice(0, 200) : "erro"
    console.error("[bot] falhou", erro)
    const c = await prisma.waBotChat.findUnique({ where: { id: chatId }, select: { state: true } })
    if (c) await prisma.waBotChat.update({ where: { id: chatId }, data: { state: { ...(c.state as Estado), passo: "humano", motivo: `erro: ${erro}` }, inbox: [] } })
  } finally {
    await prisma.waBotChat.updateMany({ where: { id: chatId }, data: { lockedUntil: null } })
  }
}

/** Chamado pelo cron da VPS a cada minuto. */
export async function botPendencias() {
  const agora = new Date()
  const ativos = await prisma.waBotSettings.findMany({ where: { enabled: true }, select: { userId: true } })
  if (!ativos.length) return
  const userId = { in: ativos.map((a) => a.userId) }

  const lembrar = await prisma.waBotChat.findMany({ where: { userId, remindAt: { lte: agora } }, take: 3 })
  for (const chat of lembrar) {
    // Reserva: se ela escreveu agora, remindAt já virou null e não manda
    const r = await prisma.waBotChat.updateMany({ where: { id: chat.id, remindAt: chat.remindAt }, data: { remindAt: null } })
    if (r.count) await enviar(chat, lembrete(chat.state as Estado)).catch((e) => console.error("[bot] lembrete", String(e).slice(0, 200)))
  }

  // Conversa que ficou com mensagem sem ler (função caiu ou bateu no limite)
  const paradas = await prisma.$queryRaw<{ id: string }[]>`
    select c."id" from wa_bot_chats c join wa_bot_settings s on s."userId" = c."userId" and s."enabled"
    where c."inbox" <> '[]'::jsonb and c."lastInboundAt" < now() at time zone 'utc' - interval '40 seconds'
      and (c."lockedUntil" is null or c."lockedUntil" < now() at time zone 'utc') limit 2`
  for (const p of paradas) await processar(p.id)
}
