import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { formatCurrency } from "@/lib/utils"
import { summarizeDay } from "@/lib/worked-hours"
import { formatHours } from "@/lib/comparativo"
import { CalendarDays, Users, TrendingUp, Clock, Cake } from "lucide-react"
import { BirthdaySendButton } from "@/components/birthday-send-button"

const DEFAULT_BIRTHDAY_MESSAGE = "Oi {primeiro_nome}, parabéns pelo seu novo ciclo!\nQue este ano seja repleto de luz e realizações.\nCom carinho, *{meu_nome}* <3"

// Datas de nascimento são salvas como UTC midnight (ex: "1988-06-09T00:00:00Z").
// Usar timeZone:"UTC" preserva o dia original; nunca converter para SP, senão
// meia-noite UTC vira 21h do dia anterior em São Paulo.
function getMMDD(date: Date | string): string {
  const d = new Date(date)
  const s = d.toLocaleDateString("en-CA", { timeZone: "UTC" }) // "YYYY-MM-DD"
  const parts = s.split("-")
  return `${parts[1]}-${parts[2]}` // "MM-DD"
}
function formatBirthday(birthDate: Date | string): string {
  const d = new Date(birthDate)
  // getUTC* preserva o dia original armazenado como UTC midnight
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`
}
function whatsappBirthdayLink(phone: string, name: string, isToday: boolean): string {
  const number = phone.replace(/\D/g, "")
  const firstName = name.split(" ")[0]
  const msg = isToday
    ? `Feliz aniversário, ${firstName}! 🎂🎉 Que este novo ciclo seja cheio de luz, saúde e realizações! ✨`
    : `Oi ${firstName}! Vi aqui que seu aniversário está chegando 🎂 Desejo um dia incrível! 🎉✨`
  return `https://wa.me/${number}?text=${encodeURIComponent(msg)}`
}
function calcAge(birthDate: Date | string): number {
  const bd    = new Date(birthDate)
  // nowBR: subtrai 3h do UTC para representar o horário do Brasil como se fosse UTC
  const nowBR = new Date(Date.now() - 3 * 60 * 60 * 1000)
  let age = nowBR.getUTCFullYear() - bd.getUTCFullYear()
  const m = nowBR.getUTCMonth() - bd.getUTCMonth()
  if (m < 0 || (m === 0 && nowBR.getUTCDate() < bd.getUTCDate())) age--
  return age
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

  const [totalClients, appointmentsThisMonth, allToday, revenue, revenueToday, clientsWithBirthday, autoSettings] = await Promise.all([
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
      select: { id: true, name: true, birthDate: true, phone: true },
    }),
    prisma.automationSettings.findUnique({ where: { userId }, select: { birthdayMessage: true } }),
  ])
  const birthdayTemplate = autoSettings?.birthdayMessage ?? DEFAULT_BIRTHDAY_MESSAGE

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
  const next7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(nowBR.getTime() + (i + 1) * 24 * 60 * 60 * 1000)
    return getMMDD(d)
  })
  const daysInMonth = new Date(Date.UTC(nowBR.getUTCFullYear(), nowBR.getUTCMonth() + 1, 0)).getUTCDate()
  const restOfMonth: string[] = []
  for (let day = nowBR.getUTCDate() + 8; day <= daysInMonth; day++) {
    restOfMonth.push(`${String(nowBR.getUTCMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`)
  }

  type BirthdayClient = { id: string; name: string; birthDate: Date | null; phone: string }
  const birthdaysToday = clientsWithBirthday.filter((c: BirthdayClient) => getMMDD(c.birthDate!) === todayMMDD)
  const birthdaysWeek  = clientsWithBirthday.filter((c: BirthdayClient) => next7.includes(getMMDD(c.birthDate!)))
  const birthdaysMonth = clientsWithBirthday.filter((c: BirthdayClient) => restOfMonth.includes(getMMDD(c.birthDate!)))
  const hasBirthdays   = birthdaysToday.length + birthdaysWeek.length + birthdaysMonth.length > 0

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
        <div className="2xl:col-span-2 relative bg-white dark:bg-[#13131f] rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] p-6 overflow-hidden">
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

        {/* Aniversariantes */}
        <div className="order-first xl:order-none relative bg-white dark:bg-[#13131f] rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] p-6 overflow-hidden">
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/2 h-20 opacity-0 dark:opacity-100 pointer-events-none"
            style={{ background: "radial-gradient(ellipse at bottom, rgba(236,72,153,0.18) 0%, transparent 70%)" }} />
          <div className="flex items-center gap-2 mb-4">
            <Cake size={18} className="text-pink-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Aniversariantes</h2>
          </div>

          {!hasBirthdays ? (
            <p className="text-gray-400 dark:text-gray-500 text-sm">Nenhum aniversário nos próximos dias</p>
          ) : (
            <div className="space-y-4">
              {birthdaysToday.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-pink-500 uppercase tracking-wide mb-2">🎂 Hoje</p>
                  <div className="space-y-2">
                    {birthdaysToday.map((c) => (
                      <div key={c.id} className="flex items-center gap-2.5 p-2.5 bg-pink-50 dark:bg-pink-500/10 border border-pink-100 dark:border-pink-500/20 rounded-lg">
                        <div className="w-8 h-8 rounded-full bg-pink-100 dark:bg-pink-500/20 flex items-center justify-center text-pink-700 dark:text-pink-400 font-bold text-xs shrink-0">
                          {c.name[0].toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{c.name}</p>
                          <p className="text-xs text-pink-500">{calcAge(c.birthDate!) + 1} anos hoje 🎉</p>
                        </div>
                        <BirthdaySendButton name={c.name} phone={c.phone} template={birthdayTemplate} senderName={session!.user.name ?? ""} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {birthdaysWeek.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-purple-500 dark:text-[#aa55f9] uppercase tracking-wide mb-2">📅 Esta semana</p>
                  <div className="space-y-1.5">
                    {birthdaysWeek.map((c) => (
                      <div key={c.id} className="flex items-center gap-2.5 py-1.5">
                        <div className="w-7 h-7 rounded-full bg-purple-100 dark:bg-[rgba(170,85,249,0.15)] flex items-center justify-center text-purple-700 dark:text-[#aa55f9] font-bold text-xs shrink-0">
                          {c.name[0].toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-800 dark:text-gray-200 truncate">{c.name}</p>
                        </div>
                        <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0">{formatBirthday(c.birthDate!)}</span>
                        <a href={whatsappBirthdayLink(c.phone, c.name, false)} target="_blank" rel="noopener noreferrer"
                          className="text-xs font-medium text-green-600 dark:text-green-400 hover:text-green-500 border border-green-200 dark:border-green-500/30 rounded-md px-2 py-1 shrink-0 transition-colors">
                          WhatsApp
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {birthdaysMonth.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-2">🗓️ Este mês</p>
                  <div className="space-y-1.5">
                    {birthdaysMonth.map((c) => (
                      <div key={c.id} className="flex items-center gap-2.5 py-1.5">
                        <div className="w-7 h-7 rounded-full bg-gray-100 dark:bg-[rgba(255,255,255,0.05)] flex items-center justify-center text-gray-500 dark:text-gray-400 font-bold text-xs shrink-0">
                          {c.name[0].toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-600 dark:text-gray-300 truncate">{c.name}</p>
                        </div>
                        <span className="text-xs text-gray-400 dark:text-gray-500 shrink-0">{formatBirthday(c.birthDate!)}</span>
                        <a href={whatsappBirthdayLink(c.phone, c.name, false)} target="_blank" rel="noopener noreferrer"
                          className="text-xs font-medium text-green-600 dark:text-green-400 hover:text-green-500 border border-green-200 dark:border-green-500/30 rounded-md px-2 py-1 shrink-0 transition-colors">
                          WhatsApp
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
