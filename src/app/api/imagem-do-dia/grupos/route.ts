import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { fetchGroups, isConfigured } from "@/lib/evolution"

/** Lista os grupos do WhatsApp conectado, para escolher onde vai a imagem do dia. */
export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  if (!isConfigured()) return NextResponse.json({ error: "Evolution não configurada no servidor" }, { status: 500 })
  const cfg = await prisma.whatsappConfig.findUnique({ where: { userId: session.user.id } })
  if (!cfg?.connected) return NextResponse.json({ error: "WhatsApp não conectado" }, { status: 400 })
  try {
    return NextResponse.json({ groups: await fetchGroups(cfg.instanceId) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro ao buscar grupos" }, { status: 502 })
  }
}
