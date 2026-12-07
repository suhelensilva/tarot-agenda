"use client"

import { useState } from "react"
import { Cake } from "lucide-react"

export type BirthdayItem = { id: string; name: string; date: string; isToday: boolean }

export function BirthdaySummary({ week, month }: { week: BirthdayItem[]; month: BirthdayItem[] }) {
  const [open, setOpen] = useState<"week" | "month" | null>(null)
  const list = open === "week" ? week : open === "month" ? month : []
  const todayCount = week.filter((b) => b.isToday).length

  const chip = (key: "week" | "month", label: string, count: number) => (
    <button
      onClick={() => setOpen(open === key ? null : key)}
      disabled={count === 0}
      className={`flex-1 rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-50 ${
        open === key
          ? "border-purple-400 bg-purple-50 dark:border-[rgba(170,85,249,0.5)] dark:bg-[rgba(170,85,249,0.12)]"
          : "border-gray-200 dark:border-[rgba(170,85,249,0.15)] hover:border-purple-300 dark:hover:border-[rgba(170,85,249,0.35)]"
      }`}
    >
      <p className="text-xl font-bold text-gray-900 dark:text-white leading-none">{count}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{label}</p>
    </button>
  )

  return (
    <div className="bg-white dark:bg-[#13131f] rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] p-4 md:p-5">
      <div className="flex items-center gap-2 mb-3">
        <Cake size={18} className="text-pink-500" />
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Aniversariantes</h2>
        {todayCount > 0 && (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-400">
            {todayCount} hoje
          </span>
        )}
      </div>
      <div className="flex gap-2">
        {chip("week", "esta semana", week.length)}
        {chip("month", "este mês", month.length)}
      </div>
      {open && list.length > 0 && (
        <div className="mt-3 space-y-1">
          {list.map((b) => (
            <div key={b.id} className="flex items-center gap-2.5 py-1.5">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                b.isToday
                  ? "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-400"
                  : "bg-purple-100 text-purple-700 dark:bg-[rgba(170,85,249,0.15)] dark:text-[#aa55f9]"
              }`}>
                {b.name[0]?.toUpperCase()}
              </div>
              <p className="flex-1 min-w-0 text-sm text-gray-800 dark:text-gray-200 truncate">{b.name}</p>
              <span className={`text-xs shrink-0 ${b.isToday ? "font-semibold text-pink-500" : "text-gray-400 dark:text-gray-500"}`}>
                {b.isToday ? "hoje 🎂" : b.date}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
