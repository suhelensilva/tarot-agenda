// Arrumar as perguntas de uma cliente a pedido da Suhelen (skill "perguntas").
//   node --no-warnings --experimental-strip-types --import ./scripts/alias.mjs scripts/perguntas.mts ler "nome" [horas]
//   node ... scripts/perguntas.mts salvar pedido.json
// pedido.json: { clientId, perguntas: [..], original, substituir?, appointmentId }
//          ou  { clientId, perguntas, original, novo: { serviceId, inicio: "2026-12-30T14:00", valor?, pago?, formato?, motivo?, foraDoHorario? } }
import { readFileSync } from "node:fs"
process.loadEnvFile(new URL("../.env.local", import.meta.url))
const { prisma } = await import("@/lib/prisma")
const { dateLabelBR } = await import("@/lib/ficha-questions")
const { entradasDoDia, fichasInternas, guardarNaFichaDoDia, ordemNoDia, syncFichaEntry } = await import("@/lib/ficha-dia")

const USER = "cmoyla0hj00013kvsc7h56xmh"
const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
const hora = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
const parar = (m: string): never => { throw new Error(m) }

type Apt = { id: string; clientId: string; startTime: Date }
async function perguntasDe(apt: Apt) {
  const doDia = entradasDoDia(await fichasInternas(prisma, USER, apt.clientId), "clientQuestions", dateLabelBR(apt.startTime))
  // Só a entrada dele: se a cliente tem dois atendimentos e uma lista só, ela é do primeiro
  return doDia[await ordemNoDia(USER, apt)]
}

async function ler(nome: string, horas: number) {
  const partes = norm(nome).split(/\s+/)
  const todas = await prisma.client.findMany({ where: { userId: USER }, select: { id: true, name: true, phone: true } })
  const achadas = todas.filter((c) => partes.every((p) => norm(c.name).split(/\s+/).some((n) => n.startsWith(p))))
  if (achadas.length !== 1) {
    console.log(achadas.length ? "MAIS DE UMA CLIENTE:" : "NENHUMA CLIENTE COM ESSE NOME")
    for (const c of achadas.slice(0, 15)) console.log(`- ${c.name}`)
    return
  }
  const [c] = achadas
  console.log(`CLIENTE ${c.name} | clientId ${c.id}\n\nATENDIMENTOS DE HOJE EM DIANTE`)
  const hoje = new Date(`${new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10)}T03:00:00Z`)
  const apts = await prisma.appointment.findMany({
    where: { userId: USER, clientId: c.id, status: { not: "CANCELLED" }, startTime: { gte: hoje } },
    include: { service: { select: { name: true } } }, orderBy: { startTime: "asc" },
  })
  if (!apts.length) console.log("nenhum")
  for (const a of apts) {
    console.log(`- ${hora(a.startTime)} | ${a.service?.name.trim() ?? a.title} | ${a.status} | appointmentId ${a.id}`)
    const p = await perguntasDe(a)
    console.log(p ? `  JÁ TEM PERGUNTAS:\n${p.texto}` : "  sem perguntas")
  }
  const msgs = await prisma.waEscuta.findMany({ where: { clientId: c.id, em: { gte: new Date(Date.now() - horas * 3600_000) } }, orderBy: { em: "asc" } })
  console.log(`\nCONVERSA (últimas ${horas}h, ${msgs.length} mensagens)`)
  for (const m of msgs) console.log(`[${hora(m.em)}] ${m.fromMe ? "SUHELEN" : "CLIENTE"}: ${m.tipo === "texto" ? "" : `(${m.tipo}) `}${m.texto}`)
  const servicos = await prisma.service.findMany({ where: { userId: USER, active: true }, orderBy: { price: "asc" } })
  console.log("\nSERVIÇOS\n" + servicos.map((s) => `${s.name.trim()} | R$ ${s.price} | ${s.duration} min | ${s.id}`).join("\n"))
}

type Novo = { serviceId: string; inicio: string; valor?: number; pago?: boolean; formato?: string; motivo?: string; foraDoHorario?: boolean }
type Pedido = { clientId: string; perguntas: string[]; original?: string; substituir?: boolean; appointmentId?: string; novo?: Novo }

