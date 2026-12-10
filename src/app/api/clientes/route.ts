import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getPlanLimits } from "@/lib/plan"
import { z } from "zod"
import { matchesClient } from "@/lib/name-search"
import { applyClientTag, tagListError, TAG_MEMBERSHIP_INCLUDE, withTag } from "@/lib/client-tag"
import { intlPhone } from "@/lib/wa-queue"

const schema = z.object({
  name: z.string().min(1),
  phone: z.string().optional().or(z.literal("")),
  email: z.string().email().optional().or(z.literal("")),
  birthDate: z.string().optional().or(z.literal("")),
  notes: z.string().optional(),
  person2Name: z.string().optional().or(z.literal("")),
  person2BirthDate: z.string().optional().or(z.literal("")),
  tag: z.string().optional().or(z.literal("")),
})

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const q = searchParams.get("q") ?? ""

  const clients = await prisma.client.findMany({
    where: { userId: session.user.id },
    include: {
      _count: { select: { appointments: true } },
      ...TAG_MEMBERSHIP_INCLUDE,
    },
    orderBy: { name: "asc" },
  })

  // Filtro aqui (e não no banco) para ignorar acento: "jessica" acha "Jéssica".
  const found = q ? clients.filter((c) => matchesClient(c, q)) : clients
  return NextResponse.json(found.map(withTag))
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })

  try {
    const limits = getPlanLimits(session.user.plan)
    if (limits.clients !== -1) {
      const count = await prisma.client.count({ where: { userId: session.user.id } })
      if (count >= limits.clients) {
        return NextResponse.json(
          { error: `Limite de ${limits.clients} clientes atingido. Faça upgrade do plano para adicionar mais.`, code: "PLAN_LIMIT" },
          { status: 403 }
        )
      }
    }

    const body = await req.json()
    const data = schema.parse(body)

    const tagErr = await tagListError(session.user.id, data.tag)
    if (tagErr) return NextResponse.json({ error: tagErr }, { status: 400 })

    const client = await prisma.client.create({
      data: {
        userId: session.user.id,
        name: data.name,
        // Normaliza pro formato internacional (BR ganha 55 sozinho); a dona não precisa digitar o +55
        phone: intlPhone(data.phone || ""),
        email: data.email || null,
        birthDate: data.birthDate ? new Date(data.birthDate) : null,
        notes: data.notes || null,
        person2Name: data.person2Name || null,
        person2BirthDate: data.person2BirthDate ? new Date(data.person2BirthDate) : null,
      },
    })
    // Etiqueta = lista do Kanban (vínculo no banco, única fonte)
    const tag = await applyClientTag(session.user.id, client.id, data.tag)

    return NextResponse.json({ ...client, tag }, { status: 201 })
  } catch (err) {
    console.error("[clientes POST]", err)
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
  }
}
