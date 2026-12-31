import type { Estado, Saida } from "./bot-fluxo"

// Última etapa antes de mandar: deixa a resposta com o jeito que a Suhelen escreve no WhatsApp.
// As regras continuam em bot-fluxo.ts; aqui só mudam as palavras, uma mensagem para cada mensagem.

const DIA = "(segunda|terça|quarta|quinta|sexta)-feira|(sábado|domingo)"

/** Trocas fixas: sempre a mesma frase, para a trava de "não repetir mensagem" continuar valendo. */
const TROCAS: [RegExp, string | ((...m: string[]) => string)][] = [
  // "Hoje nao amor. Tenho alguns pra amanha" é como ela responde
  [/Não temos para hoje, meu bem\. O próximo horário disponível é esse mesmo, /, "Hoje não, meu bem. O mais próximo é esse mesmo, "],
  [/Não temos para hoje, meu bem\. O próximo horário disponível é /, "Hoje não, meu bem. Tenho para "],
  [/O próximo horário disponível é /, "O próximo que eu tenho é "],
  [/Fico no aguardo do comprovante para confirmar o seu horário, tá bom\?/, "Assim que você mandar o comprovante, eu já confirmo o seu horário, tá?"],
  [/Vou te enviar a chave\. Ela é CNPJ\./, "Vou te passar a chave, é CNPJ."],
  [/^Você prefere foto e áudio ou vídeos\?$/, "E você vai querer em foto e áudio ou em vídeo?"],
  // 30/12: cliente dela percebe robô e some. Nada de "me conta: ...", "formatos", "de forma clara"
  [/me diz qual dos dois formatos você prefere/, "me diz se prefere foto e áudio ou vídeo"],
  [/^Me conta: você quer seguir com a (.+?) ou gostou mais de outra\?$/, "E você quer a $1 mesmo ou gostou mais de outra?"],
  [/Enquanto isso, me diz: você prefere/, "Enquanto isso, você prefere"],
  [/ E me diz também: você prefere/, " E você prefere"],
  [/Enquanto isso, me conta: o que vocês são hoje\?/, "Enquanto isso, me conta o que vocês são hoje."],
  [/Para confirmar o seu agendamento, só preciso que você me mande também /, "Agora só falta você me mandar "],
  [/, para eu confirmar o seu agendamento\.$/, ", aí eu já confirmo o seu horário."],
  [/Eu entendo a tua frustração, meu bem, mas (?:para hoje não tem mesmo|não tem para hoje)\./, "Eu sei, meu bem, mas para hoje não tem mesmo."],
  [/Na maioria das vezes a leitura fica pronta em até 3 horas/, "Geralmente em até 3 horas já tá pronta"],
  [/Eu te explico tudo de forma clara, e você tem até 7 dias para tirar dúvidas da sua leitura/, "Eu explico tudo bem certinho, e você tem até 7 dias para tirar dúvida"],
  [/Meu bem, esse horário acabou de ser preenchido\./, "Meu bem, acabaram de pegar esse horário."],
  [/No link de pagamento você paga com cartão, meu bem, e as opções aparecem na tela\./, "No link é no cartão, meu bem, as opções aparecem ali na hora."],
  [/Qual desses horários fica melhor para você/, "Qual fica melhor para você"],
  [/Tem certeza que deseja trocar o horário para mais tarde\?/, "Quer trocar para mais tarde mesmo assim?"],
  [/Tem certeza que quer esse horário\?/, "Quer esse mesmo?"],
  [/Vou te enviar o link com todas as leituras/, "Vou te mandar o link com todas as leituras"],
  // Ninguém fala "amanhã, terça-feira, às 15h30" nem "terça-feira, dia 29/12, às 14h"
  [new RegExp(`amanhã, (?:${DIA}), `, "g"), "amanhã "],
  [new RegExp(`(?:${DIA}), dia (\\d{2})/\\d{2}, `, "g"), (_m, a, b, dia) => `${a ?? b}, dia ${dia === "01" ? "1º" : Number(dia)}, `],
  [/(segunda|terça|quarta|quinta|sexta)-feira/g, "$1"],
]

/** Para saber se já mandou: "meu bem" e a abertura mudam de uma vez para a outra, a frase é a mesma. */
export const mesmaFrase = (a: string, b: string) => {
  const limpa = (x: string) => x.toLowerCase().replace(/,? ?\bmeu bem\b/g, "").replace(/^(perfeito|certinho|tá bom)\b/, "perfeito").replace(/\s+/g, " ").trim()
  return limpa(a) === limpa(b)
}

const TRATO = /\bmeu (bem|amor)\b/i
const SEM_MEXER = /\b188\b|^Nossa, |^Claro, meu bem, fico à disposição|^Entendi, meu bem\. Só faltou|https?:/
const ABRE = ["Perfeito", "Certinho", "Tá bom"]

export function jeitoDela(r: Saida, anterior: Estado): Saida {
  if (!r.mensagens.length) return r
  let ja = Boolean(anterior.trato) // chamou de "meu bem" na resposta passada: nesta não chama
  let tratou = false
  let aberturas = anterior.aberturas ?? 0
  const naoTemHoje = r.mensagens.some((m) => m.startsWith("Não temos para hoje"))
  const mensagens = r.mensagens.map((original) => {
    if (SEM_MEXER.test(original)) { tratou ||= TRATO.test(original); ja = true; return original }
    let m = original
    // Depois do "hoje não", a pergunta do formato emenda no assunto em vez de voltar para o formulário
    if (naoTemHoje && m === "Você prefere foto e áudio ou vídeos?") m = "Se der para você, me diz se prefere foto e áudio ou vídeo, que a gente já deixa reservado, tá?"
    for (const [de, para] of TROCAS) m = typeof para === "string" ? m.replace(de, para) : m.replace(de, para)
    if (r.estado.parceira) m = m.replace(/\b(d?)ele\b/g, "$1ela").replace(/\bEle\b/g, "Ela").replace(/\b([Nn]amorad|casad)os\b/g, "$1as")
    if (/^Perfeito, meu bem!/.test(m)) m = m.replace("Perfeito", ABRE[aberturas++ % ABRE.length])
    if (ja) m = m.replace(/, meu bem(?=[,.!?])/g, "")
    if (TRATO.test(m)) ja = tratou = true
    return m
  })
  return { ...r, mensagens, estado: { ...r.estado, trato: tratou, aberturas } }
}
