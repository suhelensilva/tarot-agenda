import { prisma } from "@/lib/prisma"
import { sendText, sendTyping } from "@/lib/evolution"
import { intlPhone, localHour, randomBetween } from "@/lib/wa-queue"
import { pausaMs } from "@/lib/expediente"
import { normTag } from "@/lib/client-tag"
import { jeitoDela, mesmaFrase, semRepetir } from "@/lib/bot-jeito"
import { perguntasEscolhidas, aindaMandar, ehMadrugada, separar, separarMotivo, esperaMs, pareceDados, concluir, faltaDados, diaBsb, diasCheios, doContexto, horariosLivres, lembrete, lerLeitura, MINUTOS_EXTRA, normalizar, responder, totalDe, type Contexto, type Entrada, type Estado, type LeituraId, type Saida, juntarPerguntas, soEscutar } from "@/lib/bot-fluxo"
import { fireCtwaPurchase } from "@/lib/meta-capi"
import { entradasDoDia, fichasInternas, guardarNaFichaDoDia, ordemNoDia, syncFichaEntry } from "@/lib/ficha-dia"
import { dateLabelBR } from "@/lib/ficha-questions"

// Liga as regras da conversa (bot-fluxo) ao WhatsApp e à agenda.
// testPhones: começa com "testar bot". Os outros números só são atendidos com "aoVivo" ligado, e
// só gente nova ou de anúncio: quem já foi atendida, ou com quem ela já está falando, nunca.
// Com "aoVivo" desligado, ninguém mais é respondido; só fica anotado o número com quem ela falou.

const ESPERA_MS = 8_000 // silêncio antes de responder, para ler tudo que ela mandou em pedaços
const TRAVA_MS = 5 * 60_000
const LIMITE_MS = 150_000 // para antes do limite da função; o resto o cron retoma

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Mesmo número com ou sem 55 e com ou sem o nono dígito. */
export function chaveTelefone(raw: string) {
  const d = intlPhone(raw)
  if (!d.startsWith("55") || d.length < 12) return d
  return d.slice(2, 4) + d.slice(-8)
}

const ELA_ASSUMIU = "a Suhelen assumiu"

type EvoMsg = {
  key?: { remoteJid?: string; remoteJidAlt?: string; fromMe?: boolean; id?: string }
  message?: Record<string, unknown> & {
    conversation?: string
    extendedTextMessage?: { text?: string }
    imageMessage?: { caption?: string }
    documentMessage?: { caption?: string }
  }
  messageTimestamp?: number | string
  contextInfo?: unknown
}
export type EvoEvento = { event?: string; instance?: string; data?: EvoMsg }

type Editada = { conversation?: string; extendedTextMessage?: { text?: string }; protocolMessage?: { editedMessage?: Editada }; editedMessage?: { message?: Editada } }
/** Mensagem que ela corrigiu no WhatsApp: vem o texto novo, embrulhado. */
function textoEditado(m: unknown): string | null {
  let x = m as Editada | undefined
  if (!x?.editedMessage && !x?.protocolMessage?.editedMessage) return null
  for (let i = 0; i < 5 && x; i++) {
    const texto = x.conversation ?? x.extendedTextMessage?.text
    if (texto) return texto
    x = x.protocolMessage?.editedMessage ?? x.editedMessage?.message
  }
  return null
}

export function lerEntrada(m: EvoMsg["message"]): Entrada | null {
  if (!m) return null
  const texto = m.conversation ?? m.extendedTextMessage?.text
  if (texto) return { texto, tipo: "texto" }
  if (m.audioMessage) return { texto: "", tipo: "audio" }
  if (m.imageMessage) return { texto: m.imageMessage.caption ?? "", tipo: "imagem" }
  if (m.documentMessage || m.documentWithCaptionMessage) return { texto: m.documentMessage?.caption ?? "", tipo: "documento" }
  const editada = textoEditado(m)
  if (editada) return { texto: editada, tipo: "texto", editada: true }
  if (m.editedMessage || m.secretEncryptedMessage || m.albumMessage || m.reactionMessage || m.protocolMessage || m.stickerMessage) return null
  return { texto: "", tipo: "outro" }
}

type Anuncio = { title?: string; body?: string; sourceType?: string; ctwaClid?: string }
/** Texto do anúncio, quando a primeira mensagem veio de um clique nele. */
export function lerAnuncio(data: EvoMsg): string | null {
  const dentro = Object.values(data.message ?? {}).map((v) => (v && typeof v === "object" ? (v as { contextInfo?: unknown }).contextInfo : null))
  for (const ci of [data.contextInfo, ...dentro] as ({ externalAdReply?: Anuncio } | null | undefined)[]) {
    const ad = ci?.externalAdReply
    if (ad && (ad.ctwaClid || ad.sourceType === "ad")) return `${ad.title ?? ""} ${ad.body ?? ""}`.trim() || "anúncio"
  }
  return null
}

