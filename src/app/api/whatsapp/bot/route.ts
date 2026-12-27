import { NextRequest, NextResponse, after } from "next/server"
import { processar, receber, type EvoEvento } from "@/lib/bot"

export const maxDuration = 300

/** Avisos de mensagem da Evolution. Quem não está na lista de teste é ignorado sem deixar registro. */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? ""
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const ev = (await req.json().catch(() => null)) as EvoEvento | null
  const r = ev ? await receber(ev) : null
  if (r) after(() => processar(r.chatId, r.em))
  return NextResponse.json({ ok: true })
}
