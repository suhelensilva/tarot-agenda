import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { intlPhone } from "@/lib/wa-queue"

// Envios do WhatsApp que falharam (ex.: cartão fidelidade para número sem WhatsApp).
// GET lista os dos últimos 14 dias; POST { id, action: "retry" | "dismiss" }.

function motivo(error: string | null, status: string) {
  if (status === "sending") return "Não deu para confirmar se saiu. Confira no WhatsApp da cliente antes de tentar de novo."
  if (error?.includes('"exists":false')) return "Esse número não tem WhatsApp. Confira o telefone da cliente e tente de novo."
  return "O WhatsApp não aceitou o envio."
}

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const items = await prisma.waQueue.findMany({
    where: {
      userId: session.user.id,
      createdAt: { gte: new Date(Date.now() - 14 * 86400_000) },
      OR: [
        { status: "failed" },
        // ficou "enviando" e não confirmou (a função caiu no meio): pode ou não ter saído
        { status: "sending", notBefore: { lt: new Date(Date.now() - 10 * 60_000) } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 10,
  })
  const ids = [...new Set(items.map((i) => i.clientId).filter((x): x is string => !!x))]
  const clients = await prisma.client.findMany({ where: { id: { in: ids }, userId: session.user.id }, select: { id: true, name: true, phone: true } })
  const byId = new Map(clients.map((c) => [c.id, c]))

  return NextResponse.json(items.map((i) => {
    const c = i.clientId ? byId.get(i.clientId) : undefined
    return {
      id: i.id,
      kind: i.kind,
      clientId: i.clientId,
      clientName: c?.name ?? "Cliente",
      phone: c?.phone ?? i.phone,
      reason: motivo(i.error, i.status),
      createdAt: i.createdAt,
    }
  }))
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const { id, action } = (await req.json().catch(() => ({}))) as { id?: string; action?: string }
  if (!id || (action !== "retry" && action !== "dismiss")) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 })

  const item = await prisma.waQueue.findFirst({ where: { id, userId: session.user.id, status: { in: ["failed", "sending"] } } })
  if (!item) return NextResponse.json({ error: "Envio não encontrado" }, { status: 404 })

  if (action === "dismiss") {
    await prisma.waQueue.update({ where: { id }, data: { status: "dismissed" } })
    return NextResponse.json({ ok: true })
  }

  // Tenta de novo com o telefone atual da cliente (ela pode ter corrigido)
  let phone = item.phone
  if (item.clientId) {
    const c = await prisma.client.findFirst({ where: { id: item.clientId, userId: session.user.id }, select: { phone: true } })
    if (c?.phone?.replace(/\D/g, "")) phone = intlPhone(c.phone)
  }
  await prisma.waQueue.update({
    where: { id },
    data: { phone, status: "pending", attempts: 0, error: null, notBefore: new Date() },
  })
  return NextResponse.json({ ok: true })
}