// Sem anúncio, só entra em conversa que é claramente de cliente: o "oi" de um parente não abre o bot
const PARECE_CLIENTE = /\b(tarot|taro|baralho cigano|leituras?|tiragens?|tiragem|consulta|anuncio|intenc(oes|ao) do love|alem dos sentimentos)\b|\b(saber|quero|queria|posso ter|gostaria de) mais (sobre|informac\w+|detalhes)\b|\bmais informac\w+\b/

/** O bot atende essa pessoa? Só gente nova ou de anúncio, e nunca quem já passou por atendimento. */
export async function podeAtender(userId: string, phone: string, texto: string, anuncio: string | null) {
  const final = phone.slice(-4)
  const parecidos = await prisma.client.findMany({
    where: { userId, phone: { contains: final }, appointments: { some: {} } },
    select: { phone: true },
  })
  if (parecidos.some((x) => chaveTelefone(x.phone) === chaveTelefone(phone))) return false
  if (anuncio) return true
  const doisDias = new Date(Date.now() - 48 * 3600_000)
  const origens = await prisma.waLeadSource.findMany({ where: { userId, phone: { endsWith: phone.slice(-8) }, createdAt: { gt: doisDias } }, select: { phone: true } })
  return origens.some((o) => chaveTelefone(o.phone) === chaveTelefone(phone)) || PARECE_CLIENTE.test(normalizar(texto)) || Boolean(lerLeitura(texto))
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
  if (!settings?.enabled) return null
  const deTeste = ehTeste(settings, phone)
  // Pausado: não responde nem abre conversa, mas guarda o que chega nas que já estavam abertas, para
  // continuar do ponto certo quando ela ligar de novo. E anota com quem ELA fala.
  const pausado = !deTeste && !settings.aoVivo

  // Mensagem velha entregue numa reconexão não deve abrir conversa
  if (messageTimestamp && Date.now() - Number(messageTimestamp) * 1000 > 5 * 60_000) return null
  const entrada = lerEntrada(message)
  if (!entrada) return null
  const id = key.id as string
  const onde = { userId_phone: { userId: cfg.userId, phone } }

  if (key.fromMe) {
    // Texto que não saiu do bot = ela mesma escreveu: o bot sai da conversa
    const chat = await prisma.waBotChat.findUnique({ where: onde })
    if (!chat && !deTeste) {
      // Ela falou primeiro com essa pessoa: o bot não entra nessa conversa
      await prisma.waBotChat.createMany({ data: [{ userId: cfg.userId, phone, state: { passo: "humano", motivo: ELA_ASSUMIU } }], skipDuplicates: true })
      return null
    }
    if (!chat || chat.outbox.some((o) => normalizar(o) === normalizar(entrada.texto))) return null
    const estado = chat.state as Estado
    if (estado.soComprovante && estado.passo === "comprovante") return null // ela conversa, ele só espera o comprovante
    if (estado.passo && estado.motivo !== ELA_ASSUMIU) {
      await prisma.waBotChat.update({
        where: { id: chat.id },
        data: { state: { ...estado, passo: "humano", motivo: ELA_ASSUMIU }, inbox: [], remindAt: null },
      })
    }
    return null
  }

  const em = new Date()
  // No teste a conversa só começa (ou recomeça) com "testar bot": quem testa também fala
  // com ela normalmente, e o bot não pode entrar nessas conversas.
  // "testar bot" abre como quem veio do Além dos Sentimentos; o que vier depois vira a primeira
  // mensagem ("testar bot quero saber mais sobre isso"). "testar bot love" ou "49" abre a de R$ 49.
  const teste = deTeste ? normalizar(entrada.texto).match(/^testar bot\b\s*(.*)$/) : null
  const comeca = Boolean(teste)
  if (comeca) await apagarTeste(cfg.userId, phone)
  if (comeca) await prisma.waBotChat.deleteMany({ where: { userId: cfg.userId, phone } })
  let chat = comeca
    ? (entrada.texto = /^(love|(a )?(de )?(49|39)|intenc\w+( do love)?)$/.test(teste?.[1] ?? "") ? "oi, quero saber da Intenções do Love" : teste?.[1] || "oi, quero saber da Além dos Sentimentos", await prisma.waBotChat.create({ data: { userId: cfg.userId, phone, state: { passo: "inicio" } } }))
    : await prisma.waBotChat.findUnique({ where: onde })
  if (!deTeste) {
    const anuncio = lerAnuncio(ev.data)
    const e = chat?.state as Estado | undefined
    // Não quis da outra vez, sem ela ter entrado na conversa, e agora clicou em outro anúncio
    const voltou = Boolean(chat && anuncio && e && (e.passo === "humano" || e.pausou) && e.motivo !== ELA_ASSUMIU && Date.now() - chat.updatedAt.getTime() > 86400_000)
    if (pausado && !chat) return null
    if (!pausado && (!chat || voltou)) {
      if (!(await podeAtender(cfg.userId, phone, entrada.texto, anuncio))) return null
      const state = { passo: "inicio", ...(anuncio ? { anuncio } : {}) }
      if (voltou) await prisma.waBotChat.deleteMany({ where: { id: chat!.id } })
      // Duas mensagens juntas: só uma cria a conversa, a outra entra nela
      await prisma.waBotChat.createMany({ data: [{ userId: cfg.userId, phone, state }], skipDuplicates: true })
      chat = await prisma.waBotChat.findUnique({ where: onde })
    }
  }
  // Já agendada e escolhendo as perguntas: segue só até a hora da leitura
  const noFim = chat?.state as Estado | undefined
  const escolhendo = noFim?.passo === "fim" && (noFim.escolhe === "esperando" || noFim.escolhe === "dela") && Boolean(noFim.horario && new Date(noFim.horario) > new Date())
  // Escolhendo, quem anota é o "processar", com tudo o que ela mandou junto
  if (chat && !deTeste && entrada.texto && (chat.state as Estado).agendado && !(escolhendo && !pausado && !ehMadrugada(new Date()))) await anotarDepois(cfg.userId, chat.state as Estado, entrada.texto).catch((e) => console.error("[bot] perguntas", String(e).slice(0, 200)))
  if (chat && (chat.state as Estado).passo === "humano" && entrada.texto && Date.now() - chat.createdAt.getTime() < 2 * 86400_000) {
    // Duas mensagens juntas: quem perdeu a vez lê de novo e tenta outra vez
    for (let i = 0; i < 4 && chat && (chat.state as Estado).passo === "humano"; i++) {
      const antes = chat.state as Estado, novo = soEscutar(antes, entrada)
      if (novo === antes || (await prisma.waBotChat.updateMany({ where: { id: chat.id, updatedAt: chat.updatedAt }, data: { state: novo } })).count) break
      chat = await prisma.waBotChat.findUnique({ where: onde })
    }
  }
  if (!chat || (["humano", "fim"].includes((chat.state as Estado).passo) && !escolhendo)) return null
  // Num comando só, para duas mensagens juntas não se atropelarem
  const gravou = await prisma.$executeRaw`
    update wa_bot_chats set
      "inbox" = "inbox" || ${JSON.stringify([{ ...entrada, em: em.toISOString() }])}::jsonb,
      "seenIds" = (array_append("seenIds", ${id}::text))[greatest(1, cardinality("seenIds") - 28):],
      "lastInboundAt" = ${em}, "remindAt" = null, "updatedAt" = ${em}
    where "id" = ${chat.id} and not (${id}::text = any("seenIds"))`
  return gravou && !pausado ? { chatId: chat.id, em } : null
}

