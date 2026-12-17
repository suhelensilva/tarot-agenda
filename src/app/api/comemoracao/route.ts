import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

const STEP = 100

/**
 * Comemoração a cada 100 clientes. Devolve o marco novo (uma vez só) e já marca como comemorado.
 * Na primeira vez só guarda o marco atual, sem comemorar o que já tinha passado.
 */
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ milestone: null }, { status: 401 })
  const userId = session.user.id

  const [count, user] = await Promise.all([
    prisma.client.count({ where: { userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { celebratedClients: true } }),
  ])
  const milestone = Math.floor(count / STEP) * STEP

  if (user?.celebratedClients == null) {
    await prisma.user.update({ where: { id: userId }, data: { celebratedClients: milestone } })
    return NextResponse.json({ milestone: null, count })
  }
  if (milestone >= STEP && milestone > user.celebratedClients) {
    // updateMany com condição: se duas abas abrirem juntas, só uma comemora
    const r = await prisma.user.updateMany({
      where: { id: userId, celebratedClients: user.celebratedClients },
      data: { celebratedClients: milestone },
    })
    if (r.count === 1) return NextResponse.json({ milestone, count })
  }
  return NextResponse.json({ milestone: null, count })
}
