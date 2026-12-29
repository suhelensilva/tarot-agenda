import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { dateLabelBR, splitEntries } from "@/lib/ficha-questions"
import { type CampoFicha, ehSoDoDia, entradasDoDia, fichasInternas, guardarNaFichaDoDia } from "@/lib/ficha-dia"
import { fireCtwaPurchase } from "@/lib/meta-capi"
import { recusarForaDoExpediente } from "@/lib/expediente"

const statusSchema = z.object({
  status: z.enum(["SCHEDULED", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED"]).optional(),
  cancellationReason: z.string().optional(),
  amountPaid: z.number().optional(),
  paymentStatus: z.string().optional().nullable(),
  deliveryFormat: z.string().optional().nullable(),
  // Arrastar na agenda: só muda o horário, sem tocar no resto
  startTime: z.string().datetime().optional(),
  endTime: z.string().datetime().optional(),
  foraDoHorario: z.boolean().optional(),
}).refine((d) => (d.startTime === undefined) === (d.endTime === undefined) && (!d.startTime || new Date(d.endTime!) > new Date(d.startTime)), {
  message: "Horário inválido",
})

const editSchema = z.object({
  clientId: z.string(),
  serviceId: z.string().optional().nullable(),
  extraServiceIds: z.array(z.string()).optional(),
  title: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  notes: z.string().optional().nullable(),
  motivo: z.string().optional().nullable(),
  meetingLink: z.string().optional().nullable(),
  amountPaid: z.number().optional().nullable(),
  deliveryFormat: z.string().optional().nullable(),
  perguntas: z.string().optional().nullable(),
  foraDoHorario: z.boolean().optional(),
})

// Perguntas (clientQuestions) e motivo (topicsAddressed) ficam na ficha interna do dia,
// uma entrada por atendimento: "[dd/mm/aaaa] texto".
const fieldData = (field: CampoFicha, value: string | null) =>
  field === "clientQuestions" ? { clientQuestions: value } : { topicsAddressed: value }

async function hasFichaEntry(field: CampoFicha, userId: string, clientId: string, label: string) {
  return entradasDoDia(await fichasInternas(prisma, userId, clientId), field, label).length > 0
}

/** Quantos atendimentos da mesma cliente vêm antes deste no mesmo dia (0 = é o primeiro). */
async function ordemNoDia(userId: string, apt: { id: string; clientId: string; startTime: Date }) {
  const antes = await prisma.appointment.findMany({
    where: {
      userId, clientId: apt.clientId, id: { not: apt.id }, status: { not: "CANCELLED" },
      startTime: { gte: new Date(apt.startTime.getTime() - 86_400_000), lt: apt.startTime },
    },
    select: { startTime: true },
  })
  const label = dateLabelBR(apt.startTime)
  return antes.filter((a) => dateLabelBR(a.startTime) === label).length
}

/** A cliente tem outro atendimento (sem ser este) no mesmo dia? */
async function temOutroNoDia(userId: string, apt: { id: string; clientId: string; startTime: Date }) {
  const perto = await prisma.appointment.findMany({
    where: {
      userId, clientId: apt.clientId, id: { not: apt.id }, status: { not: "CANCELLED" },
      startTime: { gte: new Date(apt.startTime.getTime() - 86_400_000), lte: new Date(apt.startTime.getTime() + 86_400_000) },
    },
    select: { startTime: true },
  })
  const label = dateLabelBR(apt.startTime)
  return perto.some((a) => dateLabelBR(a.startTime) === label)
}

/**
 * Atendimento mudou de dia: se a ficha do dia antigo é só dele e o dia novo não tem ficha,
 * a ficha inteira passa para a data nova. Devolve false quando não dá (aí vai entrada por entrada).
 */
async function mudarFichaDeDia(userId: string, apt: { id: string; clientId: string; startTime: Date }, newLabel: string) {
  const oldLabel = dateLabelBR(apt.startTime)
  const fichas = await fichasInternas(prisma, userId, apt.clientId)
  const doDia = fichas.filter((f) => ehSoDoDia(f, oldLabel))
  if (doDia.length !== 1 || fichas.some((f) => ehSoDoDia(f, newLabel)) || (await temOutroNoDia(userId, apt))) return false
  const trocar = (t: string | null) =>
    t && splitEntries(t).map((e) => (e.startsWith(`[${oldLabel}]`) ? `[${newLabel}]${e.slice(oldLabel.length + 2)}` : e)).join("\n")
  await prisma.ficha.update({
    where: { id: doDia[0].id },
    data: { clientQuestions: trocar(doDia[0].clientQuestions), topicsAddressed: trocar(doDia[0].topicsAddressed) },
  })
  return true
}

/**
 * Leva a mudança do agendamento para a ficha: troca o texto no lugar, apaga se ficou vazio,
 * e guarda na ficha do dia se não havia. Se mudou o dia ou a cliente, sai da ficha antiga
 * e vai para a do dia novo.
 */
async function syncFichaEntry(
  field: CampoFicha,
  o: {
    userId: string
    oldClientId: string
    newClientId: string
    oldLabel: string
    newLabel: string
    oldText: string | null
    newText: string
    serviceId: string | null
    ordem?: number // qual atendimento do dia, quando a cliente tem mais de um
  },
) {
  const noLugar = o.oldClientId === o.newClientId && o.oldLabel === o.newLabel
  const doDia = entradasDoDia(await fichasInternas(prisma, o.userId, o.oldClientId), field, o.oldLabel)
  // Com o texto antigo, acha a entrada exata; sem ele, vai pela ordem dos atendimentos do dia.
  // Motivo que estava vazio não tem entrada: pela ordem, apagaria o motivo do outro atendimento.
  const achada =
    doDia.find((e) => o.oldText && e.texto.trim() === o.oldText) ??
    (field === "topicsAddressed" && !o.oldText ? undefined : doDia[Math.min(o.ordem ?? 0, doDia.length - 1)])

  if (achada) {
    const entries = splitEntries(achada.ficha[field])
    if (noLugar && o.newText) entries[achada.i] = `[${o.newLabel}] ${o.newText}`
    else entries.splice(achada.i, 1)
    await prisma.ficha.update({ where: { id: achada.ficha.id }, data: fieldData(field, entries.join("\n") || null) })
    if (noLugar) return
  }
  if (!o.newText) return
  await guardarNaFichaDoDia(prisma, {
    userId: o.userId, clientId: o.newClientId, label: o.newLabel, serviceId: o.serviceId,
    ordem: noLugar ? o.ordem : undefined,
    ...(field === "clientQuestions" ? { perguntas: o.newText } : { motivo: o.newText }),
  })
}

/** Agendamento mudou de dia (arrastado): as perguntas e o motivo dele passam para a data nova. */
async function moveFichaDay(
  userId: string,
  apt: { id: string; clientId: string; serviceId: string | null; startTime: Date; motivo: string | null },
  newStart: Date,
) {
  const oldLabel = dateLabelBR(apt.startTime)
  const newLabel = dateLabelBR(newStart)
  if (oldLabel === newLabel || (await mudarFichaDeDia(userId, apt, newLabel))) return
  const base = { userId, oldClientId: apt.clientId, newClientId: apt.clientId, oldLabel, newLabel, serviceId: apt.serviceId }

  const motivo = apt.motivo?.trim()
  if (motivo) await syncFichaEntry("topicsAddressed", { ...base, oldText: motivo, newText: motivo })

  // Com outro atendimento da mesma cliente no dia antigo não dá para saber de quem são as perguntas: ficam onde estão
  if (await temOutroNoDia(userId, apt)) return
  const texto = entradasDoDia(await fichasInternas(prisma, userId, apt.clientId), "clientQuestions", oldLabel)[0]?.texto.trim()
  if (texto) await syncFichaEntry("clientQuestions", { ...base, oldText: texto, newText: texto })
}

/** Perguntas que estão na ficha para o dia deste agendamento. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const { id } = await params
  const apt = await prisma.appointment.findFirst({
    where: { id, userId: session.user.id },
    select: { startTime: true, clientId: true },
  })
  if (!apt) return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })

  const label = dateLabelBR(apt.startTime)
  const ordem = await ordemNoDia(session.user.id, { id, ...apt })
  const doDia = entradasDoDia(await fichasInternas(prisma, session.user.id, apt.clientId), "clientQuestions", label)
  return NextResponse.json({ perguntas: doDia[Math.min(ordem, doDia.length - 1)]?.texto ?? "" })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const { id } = await params

  try {
    const body = await req.json()
    const parsed = statusSchema.safeParse(body)
    if (!parsed.success) {
      const fields = parsed.error.issues.map((e) => `${e.path.map(String).join(".")}: ${e.message}`).join(", ")
      console.error("[agendamentos PATCH] validação falhou:", fields)
      return NextResponse.json({ error: `Campos inválidos: ${fields}` }, { status: 400 })
    }

    // Busca estado anterior para detectar mudança de paymentStatus
    const before = await prisma.appointment.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true, paymentStatus: true, amountPaid: true, clientId: true, serviceId: true, startTime: true, motivo: true },
    })
    if (parsed.data.startTime) {
      if (!before) return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })
      const recusa = await recusarForaDoExpediente(session.user.id, new Date(parsed.data.startTime), new Date(parsed.data.endTime!), parsed.data.foraDoHorario)
      if (recusa) return recusa
      parsed.data.foraDoHorario ??= false // o aceite vale para aquele horário, não para o próximo
      await moveFichaDay(session.user.id, before, new Date(parsed.data.startTime))
    }

    // Data do pagamento: entra no financeiro no dia em que foi marcado como Pago.
    const ps = parsed.data.paymentStatus
    const paidAt =
      ps === undefined ? undefined
      : ps === "Pago" ? (before?.paymentStatus === "Pago" ? undefined : new Date())
      : null

    await prisma.appointment.updateMany({
      where: { id, userId: session.user.id },
      data: { ...parsed.data, ...(paidAt !== undefined ? { paidAt } : {}) },
    })

    // CAPI CTWA: ao marcar como Pago (transição), devolve a venda pra Meta ligada ao
    // clique no anúncio (ctwa_clid). Idempotente (capiSentAt) e no-op se env ausente.
    // Não falha a requisição se o envio der erro.
    if (parsed.data.paymentStatus === "Pago" && before?.paymentStatus !== "Pago") {
      try {
        await fireCtwaPurchase(id)
      } catch (e) {
        console.error("[agendamentos PATCH] fireCtwaPurchase:", e)
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("[agendamentos PATCH]", err)
    const msg = err instanceof Error ? err.message : "Erro interno"
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const { id } = await params

  try {
    const body = await req.json()
    console.log("[agendamentos PUT] body recebido:", JSON.stringify(body))

    const parsed = editSchema.safeParse(body)
    if (!parsed.success) {
      const fields = parsed.error.issues.map((e) => `${e.path.map(String).join(".")}: ${e.message}`).join(", ")
      console.error("[agendamentos PUT] validação falhou:", fields)
      return NextResponse.json({ error: `Campos inválidos: ${fields}` }, { status: 400 })
    }
    const data = parsed.data

    const before = await prisma.appointment.findFirst({
      where: { id, userId: session.user.id },
      select: { startTime: true, endTime: true, clientId: true, motivo: true },
    })
    if (!before) return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })

    // Só confere quando o horário muda: editar o resto de um atendimento antigo não pergunta nada
    const inicio = new Date(data.startTime), fim = new Date(data.endTime)
    const mudouHorario = inicio.getTime() !== before.startTime.getTime() || fim.getTime() !== before.endTime.getTime()
    if (mudouHorario) {
      const recusa = await recusarForaDoExpediente(session.user.id, inicio, fim, data.foraDoHorario)
      if (recusa) return recusa
    }

    const newLabel = dateLabelBR(inicio)
    const ordem = await ordemNoDia(session.user.id, { id, ...before })
    let oldLabel = dateLabelBR(before.startTime)
    const mudouDia = oldLabel !== newLabel
    // Ficha só dele: passa inteira para o dia novo, e daqui em diante é edição no lugar
    if (mudouDia && before.clientId === data.clientId && (await mudarFichaDeDia(session.user.id, { id, ...before }, newLabel))) oldLabel = newLabel
    const sync = {
      userId: session.user.id,
      oldClientId: before.clientId,
      newClientId: data.clientId,
      oldLabel,
      newLabel,
      serviceId: data.serviceId ?? null,
      ordem,
    }

    // Perguntas: substitui a entrada deste atendimento na ficha do dia (ou acrescenta, se não havia)
    if (data.perguntas !== undefined) {
      await syncFichaEntry("clientQuestions", { ...sync, oldText: null, newText: data.perguntas?.trim() ?? "" })
    }

    // Motivo: mesma regra, em "Assuntos abordados" (topicsAddressed). Só mexe na ficha se o
    // motivo, o dia ou a cliente mudaram, ou se o motivo ainda não estava na ficha — assim
    // não desfaz o que foi ajustado à mão na ficha.
    if (data.motivo !== undefined) {
      const oldText = before.motivo?.trim() ?? ""
      const newText = data.motivo?.trim() ?? ""
      const changed = oldText !== newText || oldLabel !== newLabel || before.clientId !== data.clientId
      const missing = newText !== "" && !(await hasFichaEntry("topicsAddressed", session.user.id, before.clientId, oldLabel))
      if (changed || missing) {
        await syncFichaEntry("topicsAddressed", { ...sync, oldText, newText })
      }
    }

    await prisma.appointment.updateMany({
      where: { id, userId: session.user.id },
      data: {
        clientId: data.clientId,
        serviceId: data.serviceId ?? null,
        ...(data.extraServiceIds !== undefined ? { extraServiceIds: data.extraServiceIds } : {}),
        title: data.title,
        startTime: inicio,
        endTime: fim,
        ...(mudouHorario ? { foraDoHorario: data.foraDoHorario ?? false } : {}),
        notes: data.notes ?? null,
        motivo: data.motivo ?? null,
        meetingLink: data.meetingLink ?? null,
        amountPaid: data.amountPaid ?? null,
        ...(data.deliveryFormat !== undefined ? { deliveryFormat: data.deliveryFormat || null } : {}),
      },
    })

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("[agendamentos PUT]", err)
    const msg = err instanceof Error ? err.message : "Erro interno"
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const { id } = await params

  await prisma.appointment.deleteMany({ where: { id, userId: session.user.id } })

  return NextResponse.json({ ok: true })
}
