// Bot do início do atendimento: só as regras da conversa, sem banco e sem envio.
// Recebe onde a conversa está + o que a pessoa escreveu e devolve o que mandar.
// As mensagens são as da Suhelen, uma por vez. O bot nunca diz que é uma pessoa: se
// perguntarem se é robô, ele para sem responder e ela assume.

export type Passo = "inicio" | "formato" | "dados" | "horario" | "comprovante" | "fim" | "humano"

export type Estado = {
  passo: Passo
  formato?: "Foto e áudio" | "Vídeo gravado"
  temData?: boolean // já mandou alguma data de nascimento
  horario?: string // ISO do horário oferecido/aceito
  recusados?: string[] // horários oferecidos que ela não quis
  voltas?: number // idas e vindas negociando horário
  tentativas?: number // vezes seguidas sem entender, no passo atual
  lembrou?: boolean // já perguntou de novo Pix ou link
  pediuComprovante?: boolean
  perguntouEm?: string // quando a última mensagem do bot saiu
  motivo?: string // por que parou e passou para a Suhelen
}

export type Entrada = { texto: string; tipo: "texto" | "audio" | "imagem" | "documento" | "outro"; antes?: boolean } // antes = escreveu enquanto o bot ainda mandava, sem ter visto a pergunta

export type Contexto = {
  agora: Date
  horaLocal: number // hora no fuso da cliente, para o cumprimento
  foraDoBrasil: boolean
  livres: Date[] // inícios livres na agenda, em ordem
  chavePix: string
}

export type Saida = { mensagens: string[]; estado: Estado; lembrarEmMin?: number }

export const PRECO = "Ela está saindo com 20% de desconto, de R$ 120 por R$ 97 na sua primeira leitura, as 6 perguntas."

export function normalizar(t: string) {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim()
}

export function saudacao(hora: number) {
  if (hora >= 5 && hora < 12) return "Bom Dia"
  if (hora >= 12 && hora < 18) return "Boa Tarde"
  return "Boa Noite"
}

