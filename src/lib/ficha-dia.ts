import { prisma } from "@/lib/prisma"
import { diasDaFicha, splitEntries, entryText } from "@/lib/ficha-questions"

// Regra da Suhelen: uma ficha interna por cliente POR DIA. Todos os atendimentos do dia ficam
// na ficha daquele dia, e dia diferente nunca entra na mesma ficha.
// (Fichas antigas, de antes de 29/12/2026, podem ter vários dias: ficam como estão.)

export type CampoFicha = "clientQuestions" | "topicsAddressed"
type Pessoa = { name: string; birthDate: string; relation: string; notes?: string }
type Db = Pick<typeof prisma, "ficha">

/** Fichas internas da cliente, da mais antiga para a mais nova. */
export function fichasInternas(db: Db, userId: string, clientId: string) {
  return db.ficha.findMany({ where: { userId, clientId, type: "INTERNAL" }, orderBy: { createdAt: "asc" } })
}
type Ficha = Awaited<ReturnType<typeof fichasInternas>>[number]

type Textos = Pick<Ficha, CampoFicha>

export function ehSoDoDia(f: Textos, label: string) {
  const dias = diasDaFicha(f)
  return dias.length === 1 && dias[0] === label
}

/** Ficha que nasceu vazia (cliente cadastrada sem motivo nem perguntas): pode virar a ficha do dia. */
function emBranco(f: Ficha) {
  const vazio = (v: unknown) => !Array.isArray(v) || v.length === 0
  return ![f.clientQuestions, f.topicsAddressed, f.energeticObservations, f.therapeuticSuggestions, f.returnSchedule, f.mainSubject, f.context]
    .some((t) => t?.trim()) && vazio(f.sessionCards) && vazio(f.links)
}

/** Todas as entradas daquele dia, na ordem dos atendimentos, mesmo que estejam em fichas diferentes. */
export function entradasDoDia<F extends Textos>(fichas: F[], campo: CampoFicha, label: string) {
  return fichas.flatMap((ficha) =>
    splitEntries(ficha[campo]).flatMap((e, i) => (e.startsWith(`[${label}]`) ? [{ ficha, i, texto: entryText(e) }] : [])),
  )
}

const semAcento = (t: string | undefined) => (t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase()

/** Guarda motivo e/ou perguntas na ficha do dia. Se o dia ainda não tem ficha, abre uma. */
export async function guardarNaFichaDoDia(
  db: Db,
  o: {
    userId: string
    clientId: string
    label: string
    serviceId: string | null
    motivo?: string | null
    perguntas?: string | null
    pessoas?: Pessoa[]
    ordem?: number // qual atendimento do dia, se o dia tiver mais de uma ficha
  },
) {
  const fichas = await fichasInternas(db, o.userId, o.clientId)
  const doDia = fichas.filter((f) => ehSoDoDia(f, o.label))
  const temTexto = Boolean(o.motivo || o.perguntas)
  const ultima = fichas.at(-1)
  // Sem motivo nem perguntas não abre ficha: só acrescenta as pessoas em quem já existe
  const alvo = doDia[Math.min(o.ordem ?? doDia.length - 1, doDia.length - 1)] ?? fichas.find(emBranco) ?? (temTexto ? undefined : ultima)

  // Pessoas envolvidas acompanham a cliente de uma ficha para a outra (sem repetir nome)
  const base = alvo && Array.isArray(alvo.involvedPeople) && alvo.involvedPeople.length ? alvo : ultima
  const pessoas = [...(Array.isArray(base?.involvedPeople) ? (base.involvedPeople as Pessoa[]) : [])]
  for (const p of o.pessoas ?? []) {
    if (!pessoas.some((x) => semAcento(x.name) === semAcento(p.name))) pessoas.push(p)
  }

  const juntar = (atual: string | null | undefined, novo: string | null | undefined) =>
    novo ? [atual, `[${o.label}] ${novo}`].filter(Boolean).join("\n") : (atual ?? null)
  const data = {
    involvedPeople: pessoas,
    topicsAddressed: juntar(alvo?.topicsAddressed, o.motivo),
    clientQuestions: juntar(alvo?.clientQuestions, o.perguntas),
  }

  if (alvo) await db.ficha.update({ where: { id: alvo.id }, data })
  else await db.ficha.create({ data: { ...data, userId: o.userId, clientId: o.clientId, serviceId: o.serviceId, type: "INTERNAL" } })
}
