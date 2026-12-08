import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { jornadaDoDia, hojeBR } from "@/lib/jornada"

// Resumo do dia para o pop-up "Jornada concluída"
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const data = req.nextUrl.searchParams.get("data")
  const dia = data && /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : hojeBR()
  return NextResponse.json(await jornadaDoDia(session.user.id, dia))
}
