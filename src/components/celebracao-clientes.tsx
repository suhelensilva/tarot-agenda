"use client"

import { useEffect, useState } from "react"

const CORES = ["#7c3aed", "#aa55f9", "#d946ef", "#ec4899", "#f0abfc", "#fbbf24"]

/**
 * Pop-up de comemoração a cada 100 clientes (100, 200, 300...).
 * Aparece uma vez por marco. Para ver como fica: abrir qualquer tela com ?comemoracao=teste
 */
export function CelebracaoClientes() {
  const [marco, setMarco] = useState<number | null>(null)

  useEffect(() => {
    const teste = new URLSearchParams(window.location.search).get("comemoracao") === "teste"
    if (teste) {
      setMarco(200)
      return
    }
    fetch("/api/comemoracao")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.milestone) setMarco(d.milestone)
      })
      .catch(() => {})
  }, [])

  if (!marco) return null

  const pecas = Array.from({ length: 70 }, (_, i) => ({
    left: (i * 37) % 100,
    delay: ((i * 13) % 20) / 10,
    dur: 2.6 + ((i * 7) % 15) / 10,
    cor: CORES[i % CORES.length],
    giro: (i * 47) % 360,
    w: 6 + (i % 3) * 3,
  }))

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      onClick={() => setMarco(null)}
    >
      <style>{`
        @keyframes confete-cair { 0% { transform: translateY(-10vh) rotate(0deg); opacity: 1 } 100% { transform: translateY(110vh) rotate(720deg); opacity: .9 } }
        @keyframes comemora-entra { 0% { transform: scale(.6); opacity: 0 } 70% { transform: scale(1.05); opacity: 1 } 100% { transform: scale(1) } }
      `}</style>

      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {pecas.map((p, i) => (
          <span
            key={i}
            style={{
              position: "absolute",
              top: 0,
              left: `${p.left}%`,
              width: p.w,
              height: p.w * 1.6,
              background: p.cor,
              borderRadius: 2,
              transform: `rotate(${p.giro}deg)`,
              animation: `confete-cair ${p.dur}s linear ${p.delay}s infinite`,
            }}
          />
        ))}
      </div>

      <div
        className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-[#13131f] border border-purple-100 dark:border-[rgba(170,85,249,0.25)] p-7 text-center shadow-2xl"
        style={{ animation: "comemora-entra .5s ease-out" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-5xl mb-2">🎉</div>
        <p className="text-sm font-medium text-purple-500">Parabéns!</p>
        <p className="mt-1 text-5xl font-bold bg-gradient-to-r from-purple-600 to-pink-500 bg-clip-text text-transparent">
          {marco}
        </p>
        <p className="mt-1 text-lg font-semibold text-gray-800 dark:text-gray-100">clientes cadastradas</p>
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
          Cada uma delas confiou no teu trabalho. Rumo às {marco + 100}! ✨
        </p>
        <button
          onClick={() => setMarco(null)}
          className="mt-6 w-full rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 py-3 text-sm font-semibold text-white hover:opacity-90"
        >
          Obrigada! 💜
        </button>
      </div>
    </div>
  )
}