const RISCO = /\b(suicid\w*|me matar|tirar minha vida|tirar a minha vida|nao quero mais viver|acabar com a minha vida|me cortar)\b/
const DELICADO = /\b(faleceu|falecid[oa]|morreu|luto|enterro|estupr\w*|me bate|me bateu|me agrediu|medida protetiva|aborto)\b/
const ROBO = /\b(robo|bot|chatbot|inteligencia artificial|chatgpt|gpt|resposta automatica|mensagem automatica|falando com uma pessoa|pessoa de verdade|pessoa real|humano)\b|\b(uma|e|por|com) ia\s*([?!.]|$)/
const RECLAMA = /\b(reembolso|estorno|dinheiro de volta|golpe|procon|reclamacao|enganad[oa]|nao recebi)\b/
const DESISTE = /\b(nao quero( mais)?$|nao tenho interesse|vou pensar|muito caro|ta caro|sem dinheiro|sem condicoes|quem sabe depois|deixa pra la|desisti)\b/
const PRECO_RE = /\b(quanto|qnt|qto|quantos reais|valor|valores|preco|precos|custa|custo)\b/
const PIX = /\b(pix|pics|piks)\b/
const LINK = /\b(link|cartao|credito|debito|parcela\w*|parcelar|boleto)\b/
const DATA = /\b\d{1,2}\s*[/.\-]\s*\d{1,2}\s*[/.\-]\s*\d{2,4}\b|\b(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(19|20)\d{2}\b|\b\d{1,2} (de )?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/

/** "Foto e áudio" ou "Vídeo gravado"; "duvida" quando fala dos dois; null quando não dá para saber. */
export function lerFormato(t: string): Estado["formato"] | "duvida" | "tanto-faz" | null {
  if (/\b(tanto faz|qualquer um|qualquer uma|qual voce (recomenda|indica|prefere)|voce que sabe|qual e melhor|qual o melhor)\b/.test(t)) return "tanto-faz"
  // "não quero vídeo" conta como não ter falado de vídeo
  const s = t.replace(/\bnao (quero|gosto de|precisa de|precisa ser)( o| a| em| por)? ?(videos?|fotos?|audios?)\b/g, " ")
  const foto = /\b(fotos?|fts?|audios?|audeos?)\b/.test(s)
  const video = /\b(videos?|vidios?|vdeos?|gravad[oa]s?)\b/.test(s)
  if (/\bdiferenca\b/.test(s) || (foto && video)) return "duvida"
  if (video) return "Vídeo gravado"
  if (foto) return "Foto e áudio"
  if (s !== t) return /videos?/.test(t) ? "Foto e áudio" : "Vídeo gravado"
  const um = /\b(1|primeir[oa])\b/.test(s) || /^(o |a |opcao |pode ser o |quero o )?(numero )?(um|uma)$/.test(s)
  const dois = /\b(2|dois|segund[oa])\b/.test(s)
  if (um && dois) return "duvida"
  if (um) return "Foto e áudio"
  if (dois) return "Vídeo gravado"
  return null
}

// ---- Horários (sempre de Brasília, que é UTC-3 o ano todo) ----

const bsb = (d: Date) => new Date(d.getTime() - 3 * 3600_000)
const diaBsb = (d: Date) => bsb(d).toISOString().slice(0, 10)
const minutosBsb = (d: Date) => bsb(d).getUTCHours() * 60 + bsb(d).getUTCMinutes()
const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"]
const SEMANA_RE = [/\bdomingo\b/, /\bsegunda\b/, /\bterca\b/, /\bquarta\b/, /\bquinta\b/, /\bsexta\b/, /\bsabado\b/]

export function falarHorario(d: Date, agora: Date, foraDoBrasil = false) {
  const b = bsb(d)
  const min = b.getUTCMinutes()
  const hora = `às ${b.getUTCHours()}h${min ? String(min).padStart(2, "0") : ""}${foraDoBrasil ? " (horário de Brasília)" : ""}`
  const semana = SEMANA[b.getUTCDay()]
  const dif = Math.round((Date.parse(diaBsb(d)) - Date.parse(diaBsb(agora))) / 86400_000)
  if (dif === 0) return `hoje ${hora}`
  if (dif === 1) return `amanhã, ${semana}, ${hora}`
  return `${semana}, dia ${String(b.getUTCDate()).padStart(2, "0")}/${String(b.getUTCMonth() + 1).padStart(2, "0")}, ${hora}`
}

type Preferencia = { dia?: string; semana?: number; periodo?: "manha" | "tarde" | "noite"; minutos?: number; ate?: number; desde?: number; semDia?: string }

export function lerPreferencia(t: string, agora: Date): Preferencia | null {
  const p: Preferencia = {}
  const hoje = diaBsb(agora)
  const amanha = diaBsb(new Date(agora.getTime() + 86400_000))
  if (/\bhoje nao\b(?! (tem|teria|tinha|sobrou))|\bnao (posso|consigo|da|vai dar) hoje\b/.test(t)) p.semDia = hoje
  else if (/\b(amanhas? nao(?! (tem|teria|tinha|sobrou))|nao (posso|consigo|da|vai dar) amanhas?)\b/.test(t)) p.semDia = amanha
  else if (/\bhoje\b/.test(t)) p.dia = hoje
  else if (/\b(amanhas?|amanh|amnha|amanna)\b/.test(t)) p.dia = amanha
  const s = SEMANA_RE.findIndex((r) => r.test(t))
  if (s >= 0) p.semana = s
  if (/\b(de|pela|na|a) manha\b/.test(t)) p.periodo = "manha"
  else if (/\btarde\b/.test(t) && !/\b(boa tarde|mais tarde)\b/.test(t)) p.periodo = "tarde"
  else if (/\bnoite\b|\bfim do dia\b/.test(t) && !/\bboa noite\b/.test(t)) p.periodo = "noite"
  const h = t.match(/\b(\d{1,2})\s*(?:h|hs|hrs|horas?|:)\s*(\d{2})?\b/) ?? t.match(/\b(?:as|umas)\s+(\d{1,2})()\b/)
  if (h) {
    let hora = Number(h[1])
    if (hora >= 1 && hora <= 8) hora += 12 // "às 3" é 15h: ela não atende de madrugada
    const m = hora * 60 + Number(h[2] || 0)
    if (hora >= 24) { /* não é hora */ }
    else if (/\b(antes|ate)\b[^\d]{0,8}\d/.test(t)) p.ate = m
    else if (/\b(depois|a partir|apos)\b[^\d]{0,8}\d/.test(t)) p.desde = m
    else p.minutos = m
  }
  return Object.keys(p).length ? p : null
}

function combina(d: Date, p: Preferencia) {
  const m = minutosBsb(d)
  if (p.semDia && diaBsb(d) === p.semDia) return false
  if (p.dia && diaBsb(d) !== p.dia) return false
  if (p.semana !== undefined && bsb(d).getUTCDay() !== p.semana) return false
  if (p.periodo === "manha" && m >= 720) return false
  if (p.periodo === "tarde" && (m < 720 || m >= 1080)) return false
  if (p.periodo === "noite" && m < 1080) return false
  if (p.ate !== undefined && m >= p.ate) return false
  if (p.desde !== undefined && m < p.desde) return false
  if (p.minutos !== undefined && m !== p.minutos) return false
  return true
}

const SIM = /\b(sim|s|ss|pode|ok|okay|blz|beleza|ta bom|tudo bem|perfeito|fechado|fechou|quero|claro|confirmo|confirmado|isso|serve|otimo|bora|vamos|combinado|certo|maravilha)\b/
const NAO = /\b(nao|n|nn|outro|outra|mais tarde|mais cedo|tem depois)\b/

/** Só cumprimento ("tudo bem e você?"): não é resposta nem dúvida, o bot só espera. */
export function soCumprimento(t: string) {
  const resto = t
    .replace(/\b(oi+e?|ola|bom dia|boa tarde|boa noite|(ta |esta )?(tudo|td) (bem|bom|otimo|joia|certo)|(estou|to|tou) (bem|otima|bom)|bem|sim|gracas a deus|e (com )?(voce|vc|ti|tu)|obrigad[ao]|obg|ok|okay|certo|entendi|legal|hum+|ah|ta|meu bem|querida|flor)\b/g, " ")
    .replace(/[^a-z0-9]/g, "")
  return !resto
}

/** Resposta curta a "Pix ou link?": "pode ser" sozinho é Pix (quase todo mundo paga assim); 1 é Pix, 2 é link. */
export function lerPagamentoCurto(texto: string): "pix" | "link" | null {
  const t = normalizar(texto).replace(/[^a-z0-9 ]/g, " ").replace(/\b(por favor|pfv|pfvr|pf|meu bem|amor|flor|entao|sim)\b/g, " ").replace(/\s+/g, " ").trim()
  if (/^((pode ser|quero|prefiro) )?(o |a |no )?(numero |opcao )?(1|um|primeir[oa])$/.test(t)) return "pix"
  if (/^((pode ser|quero|prefiro) )?(o |a |no )?(numero |opcao )?(2|dois|segund[oa])$/.test(t)) return "link"
  if (/^(pode ser|pode|ok|okay|beleza|blz)( (pode ser|pode|ok))*$/.test(t) || normalizar(texto).replace(/[^a-z]/g, "") === "sim") return "pix"
  return null
}

// "queria para agora", "é urgente". Não vale "agora não posso" nem "agora sim".
const AGORA = /\b(agora|urgente|urgencia|imediat\w*|o quanto antes|mais rapido possivel)\b/
const AGORA_NAO = /\bagora (nao|sim)\b|\bnao (posso|consigo|da|vai dar) agora\b/
export const querAgora = (t: string) => AGORA.test(t) && !AGORA_NAO.test(t)
// Fora da hora de escolher horário, "hoje" e "agora" aparecem no relato ("ele tem outra agora").
// Só conta quando é claramente pedido de horário.
const PEDE_HOJE = /\b(pra|para|p|ainda) (hoje|agora)\b|\b(horario|vaga|agenda|atende|atender|atendimento|consegue|leitura|tiragem)\b[^.!?]{0,15}\b(hoje|agora)\b|\b(e|muito) urgente\b/

/** Resposta honesta sobre hoje: o que ainda tem, ou o primeiro dia livre. */
function sobreHoje(c: Contexto, livres = c.livres): { frase: string; d: Date } | null {
  const d = livres[0]
  if (!d) return null
  const quando = falarHorario(d, c.agora, c.foraDoBrasil)
  return diaBsb(d) === diaBsb(c.agora)
    ? { d, frase: `O mais cedo que eu tenho é ${quando}, meu bem.` }
    : { d, frase: `Hoje eu não tenho mais horário, meu bem. O primeiro que eu tenho é ${quando}.` }
}

// ---- A conversa ----

const parar = (estado: Estado, motivo: string, mensagens: string[] = []): Saida => ({
  mensagens,
  estado: { ...estado, passo: "humano", motivo },
})

const JA_RESPONDO = "Meu bem, quero ver isso com calma para te responder direitinho. Já te chamo por aqui 💜"

function abertura(c: Contexto): string[] {
  return [
    `Oie meu bem, ${saudacao(c.horaLocal)}! 🌷\nTudo bem com você?`,
    "Vou te explicar como funciona a tiragem Além dos Sentimentos.\nEla é uma tiragem com 6 perguntas, incluindo tarot e baralho cigano.",
    "Onde no tarot vemos as energias e sentimentos aprofundados, e no cigano vemos os acontecimentos e o cotidiano.",
    "As formas de entrega são:\n1. Foto e áudio\n2. Vídeos gravados separadamente no momento da leitura\nQual dessas você prefere?",
  ]
}

function pedirDados(): string[] {
  return [
    "Perfeito meu bem, vou precisar do seu nome completo, data de nascimento e, se tiver, dele também.",
    "Se quiser, me envia também um breve relato. Exemplo: namoramos, somos casados, somos crush. (Isso ajuda no detalhamento)",
    `Vou precisar também do comprovante de pagamento para estar confirmando seu agendamento.\n${PRECO}\nQual forma de pagamento você prefere?\nPix ou link de pagamento?`,
  ]
}

function oferecer(estado: Estado, c: Contexto, livres: Date[], antes = ""): Saida {
  const d = livres[0]
  if (!d) return parar(estado, "sem horário livre para oferecer", [JA_RESPONDO])
  const quando = falarHorario(d, c.agora, c.foraDoBrasil)
  return {
    mensagens: [`${antes}Tenho horário ${quando}. Pode ser?`],
    estado: { ...estado, passo: "horario", horario: d.toISOString() },
  }
}

export function responder(estado: Estado, entradas: Entrada[], c: Contexto): Saida {
  const t = normalizar(entradas.map((e) => e.texto).filter(Boolean).join(" \n "))
  const audio = entradas.some((e) => e.tipo === "audio")
  const arquivo = entradas.some((e) => e.tipo === "imagem" || e.tipo === "documento")
  const tentativas = estado.tentativas ?? 0
  const antes = entradas.length > 0 && entradas.every((e) => e.antes)

  if (estado.passo === "humano" || estado.passo === "fim") return { mensagens: [], estado }

  // Travas que valem em qualquer ponto da conversa
  if (RISCO.test(t)) {
    return parar(estado, "URGENTE: falou em se machucar", [
      "Meu bem, li o que você escreveu e quero falar com você com calma. Se você estiver pensando em se machucar, liga agora para o CVV, no 188. É de graça e atende 24 horas 💜",
    ])
  }
  if (ROBO.test(t)) return parar(estado, "perguntou se é robô") // sem resposta: ela mesma responde
  if (DELICADO.test(t)) return parar(estado, "assunto delicado", [JA_RESPONDO])
  if (RECLAMA.test(t)) return parar(estado, "reclamação", [JA_RESPONDO])

  if (estado.passo === "inicio") {
    return { mensagens: abertura(c), estado: { ...estado, passo: "formato", tentativas: 0 } }
  }

  if (DESISTE.test(t) && !PIX.test(t)) {
    return parar(estado, "não quis agora", ["Tudo bem, meu bem! Quando quiser, é só me chamar 💜"])
  }

  if (estado.passo === "formato") {
    const f = lerFormato(t)
    if (f === "Foto e áudio" || f === "Vídeo gravado") {
      return { mensagens: pedirDados(), estado: { ...estado, passo: "dados", formato: f, tentativas: 0, temData: DATA.test(t) } }
    }
    // Respondeu o "tudo bem?" ou escreveu antes de ver a pergunta: não repete, só espera
    if (!f && !PRECO_RE.test(t) && (antes || soCumprimento(t))) return { mensagens: [], estado }
    if (PEDE_HOJE.test(t)) {
      const h = sobreHoje(c)
      if (h) return { mensagens: [h.frase, "Você prefere foto e áudio ou vídeos?"], estado }
    }
    if (tentativas >= 2) return parar(estado, "não escolheu o formato", [JA_RESPONDO])
    const de = { ...estado, tentativas: tentativas + 1 }
    if (PRECO_RE.test(t)) return { mensagens: [PRECO, "Você prefere foto e áudio ou vídeos?"], estado: de }
    if (f === "duvida" || f === "tanto-faz") {
      return {
        mensagens: [
          "As duas são a mesma leitura, meu bem, com as 6 perguntas. Na foto e áudio eu te mando a foto das cartas e explico por áudio. Nos vídeos, você vê as cartas enquanto eu explico.",
          "Qual você prefere?",
        ],
        estado: de,
      }
    }
    if (audio) return parar(estado, "mandou áudio", [JA_RESPONDO])
    if (t.includes("?")) return parar(estado, "fez uma pergunta fora do fluxo", [JA_RESPONDO])
    if (tentativas >= 1) return parar(estado, "não escolheu o formato", [JA_RESPONDO])
    return { mensagens: ["Foto e áudio ou vídeos, meu bem?"], estado: de }
  }

  if (estado.passo === "dados") {
    const de: Estado = { ...estado, temData: estado.temData || DATA.test(t) }
    const curto = entradas.filter((e) => !e.antes).map((e) => lerPagamentoCurto(e.texto)).find(Boolean)
    // Pix ganha do link: "não quero link, quero pix"
    if (PIX.test(t) || (curto === "pix" && !LINK.test(t))) return oferecer({ ...de, tentativas: 0, recusados: [] }, c, c.livres, "Perfeito, meu bem! ")
    if (LINK.test(t) || curto === "link") {
      return parar(de, "quer link de pagamento", [
        "Claro, meu bem! No link tem um acréscimo de 3 a 5%, que é do banco, tá? Já te envio por aqui.",
      ])
    }
    if (PRECO_RE.test(t)) return { mensagens: [PRECO, "Você prefere Pix ou link de pagamento?"], estado: de }
    if (PEDE_HOJE.test(t) && !de.lembrou) {
      const h = sobreHoje(c)
      if (h) return { mensagens: [h.frase, "Você prefere Pix ou link de pagamento?"], estado: { ...de, lembrou: true } }
    }
    // Nome, datas e relato: só espera ela terminar. Se não falar do pagamento, pergunta uma vez.
    return { mensagens: [], estado: de, lembrarEmMin: estado.lembrou ? undefined : 3 }
  }

  if (estado.passo === "horario") {
    const de: Estado = { ...estado, temData: estado.temData || DATA.test(t) }
    if (antes) return { mensagens: [], estado: de } // ainda não tinha visto o horário oferecido
    const oferecido = de.horario ? new Date(de.horario) : null
    const recusados = de.recusados ?? []
    // Data de nascimento no meio não pode virar horário ("nasci às 3h de 10/05/1990")
    const pref = DATA.test(t) ? null : lerPreferencia(t, c.agora)

    // "queria para agora", "não tem para hoje?": hoje se ainda tiver, senão o primeiro livre
    const pedeHoje = pref?.dia === diaBsb(c.agora)
    if (!DATA.test(t) && (querAgora(t) || (pedeHoje && !c.livres.some((d) => combina(d, { dia: pref?.dia }))))) {
      const h = sobreHoje(c)
      if (!h) return parar(de, "sem horário livre para oferecer", [JA_RESPONDO])
      return { mensagens: [`${h.frase} Pode ser?`], estado: { ...de, horario: h.d.toISOString(), tentativas: 0 } }
    }
    // "não tem nada antes?" é antes do que ele ofereceu: ou acha um mais cedo, ou diz que
    // esse é o primeiro. Nunca pula para um horário mais tarde.
    if (oferecido && /\b(antes|mais cedo|adiantar)\b/.test(t) && pref?.ate === undefined) {
      const cedo = c.livres.filter((d) => d < oferecido && !recusados.includes(d.toISOString()) && (!pref || combina(d, pref)))
      if (cedo.length) return oferecer({ ...de, tentativas: 0 }, c, cedo)
      return {
        mensagens: [`Esse é o primeiro horário que eu tenho, meu bem. Posso deixar ${falarHorario(oferecido, c.agora, c.foraDoBrasil)} para você?`],
        estado: { ...de, tentativas: 0 },
      }
    }
    const fechar = (d: Date, antesDaChave: string): Saida => {
      if (!c.livres.some((x) => x.getTime() === d.getTime())) {
        return oferecer(de, c, c.livres, "Meu bem, esse horário acabou de ser preenchido. ")
      }
      const msgs = [`${antesDaChave}Vou te enviar a chave. Ela é CNPJ.`, c.chavePix]
      if (!de.temData) msgs.push("E não esquece de me mandar o seu nome completo e a data de nascimento, tá?")
      return { mensagens: msgs, estado: { ...de, passo: "comprovante", horario: d.toISOString(), tentativas: 0 } }
    }
    const nao = NAO.test(t)
    if (oferecido && !nao && (pref ? combina(oferecido, pref) : SIM.test(t))) return fechar(oferecido, "Perfeito, meu bem! ")

    // Recusou repetindo o próprio horário ("não posso às 10h30"): é só um não
    const quer = pref && !(nao && oferecido && pref.minutos === minutosBsb(oferecido) && combina(oferecido, pref)) ? pref : null
    if (quer || nao) {
      if ((de.voltas ?? 0) >= 6) return parar(de, "não achou horário que servisse", [JA_RESPONDO])
      const seguinte: Estado = { ...de, voltas: (de.voltas ?? 0) + 1, tentativas: 0 }

      if (quer) {
        // Pediu um horário: vale qualquer livre, mesmo um que o bot já tinha oferecido.
        // Sem dizer o dia ("quero às 10h30"), procura primeiro no último dia citado e no mais próximo.
        const outros = c.livres.filter((d) => !(nao && oferecido && d.getTime() === oferecido.getTime()))
        const semDia = quer.dia === undefined && quer.semana === undefined && quer.semDia === undefined
        const certos = outros.filter((d) => combina(d, quer))
        const noDia = semDia && oferecido ? certos.filter((d) => diaBsb(d) === diaBsb(oferecido)) : []
        const achou = noDia[0] ?? certos[0]
        if (achou) {
          // Disse a hora exata, sem perguntar: já está escolhido, não pergunta "pode ser?" de novo
          const escolheu = quer.minutos !== undefined && !t.includes("?") && (!semDia || noDia.length > 0)
          return escolheu
            ? fechar(achou, `Perfeito, meu bem! Fica ${falarHorario(achou, c.agora, c.foraDoBrasil)}. `)
            : oferecer(seguinte, c, [achou])
        }
        // Não tem: o mais perto da hora pedida (no mesmo dia, se der), ou o próximo livre
        const alvo = quer.minutos ?? quer.ate ?? quer.desde
        const solto = { ...quer, minutos: undefined, ate: undefined, desde: undefined, dia: quer.dia ?? (semDia && oferecido ? diaBsb(oferecido) : undefined) }
        const perto = alvo === undefined ? [] : outros
          .filter((d) => combina(d, solto))
          .sort((x, y) => Math.abs(minutosBsb(x) - alvo) - Math.abs(minutosBsb(y) - alvo))
        return oferecer(seguinte, c, perto.length ? perto : outros, "Nesse eu não tenho, meu bem. ")
      }

      const novos = de.horario ? [...recusados, de.horario] : recusados
      let resto = c.livres.filter((d) => !novos.includes(d.toISOString()))
      if (/\bmais tarde\b/.test(t) && oferecido) resto = resto.filter((d) => d > oferecido)
      return oferecer({ ...seguinte, recusados: novos }, c, resto)
    }
    if (DATA.test(t) || (audio && !t)) return { mensagens: [], estado: de } // ainda mandando os dados
    if (t.includes("?") || tentativas >= 1) return parar(de, "não entendi a resposta do horário", [JA_RESPONDO])
    return {
      mensagens: oferecido ? [`Posso deixar ${falarHorario(oferecido, c.agora, c.foraDoBrasil)} para você, meu bem?`] : [],
      estado: { ...de, tentativas: tentativas + 1 },
    }
  }

  // comprovante
  const de: Estado = { ...estado, temData: estado.temData || DATA.test(t) }
  if (arquivo) {
    // Frase dela. É a última do bot: no passo "fim" ele não responde mais nada.
    // Confirma o agendamento, não o pagamento: o Pix quem confere é ela.
    return {
      mensagens: ["Agendamento confirmado! Assim que eu iniciar o seu atendimento, eu te aviso, tá bom?"],
      estado: { ...de, passo: "fim", motivo: "comprovante para conferir" },
    }
  }
  if (/\b(paguei|pago|ja fiz|transferi|enviei o pix|fiz o pix)\b/.test(t) && !de.pediuComprovante) {
    return { mensagens: ["Me manda o comprovante por aqui, por favor, meu bem?"], estado: { ...de, pediuComprovante: true } }
  }
  if (t.includes("?")) return parar(de, "dúvida na hora de pagar", [JA_RESPONDO])
  return { mensagens: [], estado: de }
}

/** Ela mandou os dados e não disse como quer pagar: pergunta uma única vez. */
export function lembrete(estado: Estado): Saida {
  if (estado.passo !== "dados" || estado.lembrou) return { mensagens: [], estado }
  return {
    mensagens: ["Me diz só mais uma coisa, meu bem: você prefere Pix ou link de pagamento?"],
    estado: { ...estado, lembrou: true },
  }
}

/** Inícios livres: dentro do expediente, fora da pausa e do que já está ocupado. */
export function horariosLivres(
  expediente: { dayOfWeek: number; startTime: string; endTime: string; active: boolean; lunchStart: string | null; lunchEnd: string | null }[],
  ocupados: { startTime: Date; endTime: Date }[],
  duracaoMin: number,
  agora: Date,
  dias = 14,
): Date[] {
  const min = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m }
  const cedo = agora.getTime() + 60 * 60_000 // pelo menos 1 hora de antecedência
  const out: Date[] = []
  for (let i = 0; i < dias; i++) {
    const ymd = diaBsb(new Date(agora.getTime() + i * 86400_000))
    const semana = new Date(`${ymd}T12:00:00Z`).getUTCDay()
    const e = expediente.find((x) => x.active && x.dayOfWeek === semana)
    if (!e) continue
    const turnos = e.lunchStart && e.lunchEnd
      ? [[min(e.startTime), min(e.lunchStart)], [min(e.lunchEnd), min(e.endTime)]]
      : [[min(e.startTime), min(e.endTime)]]
    const zero = Date.parse(`${ymd}T00:00:00-03:00`)
    for (const [ini, fim] of turnos) {
      for (let m = ini; m + duracaoMin <= fim; m += 30) {
        const s = zero + m * 60_000
        const f = s + duracaoMin * 60_000
        if (s < cedo || ocupados.some((o) => s < o.endTime.getTime() && f > o.startTime.getTime())) continue
        out.push(new Date(s))
      }
    }
  }
  return out
}
