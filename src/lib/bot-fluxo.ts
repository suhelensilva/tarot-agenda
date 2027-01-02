// Bot do início do atendimento: só as regras da conversa, sem banco e sem envio.
// Recebe onde a conversa está + o que a pessoa escreveu e devolve o que mandar.
// As mensagens são as da Suhelen, uma por vez. O bot nunca diz que é uma pessoa: se
// perguntarem se é robô, ele para sem responder e ela assume.

export type Passo = "inicio" | "formato" | "dados" | "horario" | "comprovante" | "fim" | "humano"

export type LeituraId = "alem" | "love"

export type Estado = {
  passo: Passo
  pausou?: boolean // disse que não queria agora; se voltar, continua de onde parou
  ofereceuMenor?: "esperando" | "sim" // achou caro e ofereceu a de 3 perguntas
  avisouAudio?: boolean
  jaDisse?: string[] // respostas avulsas que já deu, para não repetir igual
  mandouCatalogo?: boolean
  reenviou?: boolean
  parceira?: boolean // a pessoa amada é mulher ("é ela, não ele"): fala "dela", nunca "dele"
  paraOutra?: boolean // a leitura é para a filha, a amiga: "dela" são os dados da consulente
  explicouOnline?: boolean // já disse que não precisa estar online
  perguntouQual?: boolean // respondeu "sim" para uma lista de horários
  recusouAntes?: boolean // disse que não podia no primeiro: um "não" agora pede confirmação
  horarioAntes?: string // o que estava combinado antes de pedir para trocar
  manterHorario?: boolean // perguntou se deixa o horário já combinado
  confirmaTroca?: string // perguntou se quer mesmo trocar o horário; guarda o que a pessoa tinha pedido
  esperaPerguntas?: boolean // vai mandar perguntas dela (trocadas ou a mais)
  perguntasDela?: string[]
  escolhe?: "esperando" | "dela" | "anotou" // já agendada: perguntou se quer as do folder; dela = vai mandar as próprias
  despediu?: boolean // já mandou a última mensagem, sem ela ter escolhido as perguntas
  extras?: number // perguntas a mais, R$ 20 cada
  extraPergunta?: number // perguntou se quer essas a mais; 0 = perguntou quantas
  dupla?: boolean // leva duas Intenções do Love (duas pessoas) num atendimento só: dobro do valor e do tempo
  ofereceuDupla?: boolean // disse quanto ficam as duas e espera o sim
  nomeOutro?: string // o segundo homem, quando leva duas
  dadosDupla?: string[] // o que ela escreveu com os dados das duas leituras, sem mexer
  leitura?: LeituraId // sem nada = Além dos Sentimentos
  anuncio?: string // texto do anúncio em que ela clicou, quando veio junto da mensagem
  formato?: "Foto e áudio" | "Vídeo gravado"
  acolheu?: boolean // já disse que entende a ansiedade dela (uma vez só)
  insistiu?: { dia: string; n: number } // quantas vezes pediu um dia que não tem horário
  trato?: boolean // chamou de "meu bem" na última resposta (bot-jeito.ts)
  aberturas?: number // quantas vezes já abriu com "Perfeito" ou parecido (bot-jeito.ts)
  soComprovante?: boolean // a Suhelen conversa, o bot só espera o comprovante para agendar
  corrigiuData?: boolean // corrigiu a data de nascimento: vai avisado na ficha
  lembrouFormato?: boolean // já repetiu a pergunta do formato uma vez
  nome?: string // o nome DELA, como entendido até agora
  nomeCompleto?: boolean
  temData?: boolean // já mandou a data de nascimento DELA (a dele é opcional)
  dono?: "ela" | "ele" // de quem são os dados que ela está escrevendo
  passouValor?: boolean // já falou o preço: não repete sozinho
  pediuDele?: boolean // já perguntou o nome dele antes da chave: não insiste
  relacao?: boolean // já contou o que eles são (namorados, ex, crush)
  pediuRelacao?: "junto" | "sim" // perguntou com o nome dele, ou sozinho
  disseLink?: boolean // já falou quanto fica no link: não repete
  ofereceuPix?: "esperando" | "sim" // achou o link caro e o bot ofereceu o Pix
  pagamento?: "pix" | "link" // escolheu antes de chegar na hora
  enviouLink?: boolean // mandou o link das leituras e espera ela dizer qual quer
  esperandoDados?: boolean // aceitou o horário, falta nome ou data dela para mandar a chave
  pediuDados?: number
  conferirDados?: boolean // seguiu sem reconhecer os dados: a Suhelen confere
  horario?: string // ISO do horário oferecido/aceito
  opcoes?: string[] // horários mostrados juntos, esperando ela escolher
  nascimento?: string // AAAA-MM-DD, dela
  nomeBonito?: string // com acento e maiúsculas, para o cadastro
  nomeDele?: string
  aguardaDados?: boolean // já mandou a chave e pediu o que faltava; a venda nunca espera por isso
  quemEQuem?: boolean // mandou os dois nomes sem dizer qual é o dela: a Suhelen confere
  recebeu?: boolean // chegou o comprovante, falta dado dela para confirmar
  foto?: "nao" | "pediu" | "prometeu" | "tem" | "duvida" // foto dele, quando não sabe o nascimento. duvida = chegou foto depois da chave e pode ser o comprovante
  enviado?: string // a última chave ou link que mandou: não repete se só o horário mudar
  mandouChave?: boolean // só depois da chave ou do link uma foto pode ser comprovante
  nascimentoDele?: string
  diaDele?: string // nascimento dele sem o ano, como ela escreveu ("20 de maio")
  jaMandou?: boolean // disse que já passou os dados: não pede de novo
  relato?: string // o que ela escreveu junto com os dados, sem mexer
  agendado?: string // id do agendamento criado
  recusados?: string[] // horários oferecidos que ela não quis
  voltas?: number // idas e vindas negociando horário
  tentativas?: number // vezes seguidas sem entender, no passo atual
  lembrou?: boolean // já perguntou de novo Pix ou link
  pediuComprovante?: boolean
  avisouEspera?: boolean // disse que ia pagar depois
  perguntouEm?: string // quando a última mensagem do bot saiu
  duvidas?: string[] // perguntas que o bot não soube responder, para ela ver
  interrupcoes?: number // quantas vezes saiu do roteiro
  perguntouLeitura?: number
  motivo?: string // por que parou e passou para a Suhelen
}

export type Entrada = { texto: string; tipo: "texto" | "audio" | "imagem" | "documento" | "outro"; antes?: boolean; editada?: boolean } // antes = escreveu enquanto o bot ainda mandava, sem ter visto a pergunta

export type Contexto = {
  agora: Date
  horaLocal: number // hora no fuso da cliente, para o cumprimento
  foraDoBrasil: boolean
  livres: Date[] // inícios livres na agenda, em ordem
  chavePix: string
  link?: { url: string; valor: number } | null // link de pagamento da tiragem, já com o acréscimo
  leituras?: Partial<Record<LeituraId, { livres: Date[]; link: Contexto["link"]; comMais?: (minutos: number, dupla?: boolean) => Date[] }>> // o que muda de uma leitura para a outra
  anuncio?: string | null // texto do anúncio de onde a pessoa veio
}

export type Saida = { mensagens: string[]; estado: Estado; lembrarEmMin?: number; retoma?: boolean } // retoma = a última mensagem só repete a pergunta em aberto

/** As leituras que o bot vende sozinho. Explicação e perguntas são as dos anúncios dela. */
const LEITURAS: Record<LeituraId, { nome: string; qtd: number; preco: number; valor: string; resposta: string; perguntas: string }> = {
  alem: {
    nome: "Além dos Sentimentos", qtd: 6, preco: 97,
    valor: "Ela está saindo com 20% de desconto, de R$ 120 por R$ 97 na sua primeira leitura, as 6 perguntas.",
    resposta: "Claro, meu bem! Hoje ela está saindo com 20% de desconto, de R$ 120 por R$ 97, as 6 perguntas.",
    perguntas: "1. O que ele realmente sente por você?\n2. O que ele gostaria de te revelar, mas não diz?\n3. Quais são as reais intenções dele com você?\n4. O que impede essa relação de evoluir que você ainda não percebeu?\n5. O que você pode esperar dessa relação nos próximos 30 dias?\n6. Conselhos do Oráculo das Intenções.",
  },
  love: {
    nome: "Intenções do Love", qtd: 3, preco: 49,
    valor: "Ela está saindo com 25% de desconto, de R$ 66 por R$ 49, as 3 perguntinhas.",
    resposta: "Claro, meu bem! Hoje ela está saindo com 25% de desconto, de R$ 66 por R$ 49, as 3 perguntinhas.",
    perguntas: "1. O que ele realmente sente?\n2. O que ele pensa de você?\n3. O que ele quer com você?",
  },
}
const L = (e: Estado) => LEITURAS[e.leitura ?? "alem"]
export const PRECO_EXTRA = 20
export const MINUTOS_EXTRA = 15
/** Valor no Pix, já com as perguntas a mais. */
export const totalDe = (e: Estado, preco = L(e).preco) => preco * (e.dupla ? 2 : 1) + PRECO_EXTRA * (e.extras ?? 0)
const maisPerguntas = (n: number) => (n === 1 ? "mais 1 pergunta" : `mais ${n} perguntas`)
const FORMA = "Qual forma de pagamento você prefere?\nPix ou link de pagamento?"
/** No lembrete a Suhelen pergunta com o link primeiro; dali em diante a ordem fica essa, e "1" passa a ser link. */
const FORMA_LEMBRETE = "Qual forma de pagamento você prefere?\nLink de pagamento ou Pix?"
const forma = (e: Estado) => (e.lembrou ? FORMA_LEMBRETE : FORMA)

const ESTICADAS: [string, string][] = [["(?:s+i+m+)+", "sim"], ["p+o+d+e+", "pode"], ["o+k+(?:a+y+)?", "ok"], ["c+l+a+r+o+", "claro"], ["q+u+e+r+o+", "quero"], ["i+s+o+", "isso"], ["c+e+r+t+o+", "certo"], ["t+[aá]+", "tá"], ["b+e+l+e+z+a+", "beleza"], ["p+e+r+f+e+i+t+o+", "perfeito"], ["n+[aã]+o+", "não"], ["f+e+c+h+a+d+o+", "fechado"]]
const ESTICADA = ESTICADAS.map(([de, para]) => [new RegExp(`(?<![a-zà-ú])${de}(?![a-zà-ú])`, "gi"), para] as const)
/** "Podee", "Simm", "Simsim", "okkk": é a palavra normal com letra repetida, não um nome. */
export const desesticar = (t: string) => ESTICADA.reduce((x, [de, para]) => x.replace(de, (m) => (m.length > para.length ? para : m)), t)

/** "É ela, não ele": true. "É ele, não ela": false. Null = não falou disso. */
export function lerParceira(t: string): boolean | null {
  if (/\be ela\b[ ,.]*(e )?nao( e)? ele\b|\bnao e (o )?ele\b[ ,.]*(e |eh )+ela\b|\bminha (namorada|esposa|ficante|noiva|ex namorada|ex esposa|crush)\b|\b(somos|estamos) (namoradas|noivas|casadas)\b|\b(sou (lesbica|sapatao|sapatona)|homoafetiv[ao]|casal de mulheres)\b/.test(t)) return true
  if (t.length <= 45 && !/\b(ele|dele|outra)\b/.test(t) && /\b(e|eh|seria|sou casada com|namoro|gosto de) (com )?uma (mulher|menina|garota|guria|moca)[.!? ]*$/.test(t)) return true
  if (/\be ele\b[ ,.]*(e )?nao( e)? ela\b|\bnao e ela\b[ ,.]*(e |eh )+ele\b/.test(t)) return false
  return null
}

