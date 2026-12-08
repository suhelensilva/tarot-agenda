import { ImageResponse } from "next/og"
import { NextRequest } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { jornadaDoDia, hojeBR } from "@/lib/jornada"

// Imagem "Jornada concluída" no tamanho do story do Instagram (1080x1920)
const W = 1080
const H = 1920

type Fonte = { name: string; data: ArrayBuffer; weight: 500 | 800; style: "normal" }
let fontes: Fonte[] | null = null
async function carregarFontes() {
  if (fontes) return fontes
  // Sem User-Agent de navegador moderno o Google entrega TTF, que o gerador aceita
  const css = await fetch("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;800").then((r) => r.text())
  const blocos = [...css.matchAll(/font-weight:\s*(\d+);[\s\S]*?src:\s*url\(([^)]+)\)/g)]
  fontes = await Promise.all(
    blocos.map(async ([, peso, url]) => ({
      name: "Jakarta",
      data: await fetch(url).then((r) => r.arrayBuffer()),
      weight: (Number(peso) >= 700 ? 800 : 500) as 500 | 800,
      style: "normal" as const,
    })),
  )
  return fontes
}

const horas = (min: number) => {
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return h ? (m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`) : `${m}min`
}
const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })

function Estrela({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M12 0 C13 7 17 11 24 12 C17 13 13 17 12 24 C11 17 7 13 0 12 C7 11 11 7 12 0 Z" fill={color} />
    </svg>
  )
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return new Response("Não autorizado", { status: 401 })
  const p = req.nextUrl.searchParams
  const dataParam = p.get("data")
  const data = dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam) ? dataParam : hojeBR()
  const comValor = p.get("valor") === "1"

  const [j, user, fonts] = await Promise.all([
    jornadaDoDia(session.user.id, data),
    prisma.user.findUnique({ where: { id: session.user.id }, select: { name: true } }),
    carregarFontes(),
  ])
  const [y, m, d] = data.split("-").map(Number)
  const dataTxt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d, 12)))
  const icone = new URL("/icons/icon-192.png", req.url).toString()

  const cards: { valor: string; label: string }[] = [
    { valor: String(j.atendimentos), label: j.atendimentos === 1 ? "atendimento" : "atendimentos" },
    { valor: String(j.clientes), label: j.clientes === 1 ? "cliente atendida" : "clientes atendidas" },
    { valor: horas(j.minutos), label: "de atendimento" },
    j.novas > 0
      ? { valor: String(j.novas), label: j.novas === 1 ? "cliente nova" : "clientes novas" }
      : { valor: String(j.clientes - j.novas), label: j.clientes - j.novas === 1 ? "cliente que voltou" : "clientes que voltaram" },
  ]

  return new ImageResponse(
    (
      <div style={{
        width: W, height: H, display: "flex", flexDirection: "column", position: "relative",
        fontFamily: "Jakarta", color: "white", padding: "230px 90px 210px",
        backgroundColor: "#0a0a0f",
        backgroundImage: "radial-gradient(circle at 85% 8%, rgba(192,38,211,0.45) 0%, rgba(10,10,15,0) 45%), radial-gradient(circle at 10% 92%, rgba(124,58,237,0.5) 0%, rgba(10,10,15,0) 50%)",
      }}>
        {/* estrelinhas de fundo */}
        <div style={{ position: "absolute", top: 200, right: 110, display: "flex" }}><Estrela size={70} color="rgba(240,171,252,0.9)" /></div>
        <div style={{ position: "absolute", top: 330, right: 220, display: "flex" }}><Estrela size={28} color="rgba(240,171,252,0.6)" /></div>
        <div style={{ position: "absolute", top: 760, right: 70, display: "flex" }}><Estrela size={34} color="rgba(196,181,253,0.55)" /></div>

        <div style={{ fontSize: 34, fontWeight: 500, letterSpacing: 6, textTransform: "uppercase", color: "#c4b5fd" }}>{dataTxt}</div>

        <div style={{ display: "flex", flexDirection: "column", marginTop: 50, lineHeight: 1 }}>
          <div style={{ fontSize: 150, fontWeight: 800, letterSpacing: -4 }}>Jornada</div>
          <div style={{
            fontSize: 150, fontWeight: 800, letterSpacing: -4, marginTop: 10,
            backgroundImage: "linear-gradient(90deg, #a78bfa, #f0abfc)", backgroundClip: "text", color: "transparent",
          }}>concluída</div>
        </div>

        <div style={{ fontSize: 40, fontWeight: 500, color: "rgba(255,255,255,0.75)", marginTop: 40, lineHeight: 1.35, maxWidth: 820 }}>
          Obrigada a cada cliente que confiou em mim hoje.
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 30, marginTop: 70 }}>
          {cards.map((c) => (
            <div key={c.label} style={{
              width: 435, height: 270, display: "flex", flexDirection: "column", justifyContent: "center",
              padding: "0 44px", borderRadius: 40, backgroundColor: "rgba(255,255,255,0.06)", border: "2px solid rgba(196,181,253,0.18)",
            }}>
              <div style={{ fontSize: 100, fontWeight: 800, lineHeight: 1 }}>{c.valor}</div>
              <div style={{ fontSize: 34, fontWeight: 500, color: "#c4b5fd", marginTop: 14 }}>{c.label}</div>
            </div>
          ))}
          {comValor && (
            <div style={{
              width: 900, height: 200, display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "0 50px", borderRadius: 40, backgroundImage: "linear-gradient(90deg, #7c3aed, #c026d3)",
            }}>
              <div style={{ fontSize: 36, fontWeight: 500 }}>faturados no dia</div>
              <div style={{ fontSize: 84, fontWeight: 800 }}>{moeda(j.faturamento)}</div>
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto" }}>
          <div style={{ fontSize: 44, fontWeight: 800 }}>{user?.name ?? ""}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,0.55)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={icone} width={56} height={56} style={{ borderRadius: 14 }} alt="" />
            Mística Agenda
          </div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts, headers: { "Cache-Control": "no-store" } },
  )
}
