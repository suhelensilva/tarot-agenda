import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { dateLabelBR, splitEntries, findEntry, findEntryNaOrdem, entryText } from "@/lib/ficha-questions"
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

// Perguntas (clientQuestions) e motivo (topicsAddressed) ficam na ficha interna da
// cliente, uma entrada por atendimento: "[dd/mm/aaaa] texto".
type EntryField = "clientQuestions" | "topicsAddressed"

const fieldData = (field: EntryField, value: string | null) =>
  field === "clientQuestions" ? { clientQuestions: value } : { topicsAddressed: value }

function internalFichas(userId: string, clientId: string) {
  return prisma.ficha.findMany({
    where: { clientId, userId, type: "INTERNAL" },
    orderBy: { createdAt: "desc" },
    select: { id: true, clientQuestions: true, topicsAddressed: true },
  })
}

async function hasFichaEntry(field: EntryField, userId: string, clientId: string, label: string) {
  const fichas = await internalFichas(userId, clientId)
  return fichas.some((f) => findEntry(splitEntries(f[field]), label) >= 0)
}

/** Entrada daquele dia; se houver mais de uma no mesmo dia, prefere a que tem o texto antigo. */
function pickEntry(entries: string[], label: string, oldText: string | null, ordem = 0) {
  if (oldText) {
    const exact = entries.findIndex((e) => e.startsWith(`[${label}]`) && entryText(e).trim() === oldText)
    if (exact >= 0) return exact
  }
  return findEntryNaOrdem(entries, label, ordem)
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

/**
 * Leva a mudança do agendamento para a ficha: troca a entrada do dia antigo pela do dia novo,
 * apaga se o texto ficou vazio, acrescenta na ficha mais recente se não havia entrada
 * (cria a ficha se a cliente não tiver nenhuma). Se a cliente do agendamento mudou,
 * a entrada sai da ficha da antiga e vai para a da nova.
 */
async function syncFichaEntry(
  field: EntryField,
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
  const sameClient = o.oldClientId === o.newClientId
  const entry = o.newText ? `[${o.newLabel}] ${o.newText}` : null
  const oldFichas = await internalFichas(o.userId, o.oldClientId)

  for (const f of oldFichas) {
    const entries = splitEntries(f[field])
    const i = pickEntry(entries, o.oldLabel, o.oldText, o.ordem)
    if (i < 0) continue
    if (entry && sameClient) entries[i] = entry
    else entries.splice(i, 1)
    await prisma.ficha.update({ where: { id: f.id }, data: fieldData(field, entries.join("\n") || null) })
    if (!entry || sameClient) return
    break
  }

  if (!entry) return
  const target = sameClient ? oldFichas[0] : (await internalFichas(o.userId, o.newClientId))[0]
  if (target) {
    const cur = target[field]
    await prisma.ficha.update({ where: { id: target.id }, data: fieldData(field, cur ? `${cur}\n${entry}` : entry) })
  } else {
    await prisma.ficha.create({
      data: { userId: o.userId, clientId: o.newClientId, serviceId: o.serviceId, type: "INTERNAL", ...fieldData(field, entry) },
    })
  }
}

/** Agendamento mudou de dia (arrastado): as perguntas e o motivo dele na ficha passam para a data nova. */
async function moveFichaDay(
  userId: string,
  apt: { id: string; clientId: string; serviceId: string | null; startTime: Date; motivo: string | null },
  newStart: Date,
) {
  const oldLabel = dateLabelBR(apt.startTime)
  const newLabel = dateLabelBR(newStart)
  if (oldLabel === newLabel) return
  const base = { userId, oldClientId: apt.clientId, newClientId: apt.clientId, oldLabel, newLabel, serviceId: apt.serviceId }

  const motivo = apt.motivo?.trim()
  if (motivo) await syncFichaEntry("topicsAddressed", { ...base, oldText: motivo, newText: motivo })

  // Com outro atendimento da mesma cliente no dia antigo não dá para saber de quem são as perguntas: ficam onde estão
  const perto = await prisma.appointment.findMany({
    where: {
      userId, clientId: apt.clientId, id: { not: apt.id }, status: { not: "CANCELLED" },
      startTime: { gte: new Date(apt.startTime.getTime() - 86_400_000), lte: new Date(apt.startTime.getTime() + 86_400_000) },
    },
    select: { startTime: true },
  })
  if (perto.some((a) => dateLabelBR(a.startTime) === oldLabel)) return
  for (const f of await internalFichas(userId, apt.clientId)) {
    const entries = splitEntries(f.clientQuestions)
    const i = findEntry(entries, oldLabel)
    if (i < 0) continue
    const text = entryText(entries[i]).trim()
    if (text) await syncFichaEntry("clientQuestions", { ...base, oldText: text, newText: text })
    return
  }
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
  const fichas = await prisma.ficha.findMany({
    where: { clientId: apt.clientId, userId: session.user.id, type: "INTERNAL" },
    orderBy: { createdAt: "desc" },
    select: { clientQuestions: true },
  })
  for (const f of fichas) {
    const entries = splitEntries(f.clientQuestions)
    const i = findEntryNaOrdem(entries, label, ordem)
    if (i >= 0) return NextResponse.json({ perguntas: entryText(entries[i]) })
  }
  return NextResponse.json({ perguntas: "" })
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

    const oldLabel = dateLabelBR(before.startTime)
    const newLabel = dateLabelBR(new Date(data.startTime))
    const sync = {
      userId: session.user.id,
      oldClientId: before.clientId,
      newClientId: data.clientId,
      oldLabel,
      newLabel,
      serviceId: data.serviceId ?? null,
    }

    // Perguntas: substitui a entrada daquele dia na ficha (ou acrescenta, se não havia)
    if (data.perguntas !== undefined) {
      await syncFichaEntry("clientQuestions", { ...sync, oldText: null, newText: data.perguntas?.trim() ?? "", ordem: await ordemNoDia(session.user.id, { id, ...before }) })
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
