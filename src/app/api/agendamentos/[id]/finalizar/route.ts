import { after, NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { brDay, cardPosition, FORMATO_PDF, loyaltyCaption, loyaltyImageUrl, LOYALTY_TOTAL } from "@/lib/loyalty"
import { intlPhone } from "@/lib/wa-queue"

/**
 * "Finalizar atendimento": marca como Realizado, dá o carimbo do dia (1 por dia)
 * e, se for a vez dela, põe o cartão fidelidade na fila do WhatsApp.
 * Entrega em PDF só marca como Realizado: é um produto, não uma leitura.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  const userId = session.user.id
  const { id } = await params

  const appt = await prisma.appointment.findFirst({
    where: { id, userId },
    select: { id: true, startTime: true, clientId: true, deliveryFormat: true },
  })
  if (!appt) return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })

  await prisma.appointment.update({ where: { id }, data: { status: "COMPLETED" } })

  if (appt.deliveryFormat === FORMATO_PDF) return NextResponse.json({ ok: true, stamp: null, pdf: true })
  if (!appt.clientId) return NextResponse.json({ ok: true, stamp: null })

  const client = await prisma.client.findFirst({
    where: { id: appt.clientId, userId },
    select: { id: true, name: true, phone: true, loyaltyOffset: true, loyaltyPaused: true },
  })
  if (!client) return NextResponse.json({ ok: true, stamp: null })

  // 1 carimbo por dia de atendimento (dia no relógio de Brasília)
  const day = brDay(new Date(appt.startTime))
  let created = false
  try {
    await prisma.loyaltyStamp.create({ data: { userId, clientId: client.id, day, appointmentId: appt.id } })
    created = true
  } catch {
    created = false // já tinha carimbo nesse dia
  }

  const stamps = await prisma.loyaltyStamp.count({ where: { clientId: client.id } })
  const total = client.loyaltyOffset + stamps
  const position = cardPosition(total)

  let queued = false
  let reason: string | null = null
  if (!created) reason = "ja-tinha-carimbo-hoje"
  else if (client.loyaltyPaused) reason = "envio-pausado"
  else if (!client.phone?.replace(/\D/g, "")) reason = "sem-telefone"
  else {
    const settings = await prisma.loyaltySettings.findUnique({ where: { userId } })
    const allowed = settings?.enabled || settings?.testClientIds.includes(client.id)
    if (!allowed) reason = "modo-teste"
    else {
      await prisma.waQueue.create({
        data: {
          userId,
          clientId: client.id,
          phone: intlPhone(client.phone),
          kind: "cartao",
          caption: loyaltyCaption(settings ?? {}, client.name, position),
          mediaUrl: loyaltyImageUrl(req.nextUrl.origin, userId, position),
          notBefore: new Date(), // sai na hora: entre um atendimento e outro já passa bastante tempo
        },
      })
      queued = true
      // Processa a fila logo depois de responder, sem esperar o cron da VPS (que roda a cada minuto)
      const secret = process.env.CRON_SECRET
      if (secret) {
        after(() =>
          fetch(`${req.nextUrl.origin}/api/whatsapp/fila`, { method: "POST", headers: { authorization: `Bearer ${secret}` } }).catch(() => null),
        )
      }

      // Link de presente (mimo): só no PRIMEIRO atendimento da cliente, uma única vez na vida.
      // PDF comprado antes não conta: a primeira leitura dela ainda ganha o presente.
      // O link certo vem da etiqueta (lista do CRM) dela que tiver giftLinkUrl configurado.
      const jaTeveAtendimento =
        (await prisma.appointment.count({
          where: {
            userId, clientId: client.id, status: "COMPLETED", id: { not: appt.id },
            // o null precisa estar aqui: "diferente de PDF" sozinho deixaria de fora quem não tem formato
            OR: [{ deliveryFormat: null }, { deliveryFormat: { not: FORMATO_PDF } }],
          },
        })) > 0
      const jaMandouPresente =
        (await prisma.waQueue.count({ where: { userId, clientId: client.id, kind: "presente" } })) > 0
      if (!jaTeveAtendimento && !jaMandouPresente) {
        const etiqueta = await prisma.crmListMember.findFirst({
          where: { clientId: client.id, list: { userId, giftLinkUrl: { not: null } } },
          select: { list: { select: { giftLinkUrl: true } } },
        })
        const giftUrl = etiqueta?.list?.giftLinkUrl
        if (giftUrl) {
          await prisma.waQueue.create({
            data: {
              userId,
              clientId: client.id,
              phone: intlPhone(client.phone),
              kind: "presente",
              caption: giftUrl,
              notBefore: new Date(), // sai junto com o cartão: a fila manda os dois na mesma chamada
            },
          })
        }
      }
    }
  }

  return NextResponse.json({ ok: true, stamp: { position, total, of: LOYALTY_TOTAL, created, queued, reason } })
}
