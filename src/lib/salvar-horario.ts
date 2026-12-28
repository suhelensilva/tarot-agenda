import { alertaBurnout } from "@/lib/alerta-burnout"

// Salva um agendamento e, se ele passar do expediente, pergunta antes de incluir.
// Devolve null quando ela desiste.
export async function salvarHorario(url: string, method: "POST" | "PUT" | "PATCH", dados: Record<string, unknown>): Promise<Response | null> {
  const mandar = (extra = {}) => fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...dados, ...extra }),
  })
  const res = await mandar()
  if (res.status !== 409) return res
  const d = await res.clone().json().catch(() => null)
  if (d?.code !== "FORA_DO_HORARIO") return res
  if (!(await alertaBurnout(d.error))) return null
  return mandar({ foraDoHorario: true })
}