const numerar = (l: string[]) => l.map((x, i) => `${i + 1}. ${x.replace(/\s+/g, " ").trim()}`).join("\n")

/** Já agendada e mandou mais perguntas antes do atendimento: entram na ficha do dia, sem responder nada. */
async function anotarDepois(userId: string, e: Estado, texto: string) {
  const novas = perguntasEscolhidas(texto, e)
  if (!novas.length) return
  const apt = await prisma.appointment.findFirst({ where: { id: e.agendado, userId, status: { not: "CANCELLED" }, startTime: { gt: new Date() } }, select: { id: true, clientId: true, startTime: true, serviceId: true } })
  if (!apt) return
  const label = dateLabelBR(apt.startTime)
  const ordem = await ordemNoDia(userId, apt)
  const doDia = entradasDoDia(await fichasInternas(prisma, userId, apt.clientId), "clientQuestions", label)
  const atual = doDia[Math.min(ordem, doDia.length - 1)]
  if (atual?.ficha.perguntasOriginais) return // a Suhelen já arrumou as perguntas: não mexe
  if (!atual) return guardarNaFichaDoDia(prisma, { userId, clientId: apt.clientId, label, serviceId: apt.serviceId, perguntas: numerar(novas), ordem })
  const antes = atual.texto.split("\n").map((x) => x.replace(/^\d+\. /, "").trim()).filter(Boolean)
  const todas = juntarPerguntas(antes, novas)
  if (todas.length === antes.length) return
  await syncFichaEntry("clientQuestions", { userId, oldClientId: apt.clientId, newClientId: apt.clientId, oldLabel: label, newLabel: label, oldText: atual.texto, newText: numerar(todas), serviceId: apt.serviceId, ordem })
}

const TITULO_TESTE = "TESTE BOT: "
/** Etiqueta (lista do CRM) de quem compra cada leitura. É ela que decide o link de presente no Finalizar. */
const ETIQUETA: Record<LeituraId, string> = { love: "Paga Pouco", alem: "Compradoras" }
const ehTeste = (s: { testPhones: string[] }, phone: string) => s.testPhones.some((p) => chaveTelefone(p) === chaveTelefone(phone))

type Config = { serviceId: string | null; payLink: string | null; payLinkPrice: number | null; leituras: unknown }
type Venda = { serviceId: string; preco?: number; payLink?: string | null; payLinkPrice?: number | null; maxPorDia?: number }

/** O que o bot vende: a leitura principal e as que estão em "leituras". */
function vendas(s: Config): Partial<Record<LeituraId, Venda>> {
  return {
    ...(s.serviceId ? { alem: { serviceId: s.serviceId, payLink: s.payLink, payLinkPrice: s.payLinkPrice } } : {}),
    ...(s.leituras as Partial<Record<LeituraId, Venda>> | null),
  }
}

