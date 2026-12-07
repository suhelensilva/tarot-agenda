"use client"

import { useState } from "react"
import { Cake, ChevronDown } from "lucide-react"

type Birthday = { id: string; name: string; date: string; thisWeek: boolean }

export function BirthdaySummary({ week, names }: { week: number; names: Birthday[] }) {
  const [open, setOpen] = useState(false)

  const box = (count: number, label: string) => (
    <div className="flex-1 rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] px-3 py-2.5">
      <p className="text-xl font-bold text-gray-900 dark:text-white leading-none">{count}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{label}</p>
    </div>
  )

  return (
    <div className="bg-white dark:bg-[#13131f] rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] p-4 md:p-5">
      <div className="flex items-center gap-2 mb-3">
        <Cake size={18} className="text-pink-500" />
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Aniversariantes</h2>
      </div>
      <div className="flex gap-2">
        {box(week, "esta semana")}
        {box(names.length, "este mês")}
      </div>

      {names.length > 0 && (
        <>
          <button
            onClick={() => setOpen((v) => !v)}
            className="mt-3 w-full flex items-center justify-center gap-1 text-xs font-medium text-purple-600 dark:text-[#aa55f9] py-1"
          >
            {open ? "Esconder nomes" : "Ver nomes"}
            <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <div className="mt-1 space-y-1">
              {names.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 py-1">
                  <p className={`text-sm truncate ${b.thisWeek ? "font-semibold text-gray-900 dark:text-white" : "text-gray-600 dark:text-gray-300"}`}>{b.name}</p>
                  <span className={`text-xs shrink-0 ${b.thisWeek ? "text-purple-600 dark:text-[#aa55f9] font-semibold" : "text-gray-400 dark:text-gray-500"}`}>{b.date}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
