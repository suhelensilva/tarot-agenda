// Pop-up vermelho quando ela marca algo além do expediente. Pedido dela (27/12/2026): tem que
// parar na cara, porque ela tem burnout. O botão grande é o de respeitar o horário.
const ESTILO = `
@keyframes burnout-entra { 0% { transform: scale(.5); opacity: 0 } 45% { transform: scale(1.08); opacity: 1 } 60% { transform: translateX(-10px) } 72% { transform: translateX(10px) } 84% { transform: translateX(-6px) } 100% { transform: none } }
.burnout-fundo { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(127,0,0,.88); font-family: inherit }
.burnout-caixa { width: 100%; max-width: 460px; max-height: 100%; overflow-y: auto; box-sizing: border-box; padding: 28px 24px; border-radius: 20px; border: 4px solid #fff; background: #d90416; color: #fff; text-align: center; animation: burnout-entra .55s ease-out }
.burnout-caixa p, .burnout-caixa h2 { margin: 0; color: #fff }
.burnout-icone { font-size: 60px; line-height: 1 }
.burnout-caixa h2 { margin-top: 10px; font-size: 27px; line-height: 1.15; font-weight: 800; text-transform: uppercase }
.burnout-caixa .burnout-motivo { margin-top: 12px; font-size: 15px }
.burnout-caixa .burnout-serio { margin-top: 18px; font-size: 21px; font-weight: 800 }
.burnout-caixa .burnout-ciente { margin-top: 8px; font-size: 16px; line-height: 1.4 }
.burnout-caixa button { width: 100%; margin-top: 12px; padding: 14px; border-radius: 12px; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer }
.burnout-caixa button:hover { opacity: .9 }
.burnout-caixa button:focus-visible { outline: 3px solid #ffd400; outline-offset: 3px }
.burnout-nao { margin-top: 24px !important; border: 0; background: #fff; color: #b00010 }
.burnout-sim { border: 2px solid rgba(255,255,255,.75); background: transparent; color: #fff; font-size: 14px !important }
@media (prefers-reduced-motion: reduce) { .burnout-caixa { animation: none } }
`

/** Mostra o alerta e espera ela escolher. true = incluir mesmo assim. */
export function alertaBurnout(motivo: string): Promise<boolean> {
  return new Promise((resolve) => {
    const antes = document.activeElement as HTMLElement | null
    const fundo = document.createElement("div")
    fundo.className = "burnout-fundo"
    fundo.innerHTML = `<style>${ESTILO}</style>
      <div class="burnout-caixa" role="alertdialog" aria-modal="true" aria-labelledby="burnout-titulo" aria-describedby="burnout-texto">
        <div class="burnout-icone" aria-hidden="true">🚨</div>
        <h2 id="burnout-titulo">Você está excedendo o seu horário!</h2>
        <p class="burnout-motivo"></p>
        <div id="burnout-texto">
          <p class="burnout-serio">Cuidado com o burnout. É sério.</p>
          <p class="burnout-ciente">Você está ciente de todos os problemas que você tem quando está em burnout?</p>
        </div>
        <button type="button" class="burnout-nao">Vou respeitar o meu horário</button>
        <button type="button" class="burnout-sim">Estou ciente, incluir mesmo assim</button>
      </div>`
    fundo.querySelector(".burnout-motivo")!.textContent = motivo
    const [nao, sim] = fundo.querySelectorAll("button")
    const fechar = (incluir: boolean) => {
      document.removeEventListener("keydown", tecla, true)
      fundo.remove()
      antes?.focus?.()
      resolve(incluir)
    }
    // Clicar fora não fecha: tem que escolher. Esc é o mesmo que respeitar o horário.
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fechar(false) }
      if (e.key === "Tab") { e.preventDefault(); (document.activeElement === nao ? sim : nao).focus() }
    }
    nao.onclick = () => fechar(false)
    sim.onclick = () => fechar(true)
    document.addEventListener("keydown", tecla, true)
    document.body.appendChild(fundo)
    nao.focus()
  })
}