const doServico = (serviceId: string) => ({ OR: [{ serviceId }, { extraServiceIds: { has: serviceId } }] })
/** Quantas vagas do dia o atendimento usa: duas leituras seguidas para a mesma pessoa é um atendimento só, mas usa duas. */
export const vagasDe = (a: { startTime: Date; endTime: Date; serviceId: string | null; extraServiceIds: string[] }, serviceId: string, duracao: number) =>
  a.serviceId === serviceId && !a.extraServiceIds.length && a.endTime.getTime() - a.startTime.getTime() >= duracao * 2 * 60_000 ? 2 : 1
const meiaNoite = (d: Date) => new Date(`${diaBsb(d)}T00:00:00-03:00`)

/** Recomeçou o teste: tira da agenda só o agendamento que o próprio bot criou no teste anterior. */
async function apagarTeste(userId: string, phone: string) {
  const chat = await prisma.waBotChat.findUnique({ where: { userId_phone: { userId, phone } }, select: { state: true } })
  const id = (chat?.state as Estado | undefined)?.agendado
  if (id) await prisma.appointment.deleteMany({ where: { id, userId, title: { startsWith: TITULO_TESTE } } })
}

const meioDia = (ymd?: string) => (ymd ? new Date(`${ymd}T12:00:00Z`) : null)

/**
 * Cria o agendamento de verdade, como a tela da agenda faz. Não marca como pago: o Pix quem
 * confere é ela. Devolve null se o horário foi ocupado nesse meio tempo.
 */