async function criar(clientId: string, n: Novo) {
  const s = await prisma.service.findFirst({ where: { id: n.serviceId, userId: USER } }) ?? parar("Serviço não encontrado")
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(n.inicio)) parar("Horário precisa ser AAAA-MM-DDTHH:MM, em Brasília")
  const inicio = new Date(`${n.inicio}:00-03:00`), fim = new Date(inicio.getTime() + s.duration * 60_000)
  if (inicio.getTime() < Date.now()) parar("Esse horário já passou")
  const junto = { userId: USER, startTime: { lt: fim }, endTime: { gt: inicio } }
  const [ocupado, trancado] = await Promise.all([
    prisma.appointment.findFirst({ where: { ...junto, status: { not: "CANCELLED" } }, include: { client: { select: { name: true } } } }),
    prisma.agendaBlock.findFirst({ where: junto }),
  ])
  if (ocupado) parar(`Horário ocupado: ${ocupado.client.name}, ${hora(ocupado.startTime)} até ${hora(ocupado.endTime)}`)
  if (trancado && !n.foraDoHorario) parar(`Horário trancado na agenda: ${hora(trancado.startTime)} até ${hora(trancado.endTime)}`)
  const ts = (d: Date) => d.toISOString().slice(0, 23)
  const [r] = await prisma.$queryRaw<{ v: string | null }[]>`select fora_do_horario(${USER}, ${ts(inicio)}::text::timestamp, ${ts(fim)}::text::timestamp) as v`
  if (r?.v && !n.foraDoHorario) parar(`Fora do expediente (${r.v})`)
  return prisma.appointment.create({
    data: {
      userId: USER, clientId, serviceId: s.id, title: `Agendamento ${s.name}`, startTime: inicio, endTime: fim,
      motivo: n.motivo || null, amountPaid: n.valor ?? s.price, // Quando ela organiza as perguntas a cliente já pagou: só fica pendente se ela disser
      paymentStatus: n.pago === false ? "Pendente" : "Pago", paidAt: n.pago === false ? null : new Date(),
      deliveryFormat: n.formato || null, foraDoHorario: Boolean(n.foraDoHorario),
    },
  })
}

async function salvar(arquivo: string) {
  const p = JSON.parse(readFileSync(arquivo, "utf8")) as Pedido
  const lista = (p.perguntas ?? []).map((x) => x.replace(/^\s*\d+\s*[-.)]\s*/, "").replace(/\s+/g, " ").trim()).filter(Boolean)
  if (!lista.length) parar("Sem perguntas")
  if (Boolean(p.appointmentId) === Boolean(p.novo)) parar("Precisa de appointmentId ou de novo, um dos dois")
  const cliente = await prisma.client.findFirst({ where: { id: p.clientId, userId: USER } }) ?? parar("Cliente não encontrada")
  const texto = lista.map((x, i) => `${i + 1}. ${x}`).join("\n")

  let apt: (Apt & { serviceId: string | null }) | null = null
  if (p.appointmentId) {
    apt = await prisma.appointment.findFirst({ where: { id: p.appointmentId, clientId: cliente.id, userId: USER } }) ?? parar("Atendimento não é dessa cliente")
    if ((await perguntasDe(apt)) && !p.substituir) parar("Esse atendimento já tem perguntas. Para trocar, substituir: true")
  } else {
    const criado = await criar(cliente.id, p.novo as Novo)
    apt = criado
    console.log(`AGENDADO ${hora(criado.startTime)} até ${hora(criado.endTime)}, ${criado.paymentStatus}, R$ ${criado.amountPaid}, appointmentId ${criado.id}`)
  }

  const label = dateLabelBR(apt.startTime)
  const atual = await perguntasDe(apt)
  const base = { userId: USER, serviceId: apt.serviceId, ordem: await ordemNoDia(USER, apt) }
  if (atual) {
    await syncFichaEntry("clientQuestions", { ...base, oldClientId: cliente.id, newClientId: cliente.id, oldLabel: label, newLabel: label, oldText: atual.texto.trim(), newText: texto })
  } else {
    await guardarNaFichaDoDia(prisma, { ...base, clientId: cliente.id, label, perguntas: texto, motivo: p.novo?.motivo })
  }

  const salva = (await perguntasDe(apt)) ?? parar("Salvei, mas não achei na ficha: conferir")
  if (p.original) {
    const antes = salva.ficha.perguntasOriginais
    await prisma.ficha.update({ where: { id: salva.ficha.id }, data: { perguntasOriginais: [antes, `[${label}] ${p.original.trim()}`].filter(Boolean).join("\n") } })
  }
  console.log(`SALVO na ficha de ${cliente.name}, dia ${label}:\n${salva.texto}`)
}

const [cmd, arg, horas] = process.argv.slice(2)
try {
  if (cmd === "ler" && arg) await ler(arg, Number(horas) || 48)
  else if (cmd === "salvar" && arg) await salvar(arg)
  else parar('Use: ler "nome" [horas] ou salvar pedido.json')
} catch (e) {
  console.log("NÃO DEU:", e instanceof Error ? e.message : e)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
