// Clientes de mentira conversando com o bot do começo ao fim, para LER as respostas.
// node --no-warnings --experimental-strip-types scripts/clientes-bot.mts [parte do nome]
// @ts-expect-error o node lê o .ts direto
import { jeitoDela } from "../src/lib/bot-jeito.ts"
// @ts-expect-error idem
import { lembrete, responder, type Contexto, type Entrada, type Estado } from "../src/lib/bot-fluxo.ts"

const dia = (d: string, ...hs: string[]) => hs.map((h) => new Date(`2026-12-${d}T${h}:00-03:00`))
const livres = [...dia("27", "17:00", "17:30"), ...dia("28", "10:30", "11:00", "14:00", "15:30", "17:00", "18:30"), ...dia("29", "10:30", "14:00", "16:00"), ...dia("30", "10:30", "14:00", "18:00")]
const love = [...dia("27", "17:00", "17:30", "18:00"), ...dia("28", "10:30", "11:00", "14:00", "15:30", "17:00", "18:30"), ...dia("29", "10:30", "14:00")]
const c: Contexto = {
  agora: new Date("2026-12-27T15:10:00-03:00"), horaLocal: 15, foraDoBrasil: false, livres, chavePix: "<CHAVE PIX>", link: { url: "<LINK 97>", valor: 102 },
  leituras: { alem: { livres, link: { url: "<LINK 97>", valor: 102 } }, love: { livres: love, link: { url: "<LINK 39>", valor: 42 } } },
}
const IMG = "[foto]"
const A = "Olá! Quero saber mais sobre a leitura Além dos Sentimentos", V = "Olá, tenho interesse na Intenções do Love"
export const clientes: Record<string, string[]> = {
  "01 direta": [A, "2", "Marina Alves Costa 12/03/1991\nEle Diego Ramos 04/07/1988\nficantes", "pix", "pode ser", IMG],
  "02 picada": [A, "oii", "td bem e vc?", "audio", "Patricia", "Gomes de Lima", "21/08/85", "o dele é Fábio", "nao sei a data", "a gente ta separado", "pix", "sim", "nao tenho foto", "ja fiz", IMG],
  "03 desconfiada": [A, "isso é de verdade mesmo?", "vc é robo?"],
  "04 preco primeiro": [A, "qual o valor?", "nossa ta caro", "tem alguma mais barata?", "quero a de 39", "foto", "Renata Prado 01/01/1990, marido Paulo Prado", "pix", "ok", IMG],
  "05 pergunta tudo": [A, "como funciona?", "quanto tempo demora?", "vc faz por chamada de video?", "quais sao as perguntas?", "video", "é sigiloso?", "Camila Rocha, 09.09.1993, ele é Igor Santos 10.10.1990, ex namorados", "link", "pode ser", "parcela em quantas vezes?", IMG],
  "06 bugada": ["Olá! Posso saber mais informações sobre isso?", "não lembro", "a de 3", "foto e audio", "Joana Dark Silva 05 de maio de 1979", "pix", "pode", "Marcos, somos casados", "tenho", "[foto]", IMG],
  "07 trabalho": [A, "video", "Aline Souza 11/11/1992 ele Bruno Dias 12/12/1990 namorados", "pix", "nesse horario to trabalhando", "ah entao pode ser", IMG],
  "08 de manha": [A, "foto", "Aline Souza 11/11/1992 ele Bruno Dias 12/12/1990 namorados", "pix", "eu queria de manha, tem?", "nao, deixa hoje mesmo entao", IMG],
  "09 relato longo": [A, "Foto e audio pode ser", "Meu nome é Sandra Regina Lopes, nasci em 14/02/1975. O nome dele é Antônio Carlos Vieira, 30/08/1970. A gente foi casado 20 anos e ele saiu de casa faz 3 meses, disse que não me ama mais, mas vive mandando mensagem. Eu não sei o que pensar", "será que ele volta?", "quero pagar no pix", "sim por favor", "obrigada", "fiz o pagamento", IMG, "obrigada", "que horas vc me chama?"],
  "10 desiste": [A, "vou pensar", "oi, voltei, quero fazer"],
  "11 familia": [A, "é pra minha filha, posso?", "2", "o nome dela é Julia Martins 03/04/2001 e ele Kevin Souza 05/06/2000", "namoram", "pix", "sim", IMG],
  "12 mulher": [A, "1", "Bianca Torres 08/08/1996 e ela é a Letícia Moraes 09/09/1995, namoradas", "pix", "sim", IMG],
  "13 noite": [V, "vidiu", "Carla Dias 100590", "pix", "tem a noite?", "sim", "Rodrigo", "ficando", "nao", IMG],
  "14 mais perguntas": [A, "video", "quero 8 perguntas", "sim", "Vera Lucia Nunes 02/02/1970, ele João Nunes 03/03/1968 casados", "ele tem outra mulher? e vai voltar pra casa?", "pix", "pode ser", IMG],
  "15 pix fulano": [A, "1", "pix", "sim", "Tais Moura 06/06/1999", "Leandro 07/07/1997", "crush", "qual o nome que aparece no pix?", "posso pagar amanhã?", IMG],
  "16 link caro": [A, "1", "Tais Moura 06/06/1999 Leandro Reis 07/07/1997 crush", "link", "102? pq mais caro?", "entao vou de pix", "sim", IMG],
  "17 audio": [A, "[audio]"],
  "18 bom dia": ["Bom dia", "queria uma tiragem", "sobre amor", "sentimentos", "video"],
  "19 sem parceiro": [A, "foto", "Nadia Freitas 01/02/1983", "não tenho ninguém no momento", "pix", "sim"],
  "21 demora": [A, "2", "Bruna Lima 10/10/1994", "<3min>", "oi desculpa a demora", "ele é Caio Reis 01/01/1990, ficantes", "pix", "oi moça ainda tem esse horario?", "sim", "boa noite, consegui pagar agora", IMG],
  "22 indecisa": [A, "nao sei qual escolher", "qual vc acha melhor?", "ta video entao", "ai nao sei se faço", "tenho medo de nao dar certo", "ta vou fazer", "Rosa Maria Dias 01.02.1980 marido Jose Dias 03.04.1979", "pix", "pode ser", IMG],
  "23 link pix link": [A, "audio", "Lia Campos 01/02/1990 ele Beto Cruz 02/03/1989 noivos", "link", "nao, melhor pix", "sim", "ai meu pix nao ta funcionando, manda o link", "nao abriu o link", "manda de novo", IMG],
  "24 tudo junto": [A, "quero em video, Paula Neves 1/2/93, ele Rafa, somos ex, pago no pix", "sim", IMG],
  "25 caps": ["QUERO SABER DA ALEM DOS SENTIMENTOS", "FOTO", "JOSIANE DE OLIVEIRA SILVA", "22 DE AGOSTO 1988", "ELE É WELLINGTON SILVA 10 03 85", "CASADOS A 10 ANOS", "PIX", "PODE SER", IMG],
  "26 minuscula": [A, "foto", "josiane de oliveira 22081988", "wellington silva 100385", "marido", "pix", "blz", IMG],
  "27 tira pergunta": [A, "video", "posso tirar uma pergunta?", "tira a 6", "quero só 3 perguntas", "sim", "Ivone Melo 01/01/1970 ele Tião 02/02/1969 casados", "pix", "sim", IMG],
  "28 outros servicos": [A, "vc faz mapa astral?", "e consulta?", "faz trabalho de amarração?", "foto"],
  "29 paga depois": [A, "2", "Livia Prado 01/01/2000, ele Theo Luz 02/02/1999 crush", "só recebo dia 5", "ok obrigada", "oi recebi, vamos fazer?", "pix", "sim", "posso pagar depois da leitura?", IMG],
  "30 xinga": [A, "caralho que demora", "foto", "Bia Leal 01/01/1995", "pix", "que horario ruim", "nao tem outro?", "2", IMG],
  "31 ansiosa": [A, "oi", "oi?", "tem alguem ai", "??", "foto", "Eva Sa 03/03/1993", "pix", "urgente pfv", "sim", IMG],
  "32 data errada": [A, "foto", "Ana Paula Souza 32/13/1990", "pix", "sim", "desculpa 23/12/1990", "nao tenho nada dele, só curiosidade", IMG],
  "33 so idade": [A, "video", "me chamo Kelly Cristina Barros tenho 34 anos", "pix", "sim", "nasci em 92", "15/04/92", IMG],
  "34 gemeas": [A, "foto", "sou de peixes", "Marta Rocha", "pix", "sim", "10/03/1977", "Carlos Eduardo, viuvo, a gente ta se conhecendo", "nao", IMG],
  "35 nome no pix": [A, "1", "Tais Moura 06/06/1999 Leandro Reis 07/07/1997 crush", "pix", "sim", "essa chave é de quem?", "nao to conseguindo copiar", "deu erro", IMG],
  "36 dia especifico": [A, "1", "Tais Moura 06/06/1999 Leandro Reis 07/07/1997 crush", "pix", "tem dia 30?", "sim", IMG],
  "37 semana que vem": [A, "1", "Tais Moura 06/06/1999 Leandro Reis 07/07/1997 crush", "pix", "só semana que vem", "sim", IMG],
  "38 fora do pais": [A, "1", "moro em portugal, consigo pagar?", "Tais Moura 06/06/1999 Leandro Reis 07/07/1997 crush", "nao tenho pix", "sim", IMG],
  "39 love cara": [V, "ta caro", "oi quero sim", "foto"],
  "40 troca leitura": [A, "2", "quero a do love na verdade", "Lu Mattos 01/01/1991 ele Gil Mattos 02/02/1990 casados", "pix", "sim", IMG],
  "41 emoji": [A, "👍", "❤️", "vídeo 🥰", "Nina Paz 🌷 04/04/1994", "🙏", "pix 💸", "👍", IMG],
  "42 idoso": ["boa tarde minha filha eu queria saber da leitura alem dos sentimentos quanto e", "foto e audio que eu nao enxergo bem", "Maria do Socorro Pereira nascida no dia 7 de setembro de 1952", "meu falecido marido José Pereira", "pix", "sim minha filha", IMG],
  "43 nao quer dizer": [A, "foto", "pra que precisa da data?", "nao quero passar meus dados", "Duda", "pix", "sim"],
  "44 comprovante antes": [A, "foto", "Iara Pinto 01/01/1990 ele Leo Pinto 01/02/1990 casados", "ja fiz o pix", IMG],
  "45 agradece no meio": [A, "foto", "obrigada pela atenção", "Iara Pinto 01/01/1990 ele Leo Pinto 01/02/1990 casados", "obrigada", "pix", "obrigada sim", "obg", IMG],
  "50 torta": [A, "fotu", "Cleide aparecida santos 7/3/79 i ele roberto carlos lima nao sei a dt", "nao tenhu", "piquis", "pics", "podi se", IMG],
  "51 sem espaco": [A, "vidio", "meunome é Jessica Nunes nasci15/06/1997", "o nomedele é Vitor Hugo", "agente ta fikando", "pix", "podeser", "nao", IMG],
  "52 abreviada": [A, "qnt?", "ft e aud", "Dani Alves 010199", "vc atd hj?", "px", "s", "Lucas, namo", "n", IMG],
  "53 voz digitada": [A, "oi tudo bem eu queria a de foto e audio por favor", "então meu nome é maria josé da silva eu nasci no dia 5 de março de 1968 e o nome dele é antônio ele nasceu em 1965 nós somos casados há trinta anos", "pode ser no pix", "pode sim", IMG],
  "54 dois pontos": [A, "2", "Nome: Raquel Dias Moreira\nData: 12-12-1986\nNome dele: Everton\nData dele: não sei\nRelação: ex", "não tenho foto", "Pix", "Ok", IMG],
  "55 data so depois": [A, "1", "200590", "Erica Rosa", "pix", "sim", "nao quero falar dele", IMG],
  "56 datas juntas": [A, "1", "Erica Rosa e Paulo Reis 20/05/1990 e 13/11/1988 casados", "pix", "sim", IMG],
  "57 acrescenta": [A, "2", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "posso acrescentar mais uma pergunta?", "sim", "ele vai casar comigo?", "pix", "sim", IMG],
  "58 acrescenta depois da chave": [A, "2", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "pix", "sim", "quero acrescentar uma pergunta", "sim", "ele me traiu?", IMG],
  "59 troca pergunta": [A, "2", "quero trocar uma pergunta", "tira a 5 e coloca se ele tem outra", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "pix", "sim", IMG],
  "60 so quer a leitura gratis": [A, "é de graça?", "tira uma carta pra mim", "ele vai voltar?", "foto"],
  "61 familia trabalho": [A, "é pra ver trabalho", "tem de trabalho?", "ok quero essa mesmo", "foto"],
  "62 muda tudo": [A, "foto", "nao, video", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "link", "pix", "link", "sim", "pix", "pode ser foto?", "tem mais tarde?", "sim", IMG],
  "63 comprovante texto": [A, "foto", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "pix", "sim", "pronto", "ta pago", "pago", IMG, "obrigada", "que horas vai ser?"],
  "64 so ok": [A, "ok", "ok", "ok", "ok"],
  "65 tres horarios": [A, "foto", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "pix", "nao posso hoje", "nao", "tem outro?", "nenhum", "pode ser amanha as 14", "sim", IMG],
  "66 hora impossivel": [A, "foto", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "pix", "tem meia noite?", "3 da manha", "agora", "domingo", "sim", IMG],
  "67 love trabalho": [V, "1", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "tenho 5 perguntas", "sim", "pix", "sim", IMG],
  "68 demora dias": [A, "2", "<3min>", "oi, vi agora", "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados", "<3min>", "pix", "sim", "amanha eu pago", "bom dia, vou pagar agora", "me manda a chave de novo", IMG],
  "70 é ela": [V, "2", "Ta, é ela nao ele hehehhee", "Pix", "Podee", "Simm", "Clara Nunes Dias 10/10/1990", "o nome dela é Bia Leal 11/11/1991, namoradas", IMG],
  "71 ia": [V, "2", "pix", "Mas é uma pessoa tirando ne? Nao IA? Pq cai numa dessas esses dias"],
  "69 quer hoje": [V, "Boa tarde. Qual o valor?", "Tem agenda pra receber a leitura ainda hoje?", "Eu queria pra hoje mesmo", "não consegue mesmo pra hoje?", "ta bom, video", "pix", "sim", "é essa chave mesmo?", IMG],
  "20 outra leitura": [A, "vc tem outras leituras?", "gostei da Templo de Afrodite", "ok"],
}
const quem = process.argv[2]
if (quem === "sortear") { sortear(Number(process.argv[3] ?? 20000)); process.exit() }