export function normalizar(t: string) {
  const s = desesticar(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim()
    // Abreviado ou escrito como fala
    .replace(/\b(pi[ck]s|pixs|pikis|piquis|piks|px|pxi|picks)\b/g, "pix").replace(/\b(linki|linque|lik|lynk)\b/g, "link")
    .replace(/\bpod[ei] ?ser?\b(?=[ .!,?]*$)|\b(podeser|podiser|pd ser|pod ser|pde ser)\b/g, "pode ser")
    .replace(/\bhj\b/g, "hoje").replace(/\b(amnh|amn|amanh)\b/g, "amanha").replace(/\batd\b/g, "atende").replace(/\b(orario|horaro|horari)\b/g, "horario")
    .replace(/\b(qro|kero|qero|queru)\b/g, "quero").replace(/\b(tenhu|tnho|teno)\b/g, "tenho").replace(/\b(naum|naun)\b/g, "nao").replace(/\bnum (?=(tenho|sei|quero|posso|consigo)\b)/g, "nao ")
    .replace(/\bfikando\b/g, "ficando").replace(/\bnamo\b/g, "namorado").replace(/\bagente (?=(ta|tamo|esta|e|nao|se|foi|namora|terminou|separou|ficou|casou|mora)\b)/g, "a gente ").replace(/\bdt\b/g, "data")
    .replace(/^(s|ss|sm|sin|simm+)[.! ]*$/, "sim")
  // Vídeo, foto e áudio digitados errado: vidio, vidiu, vedo, vdeo, "v deu", "ve deu", fotu, aldio
  return (s.length <= 40 ? s.replace(/\bv[ie]? ?d[ie]?[ou]\b/g, "video") : s)
    .replace(/\b(v[ie]*d[ie]*[ou]+e?|v[ie]*d[ie]*[ou]+e?s|[bf]ideos?|vidro gravado|vid|vids|vi[fsr]eos?|vieos?|vodeos?)\b/g, (x) => (x.endsWith("s") ? "videos" : "video"))
    .replace(/\b(fot[ou]+|ph?otos?|fto|ftos|foot|fots|fotis?|ftoo|fotinh?[aou]s?|ftinhas?|fotso|foto?gra\w*|ftografias?|fotus|fts?)\b/g, "foto")
    .replace(/\b(a[ul]d[ie]*[ou]+s?|adios?|auidos?|aidios?|uadios?|audi)\b/g, "audio")
}

export function saudacao(hora: number) {
  if (hora >= 5 && hora < 12) return "Bom Dia"
  if (hora >= 12 && hora < 18) return "Boa Tarde"
  return "Boa Noite"
}

const RISCO = /\b(suicid\w*|me matar|tirar minha vida|tirar a minha vida|nao quero mais viver|acabar com a minha vida|me cortar)\b/
const CVV = "Meu bem, li o que você escreveu e quero falar com você com calma. Se você estiver pensando em se machucar, liga agora para o CVV, no 188. É de graça e atende 24 horas 💜"
const DELICADO = /\b(faleceu|falecid[oa]|morreu|luto|enterro|estupr\w*|me bate|me bateu|me agrediu|medida protetiva|aborto)\b/
const ROBO = /\b(robo|bot|chatbot|inteligencia artificial|chatgpt|gpt|resposta automatica|mensagem automatica|falando com uma pessoa|pessoa de verdade|pessoa real)\b|\b(voce|vc|atendimento|atendente) (e )?humano\b|\b(uma|e|por|com) ia\s*([?!.]|$)|(?<!\b(eu|ele|ela|que|gente) )\bnao (e )?ia ?(ne ?)?\?|(?<!\b(ele|ela) )\be uma pessoa (mesmo|tirando|lendo|jogando|respondendo|que (tira|le|joga|responde))\b/
const RECLAMA = /\b(reembolso|estorno|dinheiro de volta|golpe|procon|reclamacao|(nao|nunca) recebi (a |minha |meu |o )?(leitura|video|audio|foto|resposta|atendimento))\b/
const FOGE_DO_LINK = /\b(caro|carissimo|salgado|puxado|mais barato)\b|\b(muito|valor|ta|mais|bem) alto\b|\bacrescimo\b|\b(nao quero|nao vou querer|desisti|deixa|esquece|cancela|sem)\b.{0,15}\blink\b|\blink (nao|nem)\b|\boutr[ao]s? (formas?|jeitos?|opc(ao|oes)|meios?) de pag/
const PRECO_NO_PIX = /\b(quanto|valor|preco|97|49|39|mais barato|desconto|sem acrescimo|tem acrescimo)\b/
const DESISTE = /\bnao quero( mais)?( nao)?( obrigad[ao])?[.!]*$|\b(nao tenho interesse|vou pensar|muito caro|(ta|achei|e|eh) caro|sem dinheiro|sem condicoes|quem sabe depois|deixa (pra|para) (la|proxima|depois|outro dia|outra hora)|fica (pra|para) (a )?proxima|deixa quieto|desisti(?! (dele|dela|de (nos|tudo|ele)))|nao vou querer)\b|\b(deixa|nao),? ?(entao,? ?)?(muito )?(obrigad[ao]|obg|brigad[ao])\b|^(entao )?(deixa|deixa entao|entao deixa)[.!]*$/
const PRECO_FORTE = /\b(preco|precos|quanto (que )?(custa|e|eh|fica|sai|ta|esta|cobra|voce cobra|vc cobra|seria|vou pagar)|qual (e |eh |o |seria )*valor|valores|me (passa|fala|diz) o valor|valor (da|de cada|dessa) (leitura|tiragem|consulta)|qnto|custa|desconto|mais barat[ao]|faz por menos)\b/
/** Pediu o preço. Numa frase longa só vale se for claro: no relato aparece "ele não me dá valor". */
export function pedePreco(t: string) {
  if (/\bquanto (que )?e (importante|dificil|bom|triste|ruim)\b/.test(t)) return false
  if (PRECO_FORTE.test(t)) return true
  const s = t.replace(/\bquanto antes\b|\b(quanto|qnt|qto) (tempo|mais|menos)\b|\bquant[oa]s (perguntas|cartas|dias|horas|minutos)\b|\b(me )?(da|dava|deu|dar|meu|seu|dando) (o )?(devido )?valor\b/g, " ")
  return s.length <= 40 && /\b(quanto|qnt|qto|quantos reais|valor|custo)\b/.test(s)
}
const PERGUNTA = /\b(quanto tempo|demora|quando|como|onde|qual|quais|quem|por ?que|pq|posso|pode|da (pra|para)|tem|voces?|vcs?|e (seguro|confiavel|garantido|verdade)|garantia|serve|funciona)\b/
const PIX = /\b(pix|pics|piks)\b/
const LINK = /\b(link|cartao|credito|debito|parcela\w*|parcelar|boleto)\b/
const DATA = /\b\d{1,2}\s*[/.\-]\s*\d{1,2}\s*[/.\-]\s*\d{2,4}\b|\b(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(19|20)\d{2}\b|\b\d{1,2} (de )?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/

/** O formato, lido no conjunto ou em cada mensagem ("Nome e data", "história", "video"). */
function formatoDe(t: string, entradas: Entrada[]) {
  return lerFormato(t) ?? entradas.map((x) => lerFormato(normalizar(x.texto))).find(Boolean) ?? null
}

/** "Foto e áudio" ou "Vídeo gravado"; "duvida" quando fala dos dois; null quando não dá para saber. */
export function lerFormato(bruto: string): Estado["formato"] | "duvida" | "tanto-faz" | null {
  // "há 2 anos", "temos dois filhos" não é a opção 2
  const t = bruto.replace(/\b(\d+|um|uma|dois|duas) (anos?|mes|meses|dias?|semanas?|filh\w+|vezes|pessoas?)\b/g, " ")
  if (/\b(tanto faz|qualquer um|qualquer uma|qual (voce|vc|tu) (recomenda|indica|prefere|acha( que e)?( o)?( melhor)?)|voce que sabe|qual e melhor|qual o melhor)\b/.test(t)) return "tanto-faz"
  // No meio de uma história, "faz dois anos" ou "vi uma foto dele" não é escolha: só vale se ela disser que quer
  if (t.length > 60) {
    const quis = t.match(/\b(prefiro|quero|queria|pode ser|escolho|gostaria|vou querer|opcao)\b.{0,25}\b(fotos?|audios?|videos?|vidios?)\b.{0,12}|\bfotos? e audios?\b|\bvideos? gravados?\b/)
    return quis && !/\b(foto|video|audio)s? (dele|dela|com)\b/.test(quis[0]) ? lerFormato(quis[0]) : null
  }
  // "não quero vídeo" conta como não ter falado de vídeo
  const s = t.replace(/\bnao (quero|gosto de|precisa de|precisa ser)( o| a| em| por)? ?(videos?|fotos?|audios?)\b/g, " ")
  if (/\b(chamada|ligacao|ligar|ao vivo)\b/.test(s)) return null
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
export const diaBsb = (d: Date) => bsb(d).toISOString().slice(0, 10)
const minutosBsb = (d: Date) => bsb(d).getUTCHours() * 60 + bsb(d).getUTCMinutes()
const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"]
const SEMANA_RE = [/\bdomingo\b/, /\bsegunda\b/, /\bterca\b/, /\bquarta\b/, /\bquinta\b/, /\bsexta\b/, /\bsabado\b/]

const falarMinutos = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`
const falarHora = (d: Date, foraDoBrasil = false) => `às ${falarMinutos(minutosBsb(d))}${foraDoBrasil ? " (horário de Brasília)" : ""}`

/** Frase dela: "ficou para hoje às 17h", "para amanhã às 15h30", "para terça às 14h". Daqui a uma semana ou mais, leva a data. */
function confirmado(e: Estado, c: Contexto) {
  if (!e.horario) return "Tá bom, meu bem, ficou agendado!"
  const d = new Date(e.horario)
  const dif = Math.round((Date.parse(diaBsb(d)) - Date.parse(diaBsb(c.agora))) / 86400_000)
  const semana = SEMANA[bsb(d).getUTCDay()].replace("-feira", "")
  const dia = dif === 0 ? "hoje" : dif === 1 ? "amanhã" : dif < 7 ? semana : `${semana}, dia ${diaBsb(d).slice(8)}/${diaBsb(d).slice(5, 7)},`
  return `Tá bom, meu bem, ficou para ${dia} ${falarHora(d, c.foraDoBrasil)}.`
}

export function falarHorario(d: Date, agora: Date, foraDoBrasil = false) {
  const b = bsb(d)
  const hora = falarHora(d, foraDoBrasil)
  const semana = SEMANA[b.getUTCDay()]
  const dif = Math.round((Date.parse(diaBsb(d)) - Date.parse(diaBsb(agora))) / 86400_000)
  if (dif === 0) return `hoje ${hora}`
  if (dif === 1) return `amanhã, ${semana}, ${hora}`
  return `${semana}, dia ${String(b.getUTCDate()).padStart(2, "0")}/${String(b.getUTCMonth() + 1).padStart(2, "0")}, ${hora}`
}

type Periodo = "manha" | "tarde" | "noite"
// "não posso de manhã", "de tarde não consigo", "trabalho de manhã": é o período que NÃO serve
const SEM_PERIODO = /\b(?:nao (?:posso|consigo|da|vai dar|quero)|trabalho|estudo)(?: (?:hoje|amanha))?(?: (?:so|nem))? (?:de|pela|na|no|a) (manha|tarde|noite)\b(?!\?)|\b(?:de|pela|na|a) (manha|tarde|noite) (?:eu )?(?:nao (?:posso|consigo|da|vai dar|quero)|trabalho|estudo)\b/
type Preferencia = { dia?: string; aPartir?: string; semana?: number; periodo?: Periodo; semPeriodo?: Periodo; minutos?: number; ate?: number; desde?: number; semDia?: string }

export function lerPreferencia(t: string, agora: Date): Preferencia | null {
  const p: Preferencia = {}
  const neg = t.match(SEM_PERIODO)
  if (neg) {
    p.semPeriodo = (neg[1] ?? neg[2]) as Periodo
    t = t.replace(neg[0], " ")
  }
  const hoje = diaBsb(agora)
  const amanha = diaBsb(new Date(agora.getTime() + 86400_000))
  if (/\bhoje nao\b(?! (tem|teria|tinha|sobrou))|\bnao (posso|consigo|da|vai dar|rola|quero|vou (poder|conseguir|estar)) (pra |para |ser )?hoje\b/.test(t)) p.semDia = hoje
  else if (/\b(amanhas? nao(?! (tem|teria|tinha|sobrou))|nao (posso|consigo|da|vai dar|rola|quero|vou (poder|conseguir|estar)) (pra |para |ser )?amanhas?)\b/.test(t)) p.semDia = amanha
  else if (/\bhoje\b/.test(t)) p.dia = hoje
  else if (/\b(amanhas?|amanh|amnha|amanna)\b/.test(t)) p.dia = amanha
  // "tem dia 30?", "dia 02/01", "depois do dia 5", "semana que vem", "mês que vem"
  const nd = t.match(/\b(depois d[oe] |a partir d[oe] )?dia (\d{1,2})\b(?:\s?\/\s?(\d{1,2})\b)?(?!\s?(?:h|hs|horas)\b)/)
  if (nd && Number(nd[2]) >= 1 && Number(nd[2]) <= 31 && !p.dia && !p.semDia) {
    const [a, m] = hoje.split("-").map(Number)
    const alvo = nd[3] ? new Date(Date.UTC(Number(nd[3]) < m ? a + 1 : a, Number(nd[3]) - 1, Number(nd[2]))) : new Date(Date.UTC(a, m - 1 + (Number(nd[2]) < Number(hoje.slice(8)) ? 1 : 0), Number(nd[2])))
    if (nd[1]) p.aPartir = new Date(alvo.getTime() + (nd[1].startsWith("depois") ? 86400_000 : 0)).toISOString().slice(0, 10)
    else p.dia = alvo.toISOString().slice(0, 10)
  } else if (/\b(semana que vem|proxima semana|outra semana)\b/.test(t)) {
    const semana = new Date(hoje + "T00:00:00Z").getUTCDay()
    p.aPartir = new Date(Date.parse(hoje) + ((8 - semana) % 7 || 7) * 86400_000).toISOString().slice(0, 10)
  } else if (/\b(mes que vem|proximo mes)\b/.test(t)) {
    const [a, m] = hoje.split("-").map(Number)
    p.aPartir = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10)
  }
  const s = SEMANA_RE.findIndex((r) => r.test(t.replace(/\bsegunda (a|opcao)\b/g, " ")))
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

const periodoDe = (m: number): Periodo => (m < 720 ? "manha" : m < 1080 ? "tarde" : "noite")
const NO_PERIODO = { manha: "de manhã", tarde: "à tarde", noite: "à noite" }

/** O dia que a pessoa pediu (AAAA-MM-DD), se pediu algum. */
function diaPedido(p: Preferencia, agora: Date): string | undefined {
  if (p.dia) return p.dia
  if (p.semana === undefined) return undefined
  for (let i = 0; i < 7; i++) {
    const d = new Date(agora.getTime() + i * 86400_000)
    if (bsb(d).getUTCDay() === p.semana) return diaBsb(d)
  }
}

/** "Hoje à tarde", "Amanhã às 20h", "Na quarta-feira": o que ela pediu, para dizer que não tem. */
function falarPedido(p: Preferencia, agora: Date) {
  const dia = !p.dia && p.semana !== undefined ? `${p.semana % 6 ? "na" : "no"} ${SEMANA[p.semana]}`
    : !p.dia ? "" : p.dia === diaBsb(agora) ? "hoje" : p.dia === diaBsb(new Date(agora.getTime() + 86400_000)) ? "amanhã" : `dia ${Number(p.dia.slice(8))}`
  const hora = p.minutos !== undefined ? `às ${falarMinutos(p.minutos)}`
    : p.ate !== undefined ? `antes das ${falarMinutos(p.ate)}`
    : p.desde !== undefined ? `depois das ${falarMinutos(p.desde)}`
    : p.periodo ? NO_PERIODO[p.periodo] : ""
  const s = [dia, hora].filter(Boolean).join(" ")
  return s ? s[0].toUpperCase() + s.slice(1) : ""
}

function combina(d: Date, p: Preferencia) {
  const m = minutosBsb(d)
  if (p.semDia && diaBsb(d) === p.semDia) return false
  if (p.dia && diaBsb(d) !== p.dia) return false
  if (p.aPartir && diaBsb(d) < p.aPartir) return false
  if (p.semana !== undefined && bsb(d).getUTCDay() !== p.semana) return false
  if (p.semPeriodo && periodoDe(m) === p.semPeriodo) return false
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
export function lerPagamentoCurto(texto: string, linkPrimeiro = false): "pix" | "link" | null {
  const t = normalizar(texto).replace(/[^a-z0-9 ]/g, " ").replace(/\b(por favor|pfv|pfvr|pf|meu bem|amor|flor|entao|sim)\b/g, " ").replace(/\s+/g, " ").trim()
  if (/^((pode ser|quero|prefiro) )?(o |a |no )?(numero |opcao )?(1|um|primeir[oa])$/.test(t)) return linkPrimeiro ? "link" : "pix"
  if (/^((pode ser|quero|prefiro) )?(o |a |no )?(numero |opcao )?(2|dois|segund[oa])$/.test(t)) return linkPrimeiro ? "pix" : "link"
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

/** De 00h30 às 5h30 (Brasília) o bot fica quieto: ela não quer vender para quem chama de madrugada. */
export const ehMadrugada = (d: Date) => { const x = bsb(d), min = x.getUTCHours() * 60 + x.getUTCMinutes(); return min >= 30 && min < 5 * 60 + 30 }

/** "To com ansiedade", "estou desesperada": acolhe antes de dizer o horário. */
const AFLITA = /\b(ansios\w+|ansiedade|desesper\w+|aflit\w+|afli[cs]\w+|angusti\w+|agoniad\w+|agonia|nervos[ao]|sofrendo|nao (to|estou|tou) (bem|aguentando)|nao aguento( mais)?|muito mal|surtando|chorando)\b/
/** As palavras dela (28/12): entende, e diz o horário que tem de verdade. */
function acolher(c: Contexto, d: Date): string[] {
  const quando = falarHorario(d, c.agora, c.foraDoBrasil)
  return ["Nossa, meu bem, eu super entendo o quanto isso é difícil para você.", diaBsb(d) === diaBsb(c.agora) ? `O mais cedo que eu tenho é ${quando}.` : `Mas, infelizmente, eu realmente só tenho horário para ${quando}.`]
}

/** Resposta honesta sobre hoje: o que ainda tem, ou o primeiro dia livre. */
function sobreHoje(c: Contexto, livres = c.livres, oferecido: Date | null = null): { frase: string; d: Date } | null {
  const d = livres[0]
  if (!d) return null
  const quando = falarHorario(d, c.agora, c.foraDoBrasil)
  return diaBsb(d) === diaBsb(c.agora)
    ? { d, frase: `O mais cedo que eu tenho é ${quando}, meu bem.` }
    : { d, frase: `Não temos para hoje, meu bem. O próximo horário disponível é ${oferecido?.getTime() === d.getTime() ? "esse mesmo, " : ""}${quando}.` }
}

// ---- Dados dela: nome, sobrenome e nascimento. Os dele são opcionais. ----

const NASC = /\b(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4}|\d{2})\b|\b(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(19|20)\d{2}\b|\b\d{1,2} (de )?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) (de |do )?(\d{4}|\d{2})\b/g
/** Aniversário sem o ano: "20 de maio", "20/05" */
const DIA_MES = /\b\d{1,2}\s*(?:de )?(?:janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b(?!\s*(?:de |do )?\d)|(?<![\d/.-])\d{1,2}\s*\/\s*(?:0?[1-9]|1[0-2])\b(?!\s*[/.-]?\s*\d)/
const DELE = /\b((e|o|a|do|da|meu|minha|nome|completo|data|de|nascimento|so sei) )*(ele|dele|ela|dela|namorad[oa]|marido|esposo|esposa|noivo|noiva|ficante|crush|boy|rapaz|parceiro|ex)\b|\bso sei (o )?nome\b|\b(e )?sobre (o|a)\b/g
const MEU = /\b(meu nome|me chamo|eu sou|sou a|minha data|eu nasci|o meu|a minha|meus dados)\b(?! (dele|ex|namorad|marido|noiv|crush|boy))/g
const ROTULO = /\b(meu nome( completo)?|nome( completo)?|me chamo|eu sou|sou a|minha data|data|nascimento|nasc|nascida?|eu nasci|nasci|dn|o meu|a minha|meus dados|pix|por favor|pfv|oi|ola|bom dia|boa tarde|boa noite|sim|ok|em|no dia|dia|completo|e sobrenome|sobrenome)\b/g
// Palavra que não aparece em nome: a frase é relato ou resposta, não o nome
const NAO_E_NOME = /(.)\1\1|\b(ai|amem|recebeu|combinado|chegou|chega|feito|enviei|enviado|mandei|abriu|consegui\w*|nubank|caixa|banco|itau|bradesco|santander|picpay|pagbank|bancario|dinheiro|cartao|salario|erro|pago|paga|nenhum|nenhuma|melhor|curiosidade|manda|mandar|mande|envia|recebi|pronto|vamos|fazer|copiar|chave|oxe|sou|peixes|aries|touro|gemeos|virgem|libra|escorpiao|sagitario|capricornio|aquario|signo|desculpa|demora|urgente|voltei|decidi|certeza|namoram|namorava\w*|ficam|casaram|terminaram|separaram|sigilos\w*|parcela\w*|pergunta|a+h+|o+h+|e+h+|u+h+|ata|uau|otim[oa]s?|excelente|maravilh\w*|adorei|amei|interessante|incrivel|valeu|vlw|beleza|blz|joia|demais|mudei|ideia|bom|boa|oi+e*|ola|opa|hey|eai|haha\w*|hum+|aham|uhum|legal|entendi|sobre|nossa|deus|amiga|querida|flor|linda|gratidao|show|top|massa|somos|namorados?|namoramos|namorando|casad[oa]s?|crush|amig[oa]s?|ficantes?|ficamos|ficando|juntos|separad[oa]s?|terminamos|terminou|quero|queria|quer|nao|link|foto|audio|video|voce|vc|que|quem|como|quando|onde|qual|quanto|estou|to|ta|esta|tenho|tem|muito|muita|mais|menos|sei|acho|gosto|amo|amor|triste|nervosa|ansiosa|feliz|obrigad[ao]|obg|hoje|amanha|agora|antes|horario|hora|horas|manha|tarde|noite|pode|ser|por|para|pra|com|sem|mas|porque|pq|foi|era|faz|anos?|meses|mes|dias|gente|nos|me|se|um|uma|os|as|kk+|rs+|isso|esse|essa|aqui|la|ja|so|tudo|bem|certo|perfeito|segunda|terca|quarta|quinta|sexta|sabado|domingo|relacionamento|saber|sobre|volta|voltar|distancia|comprovante|paguei|perai|pera|espera|vou|mandar|enviar|depois|minutinho|momento|oie|alo|entao|beleza|claro|vamos|serve|confirmo|fechado|alem|sentimentos?|leitura|tiragem|informac\w*|interesse|perguntas?|tarot|baralho|valor|preco|anuncio|prefiro|gostei|meu|minha|seu|sua)\b/
// "Carla Dias" é sobrenome; "faz uns dias" não
const SOBRENOME_DIAS = /(?<=[a-z]{3} )(?<!\b(uns|os|poucos|alguns|varios|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|esses|nesses|ultimos|todos|bons|mais|faz) )dias\b/g
const CONECTOR = /^(de|da|do|das|dos|e)$/
// Dois destes seguidos ("Maria Eduarda") ainda é só o primeiro nome
const COMPOSTO = /^(maria|ana|eduarda|clara|luiza|luisa|julia|beatriz|vitoria|fernanda|paula|carolina|cristina|aparecida|helena|isabel|laura|alice|sofia|gabriela|lucia|regina|cecilia|carla|claudia|rita|rosa|madalena|fatima|antonia|flavia|leticia|amanda|livia|heloisa|valentina|jose|joao)$/

/** Data de nascimento escrita de qualquer jeito vira 10/05/1990, para o resto do bot ler uma forma só. */
export function arrumarData(texto: string): string {
  const MES = "(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)"
  const RESTO = "(?:eiro|ereiro|ço|co|il|o|ho|osto|embro|ubro)?"
  const dma = (d: string, m: string, a: string) => `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${a}`
  return texto
    .replace(/(\d)\s?[º°ª]/g, "$1").replace(/\bprimeiro (?=de )/gi, "1 ")
    // 10 de maio de 1990, 10 mai 90, 10/mai/1990, 10maio1990
    .replace(new RegExp(`\\b(\\d{1,2})[\\s/.\\-]*(?:d[eo]\\s+)?${MES}${RESTO}\\.?[\\s/.,\\-]*(?:(?:de|do|do ano|do ano de)\\s+)?(\\d{4}|\\d{2})\\b`, "gi"),
      (_, d, m, a) => dma(d, String("jan fev mar abr mai jun jul ago set out nov dez".split(" ").indexOf(m.toLowerCase()) + 1), a))
    // 10/05/990: faltou o 1
    .replace(/(?<!\d)(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(9\d{2})(?!\d)/g, (_, d, m, a) => dma(d, m, "1" + a))
    // 1990-05-10
    .replace(/\b((?:1\d|20)\d{2})[/.\-](\d{1,2})[/.\-](\d{1,2})\b/g, (_, a, m, d) => dma(d, m, a))
    // 10 do 5 de 1990, dia 10 mês 5 ano 1990
    .replace(/\b(\d{1,2})[\s,]+(?:d[eo]\s+)?(?:m[eê]s\s+)?(?:d[eo]\s+)?(\d{1,2})[\s,]+(?:d[eo]\s+)?(?:ano\s+)?(?:d[eo]\s+)?((?:19|20)\d{2})\b/gi, (_, d, m, a) => dma(d, m, a))
    // 10,05,1990  10|05|90  10_05_1990  10\05\1990  10 / 05 / 1990  10.05.90
    .replace(/(?<!\d)(\d{1,2})\s*[/.\-,|_\\]+\s*(\d{1,2})\s*[/.\-,|_\\]+\s*(\d{4}|\d{2})(?!\d)/g, (_, d, m, a) => dma(d, m, a))
    // 10051990, 10/051990, 1005 1990, 100590
    .replace(/(?<!\d)(0[1-9]|[12]\d|3[01])[\s/.\-]?(0[1-9]|1[0-2])[\s/.\-]?((?:19|20)\d{2}|1[0-8][3-9]\d)(?!\d)/g, (_, d, m, a) => dma(d, m, a))
    .replace(/(?<![\d/])(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(\d{2})(?![\d/])/g, (_, d, m, a) => dma(d, m, a))
}

const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
/**
 * O ano pela lógica: quem escreve tem entre 12 e 95 anos. Ano impossível é erro de digitação
 * e o final está certo (1079, 1379, 1879, 2979 -> 1979). Sem um palpite único (2026, 1909): null, e o bot pergunta.
 */
function anoDeNascimento(a: string, hoje: number): number | null {
  const cabe = (ano: number) => hoje - ano >= 12 && hoje - ano <= 95
  const n = Number(a), fim = n % 100
  if (a.length === 4 && cabe(n)) return n
  if (cabe(1900 + fim)) return 1900 + fim
  return cabe(2000 + fim) && !(a.length === 4 && a.startsWith("19")) ? 2000 + fim : null
}

/** Data brasileira escrita de qualquer jeito -> AAAA-MM-DD; null se não existe (45/13/1990). */
export function lerNascimento(texto: string, agora = new Date()): string | null {
  const t = normalizar(texto)
  const mes = MESES.findIndex((m) => t.includes(m))
  const n = t.match(/\d+/g) ?? []
  let [d, m, a] = mes >= 0 ? [n[0], String(mes + 1), n[1]] : n
  if (n.length === 1 && n[0].length === 8) [d, m, a] = [n[0].slice(0, 2), n[0].slice(2, 4), n[0].slice(4)]
  if (!d || !m || !a) return null
  const ano = anoDeNascimento(a, agora.getUTCFullYear())
  if (!ano) return null
  const data = new Date(Date.UTC(ano, Number(m) - 1, Number(d)))
  if (data.getUTCDate() !== Number(d) || data.getUTCMonth() !== Number(m) - 1 || data > agora) return null
  return data.toISOString().slice(0, 10)
}

/** Devolve o nome como a pessoa escreveu (acentos), com iniciais maiúsculas. */
function embelezar(palavras: string, original: string) {
  const escritas = original.split(/[^\p{L}']+/u).filter(Boolean)
  return palavras.split(" ").map((x) => {
    const w = (escritas.find((o) => normalizar(o) === x) ?? x).toLowerCase()
    return CONECTOR.test(x) ? w : w[0].toUpperCase() + w.slice(1)
  }).join(" ")
}
const comMaiuscula = (palavras: string, original: string) => {
  const escritas = original.split(/[^\p{L}']+/u)
  return palavras.split(" ").filter((x) => !CONECTOR.test(x)).every((x) => escritas.some((o) => normalizar(o) === x && /^\p{Lu}/u.test(o)))
}

/** Anota o que ela mandou dela mesma. É por palavras: relato misturado com nome ainda pode confundir. */
/** "erica rosa e paulo reis" vira os dois nomes; "ana souza e silva" é um só. */
function palavrasDe(x: string): [string, string] | null {
  const m = x.match(/^(\S+ .*?\S) e (\S+ \S.*)$/)
  return m ? [m[1], m[2]] : null
}

/** Data de nascimento, nome completo, o que eles são, "vou te mandar": ainda vem mais mensagem. */
export function pareceDados(texto: string): boolean {
  const t = normalizar(texto)
  if (!t || lerPagamentoCurto(texto) || lerFormato(t)) return false
  if (DATA.test(t) || /\b(meu nome|me chamo|nome dele|nome dela|nasci|nasceu|nascimento|(ja |vou |deixa eu )(te |lhe )?(mand\w+|envi\w+|escrev\w+|digit\w+|passo|passar)|to (escrevendo|digitando)|perai|pera|so um (minuto|momento|minutinho))\b/.test(t)) return true
  if (t.includes("?")) return false
  if (RELACAO.test(t)) return true
  const palavras = t.replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim()
  const nomes = palavras.split(" ").filter((x) => !CONECTOR.test(x))
  return nomes.length >= 2 && nomes.length <= 7 && !NAO_E_NOME.test(palavras) && comMaiuscula(palavras, texto)
}

const DATA_ESCRITA = /\b\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}\b/
const ESPERA_CURTA = 8_000
const ESPERA_LONGA = 30_000
/** Quanto silêncio esperar antes de responder: mais, quando ela está no meio dos dados. */
export function esperaMs(e: Estado, entradas: Entrada[]): number {
  const ultima = entradas.at(-1)
  if (e.passo === "fim" && e.escolhe && ultima?.tipo === "texto") return ESPERA_LONGA // manda uma pergunta de cada vez
  if (!ultima || ultima.tipo !== "texto" || !["formato", "dados", "horario", "comprovante"].includes(e.passo)) return ESPERA_CURTA
  if (pareceDados(ultima.texto)) return ESPERA_LONGA
  const t = normalizar(ultima.texto)
  const colhendo = e.passo === "dados" || e.aguardaDados || e.esperandoDados
  const decidiu = t.includes("?") || PIX.test(t) || LINK.test(t) || lerPagamentoCurto(ultima.texto) || lerFormato(t) || (t.length <= 20 && (SIM.test(t) || NAO.test(t)))
  return colhendo && !decidiu ? ESPERA_LONGA : ESPERA_CURTA
}

// Quem compra é mulher: nome de homem é sempre o dele, mesmo que venha primeiro ou sozinho
const DE_MULHER = /^(socorro|rosario|amparo|consuelo|conceicao|carmo|desterro|livramento|perpetuo|loreto|cleo|jo|aparecido|margo|coco)$/
const DE_HOMEM = /^(jose|joao|luiz|luis|carlos|marcos|lucas|matheus|mateus|rafael|gabriel|daniel|samuel|miguel|manoel|manuel|ismael|israel|joel|natanael|emanuel|felipe|filipe|andre|alexandre|henrique|jorge|vitor|victor|igor|heitor|arthur|artur|cesar|oscar|edgar|valdir|valmir|ademir|jair|wagner|vagner|walter|valter|wellington|welington|washington|anderson|jefferson|jeferson|emerson|robson|edson|gerson|nelson|wilson|gilson|adilson|jackson|cleiton|kleiton|everton|ailton|milton|nilton|elton|helton|wesley|kevin|ryan|bryan|brian|willian|william|wiliam|ruan|juan|luan|renan|ivan|allan|alan|adriel|davi|david|jonas|nicolas|elias|tobias|isaias|jeremias|josias|matias|thomas|tomas|douglas|moises|ulisses|marcel|maciel|rodrigues|benjamin|joaquim|valentim|rubens|raul|paul|caue|kaique|caique|enrique|dante|vicente|clemente|jaime|guilherme|ueslei|sidnei|sidney|wanderley|vanderlei|claudinei|rudinei|derek|erick|eric|erik|patrick|frederick|isaac|noah|caleb|jonathan|jonatan|nathan|natan|ian|yan|cristian|christian|sebastian|estevam|estevan|roger|peter|alex|max|felix)$/
const nomeDeHomem = (palavras: string) => {
  const p = palavras.trim().split(" ")[0]
  return DE_HOMEM.test(p) || (p.length > 3 && /o$/.test(p) && !DE_MULHER.test(p))
}

const comNome = (texto: string) => { const t = normalizar(texto).replace(/[^a-z ]/g, " ").trim(); return t.length <= 60 && nomeDeHomem(t) && !NAO_E_NOME.test(t) && !NAO_E_NOME.test(t.split(" ")[0]) }

const CERTO_ERRADO = /^(cerro|serto|ceto|certi|certp|cwrto|cetro|cerrto)$/ // "certo" digitado errado
const SOBRENOME = /^(silva|souza|sousa|santos|oliveira|pereira|lima|gomes|costa|ribeiro|almeida|alves|ferreira|rodrigues|carvalho|martins|araujo|barbosa|rocha|dias|nunes|moreira|cardoso|teixeira|mendes|cavalcante|cavalcanti|batista|freitas|lopes|soares|vieira|monteiro|moura|correia|ramos|reis|nascimento|melo|castro|campos|machado|borges|barros|moraes|fernandes|goncalves|marques|pinto)$/

/** "Paulo Reis sempre confundo o dia, 05 ou 06/10/1971 somos ficantes": o nome dele abre a frase. */
function nomeNoComeco(e: Estado, texto: string): string | null {
  const m = texto.match(/^\s*(\p{Lu}[\p{L}']+(?:\s+(?:(?:de|da|do|das|dos)\s+)?\p{Lu}[\p{L}']+){1,5})(?=[\s,.:;-])/u)
  const nome = m && normalizar(m[1])
  return nome && nomeDeHomem(nome) && !NAO_E_NOME.test(nome) && nome.split(" ")[0] !== e.nome?.split(" ")[0] ? embelezar(nome, m[1]) : null
}

/** Como normalizar, mas sem mudar o tamanho: a posição achada aqui vale no texto original. */
const plano = (x: string) => x.normalize("NFC").replace(/[À-ÿ]/g, (l) => l.normalize("NFD")[0]).toLowerCase()
const CITA_DADO = /\b(nome|nascimento|nasc\w*|data|dia|aniversario|chama|chamo|confund\w+|signo)\b/
/**
 * O motivo do atendimento é só a história. Nome e nascimento dela e dele têm campo próprio na ficha:
 * saem daqui. O que ficou em dúvida ("05 ou 06/10") volta em `conferir`, para as observações.
 */
export function separarMotivo(e: Estado): { motivo: string | null; conferir: string[] } {
  const conferir: string[] = [], linhas: string[] = []
  const nomes = [e.nomeBonito, e.nomeDele, e.nomeOutro].filter((x): x is string => Boolean(x)).sort((a, b) => b.length - a.length)
  for (const linha of (e.relato ?? "").split("\n").map((x) => x.trim()).filter(Boolean)) {
    const n = normalizar(linha)
    // Data de agora ("sumiu dia 10/11/2026") é da história, não é nascimento
    const nasce = [...n.matchAll(NASC)].some((d) => lerNascimento(d[0]))
    if (/\bou\s+\d{1,2}\s*[/.-]\s*\d/.test(n)) conferir.push(linha)
    // "ele é 30 de novembro", sem o ano
    if (!nasce && n.length <= 60 && /^(o |a )?(ele|ela|dele|dela|nascimento|nasceu|aniversario)\b[^\d]{0,25}\d{1,2}( de [a-z]+|\s*\/\s*\d{1,2})[.! ]*$/.test(n)) { conferir.push(linha); continue }
    const miolo = n.replace(/^((o |e |meu |a )?(nome|ele|dele|dela|completo|e|eh|se chama)\b[\s:]*)+/, "")
    // "Paulo me bloqueou" é história; "Paulo" ou "Paulo, 10/02/1980" é o dado
    const comeca = nomes.some((x) => miolo.startsWith(normalizar(x)) && (x.includes(" ") || /^\s*($|[.,;:\d])/.test(miolo.slice(x.length))))
    if (!nasce && !comeca) {
      if (RELACAO.test(n) || n.split(/\s+/).length > 1) linhas.push(linha)
      continue
    }
    let resto = linha
    for (const x of nomes) if (x.includes(" ") || comeca) {
      const alvo = plano(x), i = plano(resto).indexOf(alvo)
      if (i >= 0) resto = `${resto.slice(0, i)} | ${resto.slice(i + alvo.length)}`
    }
    if (e.diaDele && comeca) { const d = plano(resto).match(DIA_MES); if (d) resto = `${resto.slice(0, d.index)} | ${resto.slice(d.index! + d[0].length)}` }
    for (const d of [...plano(resto).matchAll(NASC)].reverse()) resto = `${resto.slice(0, d.index)} | ${resto.slice(d.index + d[0].length)}`
    const partes = resto.split("|").map((x) => x.replace(/^[\s,.;:()/-]+|[\s,;:(/-]+$/g, "")).filter((x) => {
      const p = normalizar(x)
      return RELACAO.test(p) || (p.split(/\s+/).length > 2 && !(CITA_DADO.test(p) && p.length <= 60))
    })
    if (partes.length) linhas.push(partes.join(", "))
  }
  return { motivo: linhas.join("\n") || null, conferir }
}

function anotar(estado: Estado, entradas: Entrada[]): Estado {
  const e: Estado = { ...estado }
  for (const entrada of entradas) {
    // Editou a mensagem ou disse que a data estava errada: vale a nova
    if ((e.dupla || e.ofereceuDupla) && (pareceDados(entrada.texto) || (!entrada.texto.includes("?") && comNome(entrada.texto)))) e.dadosDupla = [...(e.dadosDupla ?? []), entrada.texto.trim().slice(0, 300)].slice(-10)
    const lida = entrada.texto.match(DATA_ESCRITA)
    const nova = lida && lerNascimento(normalizar(lida[0]))
    const cor = normalizar(entrada.texto)
    if (nova && e.temData && nova !== e.nascimento && !/\b(ele|dele)\b/.test(cor) && (entrada.editada ? !e.nascimentoDele || e.nascimentoDele !== nova : /\b(corrig\w+|errei|errad[ao]|minha data( certa| correta)?|data certa|data correta|na verdade)\b/.test(cor))) {
      const donaDoNome = e.nomeDele && cor.includes(normalizar(e.nomeDele)) && !(e.nome && cor.includes(e.nome.split(" ")[0]))
      if (donaDoNome) e.nascimentoDele = nova
      else { e.nascimento = nova; e.corrigiuData = true }
      continue
    }
    if (entrada.editada && !nova && e.nomeCompleto) continue
    // Mensagem nova volta a ser sobre ela ("ele me traiu" e depois o nome dela), a não ser que
    // tenha acabado de dizer o nome dele e falte a data dele
    if (!e.nomeCompleto || !(e.nomeDele && !e.nascimentoDele) || (e.pediuDados && !e.temData)) e.dono = !e.nome && e.nomeDele && !e.nascimentoDele && !e.pediuDados ? "ele" : "ela"
    // Pergunta não é nome ("é sigiloso?")
    const semPergunta = entrada.texto.replace(/[^\n.,;!?]*\?/g, (m) => (/\d{2}|\b(nome|chama|chamo)\b/i.test(m) ? m : " | "))
    const texto = normalizar(semPergunta.replace(/[\n,;:()]+|\.\s/g, " | ").replace(/\p{Extended_Pictographic}/gu, " "))
      .replace(/\b(o|meu|e|eo)nome(?=dele\b|dela\b|completo\b|\b)/g, (_, x) => `${x === "eo" ? "e o" : x} nome`).replace(/\bnome(dele|dela|completo)\b/g, "nome $1").replace(/\bmeu (no|nom|nme|noem|mome|nomr|nim)( e| eh)?\b/g, "meu nome").replace(/\b(dele|dela)(e|eh)\b/g, "$1 e") // digitou grudado
      .replace(DELE, " | @ele $& | ").replace(MEU, " | @ela $& ").replace(NASC, "$& | ")
    let logoDepois = false, explicito = false, peloNome = false
    // Cliente homem de verdade: disse "meu nome é", ou repetiu o nome quando o bot pediu o dela
    const homemMesmo = /\b(meu nome|me chamo|sou o)\b/.test(texto) || Boolean(estado.pediuDados && estado.nomeDele)
    // "Erica Rosa e Paulo Reis 20/05/1990 e 13/11/1988": as duas pessoas juntas
    const duplas = (texto.match(NASC) ?? []).length > 1
    for (const parte of texto.split("|")) {
      if (parte.includes("@ele")) { e.dono = "ele"; logoDepois = true; explicito = /\bnome\b/.test(parte); continue }
      const cabeca = parte.replace("@ela", " ").replace(NASC, " ").replace(ROTULO, " ").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim().replace(/^e /, "")
      // Leva duas leituras: o segundo homem não pode virar ela, nem trocar o primeiro
      const doisHomens = e.dupla && !e.nomeDele && palavrasDe(cabeca)
      if (doisHomens && doisHomens.every((x) => nomeDeHomem(x)) && !NAO_E_NOME.test(cabeca)) {
        const datas = (texto.match(NASC) ?? []).map((x) => lerNascimento(x))
        Object.assign(e, { dono: "ele", nomeDele: embelezar(doisHomens[0], entrada.texto), nomeOutro: embelezar(doisHomens[1], entrada.texto), nascimentoDele: e.nascimentoDele ?? datas[0] ?? undefined })
        break
      }
      if (e.dupla && e.nomeDele && nomeDeHomem(cabeca) && cabeca.split(" ").length <= 7 && !NAO_E_NOME.test(cabeca) && !normalizar(e.nomeDele).startsWith(cabeca.split(" ")[0])) {
        e.nomeOutro ??= embelezar(cabeca, entrada.texto)
        e.dono = "ela"
        break
      }
      const deHomem = !homemMesmo && !e.nomeDele && nomeDeHomem(cabeca) && cabeca.split(" ").length <= 7 && !NAO_E_NOME.test(cabeca) && !palavrasDe(cabeca)
        && (cabeca.split(" ").length > 1 || NASC.test(parte)) && (comMaiuscula(cabeca, entrada.texto) || (texto.match(NASC) ?? []).length > 0)
      if (deHomem) { e.dono = "ele"; explicito = true; peloNome = true }
      // Depois do nome dele veio um nome de mulher: agora é ela
      else if (peloNome && !e.nomeCompleto && cabeca.split(" ").length > 1 && !nomeDeHomem(cabeca) && !NAO_E_NOME.test(cabeca)) { e.dono = "ela"; peloNome = false }
      const coladoNoEle = logoDepois || deHomem // "ele Rafa"
      if (parte.trim()) logoDepois = false
      if (parte.includes("@ela")) e.dono = "ela"
      const p = parte.replace("@ela", " ")
      const data = p.match(NASC)?.map((x) => lerNascimento(x)).find(Boolean)
      if (data && e.dono === "ele") e.nascimentoDele ??= data
      else if (data && !e.temData) { e.temData = true; e.nascimento = data; if (e.nascimentoDele === data) e.nascimentoDele = undefined }
      else if (data && data !== e.nascimento) e.nascimentoDele ??= data
      // "Marcela de Castro Lima 20 de maio": nome e dia sem o ano também são os dados dela ou dele
      const dia = data || /\bou\b/.test(p) ? undefined : p.match(DIA_MES)?.[0].trim()
      const antesDoDia = dia ? p.replace(DIA_MES, " ").replace(ROTULO, " ").replace(/[^a-z' ]/g, " ").replace(/\s+/g, " ").trim() : ""
      const nomeEDia = Boolean(dia) && antesDoDia.split(" ").length > 1 && !NAO_E_NOME.test(antesDoDia) && (duplas || (texto.match(NASC) ?? []).length > 0 || comMaiuscula(antesDoDia.split(" ")[0], entrada.texto))
      if (dia && !antesDoDia && e.temData && e.nomeDele && !e.nascimentoDele) e.diaDele ??= dia
      const inteiras = (nomeEDia ? p.replace(DIA_MES, " ") : p).replace(NASC, " ").replace(/\b\d{1,2}\s*[/.-]\s*\d{1,2}\b/g, " ").replace(ROTULO, " ").replace(/^\s*((se chama|chamado|chama|e|eh|o|a|so)\s+)+/, " ").replace(/[.!?*_-]/g, " ").replace(/\s+/g, " ").trim()
      // "me chamo Kelly Barros tenho 34 anos": o nome vai até a primeira palavra que não é nome
      const casal = duplas && !e.nome && palavrasDe(inteiras)
      if (casal && !NAO_E_NOME.test(inteiras)) {
        const [ela, dele] = nomeDeHomem(casal[0]) && !nomeDeHomem(casal[1]) ? [casal[1], casal[0]] : casal
        Object.assign(e, { nome: ela, nomeBonito: embelezar(ela, entrada.texto), nomeCompleto: true, nomeDele: e.nomeDele ?? embelezar(dele, entrada.texto) })
        continue
      }
      const corte = coladoNoEle && NAO_E_NOME.test(inteiras.split(" ").slice(2).join(" ")) && !NAO_E_NOME.test(inteiras.split(" ").slice(0, 2).join(" ")) ? inteiras.split(" ").findIndex((x) => NAO_E_NOME.test(x)) : /\b(meu nome|me chamo|sou a)\b/.test(p) ? inteiras.split(" ").findIndex((x) => NAO_E_NOME.test(x) || /\d/.test(x)) : -1
      const palavras = corte > 0 ? inteiras.split(" ").slice(0, corte).join(" ") : inteiras
      if (/^moro\b/.test(palavras)) continue
      if (!palavras || !/^[a-z' ]+$/.test(palavras) || NAO_E_NOME.test(palavras.replace(SOBRENOME_DIAS, "silva"))) continue
      const nomes = palavras.split(" ").filter((x) => !CONECTOR.test(x))
      if (!nomes.length || nomes.length > 7 || nomes.some((x) => x.length < 2)) continue
      if (nomes.length === 1 && CERTO_ERRADO.test(palavras)) continue
      // Tinha pegado uma palavra solta como nome, e agora veio o nome inteiro: vale o inteiro
      if (e.dono === "ela" && e.nome && !e.nomeCompleto && !e.nome.includes(" ") && nomes.length >= 3 && !nomes.includes(e.nome) && !SOBRENOME.test(nomes[0]) && !nomeDeHomem(palavras) && comMaiuscula(palavras, entrada.texto)) {
        Object.assign(e, { nome: nomes.join(" "), nomeBonito: embelezar(palavras, entrada.texto), nomeCompleto: true })
        continue
      }
      // Fora da hora dos dados, uma palavra solta não é nome
      if (nomes.length === 1 && e.passo === "formato" && !data && !/\b(nome|chamo)\b/.test(texto) && !(coladoNoEle && e.temData && comMaiuscula(palavras, entrada.texto))) continue
      if (nomes.length > 1 && e.passo === "formato" && !data && !/\b(nome|chamo)\b/.test(texto) && !comMaiuscula(palavras, entrada.texto)) continue
      // "meu nome é Claudia Tavares" vale mais do que o que ele tinha entendido antes
      if (e.dono === "ela" && nomes.length > 1 && /\b(meu nome|me chamo)\b/.test(p)) {
        e.nome = nomes.join(" ")
        e.nomeBonito = embelezar(palavras, entrada.texto)
        e.nomeCompleto = !(nomes.length === 2 && nomes.every((x) => COMPOSTO.test(x)))
        continue
      }
      // Já deu o nome dele, e agora veio um nome inteiro de mulher: é o dela
      if (e.dono === "ele" && e.nomeDele && !e.nome && !explicito && nomes.length > 1 && !nomeDeHomem(palavras) && !SOBRENOME.test(nomes[0]) && !normalizar(e.nomeDele).includes(nomes[0]) && comMaiuscula(palavras, entrada.texto)) e.dono = "ela"
      if (e.dono === "ele" || e.nomeCompleto) {
        // Nome dele: só com cara de nome ("ele sumiu" não é), e nunca o dela repetido
        const dela = e.nome?.split(" ")[0]
        const certeza = nomes.length > 1 || (coladoNoEle && /[a-z]/.test(entrada.texto) && !/(amos|emos|ando|endo|indo|ado|ido|ei|ou|iu)$/.test(palavras)) || Boolean(data) || /\b(nome|chama|sobre)\b|\bdele\s*\|\s*e\b/.test(texto)
        // Acabou de perguntar o nome dele: vale "josé", sozinho e minúsculo
        const respondeu = Boolean(e.pediuDele && e.aguardaDados) && nomes.length === 1 && !/(amos|emos|ando|endo|indo|ado|ido|ei|ou|iu)$|^(precisa|precisava|obrigatorio|necessario|manda|envia|certeza|claro|beleza|blz|ele|dele|desculpa|jura|serio)$/.test(palavras)
        if (!e.nomeDele && nomes[0] !== dela && !(e.pediuDele && RELACAO.test(palavras)) && (respondeu || (explicito && coladoNoEle && nomes.length <= 4 && !/(ando|endo|indo|ado|ido|ou|iu)$/.test(palavras)) || ((certeza || (e.pediuDele && nomes.length === 1)) && (comMaiuscula(palavras, entrada.texto) || ((Boolean(data) || nomeEDia) && nomes.length > 1) || (duplas && nomes.length > 1 && comMaiuscula(palavras.split(" ")[0], entrada.texto)))))) {
          e.nomeDele = embelezar(palavras, entrada.texto)
          if (nomeEDia && !e.nascimentoDele) e.diaDele ??= dia
        }
        continue
      }
      // "Bruna" antes e "Souza" agora: junta. Só emenda se o bot pediu, senão pode ser o nome dele.
      // Ou se ela está escrevendo picado: "Patricia", depois "Gomes de Lima"
      const picado = Boolean(e.nome && !e.nomeCompleto && !e.temData && e.passo === "dados" && texto.replace(/[|\s]+/g, " ").trim() === palavras)
      const emenda = Boolean(e.nome && (e.pediuDados || picado) && !nomes.includes(e.nome.split(" ")[0]))
      const junto = emenda ? [...e.nome!.split(" "), ...nomes] : nomes
      if (e.nome && junto.length === 1) continue
      if (e.nome && !e.pediuDados && !picado && nomes[0] !== e.nome.split(" ")[0]) continue
      const bonito = embelezar(palavras, entrada.texto)
      e.nomeBonito = emenda ? `${e.nomeBonito} ${bonito}` : bonito
      e.nome = junto.join(" ")
      e.nomeCompleto = junto.length >= 2 && !(junto.length === 2 && junto.every((x) => COMPOSTO.test(x)))
    }
    if (!e.nomeDele && e.nome && !e.dupla && DATA_ESCRITA.test(entrada.texto)) for (const l of entrada.texto.split("\n")) if (DATA_ESCRITA.test(l)) e.nomeDele ??= nomeNoComeco(e, l) ?? undefined
    if (duplas && e.nome && e.nomeDele && !estado.nome && !new RegExp(DELE.source, "i").test(normalizar(entrada.texto)) && !new RegExp(MEU.source, "i").test(normalizar(entrada.texto))) e.quemEQuem = true
    // Guarda as palavras dela para a ficha, menos a escolha do pagamento e perguntas soltas
    const t = normalizar(entrada.texto)
    const contou = RELACAO.test(t) && !/^((ta|ok|certo|sim|obrigada|bom|entao|beleza|oi),? )+(amig[ao]|amor)[.! ]*$/.test(t)
    if (e.passo === "dados" && !e.foto && /\bnao tenho (nenhuma |a )?(foto|imagem)\b/.test(t)) e.foto = "pediu"
    if (contou) e.relacao = true
    if ((e.passo === "dados" || e.aguardaDados || (e.passo === "formato" && (contou || t.length > 60 || pareceDados(entrada.texto)))) && (t.length > 3 || contou) && !(e.foto === "pediu" && t.length <= 25 && /^(nao|sim|tenho|tem|claro)\b/.test(t)) && !lerPagamentoCurto(entrada.texto) && !soCumprimento(t) && !((PIX.test(t) || LINK.test(t)) && t.length < 35) && !(t.includes("?") && t.length < 60)) {
      e.relato = `${e.relato ? e.relato + "\n" : ""}${entrada.texto.trim()}`.slice(0, 1500)
    }
  }
  return e
}

/** O que ainda falta dela, já em frase; null se está completo. */
const RELACAO = /\b(casaram|namoravam|namor(o|a|am|ada|ado|adas|ados|amos|ando|ava|avamos|ei)|casad[oa]s?|casamento|marido|espos[oa]s?|noiv[oa]s?|noivado|ficantes?|ficamos|ficando|fiquei|ex|crush|amig[oa]s?|amizade|separad[oa]s?|separamos|divorciad[oa]s?|terminamos|terminou|terminei|juntos|juntad[oa]s|rolo|enrolad[oa]s?|peguetes?|contatinho|amantes?|conhecid[oa]s?|conhecemos|conhecendo|paquera|colegas?|solteir[oa]s?|ninguem|relacionamento|largou|largamos|afastad[oa]s|nada ainda|nada serio)\b/
/** Não contou o que eles são. Se respondeu só o nome dele, pergunta mais uma vez. */
const faltaRelacao = (e: Estado) => !e.relacao && (!e.pediuRelacao || (e.pediuRelacao === "junto" && Boolean(e.nomeDele)))
const TIPOS = "Namorados, casados, ex, crush?"
const SEM_ELE = /\bnao (sei|lembro|tenho|tem|quero (falar|dizer))\b|\bninguem\b|\bsolteir[ao]\b|\b(prefiro|melhor) nao\b/
/** "tem só o nome, pode ser?", "não sei a data de nascimento dele" */
const SO_NOME = /\b(so|somente|apenas) ((eu )?(tenho|sei) )?(o |pelo )?(primeiro )?nome\b|\b(tenho|tem|sei) (so|somente|apenas) (o )?(primeiro )?nome\b|\bnao (sei|lembro|tenho|faco ideia)( \w+){0,4} (data|nascimento|aniversario|nasceu)\b|\bsem (a )?data\b/
const SO_NOME_G = new RegExp(SO_NOME.source, "g")
const FALA_COMPROVANTE = /\b(comprovante|paguei|pago|pagamento|transferi|fiz o pix)\b/
const FALA_FOTO_DELE = /\b(foto|ele|dele|ela|dela|crush|namorad[oa]|marido|ex)\b/
/** Sabe o nome dele mas não o nascimento: pergunta uma vez se tem foto. */
const faltaFoto = (e: Estado) => Boolean(e.nomeDele) && !e.nascimentoDele && !e.diaDele && !e.foto
/** Não veio nada da outra pessoa e ainda não perguntou. */
const faltaEle = (e: Estado) => !e.nomeDele && !e.nascimentoDele && !e.pediuDele && !SEM_ELE.test(normalizar(e.relato ?? "").replace(SO_NOME_G, " "))
const deQuem = (e: Estado) => e.parceira || /\b(namorada|esposa|minha ex|minha mulher|nome dela)\b/.test(normalizar(e.relato ?? "")) ? "dela" : "dele"
export function faltaDados(e: Estado): string | null {
  if (!e.nomeCompleto && !e.temData) return e.nome ? "o seu sobrenome e a sua data de nascimento" : "o seu nome completo e a sua data de nascimento"
  if (!e.nomeCompleto) return e.nome ? "o seu sobrenome" : "o seu nome completo"
  if (!e.temData) return "a sua data de nascimento, com dia, mês e ano"
  return null
}

/** "tá tudo aqui", "já mandei os dados", "está ali em cima" */
const JA_MANDOU = /\b(ja|acabei de) (te |lhe )?(mand\w+|envi\w+|pass\w+|escrev\w+|falei|disse|coloquei)\b|\b(ta|esta|estao|tao) (tudo |todos |ai |tudo ai )?(aqui|ai|ali|acima|(ai |ali )?em cima)\b|^(e )?(so )?(isso|esses|so isso)( mesmo| ai)?[.! ]*$|\b(mandei|enviei|passei) (tudo|ai|ali|acima|em cima|(os |meus |nossos )?dados)\b/
const ESPERA = /^(so )?(um |1 )?(espera|pera|perai|pera ai|calma|volto ja|ja volto|minut\w+|momento|momentinho|instante|(eu )?(to|tou|estou) (no trabalho|trabalhando|ocupada|dirigindo|na rua)|ja (te )?(respondo|chamo|falo|volto))\b/
const SEM_PIX = /\bnao (tenho|uso|consigo( fazer)?|quero|faco) (o |por |no )?pix\b/

// ---- A conversa ----

const parar = (estado: Estado, motivo: string, mensagens: string[] = []): Saida => ({
  mensagens,
  estado: { ...estado, passo: "humano", motivo },
})

const CARO = /\b(muito caro|caro|sem dinheiro|sem condicoes)\b/
const pausar = (e: Estado, motivo = "não quis agora"): Saida => ({ mensagens: ["Claro, meu bem, fico à disposição, tá? Qualquer coisa é só chamar 💜"], estado: { ...e, pausou: true, motivo } })

const AGRADECE = /\b(obrigad[ao]|obg|brigad[ao]|gratidao|agradeco|agradecid[ao]|valeu|vlw)\b/
const AGRADECE_E_SAI = /\b(obrigad[ao]|obg|brigad[ao]|gratidao|agradeco|valeu)( mesmo)? (pel[ao]s?|por|a) (\w+ )?(informac\w+|atenc\w+|retorno|explica\w+|atendimento|responder)\b/
const LARGA = /\b(deixa|esquece|fica (pra|para) (a )?proxima|nao vou querer|nao quero mais|desisto|desisti)\b/
const SO_HOJE = /\b(queria|quero|precisava|preciso|gostaria|era|seria|so)\b[^.!?]{0,25}\b(hoje|agora)\b/
/** Agradeceu, largou, ou só queria para hoje e não tem: agradece também e encerra, sem insistir no horário. */
function encerrou(t: string, e: Estado, c: Contexto): Saida | null {
  if (!t || t.length > 140 || e.recebeu) return null
  if (["formato", "dados"].includes(e.passo)) return t.length <= 80 && AGRADECE_E_SAI.test(t) && !t.includes("?") && !SIM.test(t) && !lerFormato(t) && !PIX.test(t) && !LINK.test(t) && !DATA.test(t) ? pausar(e) : null
  if (e.passo !== "horario" || e.esperandoDados || e.horarioAntes || DATA.test(t) || PIX.test(t) || LINK.test(t) || lerFormato(t)) return null
  const pref = lerPreferencia(t, c.agora)
  const hoje = diaBsb(c.agora)
  const semHoje = (querAgora(t) || pref?.dia === hoje) && !c.livres.some((d) => diaBsb(d) === hoje)
  const jaDisse = e.insistiu?.dia === hoje
  const pergunta = t.includes("?")
  const saiu = AGRADECE.test(t) || LARGA.test(t)
  if (semHoje) {
    if (saiu && (!pergunta || jaDisse)) return pausar(e, "só queria para hoje")
    // "não, eu queria hoje": é recusa. "queria para hoje" sozinho ainda recebe a resposta, uma vez
    const recusa = !pergunta && SO_HOJE.test(t) && (jaDisse || /^(ah+,? |poxa,? |puxa,? )*(nao|n|nn|que pena|pena)\b/.test(t))
    return recusa && !(AFLITA.test(t) && !e.acolheu) ? pausar(e, "só queria para hoje") : null
  }
  if (pergunta || !AGRADECE.test(t)) return null
  const limpo = t.replace(/\bnao (tem|ha) (nenhum )?problema\b|\bnao precisa\b|\bnao me importo\b/g, " ").replace(/\bmas\b(?=,? (muito )?(obrigad|obg|brigad|gratidao|agradeco|valeu))/g, " ")
  if (NAO.test(limpo)) {
    const naoPode = /\bnao (posso|consigo|da|vai dar|quero|dou conta)\b/.test(limpo) && !/\b(so|mas|prefiro|queria|tem|pode ser|depois|antes|melhor|outro|outra)\b/.test(limpo)
    return naoPode || (!pref && !/\b(outro|outra|mais tarde|mais cedo|tem depois)\b/.test(limpo)) ? pausar(e) : null
  }
  return !pref && !SIM.test(limpo) ? pausar(e) : null
}

/** Voltou depois de ter dito que não queria: continua de onde parou. */
function voltou(t: string, e: Estado, entradas: Entrada[], c: Contexto): Saida {
  const limpo = t.replace(/[^a-z ]/g, " ").trim()
  if (!t || !limpo || DESISTE.test(t) || /^(ok|ta( bom| bem| certo)?|certo|beleza|blz|sim|(muito )?obrigad[ao]|obg|gratidao|agradeco|valeu|vlw|igualmente|amem|combinado|pode deixar|tchau|ate( mais| logo)?|bjs?|beijos?|boa noite|bom dia|boa tarde|eu( te)? (chamo|aviso)|(te )?(chamo|aviso))( (ok|obrigad[ao]|obg|meu bem|amor|querida|viu|ta|bom|boa noite|voce|por|enquanto|sim|te|aviso|chamo|sim))*$/.test(limpo)) return { mensagens: [], estado: e }
  // Já se despediu e ela só repete que queria hoje ("é que eu queria hoje mesmo"): não começa de novo
  if (e.motivo === "só queria para hoje" && !t.includes("?") && t.length <= 80 && (querAgora(t) || lerPreferencia(t, c.agora)?.dia === diaBsb(c.agora)) && !c.livres.some((d) => diaBsb(d) === diaBsb(c.agora))) return { mensagens: [], estado: e }
  const de: Estado = { ...e, pausou: undefined, motivo: undefined }
  const volta: Saida = { mensagens: ["Que bom que você voltou, meu bem!", retomar(de, c)], estado: de, retoma: true }
  if (/^(oi+|ola|voltei|oi voltei|pensei|decidi|mudei de ideia)\b/.test(limpo) && t.length <= 60 && !lerLeitura(t) && !lerFormato(t) && !PIX.test(t) && !LINK.test(t)) return volta
  const r = decidir(de, entradas, c)
  return r.mensagens.length || r.lembrarEmMin ? r : volta
}

function abertura(e: Estado, c: Contexto): string[] {
  return [
    `Oie meu bem, ${saudacao(c.horaLocal)}! 🌷\nTudo bem com você?`,
    `Vou te explicar como funciona a tiragem ${L(e).nome}.\nEla é uma tiragem com ${L(e).qtd} perguntas, incluindo tarot e baralho cigano.`,
    "Onde no tarot vemos as energias e sentimentos aprofundados, e no cigano vemos os acontecimentos e o cotidiano.",
    "As formas de entrega são:\n1. Foto e áudio\n2. Vídeos gravados separadamente no momento da leitura\nQual dessas você prefere?",
  ]
}

const listaPerguntas = (e: Estado) => `São estas ${L(e).qtd} perguntas, meu bem:\n${L(e).perguntas}`
const reais = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
const acrescimo = (c: Contexto) => c.link ? `No link de pagamento fica ${reais(c.link.valor)}, por causa do acréscimo do banco.` : "No link de pagamento tem um acréscimo de 3 a 5%, que é do banco."
const LINK_COM_ELA = "Claro, meu bem! No link tem um acréscimo de 3 a 5%, que é do banco, tá? Já te envio por aqui."
/** O valor do link só na primeira vez; depois, só confirma. */
const avisoLink = (e: Estado, c: Contexto) => e.disseLink ? "Então fica no link de pagamento." : acrescimo(c)
/** A chave ou o link, conforme o que ela escolheu. */
function cobranca(e: Estado, c: Contexto, antes: string): string[] {
  if (e.pagamento === "link" && c.link) {
    return [`${antes}Vou te enviar o link de pagamento.${e.disseLink ? "" : ` Ele fica ${reais(c.link.valor)}, por causa do acréscimo do banco.`}`, c.link.url, "Me envia o comprovante por aqui, tá bom? Assim que você enviar, eu confirmo o horário certinho do seu agendamento 💜"]
  }
  return [`${antes}Vou te enviar a chave. Ela é CNPJ.`, c.chavePix]
}

export const LINK_LEITURAS = "https://www.suelensilva.com.br/leituras"
const OUTRAS = /\b(outr[oa]s?|mais|quais|que|todas as|todos os|link d[aeo]s?|catalogo( de)?|lista d[aeo]s?) (tipos? de |opcoes de |opcao de )?(leituras?|jogos?|tiragens?|tiragem|servicos?|consultas?|opcoes|opcao|modelos?)\b(?! (e|eh) (essa|esta))|\b(algo|alguma|uma|leitura|tiragem|jogo|coisa) (que seja )?(bem )?(mais complet[oa]|maior|mais detalhad[oa]|menor|mais simples)\b|\bcatalogo\b|\bso (tem|faz) (essa|esta|esse)\b/

// Respostas que já estão nas perguntas frequentes do site dela
const SITE: [RegExp, string][] = [
  [/\b(quanto tempo (demora|leva|para|pra|ate)|demora (muito|quanto|pra|para)|(quando|que horas) (eu )?(recebo|vou receber|fica pront[ao]|chega)|qual (e )?o prazo|prazo de entrega|fica pronta quando)\b/, "Eu começo no horário que a gente marcar, meu bem, e te aviso por aqui assim que iniciar."],
  [/\b(e|eh) (seguro|confiavel|serio|golpe|verdade|de verdade)\b|\b(posso|da pra|da para) confiar\b|\b(nao e|tenho medo de|medo de ser) golpe\b/, "Pode ficar tranquila, meu bem. O atendimento é todo por aqui comigo, e o que você conta fica entre nós."],
  [/\b(sigilo|sigilos[oa]|confidencial|alguem (vai )?(saber|ver|descobrir)|fica entre (nos|a gente))\b/, "Sigilo total, meu bem. O que você conta fica entre nós."],
  [/\b((duvida|perguntar|pergunta)s? depois|depois (da leitura )?(posso|da pra) (perguntar|tirar))\b/, "Você tem até 7 dias para tirar dúvidas sobre a sua leitura, meu bem."],
  [/\b(quantos minutos|(qual|quanto) (o |de )?(tempo|tamanho|duracao) (d[oe]s?|cada) videos?|videos? (tem|dura[m]?) quanto)\b/, "Os vídeos têm de 2 a 5 minutos cada, meu bem, e são gravados só para você."],
]

/** Qual leitura a pessoa quer, pelo que ela escreveu ou pelo texto do anúncio. */
export function lerLeitura(texto: string): LeituraId | "outra" | null {
  const t = normalizar(texto)
  const achou = [
    /\balem d[oe]s? sentimentos?\b|\b(a|leitura|tiragem) d(os|as|e) sentimentos?\b|\b(6|seis) perguntas\b|\b(a|leitura|tiragem) de (r\$ ?)?97\b/.test(t) && "alem",
    /\bintenc(oes|ao) d[oea] (love|amor)\b|\blove\b|\b(3|tres) perguntas\b|\b(a|leitura|tiragem) de (r\$ ?)?(49|39|29)([,.]90)?\b/.test(t) && "love",
    /\bsintonia d[oe] amor\b|\bmapa (do amor|astral|numerologico)\b/.test(t) && "outra",
  ].filter(Boolean) as (LeituraId | "outra")[]
  return achou.length === 1 ? achou[0] : null
}

// Quem lê e responde é ela. Pega só a frase inteira, para não confundir com "vc faz a leitura hoje?" ou "vc faz leitura de trabalho?"
const O_QUE_ELA_FAZ = "(as |a |essas |essa |todas as |todas |o )?(\\d |tres |seis )?(perguntas?|leituras?|tiragem|tiragens|jogo|cartas)( todas| da leitura| dessa leitura)?"
const ELA_QUE_FAZ = new RegExp(
  "^(oi+ |ola |e |mas |mais |ai |entao |so uma duvida |me diz |amor |moca )*(" +
  "(e |eh |sera |seria )?(voce|vc|tu|ce|a suhelen|a suelen)( mesm[ao])?( e)?( que| quem)?( vai| ira| mesm[ao])* (responde|responder|respondera|faz|fazer|le|ler|tira|tirar|joga|jogar) " + O_QUE_ELA_FAZ +
  "|quem( e)?( que)?( vai| ira)? (responde|responder|faz|fazer|le|ler|tira|tirar) " + O_QUE_ELA_FAZ +
  "|" + O_QUE_ELA_FAZ + " (e|sao|quem|vai ser|e respondida|sao respondidas)( e)? (voce|vc|por voce|por vc|com voce|com vc)( mesm[ao])?( que| quem)?( responde| faz| le)?" +
  ")( mesm[ao]| ne| amor| meu bem| moca| entao| pra mim| para mim)*[?!. ]*$"
)

/** Depois da chave, quando os dados já vieram: só falta o comprovante. */
const PEDE_COMPROVANTE = "Assim que fizer, me manda o comprovante por aqui, que eu reservo o seu horário, tá bom?"
const AGUARDO = "Fico no aguardo do comprovante para confirmar o seu horário, tá bom?"

/** A pergunta que ficou em aberto, para voltar ao roteiro depois de responder outra coisa. */
function retomar(e: Estado, c: Contexto): string {
  if (e.passo === "formato") return "Você prefere foto e áudio ou vídeos?"
  if (e.passo === "dados") return e.pagamento && faltaDados(e) ? `Me manda ${faltaDados(e)}, por favor?` : forma(e)
  if (e.passo === "horario" && e.horario) return `Posso deixar ${falarHorario(new Date(e.horario), c.agora, c.foraDoBrasil)} para você?`
  if (e.passo === "horario" && e.opcoes) return "Qual desses horários fica melhor para você?"
  if (e.recebeu && faltaDados(e)) return `Me manda ${faltaDados(e)}, para eu confirmar o seu agendamento?`
  return AGUARDO
}

const PERGUNTA_AGENDA = /\b(que horas?|qual horario|quais (os )?horarios|(tem|teria|ter) (algum |outro )?(horario|vaga)|horarios? (livres?|disponive(l|is))|(quando|que dia) (voce|vc|tu|que voce|e que) (atende|pode|consegue|faz)|(voce|vc) atende (que|qual|quando|de|no|na|aos?|amanha|sabado|domingo)|(pode|poderia|consegue|da para|da pra|queria|quero|tem) (ser |fazer |pra |para )?(amanha|sabado|domingo|segunda|terca|quarta|quinta|sexta)|(queria|quero|tem|tinha|teria)( nada| algo| um horario)? (pra |para )?(antes|mais cedo|agora))\b/

/** "É 39,00?", "o valor é 39 mesmo?": o número que ela quer confirmar. Null = não é isso. */
export function valorPerguntado(t: string): number | null {
  if (t.length > 80 || DATA.test(t) || /\b(ele|ela|dele|dela|anos?|idade|horas?|minutos?|dias?|semanas?|mes(es)?)\b/.test(t)) return null
  const m = t.match(/(r\$ ?)?(?<![\d/:.,-])(\d{2,3})(?:[.,](\d{2}))?(?! ?[\d/:h%-])/)
  if (!m) return null
  const valor = Number(m[2]), pergunta = t.includes("?") || /\b(mesmo|certo|confirma\w*|ne)\b/.test(t)
  const dinheiro = Boolean(m[1] || m[3]) || /\b(valor|reais|real|pix|pago|pagar|mando|mandar|transfiro|deposito|preco|custa|total)\b/.test(t) || [39, 42, 49, 55, 60, 66, 78, 97, 98, 102, 120].includes(valor)
  return pergunta && dinheiro ? valor : null
}

/** Responde e volta ao roteiro. "Fico no aguardo do comprovante" só uma vez: repetir soa robô. */
function comRetomada(msg: string, e: Estado, c: Contexto): Saida {
  const r = retomar(e, c)
  if (r === AGUARDO && e.jaDisse?.includes(AGUARDO)) return { mensagens: [msg], estado: e, retoma: true }
  return { mensagens: [msg, r], estado: r === AGUARDO ? { ...e, jaDisse: [...(e.jaDisse ?? []), AGUARDO].slice(-8) } : e, retoma: true }
}

/** Saiu do roteiro: responde o que perguntou e volta para onde estava. Null = não é interrupção. */
function interrupcao(t: string, estado: Estado, entradas: Entrada[], c: Contexto): Saida | null {
  const antes = entradas.length > 0 && entradas.every((e) => e.antes)
  const passo = estado.passo
  const curto = t.length <= 120
  const n = estado.interrupcoes ?? 0
  const de: Estado = { ...estado, interrupcoes: n + 1 }
  const volta = (msg: string): Saida => n >= 6
    ? parar(de, "muitas perguntas fora do roteiro")
    : comRetomada(msg, de, c)

  // Conferindo o valor antes de pagar: confirma, e diz que a chave é aquela mesma
  const perguntou = valorPerguntado(t)
  if (perguntou !== null && !(LINK.test(t) && !c.link)) {
    de.passouValor = true
    const noLink = Boolean(c.link) && !PIX.test(t) && (estado.pagamento === "link" || LINK.test(t))
    const certo = noLink ? c.link!.valor : totalDe(estado)
    const frase = perguntou === Math.floor(certo) ? `Isso, meu bem, é ${reais(certo)} mesmo.`
      : noLink && perguntou === totalDe(estado) ? `No Pix é ${reais(perguntou)}, meu bem. No link fica ${reais(certo)}, por causa do acréscimo do banco.`
      : `O valor é ${reais(certo)}, meu bem.`
    if (passo === "comprovante" && estado.enviado && !estado.recebeu) {
      return { mensagens: [frase, `${estado.pagamento === "link" ? "Pode pagar nesse link que eu te enviei." : "Pode fazer nessa chave que eu te enviei, a do CNPJ."} Assim que fizer, me manda o comprovante por aqui, tá bom?`], estado: de, retoma: true }
    }
    return volta(frase)
  }
  // "se for foto e vídeo tem que agendar horário também?"
  if (curto && t.includes("?") && /\b(tem|tenho|precisa|preciso|necessario|e preciso) (que )?(de )?(agendar|marcar)( (um |o )?(horario|hora|dia))?\b/.test(t)) {
    de.explicouOnline = true
    return volta("Sim, meu bem, mas é só para eu iniciar o seu atendimento. Você não precisa estar online na hora, e vê quando quiser.")
  }

  if (t.length <= 90 && OUTRAS.test(t) && !(passo === "horario" && !/\b(leituras?|tiragens?|tiragem|jogos?|servicos?|complet[oa]|link|catalogo|essa)\b/.test(t)) && !/\b(ja fiz|fiz com|outra tarolog\w+|ele|dele)\b/.test(t) && (passo !== "dados" || t.includes("?") || t.length <= 45)) {
    return {
      mensagens: ["Claro, meu bem, vou te enviar o link com todas as leituras.", LINK_LEITURAS, `Me conta: você quer seguir com a ${L(estado).nome} ou gostou mais de outra?`],
      estado: { ...de, enviouLink: true },
    }
  }
  // "faz de trabalho também?": o site tem leituras de trabalho e de dinheiro
  if (t.length <= 70 && t.includes("?") && /\b(faz|tem|joga|le|fazem|serve|da (pra|para) (ver|saber)|ve)\b.{0,25}\b(trabalho|emprego|profissional|carreira|financeir[ao]|dinheiro|financas)\b/.test(t)) {
    return {
      mensagens: ["Faço sim, meu bem! Vou te enviar o link com todas as leituras.", LINK_LEITURAS, `Me conta: você quer seguir com a ${L(estado).nome} ou gostou mais de outra?`],
      estado: { ...de, enviouLink: true },
    }
  }
  // Mudou de ideia sobre o formato depois de já ter escolhido
  if (passo !== "formato" && t.length <= 60 && ((/\b(prefiro|na verdade|mudei|mudar|troca|trocar|melhor|quero)\b/.test(t) && !t.includes("?")) || /^(nao|n|ops|errei|alias|desculpa|ah|pode ser|da (pra|para) ser|posso trocar)( nao)?[,. ]+(e |eh |o |a |em |por |de |pra |para |pode ser )*(video|videos|foto|foto e audio)( gravados?)?( mesmo| meu bem| por favor)?[?!. ]*$/.test(t))) {
    const f = lerFormato(t.replace(/\d+/g, " "))
    if (f === "Foto e áudio" || f === "Vídeo gravado") {
      return { mensagens: [`Prontinho, meu bem! Fica em ${f === "Foto e áudio" ? "foto e áudio" : "vídeos"}.`, retomar(de, c)], estado: { ...de, formato: f } }
    }
  }
  if (curto && /\bboleto\b/.test(t) && !PIX.test(t)) return volta("Boleto eu não trabalho, meu bem. Pode ser Pix ou link de pagamento, com cartão.")
  if (curto && c.link && /\b(parcela\w*|dividir|em \d+ ?x|\d+ vezes)\b/.test(t)) return volta(`No link de pagamento você paga com cartão, meu bem, e as opções aparecem na tela.${de.disseLink ? "" : ` ${acrescimo(c)}`}`)
  if (curto && c.link && pedePreco(t) && LINK.test(t) && !PIX.test(t)) return volta(acrescimo(c)) // "quanto fica no link?"
  if (pedePreco(t)) { de.passouValor = true; return volta(estado.dupla ? `As duas leituras ficam ${reais(totalDe(estado))}, meu bem.` : estado.extras ? `Com ${maisPerguntas(estado.extras)}, fica ${reais(totalDe(estado))}, meu bem.` : L(estado).resposta) }
  if (curto) for (const [re, resposta] of SITE) {
    if (re.test(t) && (passo !== "dados" || t.includes("?")) && !/\b(ele|dele)\b/.test(t)) return volta(resposta)
  }
  if (curto && /\b(quais|qual|que|quantas) (sao |e |as |sao as )*(6 |seis |3 |tres )?perguntas\b|\bposso (saber|ver) as perguntas\b/.test(t)) return volta(listaPerguntas(estado))
  if (!antes && curto && passo !== "dados" && /\b(como (que )?(funciona|e feit[ao])|como e (a|essa) (leitura|tiragem)|me explica|explica (melhor|de novo)|nao entendi|(saber|quero|queria) mais (sobre|informac\w*|detalhes?)|o que (vem|inclui|tem) n\w+ (leitura|tiragem))\b/.test(t)) return volta(listaPerguntas(estado))
  if (!antes && passo === "dados" && t.length <= 60 && /\bcomo (que )?funciona\b|\bnao entendi\b/.test(t)) return volta(listaPerguntas(estado))
  if (passo === "formato" && curto && /\b(formas? de pagamento|como (eu )?(pago|faco (o|para|pra) paga\w*)|(aceita|pode ser|posso pagar|pagar|tem) (no |por |com |em )?(pix|cartao|credito|debito|link|boleto))\b/.test(t)) return volta(`Você pode pagar por Pix ou link de pagamento, meu bem. ${acrescimo(c)}`)
  // "é online?", "vai ser ao vivo?": explica como e quando ela grava
  if (curto && /\b(online|on line|ao vivo|por (video)?chamada|por ligacao|chamada de video)\b/.test(t) && !/\b(presencial|pessoalmente|ele|dele|conhec\w+)\b/.test(t) && (t.includes("?") || (passo !== "dados" && t.length <= 40))) {
    // Duas mensagens curtas, com as palavras dela: ninguém lê mensagem grande
    const n = L(estado).qtd * (estado.dupla ? 2 : 1) + (estado.extras ?? 0)
    const inicio = /\b(online|on line)\b/.test(t) ? "Sim, meu bem!" : "Não é ao vivo, meu bem."
    const jeito = estado.formato === "Vídeo gravado" ? "com vídeos gravados" : estado.formato ? "com foto e áudio" : "com vídeos gravados ou foto e áudio"
    const recebe = estado.formato === "Foto e áudio" ? "Você vai receber a foto das cartas, e eu te explico tudo por áudio."
      : `${estado.formato ? "Você vai receber" : "Em vídeo, você recebe"} ${n} vídeos gravados separadamente, detalhados, um para cada pergunta.`
    const r = volta(`${inicio} O meu atendimento é online, ${jeito}, tá?`)
    if (r.estado.passo === "humano") return r
    // Esperando o comprovante, não cobra de novo
    return { ...r, mensagens: [r.mensagens[0], recebe, ...(passo === "comprovante" ? [] : r.mensagens.slice(1))], retoma: passo !== "comprovante" }
  }
  if (curto && /\b(presencial|pessoalmente|a distancia|onde (voce|vc) (atende|fica)|qual (o )?endereco|por ligacao|por chamada|ao vivo)\b/.test(t) && (t.includes("?") || (passo !== "dados" && t.length <= 40))) {
    return volta("É tudo por aqui pelo WhatsApp, meu bem. Você recebe a leitura em foto e áudio ou em vídeos gravados.")
  }
  // Perguntou de horário antes da hora de escolher
  if ((passo === "formato" || passo === "dados") && !DATA.test(t) && (PEDE_HOJE.test(t) || (t.length <= 60 && (PERGUNTA_AGENDA.test(t) || (/\btem\b.*\?/.test(t) && !/\b(ele|ela|foto|pix)\b/.test(t) && (/\b(mais (tarde|cedo)|outro (horario|dia))\b/.test(t) || lerPreferencia(t, c.agora))) || /^(e |nao |sim |oi )*(agora|hoje|amanha|antes)\s*\?*$/.test(t))))) {
    const pref = lerPreferencia(t, c.agora)
    const hoje = querAgora(t) || pref?.dia === diaBsb(c.agora)
    const certo = pref && c.livres.find((d) => combina(d, pref))
    const h = sobreHoje(c)
    if (!h) return parar(de, "sem horário livre para oferecer")
    const quando = (d: Date) => falarHorario(d, c.agora, c.foraDoBrasil)
    if (hoje && AFLITA.test(t) && !de.acolheu) { de.acolheu = true; return volta(acolher(c, h.d).join(" ")) }
    if (hoje) {
      // Insistiu: outra resposta. A mesma frase seria barrada no envio e ela ficaria no vácuo
      const vez = de.insistiu?.dia === diaBsb(c.agora) ? de.insistiu.n + 1 : 1
      de.insistiu = { dia: diaBsb(c.agora), n: vez }
      if (vez === 1 || diaBsb(h.d) === diaBsb(c.agora)) return volta(h.frase)
      if (vez > 3) return { mensagens: [], estado: de }
      const escolhe = passo === "formato" ? "me diz qual dos dois formatos você prefere" : "já me diz"
      return {
        mensagens: vez === 2
          ? ["Eu entendo a tua frustração, meu bem, mas para hoje não tem mesmo.", `O próximo que eu tenho é ${quando(h.d)}. Se der para você, ${escolhe}, que a gente deixa reservado, tá?`]
          : [`Eu não consigo fazer encaixe, meu bem. O mais cedo que eu tenho é mesmo ${quando(h.d)}.`],
        estado: de,
      }
    }
    if (certo) return volta(`Tenho sim, meu bem: ${quando(certo)}. Já combinamos direitinho.`)
    return volta(`${pref ? "Nesse eu não tenho, meu bem. " : ""}O primeiro horário que eu tenho é ${quando(h.d)}.`)
  }
  return null
}

/** Pergunta que ele não sabe: não enrola. Fica quieto, anota para ela responder, e continua se a pessoa seguir. */
function naoSei(t: string, estado: Estado): Saida {
  return { mensagens: [], estado: { ...estado, duvidas: [...(estado.duvidas ?? []), t.slice(0, 200)].slice(-10) } }
}

/** O que falta, pedido DEPOIS da chave ou do link: a venda nunca fica esperando dado. */
function pedirDepois(e: Estado): { pergunta: string; muda: Partial<Estado> } | null {
  const r = pedirDadosDepois(e)
  if (e.formato || e.passo === "formato") return r
  const formato = "você prefere foto e áudio ou vídeos?"
  return r ? { ...r, pergunta: `${r.pergunta} E me diz também: ${formato}` } : { pergunta: `Enquanto isso, me diz: ${formato}`, muda: {} }
}
function pedirDadosDepois(e: Estado): { pergunta: string; muda: Partial<Estado> } | null {
  const falta = faltaDados(e)
  const semEle = faltaEle(e)
  const semRelacao = faltaRelacao(e)
  const muda: Partial<Estado> = { aguardaDados: true, pediuDele: e.pediuDele || semEle, pediuRelacao: !semRelacao ? e.pediuRelacao : semEle ? "junto" : "sim" }
  const relacao = semRelacao ? ` E me conta o que vocês são hoje. ${TIPOS}` : ""
  if (falta) return { pergunta: `Para confirmar o seu agendamento, só preciso que você me mande também ${falta}${semEle ? `, e o nome ${deQuem(e)}` : ""}, tá bom?${relacao}`, muda: { ...muda, pediuDados: (e.pediuDados ?? 0) + 1 } }
  if (semEle) return { pergunta: `Enquanto isso, me manda também o nome ${deQuem(e)}, e a data de nascimento se souber?${relacao}`, muda }
  if (semRelacao) return { pergunta: `Enquanto isso, me conta: o que vocês são hoje? ${TIPOS}`, muda }
  if (faltaFoto(e)) return { pergunta: `Sem a data de nascimento ${deQuem(e)} não tem problema, tá? Tem alguma foto ${deQuem(e)}?`, muda: { ...muda, foto: "pediu" } }
  return null
}

const ATE_LOGO = "Assim que eu iniciar o seu atendimento, eu te aviso por aqui 😘"
const FOLDER_OU_SUAS = "Deixa eu te perguntar, você quer fazer as perguntas do folder mesmo ou prefere mandar as suas?"

/** Já agendada, respondendo se quer as perguntas do folder ou as próprias. As próprias vão para a ficha (bot.ts). */
function escolherPerguntas(e: Estado, entradas: Entrada[]): Saida {
  const texto = entradas.map((x) => x.texto).filter(Boolean).join("\n")
  const t = normalizar(texto)
  const quieto: Saida = { mensagens: [], estado: e }
  if (RISCO.test(t)) return parar(e, "URGENTE: falou em se machucar", [CVV])
  if (ROBO.test(t)) return parar(e, "perguntou se é robô")
  if (RECLAMA.test(t)) return parar(e, "reclamação")
  if (!t) {
    if (!entradas.some((x) => x.tipo === "audio") || e.avisouAudio) return quieto
    return { mensagens: ["Meu bem, agora eu não consigo ouvir áudio. Consegue me escrever por aqui?"], estado: { ...e, avisouAudio: true } }
  }
  const fechar = (antes: string): Saida => ({
    mensagens: e.despediu ? (antes ? [`${antes} 😘`] : []) : [...(antes ? [antes] : []), ATE_LOGO],
    estado: { ...e, escolhe: undefined, despediu: true },
  })
  const novas = perguntasEscolhidas(texto, e)
  if (novas.length) {
    const r = fechar("Anotado, meu bem!")
    return { ...r, estado: { ...r.estado, escolhe: "anotou", perguntasDela: juntarPerguntas(e.perguntasDela ?? [], novas) } }
  }
  if (DELICADO.test(t)) return parar(e, "assunto delicado")
  if (t.length <= 100 && (/\b(quais|qual|que) (sao |e |as |sao as |eram )*(6 |seis |3 |tres )?(perguntas|folder)\b|\bnao (vi|lembro|sei|recebi)\b.*\b(folder|perguntas|quais)\b|\b(ver|mostra|manda) (as perguntas|o folder)\b|^(quais|que folder|como assim)[? ]*$/.test(t))) {
    return { mensagens: [listaPerguntas(e), "Quer essas mesmo ou prefere mandar as suas?"], estado: e }
  }
  const mandar = (): Saida => {
    if (e.escolhe === "dela") return quieto // já disse que pode mandar: espera
    const n = L(e).qtd * (e.dupla ? 2 : 1) + (e.extras ?? 0)
    return { mensagens: [`Pode mandar, meu bem! São ${n} perguntas, tá?`], estado: { ...e, escolhe: "dela" } }
  }
  const naoTem = /\bnao (tenho|quero|sei|precisa|vou|pensei)\b/.test(t)
  if (!naoTem && /\b(minhas?|propri[ao]s?|personalizadas?|mando|envio|escrevo|(mudar|trocar) (as|de) perguntas?)\b/.test(t)) return mandar()
  if (t.length <= 100 && ((!t.includes("?") && /\bmesm[ao]s?\b/.test(t)) || /\b(fold\w*|anuncio|essas|suas|del[ae]s|padrao|tanto faz|qualquer|primeiras?)\b|\b(da|na) (leitura|tiragem|imagem|foto)\b|\b(voce|vc) (que )?(sabe|escolhe)\b/.test(t) || (naoTem && !t.includes("?")))) return fechar("Perfeito, meu bem!")
  if (!naoTem && /\b(mandar|enviar|escrever|mando|envio|escrevo|elaborar|segunda|outras)\b/.test(t) && !t.includes("?")) return mandar()
  if (e.escolhe !== "dela" && t.length <= 60 && !t.includes("?") && (SIM.test(t) || soCumprimento(t) || /\bobrigad[ao]\b|^(pode ser|ok|ta|certo|combinado|blz|beleza)\b/.test(t))) return fechar("")
  return quieto // outro assunto: quem responde é a Suhelen
}

/** Escolhendo as perguntas, vale também trabalho, família, casa; não só as que falam dele. */
export function perguntasEscolhidas(texto: string, e: Estado): string[] {
  const certas = perguntasDaLeitura(texto)
  if (!e.escolhe) return certas
  return texto.split(/\n+|(?<=\?)\s+/).map((x) => x.trim()).filter((x) => x.length >= 10 && x.length <= 300).filter((x) => {
    const semNumero = x.replace(/^\d{1,2}\s*[-.)]\s*/, "")
    if (certas.includes(semNumero)) return true
    const n = normalizar(semNumero)
    // Antes de dizer que vai mandar as dela, "vai demorar?" não é pergunta da leitura
    const pergunta = e.escolhe === "dela" ? E_PERGUNTA.test(n) : E_PERGUNTA.test(n.replace(/\?/g, "")) || (n.includes("?") && /\b(vou|vamos|minhas?|meus?)\b/.test(n))
    return (semNumero !== x || pergunta || /^sobre /.test(n)) && !DATA.test(n) && !NAO_E_DA_LEITURA.test(n)
      && !/\b(que horas|voce|vc|folder|posso|pode ser|assim|quantas|mandar|enviar|demorar|receber|mudar o|remarcar|atender|atendimento|avis\w+)\b/.test(n)
  }).map((x) => x.replace(/^\d{1,2}\s*[-.)]\s*/, ""))
}

/** Última do bot. Confirma o agendamento, não o pagamento: o Pix quem confere é ela. */
export function concluir(e: Estado, c: Contexto): Saida {
  const conferirDados = Boolean(faltaDados(e))
  // Já mandou as perguntas dela, ou é a Suhelen quem está conversando: não pergunta
  const pergunta = !e.perguntasDela?.length && !e.soComprovante && !e.agendado
  return {
    mensagens: [confirmado(e, c), pergunta ? FOLDER_OU_SUAS : ATE_LOGO],
    ...(pergunta ? { lembrarEmMin: 20 } : {}),
    estado: { ...e, passo: "fim", ...(pergunta ? { escolhe: "esperando" as const } : {}), conferirDados, aguardaDados: false, motivo: conferirDados ? "comprovante para conferir, e conferir nome e nascimento dela" : "comprovante para conferir" },
  }
}

/** A chave já foi e ela está mandando o que faltava. Null = está falando de outra coisa. */
function dadosDepois(t: string, de: Estado, anterior: Estado, c: Contexto): Saida | null {
  const falta = faltaDados(de)
  const outra = t.includes("?") || FALA_COMPROVANTE.test(t) || PIX.test(t) || LINK.test(t) || /\b(chave|cnpj|horario|de novo|copiar)\b/.test(t) || ESPERA.test(t) || (!DATA.test(t) && Boolean(lerPreferencia(t, c.agora)))
  const veio = de.nome !== anterior.nome || de.temData !== anterior.temData || de.nomeDele !== anterior.nomeDele || de.nascimentoDele !== anterior.nascimentoDele || de.diaDele !== anterior.diaDele || de.relacao !== anterior.relacao
  if (de.recebeu) {
    if (!falta) return concluir(de, c)
    if (outra || soCumprimento(t)) return null
    if ((de.tentativas ?? 0) >= 1) return { mensagens: [], estado: de } // já pediu: só espera. Sem os dados não agenda (regra dela, 28/12)
    return { mensagens: [`Só falta ${falta}, meu bem, para eu confirmar o seu agendamento.`], estado: { ...de, tentativas: (de.tentativas ?? 0) + 1 } }
  }
  // "precisa?", "pode ser sem o nome?", "tem só o nome, pode ser?"
  if (t.includes("?") && t.length <= 80 && (/^(precisa( mesmo)?|e obrigatorio|pra que|para que)\b/.test(t) || /\bsem (o|a|os) (nome|data|dados|foto)\b/.test(t) || SO_NOME.test(t))) {
    if (falta) return { mensagens: [`Preciso só ${falta.replace(/^o /, "do ").replace(/^a /, "da ").replace(" e a sua data", " e da sua data")}, meu bem, para confirmar o seu agendamento. Os ${deQuem(de)} são opcionais, tá?`], estado: de }
    return { mensagens: ["Pode sim, meu bem! Não tem problema.", AGUARDO], estado: { ...de, aguardaDados: false }, retoma: true }
  }
  // Diz que já mandou: não pede de novo, segue para o comprovante
  if (!veio && t.length <= 60 && JA_MANDOU.test(t) && !/\b(pix|comprovante|pagamento|foto)\b/.test(t)) {
    return { mensagens: ["Certinho, meu bem!", AGUARDO], estado: { ...de, aguardaDados: false, jaMandou: true, foto: de.foto === "pediu" ? "nao" : de.foto }, retoma: true }
  }
  if (outra) return null
  if (de.foto === "pediu" && t.length <= 40 && /^(sim|tenho|tem|claro|vou|deixa eu)\b/.test(t) && !/\bnao\b/.test(t)) {
    return { mensagens: /\b(vou|deixa)\b/.test(t) ? [] : ["Me manda por aqui, por favor?"], estado: { ...de, foto: "prometeu" } }
  }
  const naoTem = !veio && t.length <= 80 && (SEM_ELE.test(t) || /^(nao|n|nn)( (tenho|sei|quero|precisa|lembro))?[.! ]*$/.test(t))
  if (!veio && !naoTem) return null
  if (falta) {
    if ((de.pediuDados ?? 0) >= 3) return { mensagens: [], estado: de }
    return { mensagens: [`Só falta ${falta}, meu bem, para eu confirmar o seu agendamento.`], estado: { ...de, pediuDados: (de.pediuDados ?? 0) + 1 } }
  }
  if (!naoTem && faltaRelacao(de)) return { mensagens: [`Perfeito, meu bem! E o que vocês são hoje? ${TIPOS}`], estado: { ...de, pediuRelacao: "sim" } }
  if (faltaFoto(de) && !(naoTem && de.foto)) return { mensagens: [`${naoTem ? "Não tem problema, meu bem!" : `Perfeito, meu bem! Sem a data de nascimento ${deQuem(de)} não tem problema, tá?`} Tem alguma foto ${deQuem(de)}?`], estado: { ...de, foto: "pediu" } }
  return { mensagens: [naoTem ? "Não tem problema, meu bem!" : "Perfeito, meu bem! Já anotei.", AGUARDO], estado: { ...de, aguardaDados: false, foto: de.foto === "pediu" ? "nao" : de.foto }, retoma: true }
}

/** Já pagou: minutos até voltar para confirmar, se os dados dela já vieram (sem eles, não agenda). */
const ESPERA_DADOS = 10
/** Mandou só um pedaço: minutos de silêncio antes de conferir o que falta. Cada mensagem nova recomeça. */
const ESPERA_PEDACO = 5

/** Só pede o que ainda não veio e só fala o que ainda não falou. */
function pedirDados(e: Estado): string[] {
  const falta = faltaDados(e)
  const msgs: string[] = []
  const relato = "Se quiser, me envia também um breve relato. Exemplo: namoramos, somos casados, somos crush. (Isso ajuda no detalhamento)"
  if (!falta && faltaEle(e)) msgs.push(`Perfeito, meu bem! Já anotei os seus dados. Me manda também o nome ${deQuem(e)}? Se souber a data de nascimento, melhor ainda.`, relato)
  else if (!falta) msgs.push("Perfeito, meu bem! Já anotei os seus dados.", ...(e.relacao ? [] : [relato]))
  else {
    msgs.push(e.nome || e.temData
      ? `Perfeito meu bem, vou precisar também d${falta.replace(" e a sua", " e da sua")}. Se tiver, me manda os dados dele também.`
      : e.dupla ? "Perfeito meu bem, vou precisar do seu nome completo, data de nascimento e, se tiver, dos dois também."
      : "Perfeito meu bem, vou precisar do seu nome completo, data de nascimento e, se tiver, dele também.")
    msgs.push(relato)
  }
  if (e.pagamento) return msgs
  msgs.push(["Vou precisar também do comprovante de pagamento para estar confirmando seu agendamento.", ...(e.passouValor ? [] : [L(e).valor]), FORMA].join("\n"))
  return msgs
}

function oferecer(estado: Estado, c: Contexto, livres: Date[], antes = ""): Saida {
  const d = livres[0]
  if (!d) return parar(estado, "sem horário livre para oferecer")
  const quando = falarHorario(d, c.agora, c.foraDoBrasil)
  return {
    mensagens: [`${antes}Tenho horário ${quando}. Pode ser?`],
    estado: { ...estado, passo: "horario", horario: d.toISOString(), opcoes: undefined },
  }
}

/** Até 3 horários espalhados (2 h entre um e outro, no máximo 2 no mesmo dia). */
function escolherOpcoes(livres: Date[]) {
  const out: Date[] = []
  for (const d of livres) {
    if (out.length === 3) break
    if (out.some((o) => Math.abs(o.getTime() - d.getTime()) < 2 * 3600_000)) continue
    if (out.filter((o) => diaBsb(o) === diaBsb(d)).length >= 2) continue
    out.push(d)
  }
  return out
}

function oferecerOpcoes(estado: Estado, c: Contexto, livres: Date[], antes = ""): Saida {
  const op = escolherOpcoes(livres)
  if (op.length < 2) return oferecer({ ...estado, opcoes: undefined }, c, op, antes)
  return {
    mensagens: [`${antes ? `${antes}Tenho também estes horários` : "Tenho também estes horários, meu bem"}:\n${op.map((d, i) => `${i + 1}. ${falarHorario(d, c.agora, c.foraDoBrasil)}`).join("\n")}\nQual fica melhor para você?`],
    estado: { ...estado, passo: "horario", horario: undefined, opcoes: op.map((d) => d.toISOString()) },
  }
}

const QUAL_DAS_DUAS = "Qual das duas você prefere?"
const NOMES_LEITURA = /\balem d[oe]s? sentimentos?\b|\bintenc(oes|ao) d[oea] (love|amor)\b|\b(a|o|de|leitura|tiragem|perguntas|tres|seis|\d+([,.]\d+)?)\b/g
const QUER_TROCAR = /\b(quero|queria|prefiro|vou querer|vou de|vou ficar|fico com|pode ser|na verdade|troca|trocar|mudar|mudei|melhor)\b/
const DIFERENCA_LEITURAS = /\b(diferenca|qual (e )?(a )?(melhor|mais completa))\b.{0,25}\b(leituras|duas|tiragens)\b|\b(leitura|opcao) mais barata\b|\btem (uma |alguma )?(mais barata|mais em conta)\b/

/** Mudou de leitura: guarda os dados que ela já deu e segue de onde estava, com o valor e os horários da nova. */
function trocarLeitura(e: Estado, para: LeituraId, c: Contexto): Saida {
  const novo: Estado = { ...e, leitura: para, dupla: undefined, ofereceuDupla: undefined, extras: undefined, extraPergunta: undefined, passouValor: true, enviouLink: false, disseLink: false, ofereceuPix: undefined, horario: undefined, opcoes: undefined, recusados: [], esperandoDados: false, tentativas: 0 }
  const cn = doContexto(novo, c)
  const frase = `Claro, meu bem! A ${LEITURAS[para].nome} tem ${LEITURAS[para].qtd} perguntas e sai por ${reais(LEITURAS[para].preco)}.`
  if (e.passo === "horario") return oferecer(novo, cn, cn.livres, `${frase} `)
  return { mensagens: [frase, retomar(novo, cn)], estado: novo, retoma: true }
}

/** Horários e link da leitura desta conversa. */
export function doContexto(e: Estado, c: Contexto): Contexto {
  const l = c.leituras?.[e.leitura ?? "alem"]
  if (!e.extras && !e.dupla) return { ...c, livres: l?.livres ?? c.livres, link: l ? l.link : c.link }
  // Com perguntas a mais a leitura demora mais, e o link pronto tem o valor sem elas: esse link é com ela
  return { ...c, link: null, livres: l?.comMais?.((e.extras ?? 0) * MINUTOS_EXTRA, e.dupla) ?? l?.livres ?? c.livres }
}

// "dá pra aumentar o número de perguntas?", "quero mais 2 perguntas", "pergunta extra"
const EXTRA = /\b(acrescent|adicion|aument|inclui|coloca|botar|bota)\w*[^.!?]{0,30}per+guntas?\b|\bmais (\w{1,7} )?per+guntas?\b|per+guntas? (a mais|extras?|adiciona\w+)\b/
const NAO_E_EXTRA = /\b(so|tenho|deixa|ultima|te fazer|tirar)\b[^?]{0,20}\bmais (uma|algumas|umas) per+gunta|\bnao quero\b|\b(leitura|tiragem) com mais\b/
const dizerEVoltar = (msg: string, e: Estado, c: Contexto): Saida => 
  e.jaDisse?.includes(msg) ? { mensagens: [retomar(e, c)], estado: e, retoma: true }
    : comRetomada(msg, { ...e, jaDisse: [...(e.jaDisse ?? []), msg].slice(-8) }, c)

/** Responde só o que ela perguntou, sem puxar o roteiro. Se já disse isso, fica quieto. */
const soDizer = (msg: string, e: Estado): Saida => e.jaDisse?.includes(msg) ? { mensagens: [], estado: e }
  : { mensagens: [msg], estado: { ...e, jaDisse: [...(e.jaDisse ?? []), msg].slice(-8) }, retoma: true }

/** "é essa chave mesmo?", "são 6 perguntas né?": ela só quer ouvir um sim antes de pagar. */
function confirmacao(t: string, e: Estado, c: Contexto): Saida | null {
  const pergunta = t.includes("?") || /\b(ne|mesmo|certo)[ .!]*$/.test(t)
  const pagando = e.passo === "comprovante" && !e.recebeu
  if (t.length > 90 || DATA.test(t) || !["dados", "horario", "comprovante"].includes(e.passo)) return null
  if (pagando && t.length <= 60 && AFLITA.test(t) && !/\b(ele|ela|hoje|agora)\b/.test(t)) return soDizer("Eu te entendo, meu bem. Fica tranquila, que eu vou te explicar tudo com calma na leitura.", e)
  if (pagando && t.length <= 60 && (/\bobrigad[ao] (pel[ao]|por)\b/.test(t) || /\b(voce|vc) e (muito |tao |um |uma )*(amor|fofa|querida|atencios[ao]|anjo|linda|maravilhosa)\b/.test(t))) return soDizer("Imagina, meu bem! 🥰", e)
  if (e.pagamento !== "link" && /\b(outro nome|nome diferente|nome de outra pessoa)\b/.test(t)) return soDizer("O nome certo é Flávia Suelen da Silva, meu bem. Confere a chave antes de pagar, tá?", e)
  if (!pergunta || /\b(erro|nao (foi|deu|vai|consigo|consegui|funciona|funcionou|abre|abriu))\b/.test(t)) return null
  const diz = (msg: string) => dizerEVoltar(msg, e, c)

  if (/\b(ele|ninguem|alguem) (nao )?(vai )?(ficar )?(sabendo|saber|descobrir)\b/.test(t)) return diz("Sigilo total, meu bem. O que você conta fica entre nós.")
  if (/\b(anotou|recebeu|pegou|chegou|chegaram)\b.{0,20}\b(dados|nome|data)\b|\b(meus|os) dados\b.{0,20}\b(certos?|ok|chegaram|corretos?)\b/.test(t)) {
    if (/\b(dele|ele)\b/.test(t)) return e.nomeDele ? diz(`Anotei sim, meu bem! ${e.nomeDele}.`) : null
    return faltaDados(e) ? null : diz(e.quemEQuem ? "Anotei sim, meu bem!" : "Anotei sim, meu bem! Está tudo certinho aqui.")
  }
  if (/\b(ele|dele)\b/.test(t)) return null
  // Quem faz a leitura. "Você é a Suelen?" não entra: aí ela assume
  if (/\b(voce|vc) (mesm[ao] )?(que|quem) (e que )?(vai )?(faz|fazer|le|ler|joga|jogar|atende|atender)\b|\bquem (que )?(vai )?(faz|fazer|le|ler|joga|jogar) (a |as |o )?(minha )?(leitura|tiragem|cartas|jogo)\b|\b(com|pela) a? ?suelen\b/.test(t)) return diz("Sim, meu bem! Quem faz a sua leitura é a Suelen.")
  // A chave
  if (e.pagamento !== "link" && !/\bde quem\b/.test(t)) {
    if (/\bflavia\b/.test(t)) return diz("Isso mesmo, meu bem! Flávia Suelen da Silva.")
    if (/\bchave\b.{0,15}\b(sua|seu nome)\b|\b(sua|seu) (chave|pix|conta)\b|\b(no|em) seu nome\b/.test(t)) return diz("É sim, meu bem! Aparece Flávia Suelen da Silva.")
    if (/\bchave\b.{0,20}\b(essa|mesmo|mesma|certa|correta|cnpj)\b|\b(essa|esse)\b.{0,12}\b(chave|cnpj|pix)\b|^(entao |mas )?(e|eh) (o )?cnpj\b/.test(t)) return diz(e.enviado ? "Isso mesmo, meu bem! É essa chave que eu te enviei, a do CNPJ." : "Isso, meu bem! A chave é CNPJ.")
  }
  // O pagamento e o depois
  if (pagando && /\bcomprovante\b.{0,20}\b(aqui|onde|pra voce|para voce|pra vc)\b|\bonde\b.{0,15}\bcomprovante\b/.test(t)) return soDizer("Pode sim, meu bem! É só me mandar por aqui, que eu já confirmo o seu horário.", e)
  if (/\b(depois|assim) (que|de) (eu )?(pag\w+|mandar|enviar|fizer)\b.{0,40}\b(acontece|agendad\w+|marcad\w+|confirmad\w+|garantid\w+|faco|como (e|fica|funciona))\b/.test(t)) return soDizer("Assim que você me mandar o comprovante, eu confirmo o seu horário, meu bem. Aí é só esperar eu iniciar o seu atendimento.", e)
  if (pagando && /\bvou (pagar|fazer)( o pix)?( agora| ja)?,? ta\b/.test(t)) return soDizer("Tá bom, meu bem! Te espero por aqui.", e)
  if (/\b(me (avisa|chama|chamar|avisar)|vai me (avisar|chamar))\b/.test(t)) return diz("Aviso sim, meu bem! Assim que eu iniciar o seu atendimento, eu te chamo por aqui.")
  if (/^(e |mas )?(demora|(eu )?(recebo|vou receber|sai|fica pront[ao]) (hoje|no mesmo dia))[ ?]*$/.test(t)) return diz("Eu começo no horário que a gente marcar, meu bem, e te aviso por aqui assim que iniciar.")
  // A leitura
  const n = L(e).qtd * (e.dupla ? 2 : 1) + (e.extras ?? 0)
  const qtd = t.match(/^(?:entao |mas )?(?:e|eh|sao|da|vem|tem)( com)?( so)?( as)? (\d{1,2}|tres|seis) perguntas\b/)?.[4]
  if (qtd && !/\b(mais|extra|trocar|minhas)\b/.test(t)) return diz(`${({ tres: 3, seis: 6 } as Record<string, number>)[qtd] === n || Number(qtd) === n ? "Isso mesmo, meu bem, são" : "São"} ${n} perguntas${qtd && ({ tres: 3, seis: 6 } as Record<string, number>)[qtd] !== n && Number(qtd) !== n ? ", meu bem" : ""}.`)
  if (/\b(tarot|taro)\b.{0,12}\bcigano\b|\bcigano\b.{0,12}\b(tarot|taro)\b/.test(t)) return diz("Isso mesmo, meu bem! Tarot e baralho cigano juntos.")
  if (/^(entao |mas )?(e|eh) (a |essa )?/.test(t) && lerLeitura(t) === (e.leitura ?? "alem")) return diz(`Isso mesmo, meu bem! É a ${L(e).nome}, com ${n} perguntas.`)
  if (/\bqual (e )?(a |essa )?(leitura|tiragem)\b.{0,15}\b(essa|mesmo|e)\b/.test(t)) return diz(`É a ${L(e).nome}, meu bem, com ${n} perguntas.`)
  if (/^(entao |mas )?(e|eh|sao|vai ser|vem|recebo|vou receber|fica)\b.{0,15}\b(videos?|fotos?|audios?)\b/.test(t)) {
    if (e.formato === "Vídeo gravado" && /\bvideos?\b/.test(t) && !/\b(fotos?|audios?)\b/.test(t)) return diz("Isso, meu bem! São vídeos gravados só para você.")
    if (e.formato === "Foto e áudio" && !/\bvideos?\b/.test(t)) return diz("Isso, meu bem! Eu te mando a foto das cartas e explico tudo por áudio.")
  }
  if (/\bposso (perguntar|fazer) (o que|qualquer|as perguntas que)\b/.test(t)) return diz("Pode sim, meu bem! Se quiser trocar alguma pergunta por uma sua, é só me mandar qual é.")
  return null
}
const QUANDO_PAGA = "(amanha|depois|mais tarde|outro dia|dia \\d{1,2}|segunda|terca|quarta|quinta|sexta|sabado|domingo|semana que vem|mes que vem|quando (eu )?receber|a noite|no fim do dia)"
const PAGA_DEPOIS = new RegExp(`\\b(pago|pagar|pagaria|pagamento|faco o pix|fazer o pix|mando o pix)\\b.{0,20}\\b${QUANDO_PAGA}\\b|\\b(so )?(recebo|vou receber|entra dinheiro|cai (o )?(meu )?(salario|pagamento))\\b.{0,15}\\b${QUANDO_PAGA}\\b|\\bquando (eu )?receber\\b.{0,20}\\b(pago|faco|chamo|volto)\\b|\\b(amanha|depois|mais tarde|a noite) (eu )?(pago|faco o pix|te pago)\\b`)

// "aí faço o pix agora ou na hora?", "é agora ou na hora do agendamento?", "tenho que pagar agora?"
const PAGAR = /\b(pago|paga|pagar|pagaria|pagamento|pix|deposit\w+|transfiro|transferir|transferencia)\b/
const NA_HORA = "(?:na hora|no dia|no horario|no momento|quando (?:for|chegar|voce|vc|tu|comecar))"
const AGORA_OU_NA_HORA = new RegExp(`\\b(?:agora|ja|antes|hoje)\\b.{0,15}\\bou\\b.{0,20}\\b${NA_HORA}\\b|\\b${NA_HORA}\\b.{0,25}\\bou\\b.{0,15}\\b(?:agora|ja|antes|hoje)\\b`)
const SO_AGORA_OU_NA_HORA = new RegExp(`^(?:mas |ai |entao |e )*(?:(?:e|eh|seria|tem que ser|tenho que fazer|faco|mando|envio) )?(?:isso )?(?:(?:pra|para) )?(?:agora|ja)( mesmo)?,? ou (?:so |e )?${NA_HORA}\\b`)
const PAGAR_QUANDO = new RegExp(`\\b(?:agora|adiantado|antecipado|${NA_HORA})\\b`)

/** Quer saber se paga agora ou só na hora do atendimento: é agora, porque o comprovante é que reserva. */
function quandoPaga(t: string, e: Estado, c: Contexto): Saida | null {
  if (t.length > 110 || e.recebeu || /\b(ele|ela|dele|dela|paguei)\b/.test(t)) return null
  const pagar = PAGAR.test(t)
  const duvida = (pagar && AGORA_OU_NA_HORA.test(t)) || SO_AGORA_OU_NA_HORA.test(t) || (e.passo === "comprovante" && /^(mas |ai |entao |e )*(e |eh )?(pra |para )?(agora|ja)( mesmo)? ?\?+$/.test(t))
  const pergunta = t.includes("?") || /\b(tenho que|tem que|preciso|precisa|posso)\b/.test(t)
  if (!duvida && !(pagar && pergunta && PAGAR_QUANDO.test(t))) return null
  const msg = !duvida && /\b(posso|pode|da (pra|para))\b.{0,25}\bagora\b/.test(t)
    ? "Pode sim, meu bem! É com o comprovante que eu reservo o seu horário."
    : "É agora, meu bem, porque eu preciso do comprovante para reservar o seu horário, tá?"
  // Já disse que é no Pix: responde e segue daí, sem perguntar de novo a forma de pagamento
  if (PIX.test(t) && (e.pagamento === "link" || (!e.pagamento && (e.passo === "formato" || e.passo === "dados")))) {
    const r = decidir(e, [{ texto: "pix", tipo: "texto" }], c)
    if (r.estado.passo !== "humano") return { ...r, mensagens: [msg, ...r.mensagens.map((m, i) => i ? m : m.replace(/^Perfeito(, meu bem)?! (Pode ser no Pix, sim\. )?/, ""))] }
  }
  return e.passo === "comprovante" ? soDizer(msg, e) : dizerEVoltar(msg, e, c)
}

const cap = (x: string) => x[0].toUpperCase() + x.slice(1)

/** Perguntas que aparecem em qualquer ponto e não mudam o roteiro. */
function perguntaSolta(t: string, e: Estado, c: Contexto): Saida | null {
  if (t.length > 160) return null
  // "e vc responde as 3 perguntas?", "é você que faz a leitura?"
  if (t.length <= 80 && ELA_QUE_FAZ.test(t)) {
    const comoVem = e.formato === "Foto e áudio" ? "Eu te mando a foto das cartas e explico tudo por áudio."
      : e.formato === "Vídeo gravado" ? "Eu te mando em vídeos, e você vê as cartas enquanto eu explico."
      : "Na foto e áudio, eu te mando a foto das cartas e explico tudo por áudio. Nos vídeos, você vê as cartas enquanto eu explico."
    return dizerEVoltar(`Sim, amor! Sou eu que respondo as ${L(e).qtd * (e.dupla ? 2 : 1) + (e.extras ?? 0)} perguntas. ${comoVem}`, e, c)
  }
  const quando = quandoPaga(t, e, c)
  if (quando) return quando
  const sim = confirmacao(t, e, c)
  if (sim) return sim
  // Nome que aparece no Pix
  if (/\btitular da chave\?/.test(t)) return dizerEVoltar("Isso mesmo, meu bem! Flávia Suelen da Silva.", e, c)
  if (e.pagamento !== "link" && !/\b(dele|dela|meu nome)\b/.test(t) && (/\bnome\b.{0,25}\b(pix|chave|aparece|conta|titular|cnpj|recebedor)\b|\b(pix|chave|conta|cnpj)\b.{0,20}\b(nome|de quem|quem)\b|\b(em nome de quem|no nome de quem|quem e o titular)\b/.test(t))) {
    return dizerEVoltar("Aparece Flávia Suelen da Silva, meu bem.", e, c)
  }
  // "é pra minha filha, posso?"
  if (/\b(pra|para) (a )?minha (filha|irma|mae|amiga|prima|sobrinha|nora|tia|avo|cunhada|sogra|neta|colega)\b/.test(t) && (!e.paraOutra || t.includes("?")) && e.passo !== "comprovante" && !DATA.test(t)) {
    const de: Estado = { ...e, paraOutra: true }
    return dizerEVoltar("Pode sim, meu bem! É só me mandar os dados dela.", de, c)
  }
  if (/\b(pagar|pago|pagamento)\b.{0,25}\bdepois (da|de|que|d[ao]) .{0,12}(leitura|tiragem|receber|fizer|atendimento|pronta)\b|\bpaga (antes|depois)\b.*\?/.test(t)) return dizerEVoltar("O pagamento é antes, meu bem, porque é com o comprovante que eu confirmo o seu horário.", e, c)
  if (PAGA_DEPOIS.test(t) && !/\b(ele|dele)\b/.test(t)) {
    if (e.passo === "comprovante" && !/\?|\b(posso|da pra|pode)\b/.test(t)) return null
    if (e.passo === "comprovante") return { mensagens: ["Pode sim, meu bem! Só que eu confirmo o seu horário quando você me mandar o comprovante, tá bom?"], estado: { ...e, avisouEspera: true } }
    return { mensagens: ["Sem problema, meu bem! Eu confirmo o horário com o comprovante. Quando for fazer, é só me chamar por aqui 💜"], estado: { ...e, pausou: true, motivo: "vai pagar depois" } }
  }
  // Outros trabalhos e serviços
  if (/\b(amarrac\w+|feitic\w*|macumba|simpatia|ritual|rituais|adocamento|banho de|trabalho espiritual|desfazer trabalho|trazer (ele )?de volta)\b/.test(t) && (t.includes("?") || /\b(quero|queria|preciso|faz)\b/.test(t)) && !/\b(ele|ela|outra|sera|fizeram|fez)\b/.test(t)) {
    return dizerEVoltar("Eu trabalho só com leituras, meu bem.", e, c)
  }
  if (t.length <= 70 && !e.enviouLink && e.passo !== "comprovante" && /\b(mapa astral|mapa do amor|numerologia|consultas?|outros servicos|mais servicos|perguntas? avulsas?|leitura anual|mandala)\b/.test(t) && (t.includes("?") || /\b(voce|vc|tem|faz|queria|quero)\b/.test(t)) && !/\b(ele|ela|fiz|fui)\b/.test(t)) {
    return { mensagens: ["Vou te enviar o link com todas as leituras, meu bem.", LINK_LEITURAS, `Me conta: você quer seguir com a ${L(e).nome} ou gostou mais de outra?`], estado: { ...e, enviouLink: true } }
  }
  // Insegura: acolhe e volta
  if (t.length <= 90 && !/\b(ele|ela|dele|dela)\b/.test(t) && /\bnao sei se (eu )?(faco|quero|vou|devo|compro)\b|\b(to|tou|estou|sou) (muito |meio )?(indecisa|insegura|em duvida|com medo|com receio)\b|\b(tenho|to com|da) (medo|receio)\b|\bnunca fiz\b/.test(t)) {
    return dizerEVoltar("Fica tranquila, meu bem. Eu te explico tudo de forma clara, e você tem até 7 dias para tirar dúvidas da sua leitura.", e, c)
  }
  if (t.length <= 90 && /\b(pra|para|por) ?que (voce |vc )?(precisa|serve|quer|e)\b.{0,20}\b(data|nome|dados|nascimento|foto)\b|\bnao quero (passar|dar|informar|mandar) (os |o )?(meus? )?(dados|nome|data)\b/.test(t)) {
    return dizerEVoltar("É só para a sua leitura, meu bem. Pode ficar tranquila que fica entre nós.", e, c)
  }
  if ((e.passo === "horario" || e.passo === "comprovante") && e.horario && !e.esperandoDados && /\bainda (tem|ta|esta)\b.{0,15}\b(horario|vaga|livre|disponivel)\b/.test(t) && !lerPreferencia(t, c.agora)) return { mensagens: [`Tenho sim, meu bem! ${retomar(e, c)}`], estado: e }
  // Diz que já pagou sem ter recebido a chave: isso é com ela
  if (!e.mandouChave && e.passo !== "formato" && /\b(ja )?(paguei|fiz o pix|ja fiz o pagamento|transferi)\b/.test(t) && !t.includes("?")) return parar(e, "diz que já pagou, mas não recebeu a chave")
  if (/\b(moro|estou|to|tou|vivo) (em|no|na|nos|fora)\b.*\b(pagar|pago|pagamento|pix)\b|\bcartao internacional\b/.test(t) && c.link) return dizerEVoltar("No link de pagamento você paga com cartão, meu bem.", e, c)
  if (e.passo === "dados" && !e.pagamento && c.link && t.length <= 40 && /\bqual\b.*\b(melhor|recomenda|indica)\b/.test(t)) return dizerEVoltar("No Pix fica sem acréscimo, meu bem.", e, c)
  if (/\b(de graca|gratis|gratuit[ao])\b/.test(t)) return dizerEVoltar(`Não, meu bem, a leitura é paga. Hoje ela está saindo por ${reais(totalDe(e))}, as ${L(e).qtd * (e.dupla ? 2 : 1) + (e.extras ?? 0)} perguntas.`, { ...e, passouValor: true }, c)
  // Chamou de novo, ou quer saber a hora que ficou
  if (e.passo !== "formato" && /^(oi+e?|ola|moca|alo|cade( voce| vc)?|(oi )?tem alguem ai)\s*\?+$/.test(t)) return { mensagens: [retomar(e, c)], estado: e }
  if (e.horario && !e.esperandoDados && (e.passo === "horario" || e.passo === "comprovante") && /\bque horas? (vai ser|vai|sera|comeca|fica|ficou|e|eh|voce|vc|tu)\b/.test(t) && !/\b(atende|tem|pode)\b/.test(t)) {
    return { mensagens: e.passo === "horario" ? [retomar(e, c)] : [`${cap(falarHorario(new Date(e.horario), c.agora, c.foraDoBrasil))}, meu bem.`, retomar(e, c)], estado: e }
  }
  if (/\bquantas cartas\b/.test(t)) return dizerEVoltar("São no mínimo 5 cartas por pergunta, meu bem.", e, c)
  // "tem mais barata?", "tem uma menor?"
  if (/\b(mais barat[oa]|mais em conta|menor valor|desconto maior|faz (um )?desconto|menos perguntas)\b/.test(t) && !e.enviouLink && e.leitura === "alem" && c.leituras?.love && e.passo !== "comprovante" && !(e.pagamento === "link" && !e.ofereceuPix)) {
    return { mensagens: [`Tenho a Intenções do Love, meu bem, com 3 perguntas, que está saindo por ${reais(LEITURAS.love.preco)}. Quer fazer essa?`], estado: { ...e, ofereceuMenor: "esperando", passouValor: true } }
  }
  // "quero só 4 perguntas": a leitura já vem com as dela
  const menos = lerNumero(t.match(/\b(?:so|somente|apenas) (?:quero |queria |com )?(?:as )?(\w+) per+guntas?\b/)?.[1])
  if (menos && menos < L(e).qtd && e.passo !== "comprovante") {
    if (e.leitura === "alem" && c.leituras?.love) return { mensagens: [`Com menos perguntas eu tenho a Intenções do Love, meu bem. São 3, por ${reais(LEITURAS.love.preco)}. Quer fazer essa?`], estado: { ...e, ofereceuMenor: "esperando", passouValor: true } }
    return dizerEVoltar(`O valor é pela leitura com as ${L(e).qtd} perguntas, meu bem.`, e, c)
  }
  // Fora da hora do relato, pergunta sobre ele é assunto da leitura
  if (e.passo !== "dados" && !e.esperandoDados && !e.esperaPerguntas && t.includes("?") && /\b(sera que )?(ele|ela)\b/.test(t) && /\b(sera|volta\w*|gosta|ama|traiu|traindo|outra|outro|pensa|sente|quer|vai|esta|ta|saudade|procura\w*)\b/.test(t) && !/\b(leitura|tiragem|pergunta|foto|nome|data|pix|link|valor|horario|precisa|saber|online)\b/.test(t)) {
    return dizerEVoltar("Isso a gente vai ver certinho na sua leitura, meu bem.", e, c)
  }
  return null
}

// "posso trocar uma pergunta?", "dá pra mudar as perguntas?", "posso fazer as minhas perguntas?"
const TROCA_PERGUNTA = /\b(troc|mud|alter|substitu)\w*[^.!?]{0,25}per+guntas?\b|\btirar (uma|duas|a|as|essa|alguma)( \w+)? ?per+guntas?\b|\b(posso|da pra|da para|quero|queria|tem como) (eu )?(fazer|escolher|mandar|colocar) (as |a |uma )?(minhas?|outras?|proprias?) ?(proprias? )?per+guntas?\b|\beu (que )?escolho as per+guntas\b|\b(tirar|fazer) (as )?minhas per+guntas\b|\bper+guntas? minhas?\b/

/** Pode trocar as perguntas da leitura pelas dela, sem custo: só precisa mandar qual é. */
function perguntasDela(t: string, e: Estado, entradas: Entrada[], c: Contexto): Saida | null {
  const texto = entradas.map((x) => x.texto.trim()).filter(Boolean).join(" ").slice(0, 400)
  const anotada = (frase: string): Saida => {
    const novo: Estado = { ...e, esperaPerguntas: true, perguntasDela: [...(e.perguntasDela ?? []), texto].slice(-12) }
    return { mensagens: [frase, retomar(novo, c)], estado: novo, retoma: true }
  }
  // "então farei esta pergunta, substituir se ela já está com alguém"
  if (/\bpergunta\b.{0,25}\bsubstitu\w+|\bsubstitu\w+.{0,25}\bpergunta\b/.test(t) && /\b(por|pela|no lugar|se|saber)\b.*\b(ele|ela|dele|dela|nos|eu|vou)\b/.test(t)) return anotada("Pode sim, meu bem! Já anotei a sua pergunta.")
  if (TROCA_PERGUNTA.test(t) && !/\b(leitura|tiragem|nao quero)\b/.test(t)) {
    // Já disse qual: "posso trocar a 4 por: ele tem outra?"
    if (/\b(por|pela|pelo|no lugar|colocar|saber)\b.*\b(ele|ela|dele|dela|nos|eu|vou|meu|minha)\b/.test(t)) return anotada("Pode sim, meu bem! Já anotei a sua pergunta.")
    return { mensagens: ["Pode sim, meu bem! Me manda qual você quer tirar e qual pergunta quer colocar no lugar?"], estado: { ...e, esperaPerguntas: true } }
  }
  if (e.esperaPerguntas && t.length <= 40 && /^(quero )?(tira|tirar|troca|trocar|muda|mudar|substitui|a|numero|o)? ?(a |o |as )?(pergunta |numero )?([1-6]|primeira|segunda|terceira|quarta|quinta|sexta|ultima)[.! ]*$/.test(t) && (e.passo === "dados" || /\b(tira|troca|muda|substitui)\w*\b/.test(t))) {
    return { mensagens: ["E qual pergunta você quer colocar no lugar, meu bem?"], estado: { ...e, perguntasDela: [...(e.perguntasDela ?? []), texto].slice(-12) } }
  }
  if (!e.esperaPerguntas || t.length > 400 || pedePreco(t) || PIX.test(t) || LINK.test(t) || DATA.test(t)) return null
  const dela = /\b(ele|ela|dele|dela|nos|gente|sera|vou|vamos|amor|relacao|relacionamento)\b/.test(t) && !/\b(nome (dele|dela)|horario|hoje|amanha|foto)\b/.test(t)
  return dela && (t.includes("?") || /\b(sera que|quero saber|queria saber|saber se|no lugar|tirar?|trocar?|coloca|poe)\b|^(se|quando|o que|por ?que|quem|como|qual) /.test(t)) ? anotada("Anotado, meu bem!") : null
}

const PEDE_DUAS = new RegExp([
  "(?<!\\b(as|das|nas|essas|dessas|nessas|entre) )\\b(duas|2) (leituras?|tiragens?|tiragem|jogos?|intenc\\w+|de (r\\$ ?)?(49|39))\\b",
  "\\b(de|para|pra|sobre|com) (essas |esses |as |os )?(duas|dois|2) (pessoas?|homens|caras|boys|rapazes|ficantes|crush\\w*|namorados|meninos)\\b",
  "\\bmais (uma|1) (leitura|tiragem|intenc\\w+)\\b",
  "\\b(de|para|pra|sobre) (outr[oa]|mais uma?) (pessoa|homem|rapaz|cara|boy|ficante|crush) (tambem|junto)\\b",
  "\\b(fazer|levar|comprar|pagar) duas( (tambem|juntas|seguidas))?[.!? ]*$",
].join("|"))
const PEDINDO = /\?|\b(quero|queria|gostaria|posso|da pra|da para|tem como|vou querer|consigo|pode fazer|faz)\b/

/** Duas Intenções do Love para a mesma pessoa: um atendimento só, com o dobro do valor e do tempo. */
function duasLeituras(t: string, e: Estado, c: Contexto): Saida | null {
  if (e.leitura !== "love" || e.enviouLink) return null
  if (e.dupla) {
    if (t.length > 60 || !/\b(so|apenas|somente) (uma|1)\b(?! per+gunta)|\buma so\b/.test(t)) return null
    if (e.recebeu) return parar(e, "já mandou o comprovante e agora quer só uma leitura")
    const uma: Estado = { ...e, dupla: undefined }
    return { mensagens: [`Sem problema, meu bem! Então fica só uma, por ${reais(totalDe(uma))}.`, retomar(uma, doContexto(uma, c))], estado: uma, retoma: true }
  }
  if (e.ofereceuDupla) {
    const de: Estado = { ...e, ofereceuDupla: undefined }
    if (t.length <= 60 && (/^(nao|n|nn)\b/.test(t) || /\b(so|apenas|somente) (uma|1)\b/.test(t))) return { mensagens: ["Tudo bem, meu bem! Então fica só uma.", retomar(de, c)], estado: de, retoma: true }
    if (t.length <= 60 && !t.includes("?") && !NAO.test(t) && (SIM.test(t) || /\b(quero|as duas|vamos|fechado|combinado)\b/.test(t))) {
      const novo: Estado = { ...de, dupla: true, passouValor: true }
      const frase = `Perfeito, meu bem! As duas ficam ${reais(totalDe(novo))}`
      if (e.recebeu) return parar(novo, "já mandou o comprovante de uma e quer duas leituras")
      if (e.pagamento === "link") return parar(novo, "quer duas leituras e link de pagamento", [`${frase}, mais o acréscimo do link. Já te envio o link com o valor certinho por aqui.`])
      const cn = doContexto(novo, c)
      const primeira = `${frase}${e.passo === "comprovante" ? ", na mesma chave Pix" : ""}.`
      const manda = e.nomeDele ? "Me manda também o nome e a data de nascimento da outra pessoa, tá?" : "Vou precisar do nome e da data de nascimento das duas pessoas, tá?"
      // As duas ocupam o dobro do tempo e as vagas do dia: o horário combinado pode não servir mais
      if (e.horario && (e.passo === "horario" || e.passo === "comprovante") && !cn.livres.some((d) => d.toISOString() === e.horario)) {
        const s = oferecer({ ...novo, horario: undefined, opcoes: undefined, recusados: [], esperandoDados: false }, cn, cn.livres, "Como são duas leituras, o horário muda. ")
        return { ...s, mensagens: [primeira, manda, ...s.mensagens] }
      }
      // No começo os dados são pedidos logo depois do formato
      return { mensagens: [primeira, ...(e.passo === "formato" ? [] : [manda]), retomar(novo, cn)], estado: novo, retoma: true }
    }
    delete e.ofereceuDupla
  }
  if (t.length > 100 || !PEDE_DUAS.test(t) || !PEDINDO.test(t) || DIFERENCA_LEITURAS.test(t) || /\b(ja fiz|nao quero)\b/.test(t)) return null
  return {
    mensagens: [`Dá sim, meu bem! Cada leitura fica ${reais(L(e).preco)}, e as duas ficam ${reais(totalDe({ ...e, dupla: true }))}. Pode ser?`],
    estado: { ...e, ofereceuDupla: true, extraPergunta: undefined, passouValor: true },
  }
}

const NUMEROS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 }
const lerNumero = (x?: string) => { const n = x ? NUMEROS[x] ?? Number(x) : NaN; return n >= 1 && n <= 10 ? n : 0 }

/** Perguntas a mais: R$ 20 cada. Null = não é disso que está falando. */
function perguntasAMais(t: string, e: Estado, c: Contexto): Saida | null {
  const aceitar = (n: number): Saida => {
    const novo: Estado = { ...e, extras: n, esperaPerguntas: true, extraPergunta: undefined, passouValor: true }
    const frase = `Perfeito, meu bem! Com ${maisPerguntas(n)}, fica ${reais(totalDe(novo))}`
    if (e.pagamento === "link") return parar(novo, `quer ${maisPerguntas(n)} e link de pagamento`, [`${frase}, mais o acréscimo do link. Já te envio o link com o valor certinho por aqui.`])
    const cn = doContexto(novo, c)
    const manda = n === 1 ? "A pergunta você pode me mandar por aqui." : "As perguntas você pode me mandar por aqui."
    // A leitura ficou maior: o horário combinado pode não caber mais
    if (e.horario && (e.passo === "horario" || e.passo === "comprovante") && !cn.livres.some((d) => d.toISOString() === e.horario)) {
      const s = oferecer({ ...novo, esperandoDados: false }, cn, cn.livres, "Como a leitura fica maior, o horário muda. ")
      return { ...s, mensagens: [`${frase}. ${manda}`, ...s.mensagens] }
    }
    return { mensagens: [`${frase}${e.passo === "comprovante" ? ", na mesma chave Pix" : ""}. ${manda}`, retomar(novo, cn)], estado: novo, retoma: true }
  }
  const total = lerNumero(t.match(/\b(?:quero|queria|tenho|fazer|faz|pode ser|gostaria de) (?:umas |de |as )?(\w+) per+guntas?\b/)?.[1])
  const maior = total > L(e).qtd && !(total === 6 && e.leitura === "love")
  if (maior || (EXTRA.test(t) && !NAO_E_EXTRA.test(t))) {
    const para = maior ? total - L(e).qtd : lerNumero(t.match(/\bpara (\w+) per+guntas?\b/)?.[1]) - L(e).qtd
    const n = para > 0 ? para : lerNumero(t.match(/\b(?<!\b(?:as|das|de|para) )(\w+) per+guntas?\b/)?.[1])
    return n
      ? { mensagens: [`Dá sim, meu bem! Cada pergunta a mais fica ${reais(PRECO_EXTRA)}. Com ${maisPerguntas(n)}, fica ${reais(totalDe({ ...e, extras: n }))}. Pode ser?`], estado: { ...e, extraPergunta: n } }
      : { mensagens: [`Dá sim, meu bem! Cada pergunta a mais fica ${reais(PRECO_EXTRA)}. Quantas você quer acrescentar?`], estado: { ...e, extraPergunta: 0 } }
  }
  if (e.extraPergunta === undefined) return null
  const n = t.length <= 40 ? lerNumero(t.match(/\b(\d{1,2}|uma?|dois|duas|tres|quatro|cinco|seis)\b/)?.[1]) : 0
  if (/^(nao|n|nn)\b|\b(deixa|melhor nao|so as|sem (mais|acrescentar))\b/.test(t) && t.length <= 60) {
    const novo = { ...e, extraPergunta: undefined }
    return { mensagens: ["Tudo bem, meu bem!", retomar(novo, c)], estado: novo, retoma: true }
  }
  if (n) return aceitar(n)
  if (t.length <= 40 && SIM.test(t)) return e.extraPergunta ? aceitar(e.extraPergunta) : { mensagens: ["Quantas perguntas a mais, meu bem?"], estado: e }
  delete e.extraPergunta
  return null
}

const SO_INICIAR = "Você não precisa estar online na hora, tá? Esse horário é só para eu iniciar o seu atendimento, e você vê quando quiser."

/** Pediu outro horário: responde o que pediu, avisa que não precisa estar online e pergunta se quer trocar mesmo. Uma vez só. */
function avisarOnline(antes: Estado, r: Saida, entradas: Entrada[], c: Contexto): Saida {
  if (r.estado.dupla !== antes.dupla) return r // o horário mudou por serem duas leituras, não porque ela pediu
  const e = r.estado
  const ultima = r.mensagens.at(-1)
  if (!ultima || e.explicouOnline || !antes.horario || e.passo !== "horario" || (antes.passo !== "horario" && antes.passo !== "comprovante")) return r
  const t = normalizar(entradas.map((x) => x.texto).join(" \n "))
  // Quer mais cedo ou para hoje: aí é pressa, não é por causa de estar online
  if (querAgora(t) || /\b(antes|mais cedo|adiantar|para hoje|pra hoje|tem hoje)\b/.test(t)) return r
  const estado: Estado = { ...e, explicouOnline: true, horarioAntes: antes.horario, recusouAntes: /\bnao (posso|consigo|vou|da|vai)\b/.test(t) }
  if (e.opcoes?.length) {
    return { ...r, mensagens: [`Sem problema, meu bem! ${SO_INICIAR}`, ...r.mensagens.map((m) => m.replace(/^Sem problema, meu bem! /, ""))], estado }
  }
  if (!e.horario || e.horario <= antes.horario || !ultima.endsWith(" Pode ser?")) return r
  const d = new Date(e.horario)
  const p = lerPreferencia(t, c.agora)
  const dif = Math.round((Date.parse(diaBsb(d)) - Date.parse(diaBsb(c.agora))) / 86400_000)
  const semana = SEMANA[bsb(d).getUTCDay()]
  // "Tenho de manhã sim, mas o próximo é só na terça-feira"
  const outroDia = p?.periodo && combina(d, { periodo: p.periodo }) && p.minutos === undefined && !p.dia && p.semana === undefined && diaBsb(d) !== diaBsb(new Date(antes.horario))
  const frase = outroDia
    ? `Tenho ${{ manha: "de manhã", tarde: "à tarde", noite: "à noite" }[p.periodo!]} sim, meu bem, mas o próximo é só ${dif === 1 ? "amanhã" : dif < 7 ? `${/feira/.test(semana) ? "na" : "no"} ${semana}` : falarHorario(d, c.agora).split(", às")[0]}, ${falarHora(d, c.foraDoBrasil)}.`
    : ultima.slice(0, -" Pode ser?".length)
  return { ...r, mensagens: [...r.mensagens.slice(0, -1), frase, `${SO_INICIAR} Tem certeza que quer esse horário?`], estado }
}

export function responder(antes: Estado, chegaram: Entrada[], c: Contexto): Saida {
  if (antes.passo === "fim") return antes.escolhe === "esperando" || antes.escolhe === "dela" ? escolherPerguntas(antes, chegaram) : { mensagens: [], estado: antes }
  // "Tá" sozinho, respondendo ao horário, é sim
  const recebidas = chegaram.map((e) => ({ ...e, texto: antes.passo === "horario" && antes.horario && /^t[aá]+[.! ]*$/i.test(e.texto.trim()) ? "sim" : desesticar(e.texto) }))
  const parceira = lerParceira(normalizar(recebidas.map((e) => e.texto).join(" ")))
  const anterior = parceira === null ? antes : { ...antes, parceira }
  const r = anotarPerguntas(anterior, recebidas, responderTexto(anterior, recebidas, c))
  // Só corrigiu "é ela, não ele": mostra que entendeu, sem repetir pergunta
  if (parceira !== null && parceira !== Boolean(antes.parceira) && !r.mensagens.length && !["inicio", "humano", "fim"].includes(r.estado.passo) && !r.estado.soComprovante) {
    return { ...r, mensagens: [parceira ? "Claro, amiga, sem problema nenhum! Me conta dela então 🥰" : "Ah, entendi, meu bem! É ele então."] }
  }
  return r
}

const SOBRE_ELES = /\b(ele|ela|dele|dela|nos|gente|nossa|nosso|relacao|relacionamento|casamento|namoro|meu (ex|marido|namorado)|minha (ex|esposa|namorada))\b/
const E_PERGUNTA = /\?|^(sera( que)?|quero saber|queria saber|gostaria de saber|saber|se (ele|ela|a gente|nos|vou|vamos)|o que (ele|ela)|por ?que (ele|ela)|quando (ele|ela|a gente|nos|vamos)|como (ele|ela)|quem|qual)\b/
const NAO_E_DA_LEITURA = /\b(leituras?|tiragem|per+guntas?|fotos?|nome|nascimento|data|pix|link|valor|preco|quanto (e|custa|fica|sai)|custa|horarios?|precisa|online|comprovante|cartas?|pag\w+|videos?|audios?|chave|agend\w+|marcar|desconto|descubra|responde|(fica|ficar|sai|ta|esta) pronta|demora|sabendo|descobrir)\b/

/** Ela assumiu a conversa: não responde, mas lê. Se o bot voltar, não pede o que a cliente já mandou. */
export function soEscutar(e: Estado, entrada: Entrada): Estado {
  if (!entrada.texto || e.agendado) return e
  const lida = { ...entrada, texto: arrumarData(entrada.texto) }
  const de = anotar({ ...e, passo: "dados" }, [lida])
  const novas = perguntasDaLeitura(entrada.texto)
  return { ...de, passo: e.passo, ...(novas.length ? { perguntasDela: juntarPerguntas(e.perguntasDela ?? [], novas) } : {}) }
}

/** As perguntas que a pessoa quer na leitura, como ela escreveu: "será que ele volta?", "1. ele me ama". */
export function perguntasDaLeitura(texto: string): string[] {
  const linhas = texto.split(/\n+|(?<=\?)\s+/).map((x) => x.trim()).filter((x) => x.length >= 6 && x.length <= 300)
  const numeradas = linhas.filter((x) => /^\d{1,2}\s*[-.)]\s*[a-zà-ú]/i.test(x)).length
  return linhas.filter((x) => {
    const n = normalizar(x.replace(/^\d{1,2}\s*[-.)]\s*/, "")).replace(/^((oi+e?|ola|e|ai|entao|mas|tipo|amor|amiga|bom dia|boa (tarde|noite))[ ,!.]+)+/, "")
    const numerada = numeradas >= 2 && /^\d{1,2}\s*[-.)]/.test(x)
    return !DATA.test(n) && (SOBRE_ELES.test(n) || /\b(sera que|quando) (eu )?(vou|vamos)\b/.test(n)) && (numerada || E_PERGUNTA.test(n)) && !NAO_E_DA_LEITURA.test(n)
  }).map((x) => x.replace(/^\d{1,2}\s*[-.)]\s*/, ""))
}

/** Junta as novas, sem repetir o que já estava anotado. */
export function juntarPerguntas(antes: string[], novas: string[]): string[] {
  const limpa = (x: string) => normalizar(x).replace(/[^a-z0-9 ]/g, "").trim()
  const r = [...antes]
  for (const x of novas) if (!r.some((y) => limpa(y).includes(limpa(x)))) r.push(x)
  return r.slice(-20)
}

/** Qualquer pergunta sobre eles, em qualquer ponto da conversa, fica anotada para a ficha. Não muda a resposta. */
function anotarPerguntas(anterior: Estado, recebidas: Entrada[], r: Saida): Saida {
  if (["inicio", "humano", "fim"].includes(anterior.passo)) return r
  const novas = recebidas.flatMap((x) => perguntasDaLeitura(x.texto))
  if (!novas.length) return r
  const duvidas = r.estado.duvidas?.filter((d) => !perguntasDaLeitura(d).length)
  return { ...r, estado: { ...r.estado, perguntasDela: juntarPerguntas(r.estado.perguntasDela ?? [], novas), duvidas: duvidas?.length ? duvidas : undefined } }
}

function responderTexto(anterior: Estado, recebidas: Entrada[], c: Contexto): Saida {
  const ruim = (x: string) => x.replace(/\b((que|esse|nesse|é|e) )*hor[aá]rio ((é|e|ta|tá) )?((muito|meio) )?(ruim|p[eé]ssimo|horr[ií]vel)(?![a-zà-ú])/gi, "não posso nesse horário")
  // O nome da Suelen no Pix não pode virar nome da cliente
  const titular = (x: string) => x.replace(/\bfl[aá]via( s[uh]*el+en)?( da)?( silva)?(?![a-zà-ú])|\bs[uh]*el+en da silva\b/gi, (m) => (/s[uh]*el+en/i.test(m) ? "titular da chave?" : m))
  const dela = (y: string, x = ruim(titular(y))) => !anterior.paraOutra && !(!anterior.nomeCompleto && /\bnome dela\b/i.test(x) && /\b(ele|dele)\b/i.test(x)) ? x : x.replace(/\b(o )?nome dela\b/gi, "meu nome").replace(/\bela (é|e|nasceu|se chama)\b/gi, "meu nome").replace(/\bdela\b/gi, "meu nome").replace(/\bminha (filha|irmã|irma|mãe|mae|amiga|prima|sobrinha|nora|tia|avó|avo|cunhada|sogra|neta|colega)\b/gi, "")
  const entradas = recebidas.map((e) => ({ ...e, texto: arrumarData(dela(/^[\s👍👌✅🆗🤝🏻🏼🏽🏾🏿]+$/u.test(e.texto) && /[👍👌✅🆗🤝]/u.test(e.texto) ? "ok" : e.texto.replace(/([a-zà-ú])(?=\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/gi, "$1 "))) }))
  const r = avisarOnline(anterior, decidir(anterior, entradas, doContexto(anterior, c)), entradas, c)
  if (!r.mensagens.length && (anterior.formato || (r.estado.formato && r.estado.passo === "comprovante")) && r.estado.formato !== anterior.formato && r.estado.passo !== "humano" && !entradas.some((x) => x.antes)) {
    r.mensagens = [`Perfeito, meu bem! Então fica em ${r.estado.formato === "Vídeo gravado" ? "vídeos" : "foto e áudio"}.`]
  }
  // Só mandou dado, correção ou algo que não é resposta: a pergunta já está lá em cima, não repete
  const falou = normalizar(entradas.map((x) => x.texto).join(" "))
  if (anterior.passo === r.estado.passo && anterior.horario === r.estado.horario && r.mensagens.length === 1 && (r.mensagens[0] === retomar(r.estado, c) || r.mensagens[0].startsWith("Posso deixar ")) && (anterior.passo === "horario" || anterior.passo === "comprovante")
    && (!falou || /\b(corrig\w+|minha data)\b/.test(falou) || entradas.every((x) => x.editada || pareceDados(x.texto)))) r.mensagens = []
  // Já pagou e falta dado: nunca fica esperando para sempre
  if (r.estado.recebeu && r.estado.passo === "comprovante") r.lembrarEmMin ??= ESPERA_DADOS
  const links = [c.chavePix, c.link?.url, ...Object.values(c.leituras ?? {}).map((l) => l.link?.url)].filter(Boolean)
  const enviado = r.mensagens.findLast((m) => links.includes(m))
  if (enviado) r.estado = { ...r.estado, mandouChave: true, enviado }
  return r.mensagens.some((m) => m.includes("por causa do acréscimo do banco")) ? { ...r, estado: { ...r.estado, disseLink: true } } : r
}

// "vou estar no trabalho", "não vou estar online", "trabalho nesse horário", "vou estar ocupada"
const OCUPADA = /\b(vou (estar|ta|tar|ficar)|estarei|(to|tou|estou|fico|tenho que (estar|ficar))) ([a-z]+ ){0,3}?(trabalho|trabalhando|servico|ocupad[ao]|rua|fora|viajando|viagem|dirigindo|reuniao|medico|dentista|consulta|academia|faculdade|escola|curso|aula|igreja|culto|estrada|onibus|offline|sem (internet|sinal|celular)|outr[oa] (lugar|canto|lado|coisa|compromisso)|longe do celular)\b|\bvou (trabalhar|sair|viajar)\b|\b(eu )?(trabalho|estudo|dou aula) (ate|nes[st]e|nes[st]a|es[st]e|hoje|amanha|de (manha|tarde|noite)|a (tarde|noite)|o dia (todo|inteiro))\b|\btenho (um |outro )?(compromisso|aula|medico|consulta|reuniao|culto)\b|\bnao (vou|posso|consigo|vou conseguir|vou poder|da pra|da para) (estar|ficar|ta|tar|mexer|entrar|olhar)( \w+){0,2} (online|on line|on|disponivel|celular|whats\w*)\b|\b(sem|nao tenho|nao vou ter) (internet|sinal|wifi)\b/
const TEM_QUE_ONLINE = /\b(preciso|precisa|tenho que|tem que|necessario|obrigatorio)( eu)? (estar|ficar|ta|tar) (online|on line|on|disponivel|presente|no (celular|whats\w*)|ai)\b|\b(posso|da pra|da para|consigo) (eu )?(ver|ouvir|assistir|olhar|ler)\b.{0,25}\b(depois|mais tarde|outra hora|outro (dia|horario)|quando|a noite)\b/
const NAO_PRECISA = "ocê não precisa estar online na hora da leitura. Esse horário é só para eu iniciar o seu atendimento, e você vê no momento que quiser."

/** A pessoa acha que tem que estar online: explica que não, e só troca o horário se ela quiser mesmo. */
function naoPrecisaOnline(t: string, e: Estado, entradas: Entrada[], c: Contexto): Saida | null {
  const combinado = !!e.horario && !e.esperandoDados && (e.passo === "horario" || e.passo === "comprovante")
  const segue = (de: Estado, texto: string) => decidir({ ...de, passo: "horario" }, [{ texto, tipo: "texto" }], c)
  const manter = (de: Estado): Saida => de.passo === "horario" ? segue(de, "sim") : { mensagens: ["Perfeito, meu bem!", retomar(de, c)], estado: de, retoma: true }

  if (e.confirmaTroca !== undefined && combinado) {
    const de: Estado = { ...e, confirmaTroca: undefined }
    const quer = t.replace(/^(sim|s|quero( sim)?|isso|claro|pode ser|nao)[ ,.!]+/, "").replace(new RegExp(OCUPADA, "g"), " ").trim()
    // Já disse para quando: "sim, às 19h", "prefiro à noite"
    if (/\b(mais (tarde|cedo)|outro (horario|dia)|noite|tarde|manha|amanha|depois d|domingo|segunda|terca|quarta|quinta|sexta|sabado)\b|\b\d{1,2} ?(h|hs|hrs|horas?|:\d{2})/.test(quer) && !/\bnao precisa\b|^(nao|n)\b/.test(quer)) return segue(de, quer)
    if (/^(nao|n|nn|nao precisa)\b|\b(deixa|deixar|manter|mantem|mantenha|esse mesmo|nesse mesmo|esse horario|nesse horario|nao precisa|assim mesmo|como (ta|esta))\b/.test(t)) return manter(de)
    if (/^(ah+ |a |entao |ata )*(ok|ta( bom| bem)?|tudo bem|beleza|blz|entendi|pode ser|pode|certo|que bom|otimo)\b/.test(t)) return { mensagens: [`Então deixo ${falarHorario(new Date(e.horario!), c.agora, c.foraDoBrasil)} mesmo, meu bem?`], estado: de.passo === "horario" ? de : { ...de, confirmaTroca: undefined, manterHorario: true } }
    if (SIM.test(t) || /\b(certeza|trocar|troca|mudar|quero|prefiro)\b/.test(t)) return segue(de, e.confirmaTroca || "tem mais tarde?")
    delete e.confirmaTroca
  }
  if (e.manterHorario) {
    const de: Estado = { ...e, manterHorario: undefined }
    if (SIM.test(t) && t.length <= 40) return manter(de)
    if (/^(nao|n)\b/.test(t) && t.length <= 40) return segue(de, "tem mais tarde?")
    delete e.manterHorario
  }

  if (e.horarioAntes && e.passo === "horario" && !e.esperandoDados && t.length <= 60 && !t.includes("?")) {
    const de: Estado = { ...e, horario: e.horarioAntes, horarioAntes: undefined, opcoes: undefined }
    const pref = lerPreferencia(t, c.agora)
    if (!e.opcoes?.length && /\bcerteza\b/.test(t) && !/\bnao\b/.test(t) && !pref) return segue(e, "sim")
    const confirmar = Boolean(e.recusouAntes) && !e.opcoes?.length && /^(nao|n|nn)[.!, ]*$/.test(t)
    if (!confirmar && (/\b((o |a )?(de antes|anterior|inicial|que (voce )?(falou|disse) (antes|primeiro))|como (estava|tava)|aquele( mesmo| horario)?|(nao precisa|nao quero) (trocar|mudar)|mante[mr]|o outro mesmo)\b/.test(t) || (!e.opcoes?.length && (/^(nao|n|nn)( nao| precisa| obrigad[ao])?[.!, ]*$|\bprimeiro\b|^nao,? (pode )?deixa/.test(t) || (pref && /\b(deixa|melhor|prefiro|fico|entao|mesmo)\b/.test(t) && !/\bnao\b/.test(t) && combina(new Date(e.horarioAntes), pref) && !(e.horario && combina(new Date(e.horario), pref))))))) return manter(de)
    if (confirmar) {
      return { mensagens: [`Então deixo ${falarHorario(new Date(e.horarioAntes), c.agora, c.foraDoBrasil)} mesmo, meu bem?`], estado: { ...de, recusouAntes: undefined, manterHorario: true } }
    }
    // "ah então deixa", "ah entendi": confirma antes, em vez de dar tchau
    if (/^(ah+,? |a,? )?(entendi|ata|ah ta|a ta|que bom|nao sabia|entao (deixa|pode)|deixa( entao| assim| quieto| (pra|para) la)?)\b/.test(t) && !/\b(esse|nesse|obrigad[ao]|brigad[ao])\b/.test(t) && !pref) {
      return { mensagens: [`Então deixo ${falarHorario(new Date(e.horarioAntes), c.agora, c.foraDoBrasil)} mesmo, meu bem?`], estado: { ...de, manterHorario: true } }
    }
  }

  if (t.length > 160) return null
  if (TEM_QUE_ONLINE.test(t)) return { mensagens: [`Não precisa, meu bem! V${NAO_PRECISA}`, retomar(e, c)], estado: { ...e, explicouOnline: true }, retoma: true }
  // Só avisou que está ocupada agora: espera. E "ele trabalha" é relato, não é ela.
  if (!OCUPADA.test(t) || /\b(ele|ela|dele|dela|nos|gente)\b/.test(t) || (ESPERA.test(t) && !/\b(horario|hora|hoje|amanha|online)\b/.test(t)) || entradas.some((x) => x.tipo !== "texto")) return null
  const explica = `Não tem problema, meu bem! V${NAO_PRECISA}`
  if (!combinado) return { mensagens: [explica, retomar(e, c)], estado: { ...e, explicouOnline: true }, retoma: true }
  // "vou estar no trabalho, mas pode ser": já aceitou
  if (/\b(mas|mesmo assim|entao)\b.{0,12}\b(pode( ser)?|tudo bem|ok|aceito|deixa)\b(?!.*\?)/.test(t)) {
    const s = manter(e)
    return { ...s, mensagens: [explica, ...s.mensagens] }
  }
  const pediu = t.includes("?") || /\b(mais tarde|depois d|so (depois|a partir|posso|consigo|chego)|prefiro|queria|melhor|pode ser)\b/.test(t) ? t : /\bmanha\b/.test(t) ? "não posso de manhã" : ""
  return { mensagens: [explica, "Tem certeza que deseja trocar o horário para mais tarde?"], estado: { ...e, explicouOnline: true, confirmaTroca: normalizar(pediu.replace(new RegExp(OCUPADA, "g"), " ").replace(/^[ ,.;]+(e |mas |entao )?/, "")) } }
}

function decidir(anterior: Estado, entradas: Entrada[], c: Contexto): Saida {
  const estado = anterior.passo === "inicio" && !entradas.some((e) => normalizar(e.texto).match(NASC)) ? anterior : anotar(anterior, entradas)
  const tudoJunto = normalizar(entradas.map((e) => e.texto).filter(Boolean).join(" \n "))
  // Mandou os dados e "não dá pra fazer agora?" de uma vez: a data não pode esconder o pedido
  const urgente = estado.passo === "horario" && DATA.test(tudoJunto) ? entradas.map((e) => normalizar(e.texto)).filter((x) => !DATA.test(x) && x.length <= 60 && (querAgora(x) || PEDE_HOJE.test(x)) && !/\b(ele|ela|dele|dela|gente|nos)\b/.test(x)) : []
  const t = urgente.length ? urgente.join(" \n ") : tudoJunto
  const audio = entradas.some((e) => e.tipo === "audio")
  const arquivo = entradas.some((e) => e.tipo === "imagem" || e.tipo === "documento")
  const tentativas = estado.tentativas ?? 0
  // Mandou dados ou o formato fora de hora: não conta como "não entendi"
  const informou = estado.nome !== anterior.nome || estado.temData !== anterior.temData || estado.nomeDele !== anterior.nomeDele || estado.relacao !== anterior.relacao || (estado.passo !== "formato" && (Boolean(lerFormato(t)) || PIX.test(t)))
  const antes = entradas.length > 0 && entradas.every((e) => e.antes)

  if (estado.passo === "humano" || estado.passo === "fim") return { mensagens: [], estado }
  // A Suhelen está na conversa: chegou o comprovante e falta dado, guarda e espera. Quem pede é ela
  if (estado.soComprovante && arquivo && !estado.recebeu && faltaDados(estado)) return { mensagens: [], estado: { ...estado, recebeu: true } }
  if (estado.soComprovante && !arquivo) {
    // Já pagou: escuta até ter os dados dela, sem cobrar. Falta só o nome da pessoa amada: espera 3 minutos por ele
    if (!estado.recebeu || faltaDados(estado)) return { mensagens: [], estado }
    return faltaEle(estado) ? { mensagens: [], estado, lembrarEmMin: 3 } : concluir(estado, c)
  }
  // Queria um dia lotado e desistiu: sem insistir
  if (estado.passo === "horario" && estado.insistiu && /^(ah+,? |ta,? |ok,? |entao,? |nao,? |tudo bem,? )*(deixa|deixa (pra|para) la|deixa quieto|nao vai dar|nao da|nao consigo)( entao| obrigad[ao]| meu bem)*[.! ]*$/.test(t)) {
    return pausar(estado, "queria um dia que não tem horário")
  }
  // Seguiu sem escolher o formato: pega a escolha quando ela falar
  if (!estado.formato && ["dados", "horario", "comprovante"].includes(estado.passo) && (/\b(audios?|videos?)\b/.test(t) || /^(em |por |pode ser |prefiro |quero )*fotos?[.! ]*$/.test(t))) {
    const f = lerFormato(t.replace(/\d+/g, " "))
    if (f === "Foto e áudio" || f === "Vídeo gravado") estado.formato = f
  }

  // Travas que valem em qualquer ponto da conversa
  if (RISCO.test(t)) {
    return parar(estado, "URGENTE: falou em se machucar", [
      CVV,
    ])
  }
  if (ROBO.test(t)) return parar(estado, "perguntou se é robô") // sem resposta: ela mesma responde
  if (DELICADO.test(t)) return parar(estado, "assunto delicado")
  if (RECLAMA.test(t)) return parar(estado, "reclamação")

  if (estado.pausou && !arquivo && !audio) return voltou(t, anterior, entradas, c)
  if (audio && !t && estado.passo !== "inicio") {
    // Áudio com o relato, e os dados já vieram: segue. Senão pede para escrever, uma vez.
    if (estado.passo === "dados" && !faltaDados(estado)) return { mensagens: [], estado, lembrarEmMin: estado.lembrou ? undefined : 1 }
    if (estado.avisouAudio) return parar(estado, "mandou áudio")
    return { mensagens: ["Meu bem, agora eu não consigo ouvir áudio. Consegue me escrever por aqui?"], estado: { ...estado, avisouAudio: true } }
  }
  if (estado.passo !== "inicio" && !antes && !arquivo) {
    const r = encerrou(t, estado, c) ?? duasLeituras(t, estado, c) ?? perguntaSolta(t, estado, c) ?? perguntasAMais(t, estado, c) ?? perguntasDela(t, estado, entradas, c) ?? naoPrecisaOnline(t, estado, entradas, c)
    if (r) return r
  }

  if (estado.passo === "inicio" && !(estado.perguntouLeitura && antes)) {
    // Respondendo "qual leitura?" vale resposta curta: "a dos sentimentos", "a primeira", "a de 97"
    const curta = !estado.perguntouLeitura ? null
      : /\b(sentimentos?|segunda|mais completa|maior|6|seis|97|2)\b/.test(t) ? "alem" as const // na pergunta, a Intenções vem primeiro
      : /\b(love|intenc\w+|primeira|menor|3|tres|49|39|29|mais barata|1)\b/.test(t) ? "love" as const : null
    const leitura = lerLeitura(t) ?? curta ?? lerLeitura(estado.anuncio ?? c.anuncio ?? "")
    if (!leitura && estado.perguntouLeitura === 1) {
      if (soCumprimento(t) || ESPERA.test(t)) return { mensagens: [], estado }
      return {
        mensagens: ["Sem problema, meu bem! As duas são com tarot e baralho cigano. A Intenções do Love tem 3 perguntas. A Além dos Sentimentos tem 6 e é a mais completa.", QUAL_DAS_DUAS],
        estado: { ...estado, perguntouLeitura: 2 },
      }
    }
    if (leitura === "outra" || (leitura === "love" && !c.leituras?.love)) return parar(estado, "quer outra leitura", [`Oie meu bem, ${saudacao(c.horaLocal)}! 🌷\nJá te explico tudo por aqui.`])
    if (!leitura) {
      if (estado.perguntouLeitura === 2) {
        return {
          mensagens: ["As duas são de amor, meu bem. A Intenções do Love, com 3 perguntas, está por R$ 49, e a Além dos Sentimentos, com 6, está por R$ 97.", QUAL_DAS_DUAS],
          estado: { ...estado, perguntouLeitura: 3 },
        }
      }
      if (estado.perguntouLeitura) return parar(estado, "não disse qual leitura")
      return {
        mensagens: [
          `Oie meu bem, ${saudacao(c.horaLocal)}! 🌷\nTudo bem com você?`,
          // Último caso: nem a mensagem nem o anúncio disseram qual é
          estado.anuncio || c.anuncio || /\b(isso|anuncio|informac\w*|interesse)\b/.test(t)
            ? "Meu bem, não tá aparecendo aqui para mim qual foi o anúncio que você clicou. Você pode só me confirmar se foi a Intenções do Love ou a Além dos Sentimentos?"
            : "Meu bem, deixa eu te perguntar, você gostaria de fazer a Intenções do Love ou a Além dos Sentimentos?",
        ],
        estado: { ...estado, perguntouLeitura: 1 },
      }
    }
    const com: Estado = { ...estado, leitura }
    // "quero duas intenções do love", já na primeira mensagem
    if (leitura === "love" && t.length <= 100 && PEDE_DUAS.test(t) && PEDINDO.test(t)) com.dupla = true
    let msgs = abertura(com, c)
    if (estado.perguntouLeitura) msgs = msgs.slice(1) // já cumprimentou
    if (com.dupla) {
      com.passouValor = true
      msgs.splice(-1, 0, `Cada leitura fica ${reais(L(com).preco)}, e as duas ficam ${reais(totalDe(com))}, meu bem.`)
    } else if (pedePreco(t)) msgs.splice(-1, 0, L(com).resposta)
    return { mensagens: msgs, estado: { ...com, passo: "formato", tentativas: 0, passouValor: com.dupla || pedePreco(t) } }
  }

  if (estado.passo === "inicio") return { mensagens: [], estado }

  // Achou o link caro ou desistiu dele: oferece o Pix, que é sem acréscimo, antes de dar tchau
  if (c.link && estado.pagamento === "link" && !antes && !arquivo) {
    const noPix = (): Saida => {
      const de: Estado = { ...estado, pagamento: "pix", ofereceuPix: "sim" }
      return estado.passo === "comprovante"
        ? { mensagens: cobranca(de, c, "Perfeito, meu bem! "), estado: de }
        : { mensagens: ["Perfeito, meu bem! Então fica no Pix.", retomar(de, c)], estado: de, retoma: true }
    }
    const foge = t.length <= 90 && !/\bele\b/.test(t) && (PIX.test(t) ? PRECO_NO_PIX.test(t) : FOGE_DO_LINK.test(t))
    if (foge && !estado.recebeu && !(estado.ofereceuPix && DESISTE.test(t))) {
      return { mensagens: [`No Pix ela sai por ${reais(totalDe(estado))}, meu bem, sem acréscimo. Pode ser no Pix?`], estado: { ...estado, ofereceuPix: "esperando" } }
    }
    if (estado.ofereceuPix === "esperando" && t && !soCumprimento(t.replace(/\b(sim|ok|ta|bom|certo)\b/g, "quero")) && !ESPERA.test(t)) {
      const de: Estado = { ...estado, ofereceuPix: "sim" }
      if (!NAO.test(t) && !LINK.test(t) && !t.includes("?") && !lerPreferencia(t, c.agora) && (SIM.test(t) || /\b(manda|mande|envia|quero|prefiro|aceito|melhor)\b/.test(t))) return noPix()
      if (/^(nao|n|nn)[.! ]*$/.test(t)) return { mensagens: [`Tudo bem, meu bem! ${avisoLink(estado, c)}`, retomar(de, c)], estado: de, retoma: true }
      return responder(de, entradas, c)
    }
  }

  // Encerrou. No meio dos dados só vale frase curta: "não quero mais sofrer" é relato.
  // "Não, eu quero antes" e "não quero link, quero pix" não são desistência.
  if (DESISTE.test(t) && !PIX.test(t) && !/\b(quero|queria|tem|pode ser) (pra |para |um )?(antes|mais cedo|agora|hoje|outro)\b/.test(t) && !(estado.passo === "dados" && (t.length > 45 || /\bele\b/.test(t)))) {
    // Achou caro: antes de dar tchau, oferece a menor
    if (CARO.test(t) && !/\bobrigad[ao]\b/.test(t) && estado.leitura === "alem" && c.leituras?.love && !estado.ofereceuMenor && estado.passo !== "comprovante") {
      return {
        mensagens: [`Entendo, meu bem! Tenho também a Intenções do Love, com 3 perguntas, que está saindo por ${reais(LEITURAS.love.preco)}. Quer fazer essa?`],
        estado: { ...estado, ofereceuMenor: "esperando", passouValor: true },
      }
    }
    return pausar(estado)
  }
  if (estado.ofereceuMenor === "esperando" && !antes && t) {
    const de: Estado = { ...estado, ofereceuMenor: "sim" }
    if (t.length <= 60 && /\b(97|6|seis|alem|sentimentos|a outra|a primeira|a maior|completa)\b/.test(t) && !t.includes("?")) return { mensagens: [`Perfeito, meu bem! ${retomar(de, c)}`], estado: de }
    if (/^(nao|n|nn)[.! ]*$/.test(t)) return pausar(de)
    if (!NAO.test(t) && !t.includes("?") && (SIM.test(t) || lerLeitura(t) === "love" || /\b(49|39|essa|quero|love|3)\b/.test(t))) return trocarLeitura(de, "love", c)
    return responder(de, entradas, c)
  }

  // Perguntou da outra leitura ou quer trocar
  const falou = lerLeitura(t)
  const atual = estado.leitura ?? "alem"
  const duas = Boolean(c.leituras?.love) && t.length <= 120
  if (duas && !antes && estado.passo !== "comprovante" && ((falou && falou !== "outra" && falou !== atual) || (!falou && DIFERENCA_LEITURAS.test(t)))) {
    if (falou && (estado.enviouLink || (!t.includes("?") && QUER_TROCAR.test(t)) || t.replace(NOMES_LEITURA, "").replace(/[^a-z]/g, "").length < 3)) return trocarLeitura(estado, falou as LeituraId, c)
    return {
      mensagens: ["As duas são com tarot e baralho cigano, meu bem. A Além dos Sentimentos tem 6 perguntas e sai por R$ 97. A Intenções do Love tem 3 perguntas e sai por R$ 49.", QUAL_DAS_DUAS],
      estado: { ...estado, enviouLink: true, passouValor: true },
    }
  }
  if (duas && falou && falou !== "outra" && falou !== atual && estado.passo === "comprovante") return parar(estado, `quer trocar para a ${LEITURAS[falou].nome}`)

  if (estado.enviouLink && !antes && t && !soCumprimento(t.replace(/\bsim\b/g, "quero"))) {
    const seguir: Estado = { ...estado, enviouLink: false }
    const qual = lerLeitura(t)
    // "a primeira", "a de 6", "a mais barata", depois de ver as duas
    const curta = !duas || t.length > 40 ? null : /\b(sentimentos?|primeira|mais completa|maior|6|seis|97)\b/.test(t) ? "alem" as const : /\b(love|segunda|mais barata|menor|3|tres|49|39)\b/.test(t) ? "love" as const : null
    if (curta) return curta === atual ? { mensagens: [`Perfeito, meu bem! ${retomar(seguir, c)}`], estado: seguir } : trocarLeitura(estado, curta, c)
    if (qual === atual || /\b(ess[ae] mesm[ao]|ess[ae]|est[ae]|a primeira|seguir|continuar|sentimentos?)\b/.test(t) || /^(sim|quero|quero sim|pode ser|ok|vamos)[.! ]*$/.test(t)) {
      return { mensagens: [`Perfeito, meu bem! ${retomar(seguir, c)}`], estado: seguir }
    }
    if (qual === "outra" || (t.length <= 80 && !t.includes("?") && /\b(outra|gostei d[aeo]|quero (a|o|essa|uma)|prefiro (a|o)|lacos|mandala|onde esta|resumo|sintonia|templo|avulsa|anual|mapa|visao|segredos|futuro|analise)\b/.test(t) && !lerFormato(t))) {
      return parar(estado, `quer outra leitura: ${t.slice(0, 80)}`, ["Ótima escolha, meu bem! Já te explico tudo por aqui."])
    }
    return responder(seguir, entradas, c)
  }
  if (ESPERA.test(t) && t.length <= 50) return { mensagens: [], estado }
  if (/^[?\s]+$/.test(t)) return { mensagens: antes ? [] : [retomar(estado, c)], estado }
  if (SEM_PIX.test(t) && estado.passo !== "formato" && !/\bquero pix\b(?!.*nao)/.test(t.replace(SEM_PIX, ""))) {
    if (c.link && estado.passo === "dados") return oferecer({ ...estado, pagamento: "link", tentativas: 0, recusados: [] }, c, c.livres, `Tudo bem, meu bem! ${avisoLink(estado, c)} `)
    if (c.link && estado.passo === "horario") return { mensagens: [`Tudo bem, meu bem! ${avisoLink(estado, c)}`, retomar(estado, c)], estado: { ...estado, pagamento: "link" }, retoma: true }
    if (c.link) return { mensagens: cobranca({ ...estado, pagamento: "link" }, c, "Tudo bem, meu bem! "), estado: { ...estado, pagamento: "link" } }
    return parar(estado, "não paga por Pix", ["Tudo bem, meu bem! Tem o link de pagamento. Ele tem um acréscimo de 3 a 5%, que é do banco, tá? Já te envio por aqui."])
  }

  // Já respondeu o que faltava na mesma mensagem ("2, e qual o valor?"): segue, que o preço vem junto
  const f0 = estado.passo === "formato" ? formatoDe(t, entradas) : null
  const segue = f0 === "Foto e áudio" || f0 === "Vídeo gravado"
    || (estado.passo === "dados" && PIX.test(t) && !t.includes("?") && !pedePreco(t))
  // Já perguntou o formato e ela foi direto para o pagamento: segue para o horário, o formato fica para depois da chave
  if (estado.passo === "formato" && !segue && estado.lembrouFormato && !antes && !t.includes("?") && !SEM_PIX.test(t)) {
    const semFormato: Estado = { ...estado, passo: "dados", tentativas: 0, recusados: [], passouValor: true }
    if (PIX.test(t)) return oferecer({ ...semFormato, pagamento: "pix" }, c, c.livres, "Perfeito, meu bem! ")
    if (c.link && LINK.test(t) && !/\b(boleto|parcela\w*|leituras?|jogos?)\b/.test(t)) return oferecer({ ...semFormato, pagamento: "link" }, c, c.livres, `Claro, meu bem! ${avisoLink(semFormato, c)} `)
  }
  // Falou do Pix antes de escolher o formato: guarda e não pergunta de novo depois
  if (estado.passo === "formato" && !segue && PIX.test(t) && !t.includes("?") && !SEM_PIX.test(t)) {
    return { mensagens: ["Perfeito, meu bem! Pode ser no Pix, sim. Você prefere foto e áudio ou vídeos?"], estado: { ...estado, pagamento: "pix" } }
  }
  if (c.link && estado.passo === "formato" && !segue && LINK.test(t) && !/\b(boleto|parcela\w*|leituras?|jogos?)\b/.test(t) && !t.includes("?") && !PIX.test(t)) {
    return { mensagens: [`Perfeito, meu bem! ${avisoLink(estado, c)}`, "Você prefere foto e áudio ou vídeos?"], estado: { ...estado, pagamento: "link" }, retoma: true }
  }
  if (!segue) {
    const i = interrupcao(t, estado, entradas, c)
    if (i) return i
  }

  if (estado.passo === "formato") {
    const f = formatoDe(t, entradas)
    if (f === "Foto e áudio" || f === "Vídeo gravado") {
      const de: Estado = { ...estado, passo: "dados", formato: f, tentativas: 0, pagamento: estado.pagamento ?? (PIX.test(t) ? "pix" : undefined) }
      if (de.pagamento && !faltaDados(de)) return oferecer({ ...de, recusados: [] }, c, c.livres, "Perfeito, meu bem! ")
      return { mensagens: pedirDados(de), estado: { ...de, passouValor: de.passouValor || !de.pagamento } }
    }
    // Respondeu o "tudo bem?" ou escreveu antes de ver a pergunta: não repete, só espera
    if (!f && (antes || soCumprimento(t)) && !entradas.some((x) => x.tipo === "imagem")) return { mensagens: [], estado }
    // Foto antes da chave é foto dele, nunca comprovante: guarda e espera
    const imagem = entradas.some((x) => x.tipo === "imagem")
    if (imagem && FALA_COMPROVANTE.test(t)) return parar(estado, "mandou comprovante antes de fechar o horário")
    if (imagem) estado.foto = "tem"
    const mandandoDados = informou || imagem || t.length > 60 || entradas.some((x) => pareceDados(x.texto))
    const de = { ...estado, tentativas: tentativas + (mandandoDados ? 0 : 1) }
    if (f === "duvida" || f === "tanto-faz") {
      return {
        mensagens: [
          `As duas são a mesma leitura, meu bem, com as ${L(estado).qtd} perguntas. Na foto e áudio eu te mando a foto das cartas e explico por áudio. Nos vídeos, você vê as cartas enquanto eu explico.`,
          "Qual você prefere?",
        ],
        estado: de,
      }
    }
    if (audio) return parar(estado, "mandou áudio")
    if (t.includes("?") || /^(e )?(quanto tempo|quando|como|onde|qual|quais|quem|por ?que|pq|demora)\b/.test(t)) return naoSei(t, estado)
    // "pode ser", "sim": respondeu sem escolher, pergunta qual
    if (!mandandoDados && tentativas === 0 && t.length <= 20 && SIM.test(t)) return { mensagens: ["Foto e áudio ou vídeos, meu bem?"], estado: { ...de, lembrouFormato: true } }
    // Está mandando os dados ou contando a história: espera ela terminar, e só depois pergunta, uma vez
    return { mensagens: [], estado: de, lembrarEmMin: estado.lembrouFormato ? undefined : mandandoDados ? ESPERA_PEDACO : 1 }
  }

  // Foto antes da chave ou do link é foto dele, nunca comprovante
  if ((estado.passo === "dados" || estado.passo === "horario") && !antes) {
    const imagem = entradas.some((e) => e.tipo === "imagem")
    const quem = deQuem(estado)
    // Com os dados completos, segue; senão, retoma do que falta
    const seguir = (frase: string): Saida | null => {
      if (estado.passo === "horario" && estado.esperandoDados) return null
      if (estado.passo === "dados" && estado.pagamento && !faltaDados(estado)) return oferecer({ ...estado, tentativas: 0, recusados: [] }, c, c.livres, `${frase} `)
      // Ainda contando a história: guarda a foto e não fala por cima
      if (imagem && estado.passo === "dados" && !estado.pagamento && !estado.lembrou) return { mensagens: [], estado, lembrarEmMin: faltaDados(estado) ? ESPERA_PEDACO : 2 }
      return { mensagens: [frase, retomar(estado, c)], estado, retoma: true }
    }
    if (imagem) {
      if (FALA_COMPROVANTE.test(t)) return parar(estado, "mandou comprovante antes de fechar o horário")
      // Trocando de horário depois de já ter recebido a chave: pode ser o comprovante, ela confere
      if (estado.mandouChave && !FALA_FOTO_DELE.test(t)) return parar(estado, "mandou foto (talvez o comprovante) enquanto trocava o horário")
      const jaTinha = estado.foto === "tem"
      estado.foto = "tem"
      if (!t || (t.length <= 40 && !t.includes("?") && FALA_FOTO_DELE.test(t) && !PIX.test(t) && !LINK.test(t))) {
        if (jaTinha && !estado.esperandoDados) return { mensagens: [], estado }
        const r = seguir("Recebi a foto, meu bem!")
        if (r) return r
      }
    } else if (SO_NOME.test(t) && !estado.foto && !estado.nascimentoDele && !PIX.test(t) && !LINK.test(t)) {
      const sim = t.includes("?") ? "Pode sim, meu bem!" : "Não tem problema, meu bem!"
      return estado.nomeDele
        ? { mensagens: [`${sim} Tem alguma foto ${quem}?`], estado: { ...estado, foto: "pediu" } }
        : { mensagens: [`${sim} Me manda o nome ${quem}, e se tiver alguma foto, me manda também?`], estado: { ...estado, foto: "pediu", pediuDele: true } }
    } else if (estado.foto !== "tem" && /\b(posso|pode|serve|quer|mando|mandar|enviar)\b[^?]{0,25}\bfoto\b/.test(t) && t.includes("?") && !/\b(audio|video)\b/.test(t)) {
      return { mensagens: ["Pode sim, meu bem! Me manda por aqui?"], estado: { ...estado, foto: "prometeu" } }
    } else if (estado.foto === "pediu" && (estado.passo === "dados" || estado.esperandoDados) && t.length <= 40 && !t.includes("?")) {
      if (/^(sim|s|ss|tenho|tem|claro|vou|deixa eu|pera|perai|espera|ja (mando|envio))\b/.test(t) && !/\bnao\b/.test(t) && !PIX.test(t) && !LINK.test(t)) {
        return { mensagens: ESPERA.test(t) || /\b(vou|ja|pera|perai)\b/.test(t) ? [] : ["Me manda por aqui, por favor?"], estado: { ...estado, foto: "prometeu" } }
      }
      if (/^(nao|n|nn|infelizmente)\b|\bnao (tenho|tem)\b/.test(t) && estado.passo === "dados") {
        const r = seguir("Não tem problema, meu bem!")
        if (r) return r
      }
    }
  }

  if (estado.passo === "dados") {
    const de: Estado = { ...estado }
    const curto = entradas.filter((e) => !e.antes).map((e) => lerPagamentoCurto(e.texto, estado.lembrou)).find(Boolean)
    // Pix ganha do link: "não quero link, quero pix"
    if (PIX.test(t) || (curto === "pix" && !LINK.test(t))) return oferecer({ ...de, pagamento: "pix", tentativas: 0, recusados: [] }, c, c.livres, "Perfeito, meu bem! ")
    if (c.link && (LINK.test(t) || curto === "link")) {
      return oferecer({ ...de, pagamento: "link", tentativas: 0, recusados: [] }, c, c.livres, `Claro, meu bem! ${avisoLink(de, c)} `)
    }
    if (LINK.test(t) || curto === "link") {
      return parar(de, "quer link de pagamento", [
        "Claro, meu bem! No link tem um acréscimo de 3 a 5%, que é do banco, tá? Já te envio por aqui.",
      ])
    }
    // Pergunta para ela, e não o que ela quer saber dele ("será que ele volta?")
    if (t.length <= 90 && t.includes("?") && (PERGUNTA.test(t) || /^(e|eh|faz|aceita|acerta)\b/.test(t)) && !/\b(ele|dele|ela|dela|nos|gente)\b/.test(t)) return naoSei(t, de)
    // Já tinha escolhido o Pix: vai para o horário, mesmo faltando dado (pede depois da chave)
    const veio = de.nome !== anterior.nome || de.temData !== anterior.temData
    if (de.pagamento && (!faltaDados(de) || (!antes && veio))) return oferecer({ ...de, tentativas: 0, recusados: [] }, c, c.livres, "Perfeito, meu bem! ")
    // Veio só a data: pede o nome. Respondeu o que faltava: volta para o pagamento.
    if (!antes && !de.pagamento) {
      const mudou = de.nome !== anterior.nome || de.temData !== anterior.temData
      if (mudou && de.pediuDados && !faltaDados(de)) return { mensagens: ["Perfeito, meu bem!", forma(de)], estado: de }
    }
    // "quero sim", "vamos fazer": quer seguir, então pergunta o que falta
    if (!antes && t.length <= 30 && /^((ta|ok|entao|ah|bom|sim|tudo bem),? )*(eu )?(vou (fazer|querer)|decidi|quero|vamos|bora|gostei|tenho interesse|como (eu )?faco|vou querer|quero sim|fechado|perfeito)\b/.test(t) && !/\b(saber|entender|ele)\b/.test(t)) return { mensagens: [retomar(de, c)], estado: de }
    // Nome, datas e relato: só espera ela terminar. Se não falar do pagamento, pergunta uma vez.
    return { mensagens: [], estado: de, lembrarEmMin: estado.lembrou ? undefined : faltaDados(de) ? ESPERA_PEDACO : 2 }
  }

  if (estado.passo === "horario") {
    const de: Estado = { ...estado }
    if (antes) return { mensagens: [], estado: de } // ainda não tinha visto o horário oferecido
    const oferecido = de.horario ? new Date(de.horario) : null
    const recusados = de.recusados ?? []
    // Data de nascimento no meio não pode virar horário ("nasci às 3h de 10/05/1990")
    const pref = DATA.test(t) ? null : lerPreferencia(t, c.agora)

    const fechar = (d: Date, antesDaChave: string): Saida => {
      if (!c.livres.some((x) => x.getTime() === d.getTime())) {
        return oferecer(de, c, c.livres, "Meu bem, esse horário acabou de ser preenchido. ")
      }
      const depois = pedirDepois(de)
      // Só mudou o horário: a pessoa já tem a chave ou o link, não manda outra vez
      const pedeComprovante = !(de.pagamento === "link" && c.link) // no link o pedido já vai junto
      const jaTem = de.enviado === (de.pagamento === "link" && c.link ? c.link.url : c.chavePix)
      return {
        mensagens: jaTem ? [`Perfeito, meu bem! Então fica ${falarHorario(d, c.agora, c.foraDoBrasil)}.`, AGUARDO] : [...cobranca(de, c, antesDaChave), ...(depois ? [depois.pergunta] : pedeComprovante ? [PEDE_COMPROVANTE] : [])],
        estado: { ...de, passo: "comprovante", horario: d.toISOString(), opcoes: undefined, esperandoDados: false, tentativas: 0, ...(jaTem ? {} : depois?.muda) },
      }
    }
    // Resposta a um pedido de horário: no mesmo dia de que já estão falando, diz só a hora
    const falar = (d: Date, dia = oferecido ? diaBsb(oferecido) : undefined) => (dia === diaBsb(d) ? falarHora(d, c.foraDoBrasil) : falarHorario(d, c.agora, c.foraDoBrasil))
    const propor = (e: Estado, d: Date, frase: string): Saida => ({
      mensagens: [`${frase} Pode ser?`],
      estado: { ...e, passo: "horario", horario: d.toISOString(), opcoes: undefined },
    })
    // Escolhendo entre as opções mostradas
    const opcoes = (de.opcoes ?? []).map((x) => new Date(x))
    const base = oferecido ?? opcoes[0] ?? null
    // "agora amiga eu quero fazer": o "quero" é de hoje, não está aceitando a lista
    const soHoje = !DATA.test(t) && (querAgora(t) || pref?.dia === diaBsb(c.agora)) && !opcoes.some((d) => diaBsb(d) === diaBsb(c.agora))
    if (opcoes.length && !soHoje) {
      const numero = t.match(/^(?:(?:pode ser|quero|prefiro|fico com|escolho|vou de) )?(?:o |a |no |na )?(?:numero |opcao |horario )?([123])[.! ]*$/)?.[1]
      const ordem = numero ? Number(numero) - 1
        : /\b(primeir[oa])\b/.test(t) ? 0
        : /\bsegundo\b/.test(t) || (/\ba segunda\b/.test(t) && !opcoes.some((d) => bsb(d).getUTCDay() === 1)) ? 1
        : /\bterceir[oa]\b/.test(t) ? 2 : /\bultim[oa]\b/.test(t) ? opcoes.length - 1 : -1
      const servem = ordem >= 0 ? opcoes.slice(ordem, ordem + 1) : pref && !/\bnao\b/.test(t) ? opcoes.filter((d) => combina(d, pref)) : []
      if (servem.length === 1) return fechar(servem[0], `Perfeito, meu bem! Fica ${falarHorario(servem[0], c.agora, c.foraDoBrasil)}. `)
      if (/\b(antes|mais cedo)\b/.test(t) && pref?.ate === undefined && c.livres[0]) {
        return { mensagens: [`O mais cedo que eu tenho é ${falarHorario(c.livres[0], c.agora, c.foraDoBrasil)}, meu bem. Pode ser?`], estado: { ...de, horario: c.livres[0].toISOString(), opcoes: undefined } }
      }
      if (servem.length > 1 || (!pref && !NAO.test(t) && SIM.test(t))) return de.perguntouQual
        ? { mensagens: [`Então deixo ${falarHorario((servem[0] ?? opcoes[0]), c.agora, c.foraDoBrasil)} para você, meu bem. Pode ser?`], estado: { ...de, horario: (servem[0] ?? opcoes[0]).toISOString(), opcoes: undefined, perguntouQual: undefined } }
        : { mensagens: ["Qual desses horários fica melhor para você, meu bem?"], estado: { ...de, perguntouQual: true } }
    }
    // "tem outros horários?", "quais horários você tem?": mostra opções, sem perder o que já ofereceu
    if (!pref && opcoes.length && /^(nenhum(a)?( desses| deles| dos tres| serve| da)*|nao (gostei|serve|da) (de )?nenhum)[.! ]*$/.test(t)) {
      const resto = c.livres.filter((d) => d > opcoes[opcoes.length - 1])
      return resto.length ? oferecerOpcoes({ ...de, tentativas: 0 }, c, resto) : parar(de, "nenhum horário serviu")
    }
    if (!pref && /\b(quais|que|outros|mais) (os |sao os )?(outros )?(horarios|dias)\b|\b(outras|mais) opcoes\b/.test(t)) {
      return oferecerOpcoes({ ...de, tentativas: 0 }, c, c.livres.filter((d) => !base || d > base))
    }
    // "queria para agora", "não tem para hoje?": hoje se ainda tiver, senão o primeiro livre
    const pedeHoje = pref?.dia === diaBsb(c.agora)
    // Pediu um dia que não tem (lotou, ou já fechou o máximo daquela leitura). Insistiu: responde com outras palavras, e depois para
    // "amanhã não dá mesmo?" é pergunta, não é recusa
    const perguntaDia = de.insistiu && t.includes("?") && t.length <= 60 && /\bnao (da|tem|consegue|rola|pode)\b/.test(t) ? lerPreferencia(t.replace(/\bnao\b/g, " ").replace(/\s+/g, " ").trim(), c.agora) : null
    const queria = perguntaDia ? diaPedido(perguntaDia, c.agora) : pref ? diaPedido(pref, c.agora) : querAgora(t) ? diaBsb(c.agora) : null
    // Ansiosa, desesperada: uma vez só, e só se não estiver aceitando nem pedindo outro dia
    const pediuJa = querAgora(t) || queria === diaBsb(c.agora)
    if (base && c.livres[0] && !de.acolheu && !DATA.test(t) && AFLITA.test(t) && (pediuJa || (!pref && !SIM.test(t) && !NAO.test(t.replace(/\bnao (to|estou|tou|aguento)\b/g, " "))))) {
      const d = pediuJa ? c.livres[0] : base
      const [entendo, tenho] = acolher(c, d)
      return { mensagens: [entendo, `${tenho} Posso deixar para você?`], estado: { ...de, acolheu: true, insistiu: pediuJa ? { dia: diaBsb(c.agora), n: Math.max(de.insistiu?.n ?? 0, 1) } : de.insistiu, horario: d.toISOString(), opcoes: undefined, tentativas: 0 } }
    }
    if (base && queria && !DATA.test(t) && queria !== diaBsb(base) && !c.livres.some((d) => diaBsb(d) === queria)) {
      const n = de.insistiu?.dia === queria ? de.insistiu.n + 1 : 1
      de.insistiu = { dia: queria, n }
      if (n > 3) return { mensagens: [], estado: de }
      if (n > 1) {
        const dif = Math.round((Date.parse(queria) - Date.parse(diaBsb(c.agora))) / 86400_000)
        const dia = dif === 0 ? "hoje" : dif === 1 ? "amanhã" : SEMANA[new Date(`${queria}T12:00:00Z`).getUTCDay()]
        const tenho = falarHorario(base, c.agora, c.foraDoBrasil)
        return {
          mensagens: n === 2 && dif === 0
            ? ["Eu entendo a tua frustração, meu bem, mas não tem para hoje.", `O próximo horário disponível é ${tenho}. Se você quiser, já me diz, que a gente deixa reservado, tá?`]
            : n === 2 ? [`Não, amor, infelizmente para ${dia} eu realmente não tenho.`, `Eu tenho esse horário para ${tenho}. Se você quiser, já me diz, que a gente deixa reservado, tá?`]
            : [`Eu não consigo fazer encaixe, meu bem. O próximo que eu tenho é mesmo ${tenho}. Quer que eu deixe para você?`],
          estado: { ...de, horario: base.toISOString(), opcoes: undefined, tentativas: 0 },
        }
      }
    }
    // "não posso terça": tira o dia (ou o período) que ela não pode, em vez de oferecer outro horário nele
    if (oferecido && pref && pref.minutos === undefined && NAO.test(t) && /\b(nao (posso|consigo|da|vai dar|quero|dou conta)|nao da)\b/.test(t) && !/\b(so|mas|prefiro|queria|tem|mesmo|antes|depois)\b/.test(t) && (pref.dia !== undefined || pref.semana !== undefined) && combina(oferecido, pref)) {
      const resto = c.livres.filter((d) => !combina(d, pref))
      if (!resto.length) return parar(de, "nenhum horário serviu")
      return propor({ ...de, voltas: (de.voltas ?? 0) + 1, tentativas: 0, recusados: [...recusados, ...(de.horario ? [de.horario] : [])] }, resto.find((d) => d > oferecido) ?? resto[0], `Sem problema, meu bem! Tenho ${falarHorario(resto.find((d) => d > oferecido) ?? resto[0], c.agora, c.foraDoBrasil)}.`)
    }
    if (!DATA.test(t) && ((querAgora(t) && (!queria || queria === diaBsb(c.agora))) || (pedeHoje && !c.livres.some((d) => combina(d, { dia: pref?.dia }))))) {
      const h = sobreHoje(c, c.livres, oferecido)
      if (!h) return parar(de, "sem horário livre para oferecer")
      return { mensagens: [`${h.frase} Pode ser?`], estado: { ...de, horario: h.d.toISOString(), opcoes: undefined, tentativas: 0 } }
    }
    // "não tem nada antes?" é antes do que ele ofereceu: ou acha um mais cedo, ou diz que
    // esse é o primeiro. Nunca pula para um horário mais tarde.
    if (oferecido && /\b(antes|mais cedo|adiantar)\b/.test(t) && pref?.ate === undefined) {
      const cedo = c.livres.filter((d) => d < oferecido && !recusados.includes(d.toISOString()) && (!pref || combina(d, pref)))
      if (cedo.length) return propor({ ...de, tentativas: 0 }, cedo[0], `Tenho sim, meu bem, ${falar(cedo[0])}.`)
      return {
        mensagens: [`Esse é o primeiro horário que eu tenho, meu bem. Posso deixar ${falarHorario(oferecido, c.agora, c.foraDoBrasil)} para você?`],
        estado: { ...de, tentativas: 0 },
      }
    }
    if (LINK.test(t) && !PIX.test(t)) {
      if (c.link) {
        const comLink: Estado = { ...de, pagamento: "link" }
        if (oferecido && !pref && !NAO.test(t) && SIM.test(t.replace(/\b(quero|pode)\b/g, " "))) { de.pagamento = "link"; return fechar(oferecido, "Perfeito, meu bem! ") }
        return { mensagens: [`Claro, meu bem! ${avisoLink(de, c)}`, retomar(comLink, c)], estado: comLink, retoma: true }
      }
      return parar(de, "quer link de pagamento", [LINK_COM_ELA])
    }
    if (PIX.test(t) && de.pagamento === "link" && !SEM_PIX.test(t)) {
      return { mensagens: ["Perfeito, meu bem! Então fica no Pix.", retomar(de, c)], estado: { ...de, pagamento: "pix" }, retoma: true }
    }
    // "quanto tempo demora?" não é resposta do horário
    if (t.includes("?") && !pref && !NAO.test(t) && PERGUNTA.test(t)) return naoSei(t, de)
    // "meu marido não pode saber" não é recusa do horário
    const nao = NAO.test(t) && (t.length <= 20 || /\bnao (posso|consigo|da|vai dar|quero|serve|e bom|rola|tem)\b|^(nao|n|nn)\b|\b(outro (horario|dia)|outra hora|tem outr[oa]|mais tarde|tem depois)\b/.test(t))
    if (!nao && !pref && NAO.test(t)) return { mensagens: [retomar(de, c)], estado: de }
    if (oferecido && !nao && (pref ? combina(oferecido, pref) && (!pref.semPeriodo || SIM.test(t)) : SIM.test(t))) return fechar(oferecido, "Perfeito, meu bem! ")

    // Recusou repetindo o próprio horário ("não posso às 10h30"): é só um não
    const quer = pref && !(nao && oferecido && pref.minutos === minutosBsb(oferecido) && combina(oferecido, pref)) ? pref : null
    if (quer || nao) {
      if ((de.voltas ?? 0) >= 6) return parar(de, "não achou horário que servisse")
      const seguinte: Estado = { ...de, voltas: (de.voltas ?? 0) + 1, tentativas: 0 }

      if (quer) {
        // Pediu um horário: vale qualquer livre, mesmo um que o bot já tinha oferecido.
        // Sem dizer o dia ("quero às 10h30"), procura primeiro no último dia citado e no mais próximo.
        // "não, só amanhã": o não é para insistir em outro dia, então o que já foi oferecido continua valendo
        const outros = c.livres.filter((d) => !(nao && oferecido && d.getTime() === oferecido.getTime() && !(queria && queria !== diaBsb(oferecido) && !c.livres.some((x) => diaBsb(x) === queria))))
        const semDia = quer.dia === undefined && quer.semana === undefined && quer.semDia === undefined
        const certos = outros.filter((d) => combina(d, quer))
        const noDia = semDia && base ? certos.filter((d) => diaBsb(d) === diaBsb(base)) : []
        const achou = noDia[0] ?? certos[0]
        if (achou) {
          // Disse a hora exata, sem perguntar: já está escolhido, não pergunta "pode ser?" de novo
          const escolheu = quer.minutos !== undefined && !t.includes("?") && (!semDia || noDia.length > 0)
          return escolheu
            ? fechar(achou, `Perfeito, meu bem! Fica ${falarHorario(achou, c.agora, c.foraDoBrasil)}. `)
            : propor(seguinte, achou, falarPedido(quer, c.agora)
              ? `Claro, meu bem! Tenho ${falar(achou, semDia ? undefined : "")}.`
              : `Sem problema, meu bem! Tenho ${falar(achou)}.`)
        }
        // Não tem: o mais perto da hora pedida (no mesmo dia, se der), ou o próximo livre
        const alvo = quer.minutos ?? quer.ate ?? quer.desde ?? (quer.periodo && { manha: 600, tarde: 900, noite: 1140 }[quer.periodo])
        const pedido = diaPedido(quer, c.agora)
        const solto = { ...quer, minutos: undefined, ate: undefined, desde: undefined, dia: quer.dia ?? (semDia && base ? diaBsb(base) : undefined) }
        const perto = alvo === undefined ? [] : outros
          .filter((d) => combina(d, { ...solto, periodo: undefined }))
          .sort((x, y) => Math.abs(minutosBsb(x) - alvo) - Math.abs(minutosBsb(y) - alvo))
        // Sem nada no dia pedido: o primeiro depois dele
        const d = perto[0] ?? outros.find((x) => pedido && diaBsb(x) > pedido) ?? outros[0]
        if (!d) return parar(de, "sem horário livre para oferecer")
        const mesmo = oferecido?.getTime() === d.getTime() ? "esse mesmo, " : ""
        const oQuePediu = falarPedido(quer, c.agora)
        return propor(seguinte, d, `${oQuePediu ? `${oQuePediu} eu não tenho${alvo === undefined ? " horário" : ""}, meu bem.` : "Nesse eu não tenho, meu bem."} O mais perto que eu tenho é ${mesmo}${falar(d, pedido ?? (oferecido ? diaBsb(oferecido) : undefined))}.`)
      }

      const novos = [...recusados, ...(de.horario ? [de.horario] : []), ...(de.opcoes ?? [])]
      let resto = c.livres.filter((d) => !novos.includes(d.toISOString()))
      if (/\bmais tarde\b/.test(t) && base) resto = resto.filter((d) => d > base)
      return oferecerOpcoes({ ...seguinte, recusados: novos }, c, resto, "Sem problema, meu bem! ")
    }
    if (DATA.test(t) || (audio && !t)) return { mensagens: [], estado: de } // ainda mandando os dados
    if (t.includes("?")) return naoSei(t, de)
    if (tentativas >= 1 && !informou) return parar(de, "não entendi a resposta do horário")
    return {
      mensagens: oferecido ? [`Posso deixar ${falarHorario(oferecido, c.agora, c.foraDoBrasil)} para você, meu bem?`] : [retomar(de, c)],
      estado: { ...de, tentativas: tentativas + 1 },
    }
  }

  // comprovante
  const de: Estado = { ...estado }
  if (de.foto === "pediu" && !de.aguardaDados && /\bnao (tenho|tem)\b/.test(t)) de.foto = "nao"
  const soImagem = arquivo && !entradas.some((e) => e.tipo === "documento")
  const fotoDele: Saida = { mensagens: ["Recebi a foto, meu bem!", retomar({ ...de, foto: "tem" }, c)], estado: { ...de, foto: "tem" }, retoma: true }
  if (soImagem && FALA_FOTO_DELE.test(t) && !FALA_COMPROVANTE.test(t)) return fotoDele
  // Tinha ficado de mandar a foto dele e chegou uma imagem sem dizer o que é
  if (soImagem && !de.recebeu && !de.pediuComprovante && (de.foto === "prometeu" || de.foto === "pediu") && !FALA_COMPROVANTE.test(t)) {
    return { mensagens: [`Recebi, meu bem! Essa é a foto ${deQuem(de)} ou o comprovante?`], estado: { ...de, foto: "duvida" } }
  }
  if (!arquivo && de.foto === "duvida" && FALA_FOTO_DELE.test(t) && !FALA_COMPROVANTE.test(t)) return fotoDele
  if (arquivo || (de.foto === "duvida" && !t.includes("?") && /\b(comprovante|pagamento|pix|segund[oa]|sim)\b/.test(t))) {
    if (faltaDados(de) && !de.recebeu && de.jaMandou) return parar({ ...de, recebeu: true }, "mandou o comprovante e diz que já passou os dados: conferir nome e nascimento dela")
    if (faltaDados(de) && !de.recebeu) {
      return { mensagens: [`Recebi, ${de.parceira ? "amiga" : "meu bem"}! Agora só tô precisando dos seus dados, tá? Me manda ${faltaDados(de)}${faltaEle(de) ? `, e o nome ${deQuem(de)}` : ""}.`], estado: { ...de, recebeu: true, aguardaDados: true, tentativas: 0, pediuDados: (de.pediuDados ?? 0) + 1 }, lembrarEmMin: ESPERA_DADOS }
    }
    if (faltaDados(de)) return { mensagens: [], estado: de, lembrarEmMin: ESPERA_DADOS }
    return concluir(de, c)
  }
  if (de.recebeu || (de.aguardaDados && !antes && !audio)) {
    const r = dadosDepois(t, de, anterior, c)
    if (r) return r
  }
  // Já pagou e quer outro horário: quem resolve é ela
  if (de.recebeu && !DATA.test(t) && (lerPreferencia(t, c.agora) || /\b(outro|horarios?|remarcar|mais (tarde|cedo))\b/.test(t))) return parar(de, "já mandou o comprovante e quer trocar o horário")
  // A imagem podia não ser o comprovante: se ela pede a chave ou o link, manda
  const pedeDeNovo = /\b(manda|mande|envia|envie|passa|qual|cade)\b.{0,20}\b(chave|cnpj|pix|link)\b/.test(t)
  if (de.recebeu && !pedeDeNovo) return { ...(t.includes("?") ? naoSei(t, de) : { mensagens: [], estado: de }), lembrarEmMin: ESPERA_DADOS }
  if (/\b(paguei|pago|ja fiz( o pix)?$|ja fiz o|transferi|enviei o pix|fiz o pix|consegui (pagar|fazer)|fiz (o |a )?(pagamento|transferencia)|(ja )?(ta|esta) pago|pix feito|acabei de (pagar|fazer))\b/.test(t) && !PAGA_DEPOIS.test(t) && !de.pediuComprovante) {
    return { mensagens: ["Me manda o comprovante por aqui, por favor, meu bem?"], estado: { ...de, pediuComprovante: true } }
  }
  const reenviar = /\b(manda|mande|envia|envie|reenvia)\b.{0,15}\b(de novo|novamente|outra vez)\b|\bnao (to |estou |ta |consigo |consegui )?(conseguindo )?(copiar|copiando|abrindo|abrir|abriu|abre)\b|^nao (chegou|veio|recebi)( nada| ainda)?[.! ]*$|^(ai |oi |moca )*(deu|ta dando|da) (erro|invalid[ao])\b/.test(t)
  if (reenviar && de.reenviou) return parar(de, "não está conseguindo pagar")
  if (reenviar && !(PIX.test(t) || LINK.test(t) || /\b(chave|cnpj)\b/.test(t))) return { mensagens: ["Vou te mandar de novo, meu bem.", de.pagamento === "link" && c.link ? c.link.url : c.chavePix], estado: { ...de, reenviou: true } }
  if (de.pagamento === "link" && /\bchave\b/.test(t) && /\b(manda|envia|qual|cade|passa)\b/.test(t)) return { mensagens: cobranca({ ...de, pagamento: "pix" }, c, "Claro, meu bem! "), estado: { ...de, pagamento: "pix" } }
  if (/\b(chave|cnpj)\b/.test(t) && /\b(manda|envia|qual|cade|passa|copiar|de novo|novamente|nao (recebi|chegou|achei))\b/.test(t)) return { mensagens: [c.chavePix], estado: de }
  if (de.pagamento === "link" && PIX.test(t) && !/\b(paguei|fiz|pago)\b/.test(t)) return { mensagens: cobranca({ ...de, pagamento: "pix" }, c, "Claro, meu bem! "), estado: { ...de, pagamento: "pix" } }
  if (LINK.test(t)) {
    if (c.link && /\b(paguei|ja fiz|fiz)\b/.test(t)) return { mensagens: ["Me manda o comprovante por aqui, por favor, meu bem?"], estado: { ...de, pagamento: "link", pediuComprovante: true } }
    if (c.link) return { mensagens: cobranca({ ...de, pagamento: "link" }, c, "Claro, meu bem! "), estado: { ...de, pagamento: "link" } }
    return parar(de, "quer link de pagamento", [LINK_COM_ELA])
  }
  if ((/\b(vou (pagar|fazer|passar|mandar)|ja (te )?(mando|envio|faco|pago)|pago (depois|mais tarde|amanha|hoje)|mais tarde (eu )?(pago|faco|mando)|(so )?(um )?(minutinho|momento|instante))\b/.test(t) || PAGA_DEPOIS.test(t)) && !t.includes("?")) {
    return de.avisouEspera ? { mensagens: [], estado: de } : {
      mensagens: ["Tudo bem, meu bem! Assim que fizer, me manda o comprovante por aqui para eu confirmar o seu horário, tá bom?"],
      estado: { ...de, avisouEspera: true },
    }
  }
  const quando = DATA.test(t) || t.length > 80 ? null : lerPreferencia(t, c.agora)
  const pede = !DATA.test(t) && t.length <= 80 && /\b(quero|queria|preciso|tem|teria|pode ser|prefiro)\b/.test(t)
  const marcou = Boolean(quando && quando.minutos !== undefined && (quando.dia || quando.semana !== undefined)) && !/\b(pag\w+|pix|transf\w+)\b/.test(t)
  if ((pede || marcou) && quando && de.horario && combina(new Date(de.horario), quando)) {
    return { mensagens: [`Isso, meu bem! Fica ${falarHorario(new Date(de.horario), c.agora, c.foraDoBrasil)}.`, retomar(de, c)], estado: de }
  }
  // Quer trocar o horário depois de já ter combinado
  const naoPode = (/^(nao )?tem (algum )?outro[?!. ]*$|^nao (posso|consigo|vou poder|vou conseguir)[.! ]*$|\b(outros|mais|quais|que) (os )?(outros )?horarios\b/.test(t) || /\bnao (posso|consigo|da|vai dar|vou poder|vou conseguir)( mais)?\b.{0,15}\b(horario|hora)\b/.test(t) || Boolean(quando?.semDia && de.horario && diaBsb(new Date(de.horario)) === quando.semDia)) && !/\b(pag\w+|pix|transf\w+|mandar|enviar|banco|dinheiro)\b/.test(t)
  const troca = !DATA.test(t) && t.length <= 80 && de.horario && (naoPode || /\b(mudar|trocar|remarcar|outro horario|outro dia|antes|mais cedo|mais tarde)\b/.test(t) || (pede && querAgora(t)) || ((pede || marcou || t.includes("?")) && quando))
  if (troca) {
    if (!lerPreferencia(t, c.agora) && /\b(mudar|trocar|remarcar)\b/.test(t) && !/\b(antes|mais cedo|mais tarde)\b/.test(t)) {
      return oferecerOpcoes(de, c, c.livres.filter((d) => d.toISOString() !== de.horario))
    }
    return responder({ ...de, passo: "horario" }, entradas, c)
  }
  if (t.includes("?")) return naoSei(t, de)
  return { mensagens: [], estado: de }
}

/**
 * Ela escreveu enquanto o bot ainda estava mandando: o que fazer com a próxima mensagem?
 * Devolve o texto a mandar, ou null para parar e ler primeiro o que ela disse.
 */
export function aindaMandar(r: Saida, i: number, chegou: Entrada[], c: Contexto): string | null {
  const texto = r.mensagens[i]
  if (!chegou.length || r.estado.passo === "humano" || r.estado.passo === "fim") return texto
  const ultima = i === r.mensagens.length - 1
  if (r.retoma && ultima && i > 0) return null
  if (!ultima) return texto // explicação e pedido dos dados vão até o fim
  const t = normalizar(chegou.map((e) => e.texto).join(" \n "))
  // Já escolheu o formato antes de ver a lista: não pergunta mais
  if (r.estado.passo === "formato" && i > 0) {
    const f = lerFormato(t)
    if (f === "Foto e áudio" || f === "Vídeo gravado") return null
  }
  // Já disse que é Pix: manda o valor, mas sem perguntar a forma de pagamento
  if (r.estado.passo === "dados" && (LINK.test(t) || (PIX.test(t) && !SEM_PIX.test(t))) && texto.endsWith(forma(r.estado))) return texto.slice(0, -forma(r.estado).length).trim() || null
  // Mudou o assunto antes de ver a resposta: relê tudo e responde de uma vez
  if (r.mensagens.length === 1 && r.estado.passo === "horario" && !soCumprimento(t) && lerPreferencia(t, c.agora)) return null
  return texto
}

/** Ela mandou os dados e não disse como quer pagar: pergunta uma única vez. */
const GRANDE = 110
/** Ninguém lê mensagem grande: divide nas frases. Lista, link e o aviso do CVV vão inteiros. */
export function separar(m: string): string[] {
  if (m.length <= GRANDE || /\n|https?:|\b188\b/.test(m)) return [m]
  const partes: string[] = []
  for (const frase of m.split(/(?<=[.!?]) +(?=[A-ZÀ-Ú])/)) {
    const ultima = partes.at(-1)
    // Frase curtinha ("Pode ser?") nunca vai sozinha
    if (ultima !== undefined && (ultima.length < 40 || frase.length < 40 || ultima.length + frase.length < GRANDE)) partes[partes.length - 1] = `${ultima} ${frase}`
    else partes.push(frase)
  }
  return partes
}

export function lembrete(estado: Estado): Saida {
  // Agendou e não disse quais perguntas quer: fecha a conversa sem insistir
  if (estado.passo === "fim") return estado.escolhe === "esperando" && !estado.despediu ? { mensagens: [ATE_LOGO], estado: { ...estado, despediu: true } } : { mensagens: [], estado }
  if (estado.passo === "formato" && !estado.lembrouFormato && !estado.pausou) {
    const recebeu = estado.nome || estado.temData || estado.relato || estado.foto === "tem"
    return { mensagens: [recebeu ? "Recebi, meu bem! E você prefere foto e áudio ou vídeos?" : "Foto e áudio ou vídeos, meu bem?"], estado: { ...estado, lembrouFormato: true } }
  }
  if (estado.passo !== "dados" || estado.lembrou || estado.pausou) return { mensagens: [], estado }
  // Mandou uma parte (só o nome, por exemplo): pede o que falta antes de falar de pagamento
  if (!estado.pagamento && (estado.nome || estado.temData) && faltaDados(estado) && !estado.pediuDados) {
    return { mensagens: [`Me manda ${faltaDados(estado)}, meu bem?`], estado: { ...estado, pediuDados: 1 } }
  }
  // As palavras dela (30/12). Com os dados na mão, responde a eles em vez de perguntar do nada
  const cobra = estado.nome || estado.temData ? "Entendi, meu bem. Só faltou a forma de pagamento. Qual você prefere, link de pagamento ou Pix?" : `Meu bem, deixa eu te perguntar, ${FORMA_LEMBRETE.replace("Qual", "qual")}`
  return {
    mensagens: [estado.pagamento && faltaDados(estado) ? `Me manda ${faltaDados(estado)}, meu bem?` : cobra],
    estado: { ...estado, lembrou: true },
  }
}

/** Dias que já chegaram no máximo de atendimentos daquela leitura. Quem leva duas conta por duas (repetido na lista). */
export function diasCheios(marcados: Date[], max: number, vagas = 1) {
  const n = new Map<string, number>()
  for (const d of marcados) n.set(diaBsb(d), (n.get(diaBsb(d)) ?? 0) + 1)
  return new Set([...n].filter(([, q]) => q + vagas > max).map(([dia]) => dia))
}

/** Inícios livres: dentro do expediente, fora da pausa e do que já está ocupado. */
export function horariosLivres(
  expediente: { dayOfWeek: number; startTime: string; endTime: string; active: boolean; lunchStart: string | null; lunchEnd: string | null }[],
  ocupados: { startTime: Date; endTime: Date }[],
  duracaoMin: number,
  agora: Date,
  dias = 14,
  especiais: { date: string; startTime: string; endTime: string; lunchStart: string | null; lunchEnd: string | null }[] = [],
): Date[] {
  const min = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m }
  const cedo = agora.getTime() + 60 * 60_000 // pelo menos 1 hora de antecedência
  const out: Date[] = []
  for (let i = 0; i < dias; i++) {
    const ymd = diaBsb(new Date(agora.getTime() + i * 86400_000))
    const semana = new Date(`${ymd}T12:00:00Z`).getUTCDay()
    const e = especiais.find((x) => x.date === ymd) ?? expediente.find((x) => x.active && x.dayOfWeek === semana)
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
