import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { seal, unseal } from "@/lib/secret-box"
import { listAdAccounts, MetaError, type AdAccount } from "@/lib/meta-ads"

// Ligação com os anúncios da Meta (só leitura) para o Planejamento de vendas.
// O token nunca volta para a tela: só a lista de contas que ele enxerga.

type State = {
  connected: boolean
  needsTable?: boolean
  adAccountIds?: string[]
  accounts?: AdAccount[]
  error?: string
}

/** Tabela ainda não criada no Supabase (falta rodar o SQL). */
function isMissingTable(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2021"
}

const metaMessage = (e: unknown) => (e instanceof MetaError ? e.message : "Não foi possível ler o token salvo. Cole de novo.")

async function currentState(userId: string): Promise<State> {
  let conn
  try {
    conn = await prisma.metaAdsConnection.findUnique({ where: { userId } })
  } catch (e) {
    if (isMissingTable(e)) return { connected: false, needsTable: true }
    throw e
  }
  if (!conn) return { connected: false }
  try {
    const accounts = await listAdAccounts(unseal(conn.accessToken))
    return { connected: true, adAccountIds: conn.adAccountIds, accounts }
  } catch (e) {
    return { connected: true, adAccountIds: conn.adAccountIds, accounts: [], error: metaMessage(e) }
  }
}

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  return NextResponse.json(await currentState(session.user.id))
}

const body = z.object({
  accessToken: z.string().trim().min(20).max(2000).optional(),
  adAccountIds: z.array(z.string().regex(/^\d{3,30}$/)).max(50).optional(),
})

export async function PUT(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id

  const parsed = body.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return NextResponse.json({ error: "Confira o token e as contas." }, { status: 400 })
  const { accessToken, adAccountIds } = parsed.data

  try {
    if (accessToken) {
      // Token novo: confere com a Meta antes de guardar
      let accounts: AdAccount[]
      try {
        accounts = await listAdAccounts(accessToken)
      } catch (e) {
        return NextResponse.json({ error: metaMessage(e) }, { status: 400 })
      }
      const visible = new Set(accounts.map((a) => a.id))
      const ids = adAccountIds?.filter((id) => visible.has(id)) ?? accounts.filter((a) => a.status === 1).map((a) => a.id)
      const sealed = seal(accessToken)
      await prisma.metaAdsConnection.upsert({
        where: { userId },
        create: { userId, accessToken: sealed, adAccountIds: ids },
        update: { accessToken: sealed, adAccountIds: ids },
      })
    } else if (adAccountIds) {
      const updated = await prisma.metaAdsConnection.updateMany({ where: { userId }, data: { adAccountIds } })
      if (updated.count === 0) return NextResponse.json({ error: "Cole o token da Meta primeiro." }, { status: 400 })
    } else {
      return NextResponse.json({ error: "Nada para salvar." }, { status: 400 })
    }
  } catch (e) {
    if (isMissingTable(e)) return NextResponse.json({ connected: false, needsTable: true, error: "Falta criar a tabela no Supabase." }, { status: 409 })
    console.error("[meta-ads PUT]", e)
    return NextResponse.json({ error: "Não foi possível salvar." }, { status: 500 })
  }

  return NextResponse.json(await currentState(userId))
}

export async function DELETE() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  try {
    await prisma.metaAdsConnection.deleteMany({ where: { userId: session.user.id } })
  } catch (e) {
    if (!isMissingTable(e)) throw e
  }
  return NextResponse.json({ connected: false })
}
