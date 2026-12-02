"use client"

import { useSession } from "next-auth/react"
import { PlanGate } from "@/components/plan-gate"
import { PlanejamentoVendas } from "@/components/planejamento-vendas"
import type { RealNumbers } from "@/lib/planejamento"

async function loadReal(): Promise<RealNumbers | null> {
  const res = await fetch("/api/relatorios/planejamento", { cache: "no-store" })
  if (!res.ok) return null
  return res.json()
}

export default function PlanejamentoPage() {
  const { data: session } = useSession()
  const userId = session?.user?.id

  return (
    <PlanGate feature="relatorios" message="Relatórios e métricas estão disponíveis a partir do plano Pró.">
      {userId ? (
        <PlanejamentoVendas key={userId} storageKey={`mistica:planejamento:v1:${userId}`} loadReal={loadReal} />
      ) : null}
    </PlanGate>
  )
}
