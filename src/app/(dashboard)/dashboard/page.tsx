import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { formatCurrency } from "@/lib/utils"
import { summarizeDay } from "@/lib/worked-hours"
import { formatHours } from "@/lib/comparativo"
import { CalendarDays, Users, TrendingUp, Clock } from "lucide-react"
import { BirthdaySummary } from "@/components/birthday-summary"
import { LoyaltySummary } from "@/components/loyalty-summary"
import { cardPosition, DEFAULT_LOYALTY_MESSAGE_4 } from "@/lib/loyalty"

// Datas de nascimento são salvas como UTC midnight (ex: "1988-06-09T00:00:00Z").
// Usar timeZone:"UTC" preserva o dia original; nunca converter para SP, senão
// meia-noite UTC vira 21h do dia anterior em São Paulo.
function getMMDD(date: Date | string): string {
  const d = new Date(date)
  const s = d.toLocaleDateString("en-CA", { timeZone: "UTC" }) // "YYYY-MM-DD"
  const parts = s.split("-")
  return `${parts[1]}-${parts[2]}` // "MM-DD"
}
export default async function DashboardPage() {
  const session = await auth()
  const userId = session!.user.id
  const now = new Date()

  // Fuso horário de Brasília (UTC-3). O Vercel roda em UTC, então precisamos
  // calcular as bordas do "hoje" com base no horário local do Brasil.
  const TZ = "America/Sao_Paulo"
  const todayStr = now.toLocaleDateString("en-CA", { timeZone: TZ }) // "YYYY-MM-DD"
  const [ty, tm, td] = todayStr.split("-").map(Number)
  // Meia-noite em SP = 03:00 UTC (UTC-3); fim do dia SP = 02:59:59 UTC do dia seguinte
  const todayStart = new Date(Date.UTC(ty, tm - 1, td,      3,  0,  0,   0))
  const todayEnd   = new Date(Date.UTC(ty, tm - 1, td + 1,  2, 59, 59, 999))

  // Mês corrente no fuso de SP
  const monthStr = now.toLocaleDateString("en-CA", { timeZone: TZ }).slice(0, 7) // "YYYY-MM"
  const [my, mm] = monthStr.split("-").map(Number)
  const monthStart = new Date(Date.UTC(my, mm - 1, 1,  3,  0,  0,   0))
  const monthEnd   = new Date(Date.UTC(my, mm,     1,  2, 59, 59, 999)) // 1º do próximo mês 02:59 UTC

  const [totalClients, appointmentsThisMonth, allToday, revenue, revenueToday, clientsWithBirthday, loyaltyRows, loyaltySettings] = await Promise.all([
    prisma.client.count({ where: { userId } }),
    prisma.appointment.count({ where: { userId, startTime: { gte: monthStart, lte: monthEnd } } }),
    // Todos os agendamentos de hoje (qualquer status), ordenados por horário
    prisma.appointment.findMany({
      where: { userId, startTime: { gte: todayStart, lte: todayEnd } },
      include: { client: true, service: true },
      orderBy: { startTime: "asc" },
    }),
    prisma.appointment.aggregate({
      // Faturamento pelo dia em que foi marcado como pago
      where: { userId, paidAt: { gte: monthStart, lte: monthEnd }, paymentStatus: "Pago" },
      _sum: { amountPaid: true },
    }),
    // Faturamento de hoje
    prisma.appointment.aggregate({
      where: { userId, paidAt: { gte: todayStart, lte: todayEnd }, paymentStatus: "Pago" },
      _sum: { amountPaid: true },
    }),
    prisma.client.findMany({
      where: { userId, birthDate: { not: null } },
      select: { id: true, name: true, birthDate: true },
    }),
    // Cartão fidelidade: todas as clientes (para a busca), marcando as que têm atendimento no mês
    prisma.client.findMany({
      where: { userId },
      select: {
        id: true, name: true, loyaltyOffset: true,
        _count: { select: { loyaltyStamps: true } },
        appointments: {
          where: { startTime: { gte: monthStart, lte: monthEnd }, status: { in: ["SCHEDULED", "CONFIRMED", "COMPLETED"] } },
          select: { id: true },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.loyaltySettings.findUnique({ where: { userId }, select: { message4: true } }),
  ])

  // Jornada de hoje: do 1º ao último atendimento, contando as pausas (mesma regra da agenda: src/lib/worked-hours.ts)
  const workToday = summarizeDay(allToday, now.getTime())
  const hm = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ })
  const hrs = (ms: number) => formatHours(ms / 3600_000)
  const workLabel = !workToday ? null
    : workToday.phase === "planned" ? `${hrs(workToday.dayMs)} de jornada prevista`
    : workToday.phase === "running" ? `${hrs(workToday.daySoFarMs)} de trabalho até agora`
    : `${hrs(workToday.dayMs)} de trabalho`
  const workTitle = workToday
    ? `Jornada das ${hm(workToday.first)} às ${hm(workToday.last)}, contando as pausas` +
      (workToday.phase === "running" ? `. O dia todo: ${hrs(workToday.dayMs)}` : "") +
      (workToday.rests.length > 0
        ? ". Sem o descanso das " + workToday.rests.map((r) => `${hm(r.start)} às ${hm(r.end)} (${hrs(r.end - r.start)})`).join(" e das ") + `: ${hrs(workToday.netMs)}`
        : "") +
      "."
    : undefined

  const totalToday    = allToday.filter((a) => a.status === "COMPLETED").length
  const upcomingToday = allToday.filter((a) => a.status === "SCHEDULED" || a.status === "CONFIRMED")

  // nowBR representa o instante atual no fuso do Brasil (UTC-3) usando getUTC*
  const nowBR = new Date(Date.now() - 3 * 60 * 60 * 1000)

  const todayMMDD = getMMDD(nowBR)
  const weekDays = Array.from({ length: 7 }, (_, i) => getMMDD(new Date(nowBR.getTime() + i * 24 * 60 * 60 * 1000)))
  const currentMM = todayMMDD.slice(0, 2)

  const birthdaysWeek = clientsWithBirthday.filter((c) => weekDays.includes(getMMDD(c.birthDate!))).length
  const birthdayNames = clientsWithBirthday
    .filter((c) => getMMDD(c.birthDate!).startsWith(currentMM + "-"))
    .sort((a, b) => getMMDD(a.birthDate!).localeCompare(getMMDD(b.birthDate!)))
    .map((c) => {
      const [mmPart, dd] = getMMDD(c.birthDate!).split("-")
      return { id: c.id, name: c.name, date: `${dd}/${mmPart}`, thisWeek: weekDays.includes(`${mmPart}-${dd}`) }
    })

  const loyaltyClients = loyaltyRows.map((c) => ({
    id: c.id,
    name: c.name,
    position: cardPosition(c.loyaltyOffset + c._count.loyaltyStamps),
    thisMonth: c.appointments.length > 0,
  }))
  // O desconto vem do mesmo texto que vai para a cliente no 4º carimbo
  const loyaltyPercent = (loyaltySettings?.message4?.trim() || DEFAULT_LOYALTY_MESSAGE_4).match(/\d+\s*%/)?.[0]
  const loyaltyDiscount = loyaltyPercent ? `${loyaltyPercent} de desconto` : "Desconto"

  const stats = [
    { label: "Clientes",              value: totalClients,                                   icon: Users,        color: "text-blue-500",   bg: "bg-blue-50   dark:bg-blue-500/10",   glow: "rgba(59,130,246,0.5)"   },
    { label: "Atendimentos este mês", value: appointmentsThisMonth,                          icon: CalendarDays, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-500/10", glow: "rgba(170,85,249,0.55)"  },
    { label: "Faturamento do mês",    value: formatCurrency(revenue._sum.amountPaid ?? 0),   icon: TrendingUp,   color: "text-green-500",  bg: "bg-green-50  dark:bg-green-500/10",  glow: "rgba(34,197,94,0.5)"    },
    { label: "Realizados hoje",        value: totalToday,                                     icon: Clock,        color: "text-orange-500", bg: "bg-orange-50 dark:bg-orange-500/10", glow: "rgba(249,115,22,0.5)"   },
  ]

  return (
    <div className="p-4 md:p-8">
      <div className="mb-5 md:mb-8">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          Olá, <span className="dark:text-[#aa55f9]">{session?.user.name?.split(" ")[0]}</span> 👋
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Aqui está o resumo de hoje</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        {stats.map((stat) => (
          <div key={stat.label} className="relative bg-white dark:bg-[#13131f] rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] p-4 xl:p-6 dark:hover:border-[rgba(170,85,249,0.3)] transition-all overflow-hidden group">
            {/* Glow neon embaixo — só no dark */}
            <div
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3/4 h-px opacity-0 dark:opacity-100 transition-all duration-300 group-hover:opacity-100 group-hover:h-0.5"
              style={{ background: stat.glow, boxShadow: `0 0 12px 3px ${stat.glow}` }}
            />
            <div
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2/3 h-8 opacity-0 dark:opacity-100 pointer-events-none"
              style={{ background: `radial-gradient(ellipse at bottom, ${stat.glow} 0%, transparent 80%)` }}
            />
            <div className={`${stat.bg} ${stat.color} w-8 h-8 md:w-10 md:h-10 rounded-lg flex items-center justify-center mb-2 md:mb-4 relative z-10`}>
              <stat.icon size={18} />
            </div>
            <p className="text-lg md:text-xl xl:text-2xl font-bold text-gray-900 dark:text-white relative z-10 truncate">{stat.value}</p>
            <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-0.5 md:mt-1 relative z-10 leading-tight">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-6">

        {/* Agenda do dia */}
        <div className="self-start 2xl:col-span-2 relative bg-white dark:bg-[#13131f] rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] p-6 overflow-hidden">
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/2 h-20 opacity-0 dark:opacity-100 pointer-events-none"
            style={{ background: "radial-gradient(ellipse at bottom, rgba(170,85,249,0.18) 0%, transparent 70%)" }} />
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white whitespace-nowrap">Agenda de hoje</h2>
              {upcomingToday.length > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-[rgba(170,85,249,0.15)] dark:text-[#aa55f9]">
                  {upcomingToday.length} {upcomingToday.length === 1 ? "falta" : "faltam"}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {workLabel && (
                <span title={workTitle} className="flex items-center gap-1 text-sm font-semibold text-purple-600 dark:text-[#aa55f9] whitespace-nowrap">
                  <Clock size={14} />
                  {workLabel}
                </span>
              )}
              {(revenueToday._sum.amountPaid ?? 0) > 0 && (
                <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                  {formatCurrency(revenueToday._sum.amountPaid ?? 0)} hoje
                </span>
              )}
            </div>
          </div>
          {allToday.length === 0 ? (
            <p className="text-gray-400 dark:text-gray-500 text-sm">Nenhum atendimento agendado para hoje</p>
          ) : (
            <div className="space-y-2">
              {allToday.map((apt) => (
                <div key={apt.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-[rgba(170,85,249,0.06)] dark:border dark:border-[rgba(170,85,249,0.1)]">
                  <div className="text-sm font-mono text-purple-600 dark:text-[#aa55f9] font-bold w-11 shrink-0">
                    {new Date(apt.startTime).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white text-sm truncate">{apt.client.name}</p>
                    {apt.service && <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{apt.service.name}</p>}
                  </div>
                  {apt.amountPaid != null && apt.amountPaid > 0 && (
                    <span className="text-xs font-medium text-green-600 dark:text-green-400 shrink-0">
                      {formatCurrency(apt.amountPaid)}
                    </span>
                  )}
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                    apt.status === "COMPLETED"
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400"
                      : apt.status === "CONFIRMED"
                      ? "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400"
                      : "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/15 dark:text-yellow-400"
                  }`}>
                    {apt.status === "COMPLETED" ? "Realizado" : apt.status === "CONFIRMED" ? "Confirmado" : "Agendado"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Coluna da direita: abrir os aniversariantes empurra o cartão para baixo.
            No celular os aniversariantes vêm antes da agenda e o cartão depois. */}
        <div className="contents xl:flex xl:flex-col xl:gap-6">
          <div className="order-first xl:order-none">
            <BirthdaySummary week={birthdaysWeek} names={birthdayNames} />
          </div>
          <LoyaltySummary clients={loyaltyClients} discount={loyaltyDiscount} />
        </div>

      </div>
    </div>
  )
}
