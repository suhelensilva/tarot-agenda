import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { fazAniversario, mensagemAniversario } from "@/lib/aniversario"
import { brNow } from "@/lib/imagem-do-dia"
import { prisma } from "@/lib/prisma"
import { intlPhone } from "@/lib/wa-queue"

// Cartão de aniversário: não manda nada direto, só põe na fila do WhatsApp (wa_queue).
// A fila solta 1 por vez, de 9h às 20h, com 2 a 5 min entre uma cliente e outra.
const KIND = "aniversario"

// Endereço fixo: o cron da Vercel pode chamar pelo endereço interno, que o WhatsApp não consegue abrir
const SITE = "https://www.misticagenda.com.br"
const imagem = (nome: string) => `${SITE}/api/aniversario/imagem?leve=1&nome=${encodeURIComponent(nome)}`

/** Cron da Vercel (GET, todo dia às 13h de Brasília). */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET ?? ""
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const hoje = brNow().date
  const year = Number(hoje.slice(0, 4))
  const contas = await prisma.automationSettings.findMany({
    where: { birthdayEnabled: true },
    include: { user: { select: { id: true, name: true } } },
  })

  const processed: { userId: string; queued: number; skipped: number; errors: number }[] = []
  for (const conta of contas) {
    const userId = conta.userId
    const r = { userId, queued: 0, skipped: 0, errors: 0 }
    processed.push(r)

    const teste = conta.testMode
    // Modo teste sem número: não manda para ninguém (nunca cai na cliente por engano)
    if (teste && !conta.testPhone) continue

    const clientes = await prisma.client.findMany({
      where: { userId, birthDate: { not: null } },
      select: { id: true, name: true, phone: true, birthDate: true },
    })
    const telefones = new Set<string>()

    for (const c of clientes) {
      if (!c.birthDate || !fazAniversario(c.birthDate, hoje)) continue
      const phone = intlPhone(c.phone ?? "")
      if (!phone || telefones.has(phone)) { r.skipped++; continue }
      telefones.add(phone)

      const msg = {
        userId,
        kind: KIND,
        caption: mensagemAniversario(conta.birthdayMessage, c.name, conta.user.name),
        mediaUrl: imagem(c.name),
      }
      try {
        // No teste não registra: senão a cliente ficaria sem o cartão de verdade no ano
        if (teste) await prisma.waQueue.create({ data: { ...msg, phone: intlPhone(conta.testPhone!) } })
        else {
          // O registro é único por cliente e ano: se já existe, falha aqui e nada entra na fila
          await prisma.$transaction([
            prisma.birthdayLog.create({ data: { userId, clientId: c.id, year } }),
            prisma.waQueue.create({ data: { ...msg, clientId: c.id, phone } }),
          ])
        }
        r.queued++
      } catch (e) {
        if ((e as { code?: string }).code === "P2002") r.skipped++
        else { r.errors++; console.error("[aniversario]", String(e).slice(0, 200)) }
      }
    }
  }

  return NextResponse.json({ ok: true, date: hoje, processed })
}

/** Botão "Disparar teste agora": manda um cartão de exemplo só para o número de teste. */
export async function POST() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id

  const conta = await prisma.automationSettings.findUnique({ where: { userId }, include: { user: { select: { name: true } } } })
  if (!conta?.testPhone) return NextResponse.json({ error: "Salve o número de teste primeiro." }, { status: 400 })

  const nome = "Mariana Teste"
  await prisma.waQueue.create({
    data: {
      userId,
      kind: KIND,
      phone: intlPhone(conta.testPhone),
      caption: mensagemAniversario(conta.birthdayMessage, nome, conta.user.name),
      mediaUrl: imagem(nome),
    },
  })
  return NextResponse.json({ ok: true })
}
