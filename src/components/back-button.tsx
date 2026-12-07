"use client"

// Botão de voltar padrão do painel (roxo com gradiente). Use href para link ou onClick para ação.
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

const cls = "inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 rounded-xl px-3 sm:px-4 py-1.5 sm:py-2 transition shadow-[0_0_16px_rgba(192,38,211,0.3)] whitespace-nowrap"

export function BackButton({ href, onClick, children, className = "" }: {
  href?: string; onClick?: () => void; children: React.ReactNode; className?: string
}) {
  const inner = <><ArrowLeft size={14} /> {children}</>
  if (href) return <Link href={href} className={`${cls} ${className}`}>{inner}</Link>
  return <button type="button" onClick={onClick} className={`${cls} ${className}`}>{inner}</button>
}
