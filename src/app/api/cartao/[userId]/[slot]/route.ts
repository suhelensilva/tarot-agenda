import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

/**
 * Imagem do cartão fidelidade com N carimbos, a que ela sobe em Perfil > Cartão Fidelidade.
 * Pública de propósito: a Evolution precisa baixar a imagem para mandar no WhatsApp.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ userId: string; slot: string }> }) {
  const { userId, slot } = await params
  const n = Number(slot.replace(/\D/g, ""))
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { loyaltyCards: true } })
  const cards = (Array.isArray(user?.loyaltyCards) ? user.loyaltyCards : []) as { slot?: number; imageUrl?: string }[]
  const card = cards.find((c) => Number(c.slot) === n)
  const m = card?.imageUrl?.match(/^data:(image\/[a-z+]+);base64,(.+)$/)
  if (!m) return NextResponse.json({ error: "Cartão não encontrado" }, { status: 404 })

  return new NextResponse(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": "public, max-age=300" },
  })
}
