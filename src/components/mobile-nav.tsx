"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { cn } from "@/lib/utils"
import {
  CalendarDays, Users, LayoutDashboard, BarChart3,
  MoreHorizontal, X, Package, Link2, Settings, CreditCard,
  BookHeart, Kanban, Puzzle, User, LogOut, Crown, ImageIcon,
} from "lucide-react"
import { ThemeToggle } from "./theme-toggle"
import { useState } from "react"

const bottomTabs = [
  { href: "/dashboard",           icon: LayoutDashboard, label: "Painel",    exact: true  },
  { href: "/dashboard/agenda",    icon: CalendarDays,    label: "Agenda",    exact: false },
  { href: "/dashboard/clientes",  icon: Users,           label: "Clientes",  exact: false },
  { href: "/dashboard/relatorios",icon: BarChart3,       label: "Relatórios",exact: false },
]

const drawerItems = [
  { href: "/dashboard/crm",           icon: Kanban,      label: "CRM"             },
  { href: "/dashboard/servicos",      icon: Package,     label: "Serviços"        },
  { href: "/dashboard/link",          icon: Link2,       label: "Link Público"    },
  { href: "/dashboard/planner",       icon: BookHeart,   label: "Planner"         },
  { href: "/dashboard/imagem-do-dia", icon: ImageIcon,   label: "Imagem do dia"   },
  { href: "/dashboard/integracoes",   icon: Puzzle,      label: "Integrações"     },
  { href: "/dashboard/configuracoes", icon: Settings,    label: "Configurações"   },
  { href: "/dashboard/assinatura",    icon: CreditCard,  label: "Assinatura"      },
  { href: "/dashboard/conta",         icon: User,        label: "Conta"           },
  { href: "/dashboard/perfil",        icon: Settings,    label: "Perfil da empresa" },
]

export function MobileNav({ user }: {
  user: { name?: string | null; email?: string | null; plan?: string }
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  const isActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/")

  return (
    <>
      {/* Bottom tab bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#0f0f1a] border-t border-gray-200 dark:border-[rgba(170,85,249,0.15)] safe-area-pb">
        <div className="flex items-stretch h-16">
          {bottomTabs.map(({ href, icon: Icon, label, exact }) => {
            const active = isActive(href, exact)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  active
                    ? "text-violet-600 dark:text-[#aa55f9]"
                    : "text-gray-400 dark:text-gray-500"
                )}
              >
                <Icon size={20} />
                {label}
              </Link>
            )
          })}
          <button
            onClick={() => setOpen(true)}
            className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-gray-400 dark:text-gray-500"
          >
            <MoreHorizontal size={20} />
            Mais
          </button>
        </div>
      </nav>

      {/* Drawer overlay */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative bg-white dark:bg-[#0f0f1a] rounded-t-2xl max-h-[85vh] overflow-y-auto">
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-gray-200 dark:bg-white/10" />
            </div>
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100 dark:border-[rgba(170,85,249,0.1)]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-sm font-bold text-white">
                  {user?.name?.[0]?.toUpperCase() ?? "T"}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white leading-tight">{user?.name ?? "Taróloga"}</p>
                  <span className={cn(
                    "text-[10px] font-semibold px-1.5 py-0.5 rounded-full",
                    user?.plan === "PREMIUM"
                      ? "bg-amber-100 text-amber-700 dark:bg-[rgba(170,85,249,0.15)] dark:text-[#aa55f9]"
                      : user?.plan === "PRO"
                      ? "bg-violet-100 text-violet-700 dark:bg-[rgba(170,85,249,0.1)] dark:text-[#aa55f9]"
                      : "bg-slate-100 text-slate-500 dark:bg-[rgba(255,255,255,0.05)] dark:text-gray-500"
                  )}>
                    {user?.plan === "PREMIUM" ? "✨ Premium" : user?.plan === "PRO" ? "Pró" : "Grátis"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <ThemeToggle />
                <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                  <X size={20} />
                </button>
              </div>
            </div>
            {/* Nav items */}
            <div className="p-3 space-y-0.5">
              {drawerItems.map(({ href, icon: Icon, label }) => {
                const active = pathname === href || pathname.startsWith(href + "/")
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all",
                      active
                        ? "bg-violet-100 text-violet-700 dark:text-[#aa55f9] dark:bg-[rgba(170,85,249,0.12)]"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5"
                    )}
                  >
                    <Icon size={18} className={active ? "text-violet-600 dark:text-[#aa55f9]" : "text-gray-400 dark:text-gray-500"} />
                    {label}
                  </Link>
                )
              })}
            </div>
            {/* Sign out */}
            <div className="px-3 pb-6 pt-1 border-t border-gray-100 dark:border-[rgba(170,85,249,0.1)] mt-1">
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-500 dark:text-red-400 w-full hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
              >
                <LogOut size={18} />
                Sair
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