/** Conversas sorteadas, na ordem mais maluca: procura travada, chave repetida, nome errado e pergunta sem resposta. */
function sortear(quantas: number) {
  let semente = 7
  const rnd = (n: number) => {
    semente = (semente + 0x6d2b79f5) | 0
    let x = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) % n
  }
  const nomes = ["Erica Rosa", "Paulo Reis", "Bianca Torres", "Diego", "Fábio"]
  const falas = [...new Set(Object.values(clientes).flat().filter((f) => f !== A && f !== V))]
  const certas: Record<string, string[]> = { formato: ["foto", "2"], dados: ["Erica Rosa 20/05/1990", "ele Paulo Reis 13/11/1988 casados", "pix", "link"], horario: ["sim", "pode ser", "tem outro horario?", "Erica Rosa 20/05/1990"], comprovante: [IMG, "manda a chave de novo"] }
  const achados = new Map<string, number>()
  const anota = (x: string) => achados.set(x, (achados.get(x) ?? 0) + 1)
  let fins = 0
  for (let k = 0; k < quantas; k++) {
    let e: Estado = { passo: "inicio" }
    let antes = "", chave = false
    for (let i = 0; i < 14 && e.passo !== "fim" && e.passo !== "humano"; i++) {
      const f = i ? (rnd(3) && certas[e.passo] ? certas[e.passo][rnd(certas[e.passo].length)] : falas[rnd(falas.length)]) : rnd(2) ? A : V
      const ent: Entrada = f === IMG ? { texto: "", tipo: "imagem" } : f === "[audio]" ? { texto: "", tipo: "audio" } : { texto: f, tipo: "texto" }
      const passo = e.passo + (e.pausou ? "/pausa" : "") + (e.esperandoDados ? "/dados" : "")
      let r
      try { r = f === "<3min>" ? lembrete(e) : responder(e, [ent], c) } catch (x) { anota(`QUEBROU [${passo}] ${f} ${x}`); break }
      const saiu = r.mensagens.join("\n")
      if (/undefined|null|NaN|\[object/.test(saiu)) anota(`LIXO [${passo}] ${f} -> ${saiu}`)
      if (saiu && saiu === antes) anota(`REPETIU [${passo}] ${f} -> ${saiu.slice(0, 90)}`)
      if (/<(CHAVE|LINK)/.test(saiu)) {
        if (chave && !/pix|link|cart|pics|piquis|chave|copiar|erro|de novo|caro|px/i.test(f) && !/troc|Então/.test(antes)) anota(`CHAVE DE NOVO [${passo}] ${f}`)
        chave = true
      }
      if (!saiu && f.includes("?") && r.estado.passo !== "humano") anota(`MUDA [${passo}] ${f}`)
      if (r.estado.nome && r.estado.nomeBonito !== e.nomeBonito && !f.includes(r.estado.nomeBonito!.split(" ")[0])) anota(`NOME DELA? [${passo}] ${f} -> ${r.estado.nomeBonito}`)
      if (r.estado.nomeDele && r.estado.nomeDele !== e.nomeDele && !nomes.includes(r.estado.nomeDele)) anota(`NOME DELE [${passo}] ${f} -> ${r.estado.nomeDele}`)
      if (r.estado.passo === "fim" && !chave) anota(`FIM SEM CHAVE [${passo}] ${f}`)
      if (r.estado.passo === "humano") anota(`PAROU [${passo}] ${f} -> ${r.estado.motivo}`)
      if (r.estado.passo === "fim") fins++
      antes = saiu
      e = r.estado
    }
  }
  console.log(quantas, "conversas,", fins, "até o fim")
  for (const [x, n] of [...achados].sort((a, b) => a[0].localeCompare(b[0]))) console.log(String(n).padStart(5), x.replace(/\n/g, " / ").slice(0, 210))
}
for (const [nome, falas] of Object.entries(clientes)) {
  if (quem && !new RegExp(quem).test(nome)) continue
  let e: Estado = { passo: "inicio" }
  console.log(`\n### ${nome}`)
  falas.forEach((f, i) => {
    const ent: Entrada = f === IMG ? { texto: "", tipo: "imagem" } : f === "[audio]" ? { texto: "", tipo: "audio" } : { texto: f, tipo: "texto" }
    const r = jeitoDela(f === "<3min>" ? lembrete(e) : responder(e, [ent], c), e)
    console.log("C:", f.replace(/\n/g, " / "))
    if (i === 0 && r.estado.passo === "formato") console.log(`   (abertura ${r.estado.leitura})`)
    else if (!r.mensagens.length) console.log("   (silêncio)")
    else for (const m of r.mensagens) console.log("   B:", m.replace(/\n/g, " / "))
    if (r.estado.motivo && r.estado.motivo !== e.motivo) console.log(`   >> ${r.estado.passo}: ${r.estado.motivo}`)
    e = r.estado
  })
  console.log("   =", [e.leitura, e.nomeBonito, e.nascimento, "|", e.nomeDele, e.nascimentoDele, "|", e.formato, e.pagamento, e.extras ? `+${e.extras}` : "", e.horario && new Date(+new Date(e.horario) - 3 * 36e5).toISOString().slice(5, 16)].join(" "))
}