export async function agendar(chat: { userId: string; phone: string }, e: Estado, s: Config & { testPhones: string[] }): Promise<string | null> {
  const { userId, phone } = chat
  const leitura = e.leitura ?? "alem"
  const venda = vendas(s)[leitura]
  const servico = venda ? await prisma.service.findFirst({ where: { id: venda.serviceId, userId } }) : null
  if (!e.horario || !servico) throw new Error("sem horário ou serviço para agendar")
  const inicio = new Date(e.horario)
  const fim = new Date(inicio.getTime() + (servico.duration * (e.dupla ? 2 : 1) + (e.extras ?? 0) * MINUTOS_EXTRA) * 60_000)
  const teste = ehTeste(s, phone)
  const nome = e.nomeBonito || phone

  return prisma.$transaction(async (tx) => {
    // Um agendamento do bot por vez, para dois clientes não pegarem o mesmo horário
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtext(${"bot-agenda:" + userId}))`
    const onde = { userId, startTime: { lt: fim }, endTime: { gt: inicio } }
    const pausa = pausaMs(await tx.diaEspecial.findMany({ where: { userId, date: diaBsb(inicio) } }), inicio)
    const comPausa = { ...onde, startTime: { lt: new Date(fim.getTime() + pausa) } } // sobra a pausa antes do próximo
    const [ocupado, trancado] = [
      await tx.appointment.findFirst({ where: { ...comPausa, status: { not: "CANCELLED" } }, select: { id: true } }),
      await tx.agendaBlock.findFirst({ where: onde, select: { id: true } }),
    ]
    if (ocupado || trancado) return null
    if (venda?.maxPorDia) {
      const dia = meiaNoite(inicio)
      const doDia = await tx.appointment.findMany({ where: { userId, status: { not: "CANCELLED" }, startTime: { gte: dia, lt: new Date(dia.getTime() + 86400_000) }, ...doServico(servico.id) }, select: { startTime: true, endTime: true, serviceId: true, extraServiceIds: true } })
      const usadas = doDia.reduce((n, a) => n + vagasDe(a, servico.id, servico.duration), 0)
      if (usadas + (e.dupla ? 2 : 1) > venda.maxPorDia) return null
    }

    // Procura pelo telefone (com ou sem 55 e nono dígito) antes de cadastrar, para não duplicar
    const final = phone.slice(-4)
    const parecidos = await tx.client.findMany({ where: { userId, phone: { contains: final } }, orderBy: { createdAt: "asc" } })
    let cliente = parecidos.find((x) => chaveTelefone(x.phone) === chaveTelefone(phone))
    const nova = !cliente
    if (!cliente) {
      cliente = await tx.client.create({
        data: { userId, name: teste ? `TESTE ${nome}` : nome, phone, birthDate: meioDia(e.nascimento), person2Name: e.nomeDele ?? null, person2BirthDate: meioDia(e.nascimentoDele) },
      })
    } else if (!teste) {
      // Já existia: só completa o que está vazio, nunca troca o que ela cadastrou
      const falta = {
        ...(!cliente.birthDate && e.nascimento ? { birthDate: meioDia(e.nascimento) } : {}),
        ...(!cliente.person2Name && e.nomeDele ? { person2Name: e.nomeDele, person2BirthDate: meioDia(e.nascimentoDele) } : {}),
      }
      if (Object.keys(falta).length) await tx.client.update({ where: { id: cliente.id }, data: falta })
    }

    // Sem etiqueta nenhuma: ganha a da leitura. Quem já tem fica como a Suhelen deixou.
    if (!teste && !(await tx.crmListMember.findFirst({ where: { clientId: cliente.id }, select: { id: true } }))) {
      const listas = await tx.crmList.findMany({ where: { userId }, select: { id: true, name: true } })
      const lista = listas.find((l) => normTag(l.name) === normTag(ETIQUETA[leitura]))
      if (lista) await tx.crmListMember.create({ data: { listId: lista.id, clientId: cliente.id } })
      else console.error("[bot] não existe a etiqueta", ETIQUETA[leitura])
    }

    const br = (ymd?: string) => (ymd ? ymd.split("-").reverse().join("/") : "não informado")
    const { motivo, conferir } = separarMotivo(e)
    const notas = [
      `Agendado pelo bot, pago ${e.pagamento === "link" ? "pelo link" : "no Pix"}. Mandou o comprovante no WhatsApp: dá uma conferida se o dinheiro caiu.`,
      `Ela: ${nome}, nascimento ${br(e.nascimento)}`,
      e.nomeDele || e.nascimentoDele ? `Ele: ${e.nomeDele ?? "sem nome"}, nascimento ${!e.nascimentoDele && e.diaDele ? `${e.diaDele} (sem o ano)` : br(e.nascimentoDele)}` : null,
      conferir.length ? `Data dele para conferir, como ela escreveu: ${conferir.join(" / ")}` : null,
      e.dupla ? `SÃO DUAS LEITURAS, de duas pessoas, num atendimento só: R$ ${totalDe(e, venda?.preco)}` : null,
      e.dupla ? `Segunda pessoa: ${e.nomeOutro ?? "NÃO RECONHECI O NOME, confere na conversa"}` : null,
      e.dupla && e.dadosDupla?.length ? `Dados como ela escreveu: ${e.dadosDupla.join(" / ")}` : null,
      e.conferirDados ? "Conferir nome e nascimento dela: o bot não reconheceu tudo." : null,
      e.corrigiuData ? "Ela corrigiu a data de nascimento dela no meio da conversa: confere." : null,
      !e.formato ? "FALTOU ESCOLHER: foto e áudio ou vídeo." : null,
      e.quemEQuem ? "CONFERIR QUEM É QUEM: mandou os dois nomes sem dizer qual é o dela." : null,
      e.foto === "tem" ? "Mandou foto dele no WhatsApp (não sabe a data de nascimento)" : null,
      e.extras ? `Acrescentou ${e.extras} pergunta(s), R$ 20 cada` : null,
      e.perguntasDela?.length ? `Perguntas que ela quer na leitura: ${e.perguntasDela.join(" / ")}` : null,
      e.duvidas?.length ? `Perguntas para responder: ${e.duvidas.join(" / ")}` : null,
    ].filter(Boolean).join("\n")
    const apt = await tx.appointment.create({
      data: {
        userId, clientId: cliente.id, serviceId: servico.id,
        title: `${teste ? TITULO_TESTE : ""}${servico.name} — ${nome}`,
        startTime: inicio, endTime: fim,
        notes: notas, motivo,
        amountPaid: totalDe(e, venda?.preco),
        // Só chega aqui com o comprovante: entra como pago. O teste não pode ir para o financeiro.
        paymentStatus: teste ? "Pendente" : "Pago", paidAt: teste ? null : new Date(),
        deliveryFormat: e.formato ?? null,
      },
      select: { id: true },
    })
    const perguntas = e.perguntasDela?.length ? numerar(e.perguntasDela) : null
    const pessoas = [
      ...(e.nomeDele ? [{ name: e.nomeDele, birthDate: e.nascimentoDele ?? "", relation: "" }] : []),
      ...(e.dupla && e.nomeOutro ? [{ name: e.nomeOutro, birthDate: "", relation: "" }] : []),
    ]
    if (nova && !teste) {
      const dia = inicio.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" })
      await tx.ficha.create({
        data: {
          userId, clientId: cliente.id, serviceId: servico.id, type: "INTERNAL",
          topicsAddressed: motivo ? `[${dia}] ${motivo}` : null,
          clientQuestions: perguntas ? `[${dia}] ${perguntas}` : null,
          involvedPeople: pessoas,
        },
      })
    } else if (!teste && (motivo || perguntas || pessoas.length)) {
      // Já tinha ficha: uma ficha por dia, então o atendimento entra na do dia dele
      await guardarNaFichaDoDia(tx, { userId, clientId: cliente.id, label: dateLabelBR(inicio), serviceId: servico.id, motivo, perguntas, pessoas })
    }
    return apt.id
  }, { timeout: 15_000 })
}

/** Chegou o comprovante: agenda antes de dizer que está confirmado. Se não der, ela assume. */
async function confirmar(chat: { userId: string; phone: string }, r: Saida, s: Config & { testPhones: string[] }): Promise<Saida> {
  const recebi = (motivo: string): Saida => ({
    mensagens: ["Recebi, meu bem! Já confirmo o seu horário por aqui, tá bom?"],
    estado: { ...r.estado, passo: "humano", motivo },
  })
  try {
    if (r.estado.agendado) { // a Suhelen já colocou na agenda: marca como pago e só confirma
      await prisma.appointment.updateMany({ where: { id: r.estado.agendado, userId: chat.userId, OR: [{ paymentStatus: null }, { paymentStatus: { not: "Pago" } }] }, data: { paymentStatus: "Pago", paidAt: new Date() } })
      return r
    }
    const id = await agendar(chat, r.estado, s)
    return id ? { ...r, estado: { ...r.estado, agendado: id } } : recebi("mandou o comprovante, mas o horário foi ocupado")
  } catch (e) {
    console.error("[bot] agendar", e instanceof Error ? e.message.slice(0, 300) : "erro")
    return recebi("mandou o comprovante, mas não consegui agendar")
  }
}

export async function contexto(userId: string, phone: string, s: Config & { pixKey: string | null }): Promise<Contexto> {
  const venda = vendas(s)
  const ids = Object.values(venda).map((v) => v.serviceId)
  const agora = new Date()
  const ate = new Date(agora.getTime() + 15 * 86400_000)
  const duasHoras = new Date(agora.getTime() - 2 * 3600_000)
  const [expediente, especiais, apts, blocos, servicos, origens, outras, vendidos] = await Promise.all([
    prisma.availability.findMany({ where: { userId } }),
    prisma.diaEspecial.findMany({ where: { userId } }),
    prisma.appointment.findMany({ where: { userId, status: { not: "CANCELLED" }, endTime: { gt: agora }, startTime: { lt: ate } }, select: { startTime: true, endTime: true } }),
    prisma.agendaBlock.findMany({ where: { userId, endTime: { gt: agora }, startTime: { lt: ate } }, select: { startTime: true, endTime: true } }),
    prisma.service.findMany({ where: { id: { in: ids }, userId }, select: { id: true, duration: true } }),
    // A Meta grava o número às vezes sem o nono dígito: procura pelo final e confere depois
    prisma.waLeadSource.findMany({ where: { userId, phone: { endsWith: phone.slice(-8) } }, select: { phone: true, headline: true, body: true }, orderBy: { createdAt: "desc" } }),
    prisma.waBotChat.findMany({ where: { userId, phone: { not: phone }, OR: [{ updatedAt: { gt: duasHoras } }, { state: { path: ["recebeu"], equals: true } }] }, select: { state: true } }),
    // Desde a meia-noite, para contar também o que já foi atendido hoje no limite do dia
    prisma.appointment.findMany({ where: { userId, status: { not: "CANCELLED" }, startTime: { gte: meiaNoite(agora), lt: ate }, OR: ids.map(doServico) }, select: { startTime: true, endTime: true, serviceId: true, extraServiceIds: true } }),
  ])
  // Quem já pagou segura até mandar os dados; quem só recebeu a chave, por 2 horas: não oferece o mesmo para outra pessoa
  const duracao = (id: LeituraId) => servicos.find((x) => x.id === venda[id]?.serviceId)?.duration ?? 60
  const segurando = outras.map((o) => o.state as Estado).filter((e) => e.horario && (e.passo === "comprovante" || e.esperandoDados))
  const seguros = segurando.map((e) => ({ startTime: new Date(e.horario!), endTime: new Date(new Date(e.horario!).getTime() + (duracao(e.leitura ?? "alem") * (e.dupla ? 2 : 1) + (e.extras ?? 0) * MINUTOS_EXTRA) * 60_000) }))
  const semBot = new Set(especiais.filter((d) => !d.bot).map((d) => d.date)) // dias em que só ela marca
  const leituras: NonNullable<Contexto["leituras"]> = {}
  for (const [id, v] of Object.entries(venda) as [LeituraId, Venda][]) {
    if (!servicos.some((x) => x.id === v.serviceId)) continue
    // Deixa a pausa antes do próximo atendimento (a de depois já está em blocos)
    const atendimentos = [
      ...apts.map((a) => ({ startTime: new Date(a.startTime.getTime() - pausaMs(especiais, a.startTime)), endTime: a.endTime })),
      ...seguros.map((a) => ({ startTime: new Date(a.startTime.getTime() - pausaMs(especiais, a.startTime)), endTime: new Date(a.endTime.getTime() + pausaMs(especiais, a.startTime)) })),
    ]
    const marcadas = [
      ...vendidos.filter((a) => a.serviceId === v.serviceId || a.extraServiceIds.includes(v.serviceId)).flatMap((a) => Array<Date>(vagasDe(a, v.serviceId, duracao(id))).fill(a.startTime)),
      ...segurando.filter((e) => (e.leitura ?? "alem") === id).flatMap((e) => Array<Date>(e.dupla ? 2 : 1).fill(new Date(e.horario!))),
    ]
    const livresCom = (mais: number, dupla = false) => {
      const cheios = v.maxPorDia ? diasCheios(marcadas, v.maxPorDia, dupla ? 2 : 1) : new Set<string>()
      return horariosLivres(expediente, [...atendimentos, ...blocos], duracao(id) * (dupla ? 2 : 1) + mais, agora, undefined, especiais).filter((d) => !cheios.has(diaBsb(d)) && !semBot.has(diaBsb(d)))
    }
    leituras[id] = {
      livres: livresCom(0),
      comMais: livresCom,
      link: v.payLink && v.payLinkPrice ? { url: v.payLink, valor: v.payLinkPrice } : null,
    }
  }
  const origem = origens.find((o) => chaveTelefone(o.phone) === chaveTelefone(phone))
  return {
    agora,
    anuncio: origem ? `${origem.headline ?? ""} ${origem.body ?? ""}` : null,
    horaLocal: localHour(phone, agora),
    foraDoBrasil: !phone.startsWith("55"),
    livres: leituras.alem?.livres ?? [],
    link: leituras.alem?.link ?? null,
    leituras,
    chavePix: s.pixKey ?? "(TESTE: aqui vai a sua chave Pix)",
  }
}

/** Manda uma por vez, com "digitando". Para na hora se ela assumir a conversa. */
async function enviar(chat: { id: string; userId: string; phone: string }, r: Saida, ctx?: Contexto, perguntou = false) {
  r = { ...r, mensagens: r.mensagens.flatMap(separar) }
  const gravou = await prisma.waBotChat.updateMany({
    where: { id: chat.id, NOT: { state: { path: ["passo"], equals: "humano" } } }, // ela assumiu agora: não mexe
    data: { state: r.estado, remindAt: r.lembrarEmMin ? new Date(Date.now() + r.lembrarEmMin * 60_000) : null },
  })
  if (!gravou.count || !r.mensagens.length) return
  const cfg = await prisma.whatsappConfig.findUnique({ where: { userId: chat.userId }, select: { instanceId: true } })
  if (!cfg) return
  let parou = false
  const podeEsperar = Date.now() + 60_000
  for (let i = 0; i < r.mensagens.length; i++) {
    let texto = r.mensagens[i]
    if (i > 0) await dormir(randomBetween(2_000, 4_000)) // respiro entre uma e outra
    // O "digitando" é separado do envio para dar tempo de desistir: a checagem é logo antes de mandar
    const digitando = Math.min(12_000, 2_500 + texto.length * 50) + randomBetween(0, 1_500)
    void sendTyping(cfg.instanceId, chat.phone, digitando)
    await dormir(digitando)
    const ler = () => prisma.waBotChat.findUnique({ where: { id: chat.id }, select: { state: true, outbox: true, inbox: true, lastInboundAt: true } })
    let atual = await ler()
    // Começou a mandar os dados enquanto ele digitava: espera ela terminar (no máximo 1 minuto)
    while (atual && Date.now() < podeEsperar && (atual.state as Estado).passo !== "humano") {
      const chegou = atual.inbox as unknown as Entrada[]
      if (!chegou.some((x) => pareceDados(x.texto)) || Date.now() - (atual.lastInboundAt?.getTime() ?? 0) >= esperaMs(atual.state as Estado, chegou)) break
      await dormir(3_000)
      atual = await ler()
    }
    if (!atual) return // recomeçou o teste no meio
    const e = atual.state as Estado
    if (e.passo === "humano" && (r.estado.passo !== "humano" || e.motivo !== r.estado.motivo)) return
    // Ela respondeu enquanto ele digitava: lê antes de falar por cima
    if (ctx) {
      const segue = aindaMandar(r, i, atual.inbox as unknown as Entrada[], ctx)
      if (segue === null) { parou = true; break }
      texto = segue
    }
    // Nunca a mesma mensagem duas vezes, a não ser que ela tenha perguntado de novo (ou seja a chave, o link e a confirmação)
    const repete = r.mensagens.some((m) => m === ctx?.chavePix || /https?:\/\//.test(m)) || r.estado.passo === "fim"
    if (!perguntou && !repete && atual.outbox.some((o) => mesmaFrase(o, texto))) continue
    // Guarda antes de mandar: o aviso da própria mensagem pode chegar antes da resposta do envio
    await prisma.waBotChat.update({ where: { id: chat.id }, data: { outbox: [...atual.outbox, texto].slice(-30) } })
    await sendText(cfg.instanceId, chat.phone, texto)
  }
  if (parou) return // não fez a pergunta: o que ela escreveu é resposta, não "escreveu antes de ver"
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
      const s = await prisma.waBotSettings.findUnique({ where: { userId: chat.userId } })
      if (s && (ehMadrugada(new Date()) || !s.aoVivo) && !ehTeste(s, chat.phone)) return // fica guardado na caixa
      // Mandando os dados: espera mais, para não falar por cima
      const espera = esperaMs(chat.state as Estado, inbox)
      const quieta = Date.now() - (chat.lastInboundAt?.getTime() ?? 0)
      if (quieta < espera) { await dormir(Math.min(espera - quieta, 5_000)); continue }
      // Tira só as que foram lidas; o que chegou agora fica para a próxima volta
      await prisma.$executeRaw`
        update wa_bot_chats set "inbox" = coalesce(
          (select jsonb_agg(v order by n) from jsonb_array_elements("inbox") with ordinality x(v, n) where n > ${inbox.length}::int), '[]'::jsonb)
        where "id" = ${chatId}`
      if (!s?.enabled) return
      const estado = chat.state as Estado
      const lidas = inbox.map((e) => ({ ...e, antes: Boolean(estado.perguntouEm && e.em && e.em < estado.perguntouEm) }))
      const ctx = await contexto(chat.userId, chat.phone, s)
      const r = semRepetir(jeitoDela(responder(estado, lidas, ctx), estado), chat.outbox, ctx.chavePix)
      if (estado.passo === "fim" && estado.agendado && !ehTeste(s, chat.phone)) await anotarDepois(chat.userId, estado, lidas.map((x) => x.texto).join("\n"))
      await enviar(chat, r.estado.passo === "fim" && estado.passo !== "fim" ? await confirmar(chat, r, s) : r, doContexto(r.estado, ctx), lidas.some((x) => x.texto.includes("?")))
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

/** Já pagou e os dados dela vieram: confirma. */
async function lembrarOuConfirmar(chat: { id: string; userId: string; phone: string; state: unknown }) {
  const e = chat.state as Estado
  if (!e.recebeu || e.passo !== "comprovante") return enviar(chat, jeitoDela(lembrete(e), e))
  if (faltaDados(e)) return // pagou e não mandou os dados: espera, só agenda com eles
  const s = await prisma.waBotSettings.findUnique({ where: { userId: chat.userId } })
  if (!s?.enabled) return
  const ctx = await contexto(chat.userId, chat.phone, s)
  await enviar(chat, await confirmar(chat, concluir(e, ctx), s))
}

/** Venda do bot que acabou de ser paga: avisa a Meta, como o botão Pago da agenda faz. Tenta por 15 minutos. */
async function avisarMeta(userIds: string[], agora: Date) {
  const pagos = await prisma.appointment.findMany({
    where: { userId: { in: userIds }, paymentStatus: "Pago", capiSentAt: null, paidAt: { gt: new Date(agora.getTime() - 15 * 60_000) }, NOT: { title: { startsWith: TITULO_TESTE } } },
    select: { id: true, userId: true }, take: 5,
  })
  for (const a of pagos) {
    const doBot = await prisma.waBotChat.findFirst({ where: { userId: a.userId, state: { path: ["agendado"], equals: a.id } }, select: { id: true } })
    if (doBot) await fireCtwaPurchase(a.id)
  }
}

/** Chamado pelo cron da VPS a cada minuto. */
export async function botPendencias() {
  const agora = new Date()
  const ativos = await prisma.waBotSettings.findMany({ where: { enabled: true }, select: { userId: true } })
  if (!ativos.length) return
  const userId = { in: ativos.map((a) => a.userId) }

  await avisarMeta(userId.in, agora).catch((e) => console.error("[bot] meta", String(e).slice(0, 200)))

  if (ehMadrugada(agora)) return // o lembrete sai às 5h30

  const lembrar = await prisma.waBotChat.findMany({ where: { userId, remindAt: { lte: agora } }, take: 3 })
  for (const chat of lembrar) {
    const s = await prisma.waBotSettings.findUnique({ where: { userId: chat.userId } })
    if (!s || (!s.aoVivo && !ehTeste(s, chat.phone))) continue // pausado: o lembrete espera
    // Reserva: se ela escreveu agora, remindAt já virou null e não manda
    const r = await prisma.waBotChat.updateMany({ where: { id: chat.id, remindAt: chat.remindAt }, data: { remindAt: null } })
    if (r.count) await lembrarOuConfirmar(chat).catch((e) => console.error("[bot] lembrete", String(e).slice(0, 200)))
  }

  // Conversa que ficou com mensagem sem ler (função caiu ou bateu no limite)
  const paradas = await prisma.$queryRaw<{ id: string }[]>`
    select c."id" from wa_bot_chats c join wa_bot_settings s on s."userId" = c."userId" and s."enabled" and (s."aoVivo" or right(c."phone", 8) in (select right(p, 8) from unnest(s."testPhones") p))
    where c."inbox" <> '[]'::jsonb and c."lastInboundAt" < now() at time zone 'utc' - interval '40 seconds'
      -- quem chamou de madrugada só é respondido se escrever de novo; comprovante, a partir das 5h30
      and (not ((c."lastInboundAt" - interval '3 hours')::time >= '00:30' and (c."lastInboundAt" - interval '3 hours')::time < '05:30')
        or (c."state"->>'passo' = 'comprovante' and (c."inbox" @> '[{"tipo":"imagem"}]' or c."inbox" @> '[{"tipo":"documento"}]')))
      and (c."lockedUntil" is null or c."lockedUntil" < now() at time zone 'utc') limit 2`
  for (const p of paradas) await processar(p.id)
}
