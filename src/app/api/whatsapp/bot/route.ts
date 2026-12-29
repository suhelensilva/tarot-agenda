import { NextRequest, NextResponse, after } from "next/server"
import { processar, receber, type EvoEvento } from "@/lib/bot"
import { escutar } from "@/lib/escuta"

export const maxDuration = 300

/** Avisos de mensagem da Evolution: o bot de atendimento responde, o da escuta só anota (um não depende do outro). */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? ""
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }
  const ev = (await req.json().catch(() => null)) as EvoEvento | null
  if (ev) after(() => escutar(ev).catch((e) => console.error("[escuta]", e)))
  const r = ev ? await receber(ev) : null
  if (r) after(() => processar(r.chatId, r.em))
  return NextResponse.json({ ok: true })
}
