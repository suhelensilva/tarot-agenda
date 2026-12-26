"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ChevronDown, Search, Stamp, X } from "lucide-react"
import { matchesName, normName } from "@/lib/name-search"
import { LOYALTY_DISCOUNTS } from "@/lib/loyalty"

export type LoyaltyClient = { id: string; name: string; position: number; thisMonth: boolean }

const CONNECTORS = new Set(["da", "de", "do", "das", "dos", "e"])
const words = (name: string) => name.trim().split(/\s+/).filter((w) => !CONNECTORS.has(w.toLowerCase()))
const title = (w: string) => w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1).toLocaleLowerCase("pt-BR")

/** Só o primeiro nome; se houver outra igual na lista, soma sobrenomes até dar para diferenciar. */
function shortNames(clients: LoyaltyClient[]) {
  const all = clients.map((c) => ({ id: c.id, parts: words(c.name) }))
  const prefix = (parts: string[], n: number) => normName(parts.slice(0, n).join(" "))
  return new Map(all.map(({ id, parts }) => {
    let n = 1
    while (n < parts.length && all.some((o) => o.id !== id && prefix(o.parts, n) === prefix(parts, n))) n++
    return [id, parts.slice(0, n).map(title).join(" ")]
  }))
}

function Badge({ position }: { position: number }) {
  const off = position in LOYALTY_DISCOUNTS
  return (
    <span className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-base font-bold ${
      off
        ? "bg-green-600 text-white"
        : "bg-purple-100 text-purple-700 dark:bg-[rgba(170,85,249,0.15)] dark:text-[#c88bff]"
    }`}>
      {position}
    </span>
  )
}

export function LoyaltySummary({ clients }: { clients: LoyaltyClient[] }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const { groups, names, ones } = useMemo(() => {
    const month = clients.filter((c) => c.thisMonth && c.position > 0)
    const names = shortNames(month)
    const byPosition = new Map<number, LoyaltyClient[]>()
    for (const c of month) byPosition.set(c.position, [...(byPosition.get(c.position) ?? []), c])
    // Quem tem desconto vem primeiro; depois do cartão mais cheio ao mais vazio
    const groups = [...byPosition.entries()].sort(([a], [b]) =>
      Number(b in LOYALTY_DISCOUNTS) - Number(a in LOYALTY_DISCOUNTS) || b - a)
    return { groups, names, ones: byPosition.get(1)?.length ?? 0 }
  }, [clients])

  const searching = query.trim().length > 0
  const found = searching ? clients.filter((c) => matchesName(c.name, query)).slice(0, 8) : []
  // O cartão 1 é quase todo mundo que veio uma vez só: fica fechado para não encher a tela
  const visible = open ? groups : groups.filter(([position]) => position !== 1)

  return (
    <div className="bg-white dark:bg-[#13131f] rounded-xl border border-gray-200 dark:border-[rgba(170,85,249,0.15)] p-4 md:p-5">
      <div className="flex items-center gap-2 mb-3">
        <Stamp size={18} className="text-pink-500" />
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">Cartão fidelidade</h2>
        <span className="text-xs text-gray-500 dark:text-gray-400 ml-auto">clientes do mês</span>
      </div>

      <div className="relative mb-3">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar qualquer cliente"
          aria-label="Buscar o cartão de uma cliente"
          className="w-full rounded-lg border border-gray-200 dark:border-[rgba(170,85,249,0.15)] bg-transparent pl-8 pr-8 py-2 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 outline-none focus:border-purple-500"
        />
        {searching && (
          <button onClick={() => setQuery("")} aria-label="Limpar busca" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400">
            <X size={14} />
          </button>
        )}
      </div>

      {searching ? (
        <div className="space-y-2">
          {found.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Nenhuma cliente com esse nome</p>}
          {found.map((c) => (
            <Link key={c.id} href={`/dashboard/clientes/${c.id}`} className="flex items-center gap-3">
              <Badge position={c.position} />
              <span className="min-w-0">
                <span className="block text-sm text-gray-900 dark:text-white truncate">{c.name}</span>
                {c.position in LOYALTY_DISCOUNTS && (
                  <span className="block text-xs font-semibold text-green-600 dark:text-green-400">{LOYALTY_DISCOUNTS[c.position]}% de desconto na próxima leitura</span>
                )}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {visible.map(([position, list]) => (
              <div key={position} className="flex items-start gap-3">
                <Badge position={position} />
                <div className="min-w-0 pt-1.5">
                  <p className="text-sm leading-5 text-gray-900 dark:text-white">
                    {list.map((c, i) => (
                      <span key={c.id}>
                        <Link href={`/dashboard/clientes/${c.id}`} title={c.name} className="hover:underline">{names.get(c.id)}</Link>
                        {i < list.length - 1 && ", "}
                      </span>
                    ))}
                  </p>
                  {position in LOYALTY_DISCOUNTS && (
                    <p className="text-xs font-semibold text-green-600 dark:text-green-400">{LOYALTY_DISCOUNTS[position]}% de desconto na próxima leitura</p>
                  )}
                </div>
              </div>
            ))}
            {groups.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Nenhum carimbo este mês ainda</p>}
          </div>
          {ones > 0 && (
            <button
              onClick={() => setOpen((v) => !v)}
              className="mt-3 w-full flex items-center justify-center gap-1 text-xs font-medium text-purple-600 dark:text-[#aa55f9] py-1"
            >
              {open ? "Esconder quem está no 1" : `Ver quem está no 1 (${ones})`}
              <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
          )}
        </>
      )}
    </div>
  )
}
