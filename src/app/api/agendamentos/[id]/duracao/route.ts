import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { MAX_DURATION_MIN } from "@/lib/appointment-duration"
import { recusarForaDoExpediente } from "@/lib/expediente"

// Muda só o fim do atendimento (a duração real), mantendo o início.
// Separado do PUT da edição para não mexer em ficha, perguntas e motivo.

const body = z.object({ endTime: z.string().min(10).max(40), foraDoHorario: z.boolean().optional() })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const parsed = body.safeParse(await req.json().catch(() => null))
  const end = parsed.success ? new Date(parsed.data.endTime) : null
  if (!end || isNaN(end.getTime())) return NextResponse.json({ error: "Horário de fim inválido." }, { status: 400 })

  const { id } = await params
  const apt = await prisma.appointment.findFirst({
    where: { id, userId: session.user.id },
    select: { startTime: true, endTime: true, foraDoHorario: true },
  })
  if (!apt) return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })

  const minutes = (end.getTime() - apt.startTime.getTime()) / 60_000
  if (minutes < 1) return NextResponse.json({ error: "O fim precisa ser depois do início." }, { status: 400 })
  if (minutes > MAX_DURATION_MIN) return NextResponse.json({ error: "A duração pode ser de no máximo 12 horas." }, { status: 400 })

  // Encurtar nunca pergunta; aumentar além do expediente precisa do aceite dela
  const consentiu = parsed.data?.foraDoHorario || end <= apt.endTime
  const recusa = await recusarForaDoExpediente(session.user.id, apt.startTime, end, consentiu)
  if (recusa) return recusa

  const updated = await prisma.appointment.update({
    where: { id },
    data: { endTime: end, foraDoHorario: consentiu || apt.foraDoHorario },
    select: { id: true, startTime: true, endTime: true },
  })
  return NextResponse.json(updated)
}
