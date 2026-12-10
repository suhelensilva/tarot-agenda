import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPhone(phone: string) {
  let digits = phone.replace(/\D/g, "")
  // Tira o DDI 55 do Brasil só para exibir bonitinho (mantém o DDI de números internacionais)
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
    digits = digits.slice(2)
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return phone
}

export function formatCurrency(value: number) {
  if (value === 0) return "Gratuito"
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value)
}

export function formatDate(date: Date | string) {
  // Strings no formato YYYY-MM-DD (vindo de <input type="date">) — parseia
  // manualmente para evitar qualquer conversão de fuso.
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [year, month, day] = date.split("-")
    return `${day}/${month}/${year}`
  }
  // Para ISO strings completas (ex: vindo do banco como "2026-06-05T00:00:00.000Z"),
  // formata em UTC para evitar o shift de -1 dia no Brasil (UTC-3).
  const d = new Date(date)
  // data incompleta/inválida (ex.: digitando) não pode derrubar a tela
  if (isNaN(d.getTime())) return typeof date === "string" ? date : ""
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(d)
}

export function formatDateTime(date: Date | string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date))
}

export function sanitizePhone(phone: string) {
  return phone.replace(/\D/g, "")
}
