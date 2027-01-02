// @ts-nocheck
// Simula conversas do bot sem WhatsApp nem banco: node --experimental-strip-types scripts/simular-bot.mts
import { jeitoDela, mesmaFrase, semRepetir } from "../src/lib/bot-jeito.ts"
import { perguntasEscolhidas, concluir, soEscutar, perguntasDaLeitura, desesticar, lerParceira, separarMotivo, ehMadrugada, valorPerguntado, aindaMandar, separar, esperaMs, arrumarData, normalizar, diaBsb, diasCheios, responder, lembrete, horariosLivres, totalDe, type Estado, type Entrada, type Contexto } from "../src/lib/bot-fluxo.ts"

const exp = [0, 1, 2, 3, 4, 5, 6].map((d) => d === 0
  ? { dayOfWeek: 0, startTime: "14:00", endTime: "18:30", active: true, lunchStart: null, lunchEnd: null }
  : { dayOfWeek: d, startTime: "10:30", endTime: "19:30", active: true, lunchStart: "12:30", lunchEnd: "14:00" })
const agora = new Date("2026-12-28T00:30:00-03:00") // segunda, 00:30
const ocupados = [
  { startTime: new Date("2026-12-28T10:30:00-03:00"), endTime: new Date("2026-12-28T11:30:00-03:00") },
  { startTime: new Date("2027-01-01T00:00:00-03:00"), endTime: new Date("2027-01-01T23:59:00-03:00") },
]
const livres = horariosLivres(exp, ocupados, 60, agora)
const c: Contexto = { agora, horaLocal: 0, foraDoBrasil: false, livres, chavePix: "<CHAVE>" }

let falhas = 0, total = 0
const ok = (nome: string, v: boolean, extra: unknown = "") => { total++; if (!v) { falhas++; console.log("FALHOU:", nome, extra) } }

function conversa(falas: (string | Entrada | Entrada[])[], ver = false, ctx = c, cru: boolean | "foto" = false) {
  let estado: Estado = { passo: "inicio" }
  const tudo: string[] = []
  let ultimas: string[] = []
  for (const f of falas) {
    const ent = typeof f === "string" ? [{ texto: f, tipo: "texto" as const }] : Array.isArray(f) ? f : [f]
    const r = f === "<3min>" ? lembrete(estado) : responder(estado, ent, ctx)
    estado = r.estado; ultimas = r.mensagens; tudo.push(...r.mensagens)
    // Depois da chave perguntou o nome dele, a relação ou a foto: as conversas que testam outra coisa
    // respondem isto por trás (cru = testa isso mesmo)
    for (let i = 0; i < 3 && cru !== "foto" && estado.passo === "comprovante" && !estado.recebeu && /^(Enquanto isso|Sem a data de nascimento)|Tem alguma foto (dele|dela)\?$/.test(i ? "Enquanto isso" : ultimas.at(-1) ?? "") && estado.aguardaDados && (!cru || estado.foto === "pediu"); i++) {
      estado = responder(estado, [{ texto: estado.foto === "pediu" ? "não tenho" : "não sei, somos casados", tipo: "texto" }], ctx).estado
    }
    if (ver) { console.log("\nCLIENTE:", ent.map((e) => e.texto || `[${e.tipo}]`).join(" / ")); r.mensagens.forEach((m) => console.log("   BOT:", m)); if (r.estado.motivo) console.log("   >>", r.estado.passo, r.estado.motivo) }
  }
  return { estado, tudo, ultimas }
}
const chaveUma = (r: { tudo: string[] }) => r.tudo.filter((x) => x === "<CHAVE>").length === 1
const AVISO = "|Você não precisa estar online na hora, tá? Esse horário é só para eu iniciar o seu atendimento, e você vê quando quiser. Tem certeza que quer esse horário?"
const img: Entrada = { texto: "", tipo: "imagem" }
const oi = "Oi, posso saber mais informações sobre a Além dos Sentimentos?"

// Conversa inteira, impressa para ler
conversa([oi, "foto e áudio", "Bruna Souza 10/05/1990", "ele é Carlos, 03/02/1988. somos namorados", "<3min>", "pix", "não posso, tem de tarde?", "pode ser", img], true)

// Botões da página dos mapas do site: é com ela
for (const m of ["Mapa Numerológico Completo", "Mapa Astral 2027", "Mapa Astral Completo"]) ok("mapa: " + m, conversa([`Oi, Suelen! Quero o *${m}* 💖`]).estado.motivo === "quer outra leitura")

// Escolha do formato
for (const f of ["1", "Foto e áudio", "foto e audio", "fotos", "áudio", "a primeira", "o um", "pode ser o 1", "não quero vídeo"]) ok("foto: " + f, conversa([oi, f]).estado.formato === "Foto e áudio")
for (const f of ["2", "Vídeos", "video", "vidio", "o de vídeo", "segunda", "pode ser o 2", "prefiro vídeo gravado", "uma leitura em vídeo"]) ok("video: " + f, conversa([oi, f]).estado.formato === "Vídeo gravado")
for (const f of ["qual a diferença entre foto e vídeo?", "tanto faz"]) ok("duvida: " + f, conversa([oi, f]).estado.passo === "formato")
ok("preço", conversa([oi, "quanto custa?"]).ultimas[0].includes("97"))
ok("4 mensagens separadas", conversa([oi]).tudo.length === 4)
ok("boa noite de madrugada", conversa([oi]).tudo[0].includes("Boa Noite"))
ok("boa noite 21h30", conversa([oi], false, { ...c, horaLocal: 21 }).tudo[0].includes("Boa Noite"))
ok("boa tarde", conversa([oi], false, { ...c, horaLocal: 12 }).tudo[0].includes("Boa Tarde"))

for (const f of ["tudo bem e você?", "oi, tudo bem sim", "boa noite", "Tudo ótimo, e com vc?"]) { const r = conversa([oi, f]); ok("cumprimento: " + f, r.ultimas.length === 0 && r.estado.passo === "formato") }
ok("escreveu antes da pergunta", conversa([oi, { texto: "to nervosa", tipo: "texto", antes: true }]).ultimas.length === 0)
ok("escolheu antes de ler tudo", conversa([oi, { texto: "quero foto", tipo: "texto", antes: true }]).estado.passo === "dados")
ok("cumprimento e depois escolha", conversa([oi, "tudo bem e vc?", "2"]).estado.formato === "Vídeo gravado")
ok("ok antes do horário não aceita", conversa([oi, "1", "pix", { texto: "ok", tipo: "texto", antes: true }]).estado.passo === "horario")

// Pagamento e horário
const ate = [oi, "1", "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"]
ok("pula ocupado", conversa([...ate, "pix"]).ultimas[0].includes("hoje às 11h30"), conversa([...ate, "pix"]).ultimas)
ok("não aceita sozinho", conversa([...ate, "pix"]).estado.passo === "horario")
ok("link chama ela", conversa([...ate, "prefiro o link"]).estado.motivo === "quer link de pagamento")
for (const f of ["Pix pfv", "pix por favor", "pode ser pix", "pode ser", "pode ser pode ser", "Pode ser o número 1", "1", "sim", "no pix", "vou de pix"]) ok("é pix: " + f, conversa([...ate, f]).estado.passo === "horario", conversa([...ate, f]).estado)
for (const f of ["2", "o segundo", "pode ser o 2", "link pfv", "pode ser o link"]) ok("é link: " + f, conversa([...ate, f]).estado.motivo === "quer link de pagamento", conversa([...ate, f]).estado)
ok("dados e pode ser juntos", conversa([oi, "1", [{ texto: "Bruna Souza 10/05/1990", tipo: "texto" }, { texto: "pode ser", tipo: "texto" }]]).estado.passo === "horario")
ok("relato com número não é pagamento", conversa([oi, "1", "ficamos juntos 2 anos, pode ser que ele volte"]).estado.passo === "dados")
ok("exemplo real", conversa([oi, "Boa noite, bem e vc? 1 foto e áudio"]).estado.formato === "Foto e áudio")
ok("pode ser no formato pergunta", conversa([oi, "pode ser"]).ultimas[0] === "Foto e áudio ou vídeos, meu bem?")
ok("3 mensagens nos dados", conversa([oi, "1"]).ultimas.length === 3)
ok("pix ganha do link", conversa([...ate, "link não, pix"]).estado.passo === "horario")
ok("sem link/pix espera", conversa(ate).ultimas.length === 0)
ok("lembra uma vez", conversa([...ate, "<3min>", "<3min>"]).ultimas.length === 0)
ok("aceita", conversa([...ate, "pix", "pode ser"]).ultimas[1] === "<CHAVE>")
ok("pede 15h", conversa([...ate, "pix", "pode ser às 15h?"]).ultimas.join("|") === "Claro, meu bem! Tenho às 15h." + AVISO, conversa([...ate, "pix", "pode ser às 15h?"]).ultimas)
ok("às 3 da tarde", conversa([...ate, "pix", "as 3 da tarde"]).ultimas[0].includes("às 15h"))
ok("amanhã de manhã", conversa([...ate, "pix", "amanhã de manhã"]).ultimas[0].includes("amanhã, terça-feira, às 10h30"), conversa([...ate, "pix", "amanhã de manhã"]).ultimas)
ok("hoje não", conversa([...ate, "pix", "hoje não posso"]).ultimas[0].includes("amanhã"))
ok("quarta", conversa([...ate, "pix", "só na quarta"]).ultimas[0].includes("quarta-feira"))
ok("20h não existe", conversa([...ate, "pix", "tem às 20h?"]).ultimas[0].startsWith("Às 20h eu não tenho, meu bem. O mais perto"), conversa([...ate, "pix", "tem às 20h?"]).ultimas)
ok("sexta 1/1 trancada", !conversa([...ate, "pix", "sexta"]).ultimas[0].includes("01/01"), conversa([...ate, "pix", "sexta"]).ultimas)
for (const f of ["Pode sim, não tem nada antes?", "tem mais cedo?", "não tem antes?"]) { const r = conversa([...ate, "pix", f]); ok("antes: " + f, r.ultimas[0].startsWith("Esse é o primeiro") && r.ultimas[0].includes("hoje às 11h30"), r.ultimas) }
ok("antes e aceita", conversa([...ate, "pix", "não tem nada antes?", "pode ser"]).ultimas[1] === "<CHAVE>")
ok("antes, havendo", conversa([...ate, "pix", "amanhã de tarde", "tem mais cedo?"]).ultimas[0].startsWith("Tenho sim, meu bem, "), conversa([...ate, "pix", "amanhã de tarde", "tem mais cedo?"]).ultimas)
ok("depois das 16h", conversa([...ate, "pix", "só depois das 16h"]).ultimas.join("|") === "Claro, meu bem! Tenho às 16h." + AVISO, conversa([...ate, "pix", "só depois das 16h"]).ultimas)
ok("amanhã antes das 15h", conversa([...ate, "pix", "amanhã antes das 15h"]).ultimas[0].includes("amanhã, terça-feira, às 10h30"), conversa([...ate, "pix", "amanhã antes das 15h"]).ultimas)
{ // a conversa do print de 27/12: domingo 10h26, primeiro livre é segunda 10h30
  const ag = new Date("2026-12-27T10:26:00-03:00")
  const hojeCheio = [{ startTime: new Date("2026-12-27T14:00:00-03:00"), endTime: new Date("2026-12-27T18:30:00-03:00") }]
  const cx = { ...c, agora: ag, horaLocal: 10, livres: horariosLivres(exp, hojeCheio, 60, ag) }
  const b = [oi, "2", "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados", "pix"]
  const u = (...f: string[]) => conversa([...b, ...f], false, cx).ultimas.join(" | ")
  ok("print: oferece", u().includes("amanhã, segunda-feira, às 10h30"), u())
  ok("print: antes", u("Pode sim, não tem nada antes?").startsWith("Esse é o primeiro"), u("Pode sim, não tem nada antes?"))
  ok("print: escolhe o 10h30 da lista", /Fica terça-feira, dia 29\/12, às 10h30.*<CHAVE>/.test(u("não", "quero as 10h30")), u("não", "quero as 10h30"))
  ok("print: amanhãs as 11h", /Fica amanhã, segunda-feira, às 11h\..*(<CHAVE>|aguardo do comprovante)/i.test(u("não", "só terça", "amanhãs as 11h então")), u("não", "só terça", "amanhãs as 11h então"))
  ok("não posso às 10h30", u("não posso às 10h30").includes("1. amanhã, segunda-feira, às 11h\n"), u("não posso às 10h30"))
  ok("não, quero 15h", u("não, quero às 15h").includes("Fica amanhã, segunda-feira, às 15h"), u("não, quero às 15h"))
  ok("terça e depois às 16h fica na terça", u("terça", "às 16h").includes("Fica terça-feira, dia 29/12, às 16h"), u("terça", "às 16h"))
  ok("tem às 20h no dia", u("tem amanhã às 20h?").startsWith("Amanhã às 20h eu não tenho, meu bem. O mais perto que eu tenho é às 18h30."), u("tem amanhã às 20h?"))
  for (const f of ["queria para antes", "queria pra antes", "não tem antes?", "tem mais cedo?"]) ok("antes: " + f, u(f).startsWith("Esse é o primeiro"), u(f))
  for (const f of ["queria para agora", "queria pra agora", "tem agora?", "é urgente", "não tem agora?", "queria para hoje", "queria pra hoje", "não tem para hoje?", "você não tem para hoje?", "vc não tem pra hoje", "tem hoje?", "hoje não tem?", "queria para hoje de tarde", "preciso o quanto antes"]) ok("hoje cheio: " + f, u(f) === "Não temos para hoje, meu bem. O próximo horário disponível é esse mesmo, amanhã, segunda-feira, às 10h30. Pode ser?", u(f))
  ok("hoje cheio e aceita", u("não tem para hoje?", "pode ser então").includes("<CHAVE>"), u("não tem para hoje?", "pode ser então"))
  const cy = { ...cx, livres: horariosLivres(exp, [], 60, ag) } // domingo com a tarde livre
  const v = (...f: string[]) => conversa([...b, ...f], false, cy).ultimas.join(" | ")
  for (const f of ["queria para agora", "tem agora?", "é urgente"]) ok("hoje livre: " + f, v(f) === "O mais cedo que eu tenho é hoje às 14h, meu bem. Pode ser?", v(f))
  for (const f of ["queria para hoje", "não tem para hoje?", "tem hoje?"]) ok("volta para hoje: " + f, v("só amanhã", f).includes("hoje às 14h"), v("só amanhã", f))
  ok("agora não posso", !v("agora não posso").includes("mais cedo que eu tenho"), v("agora não posso"))
  ok("hoje não posso", v("hoje não posso").includes("amanhã"), v("hoje não posso"))
  ok("tem para hoje no começo", conversa([oi, "tem para hoje?"], false, cy).ultimas.join("|") === "O mais cedo que eu tenho é hoje às 14h, meu bem.|Você prefere foto e áudio ou vídeos?")
  ok("queria pra hoje nos dados", conversa([oi, "1", "queria para hoje"], false, cx).ultimas[0].startsWith("Não temos para hoje"))
  for (const f of ["ele tem outra agora", "hoje ele me bloqueou", "quero saber o que ele sente agora", "a gente conversou hoje"]) ok("relato: " + f, conversa([oi, "1", f], false, cx).ultimas.length === 0, conversa([oi, "1", f], false, cx).ultimas)
  ok("desiste depois de muita volta", conversa([...b, "não", "não", "não", "não", "não", "não", "não"], false, cx).estado.passo === "humano")
}
{ // dados incompletos: só os dela são obrigatórios
  const pede = (...f: string[]) => conversa([oi, "1", ...f, "pix", "sim"])
  const falta = (nome: string, f: string[], tem: string) => { const r = pede(...f); ok("falta: " + nome, chaveUma(r) && r.ultimas[1] === "<CHAVE>" && r.ultimas.at(-1)!.startsWith("Para confirmar o seu agendamento, só preciso que você me mande também " + tem) && r.estado.passo === "comprovante", [r.ultimas, r.estado.nome]) }
  falta("nada enviado", [], "o seu nome completo e a sua data de nascimento")
  falta("só o primeiro nome", ["Bruna"], "o seu sobrenome e a sua data de nascimento")
  falta("nome composto", ["Maria Eduarda 10/05/1990"], "o seu sobrenome")
  falta("primeiro nome e data", ["Bruna 10/05/1990"], "o seu sobrenome")
  falta("sem data", ["Bruna Souza"], "a sua data de nascimento, com dia, mês e ano")
  falta("data sem ano", ["Bruna Souza 10/05"], "a sua data de nascimento, com dia, mês e ano")
  falta("só a data dele", ["Bruna Souza, ele Carlos Lima 03/02/1988"], "a sua data de nascimento, com dia, mês e ano")
  falta("só o nome dele", ["o nome dele é José Roberto"], "o seu nome completo e a sua data de nascimento")
  falta("relato não é nome", ["somos casados", "muito triste com tudo isso"], "o seu nome completo e a sua data de nascimento")
  const completos = [
    ["Bruna Souza 10/05/1990"], ["bruna souza", "10/05/1990"], ["Meu nome é Bruna de Souza Lima, nasci em 10 de maio de 1990"],
    ["Bruna Souza 10-05-90. Só sei o nome dele, José Roberto"], ["Bruna Souza\n10/05/1990\nJosé Roberto"], ["Nome completo: Bruna Souza\nData de nascimento: 10051990\nEle: Carlos"],
    ["Bruna Souza 10 05 1990 namoramos"], ["ele se chama Carlos Lima 03/02/1988, meu nome é Bruna Souza 10/05/1990"], ["Maria Eduarda Souza 10/05/1990"], ["Bruna Souza 10/05/1990 e o dele é só José"],
  ]
  for (const f of completos) { const r = pede(...f); ok("completo: " + f.join(" / "), r.ultimas[1] === "<CHAVE>", [r.ultimas, r.estado.nome]) }
  const p = [oi, "1", "Bruna", "pix", "sim"]
  { const r = conversa([...p, "Souza 10/05/1990"]); ok("manda o que faltava", chaveUma(r) && r.ultimas[0] === "Perfeito, meu bem! Já anotei." && r.estado.nome === "bruna souza" && Boolean(r.estado.temData), r.ultimas) }
  ok("manda só metade", conversa([...p, "Bruna Souza"]).ultimas.join() === "Só falta a sua data de nascimento, com dia, mês e ano, meu bem, para eu confirmar o seu agendamento.", conversa([...p, "Bruna Souza"]).ultimas)
  { const r = conversa([...p, "tá bom", img]); ok("pagou sem os dados: recebe e pede", r.ultimas.join() === "Recebi, meu bem! Agora só tô precisando dos seus dados, tá? Me manda o seu sobrenome e a sua data de nascimento." && r.estado.passo === "comprovante", r.ultimas) }
  { const r = conversa([...p, img, "Souza 10/05/1990"]); ok("pagou, mandou os dados: confirma", chaveUma(r) && r.estado.passo === "fim" && !r.estado.conferirDados && r.ultimas.at(-1)!.endsWith("mandar as suas?"), r.ultimas) }
  { const r = conversa([...p, img, "Souza"]); ok("pagou, mandou metade: pede o resto", r.ultimas[0].startsWith("Só falta a sua data") && r.estado.passo === "comprovante", r.ultimas) }
  { const r = conversa([...p, img, "estou muito triste", "me ajuda por favor"]); ok("pagou e não manda: espera, não agenda sem os dados", r.estado.passo === "comprovante" && !r.ultimas.length, [r.ultimas, r.estado]) }
  { const r = conversa([...p, img, img]); ok("segundo arquivo não confirma sem os dados", r.ultimas.length === 0 && r.estado.passo === "comprovante", r.ultimas) }
  { const r = conversa([...p, "quero trocar para às 15h", "sim", "Souza 10/05/1990", img]); ok("troca o horário com dado faltando", chaveUma(r) && r.estado.passo === "fim", r.tudo) }
}
for (const [nome, pt] of Object.entries({ formato: [oi], dados: [oi, "1"], horario: [...ate, "pix"], comprovante: [...ate, "pix", "sim"] })) {
  for (const f of ["peraí", "volto já", "tô no trabalho", "1 minutinho"]) ok(nome + " espera: " + f, conversa([...pt, f]).ultimas.length === 0, conversa([...pt, f]).ultimas)
  if (nome !== "formato") ok(nome + " sem pix", conversa([...pt, "não tenho pix"]).estado.motivo === "não paga por Pix")
}
for (const f of ["meu marido não pode saber", "já fiz com outra taróloga e não deu certo"]) ok("não muda o horário: " + f, conversa([...ate, "pix", f]).estado.passo === "horario" && conversa([...ate, "pix", f]).estado.horario === conversa([...ate, "pix"]).estado.horario && ["", "Posso deixar hoje às 11h30 para você?"].includes(conversa([...ate, "pix", f]).ultimas.join()), conversa([...ate, "pix", f]).ultimas)
ok("sigiloso nos dados", conversa([oi, "1", "é sigiloso?"]).ultimas.length === 2)
ok("horário sumiu", conversa([...ate, "pix"]).estado.passo === "horario" && responder(conversa([...ate, "pix"]).estado, [{ texto: "sim", tipo: "texto" }], { ...c, livres: livres.slice(1) }).mensagens[0].includes("preenchido"))
ok("comprovante", conversa([...ate, "pix", "sim", img]).estado.passo === "fim")
ok("frase final", conversa([...ate, "pix", "sim", img]).ultimas.join() === "Tá bom, meu bem, ficou para hoje às 11h30.,Deixa eu te perguntar, você quer fazer as perguntas do folder mesmo ou prefere mandar as suas?", conversa([...ate, "pix", "sim", img]).ultimas)
for (const f of ["que horas vai ser?", "você é robô?", "pix", img]) ok("quieto depois do fim", conversa([...ate, "pix", "sim", img, f]).ultimas.length === 0)
ok("nunca confirma pagamento", !conversa([...ate, "pix", "sim", img]).ultimas.join().includes("pagamento confirmado"))
ok("paguei sem foto", conversa([...ate, "pix", "sim", "paguei"]).ultimas[0].includes("comprovante"))
ok("nasci às 3h não vira horário", conversa([oi, "1", "pix", "Bruna, nasci 10/05/1990 às 3h"]).estado.passo === "horario")

// ---- Prova de erros: interrompe em cada ponto da conversa ----
const pontos = {
  formato: { ate: [oi], volta: "Você prefere foto e áudio ou vídeos?" },
  dados: { ate: [oi, "1"], volta: "Qual forma de pagamento você prefere?\nPix ou link de pagamento?" },
  horario: { ate: [...ate, "pix"], volta: "Posso deixar hoje às 11h30 para você?" },
  comprovante: { ate: [...ate, "pix", "sim"], volta: "Fico no aguardo do comprovante para confirmar o seu horário, tá bom?" },
}
for (const [nome, p] of Object.entries(pontos)) {
  const x = (f: string) => conversa([...p.ate, f])
  const volta = (f: string, tem: string) => { const r = x(f); ok(`${nome}: ${f}`, r.estado.passo === nome && r.ultimas.length === 2 && r.ultimas[0].includes(tem) && r.ultimas[1] === p.volta, [r.ultimas, r.estado.passo, r.estado.motivo]) }
  for (const f of ["qual o valor?", "quanto custa", "quanto é?", "e o preço?", "valor", "Quanto fica a leitura?", "tem desconto?"]) volta(f, "97")
  for (const f of ["quais são as 6 perguntas?", "quais são as perguntas"]) volta(f, "O que ele realmente sente")
  volta("é presencial?", "WhatsApp")
  for (const [f, tem] of [["é online?", "Sim, meu bem! O meu atendimento é online"], ["é ao vivo?", "Não é ao vivo, meu bem."]]) {
    const r = conversa([...p.ate, f]); ok(nome + " online, em mensagens curtas: " + f, r.ultimas[0].startsWith(tem) && r.ultimas.length === (r.estado.passo === "comprovante" ? 2 : 3) && r.ultimas.every((m) => m.length <= 110), r.ultimas)
  }
  for (const [f, tem] of [["quanto tempo demora?", "no horário que a gente marcar"], ["quando recebo?", "no horário que a gente marcar"], ["é sigiloso?", "Sigilo total"]]) volta(f, tem)
  for (const f of ["tem outras leituras?", "tem outros jogos?", "tem algo mais completo?", "você tem outros tipos de leitura?", "quais leituras você faz?", "me manda o link das leituras", "só tem essa?"]) { const r = x(f); ok(nome + ": " + f, r.ultimas[1] === "https://www.suelensilva.com.br/leituras" && r.ultimas[2].endsWith("?") && r.estado.passo === nome, [r.ultimas, r.estado.motivo]) }
  for (const f of ["quero seguir com essa", "a além dos sentimentos mesmo", "essa mesma"]) { const r = conversa([...p.ate, "tem outras leituras?", f]); ok(nome + ": viu o link e volta: " + f, r.ultimas.join() === "Perfeito, meu bem! " + p.volta, r.ultimas) }
  for (const f of ["gostei de outra", "quero a Laços Eternos", "gostei da Mandala"]) ok(nome + ": quer outra: " + f, conversa([...p.ate, "tem outras leituras?", f]).estado.motivo?.startsWith("quer outra leitura") === true, conversa([...p.ate, "tem outras leituras?", f]).ultimas)
  volta("é seguro?", "Pode ficar tranquila")
  { const r = conversa([...p.ate, "você faz de trabalho também?"]); ok(nome + ": outras áreas", r.ultimas[0].startsWith("Faço sim, meu bem!") && r.ultimas.at(-1)!.endsWith("?"), r.ultimas) }
  ok(nome + ": não sabe, não enrola", conversa([...p.ate, "você acerta?"]).ultimas.length === 0 && conversa([...p.ate, "você acerta?"]).estado.passo === nome)
  for (const f of ["deixa, obrigada", "deixa pra lá", "não, obrigada", "Deixa então obrigada", "não quero mais", "fica pra próxima", "vou pensar", "tá caro"]) { const r = x(f); ok(`${nome}: encerra: ${f}`, r.estado.motivo === "não quis agora" && r.ultimas.length === 1, [r.ultimas, r.estado.motivo]) }
  ok(nome + ": depois de encerrar fica quieto", conversa([...p.ate, "deixa, obrigada", "tá bom"]).ultimas.length === 0)
  for (const f of ["não, eu quero antes", "não, quero agora", "queria para hoje"]) { const r = x(f); ok(`${nome}: não encerra: ${f}`, r.estado.passo !== "humano" && (r.ultimas.some((m) => m.includes("hoje às 11h30")) || (nome === "horario" && r.ultimas.includes("<CHAVE>"))), [r.ultimas, r.estado.passo, r.estado.motivo]) }
}
for (const f of ["que horas você atende?", "tem horário amanhã?", "pode ser sábado?", "quais os horários?"]) for (const p of [pontos.formato, pontos.dados]) { const r = conversa([...p.ate, f]); ok("horário cedo demais: " + f, /às \d/.test(r.ultimas[0] ?? "") && r.ultimas[1] === p.volta, r.ultimas) }
ok("como funciona", conversa([oi, "como funciona?"]).ultimas[0].includes("6 perguntas"))
ok("aceita cartão no começo", conversa([oi, "aceita cartão?"]).ultimas[0].includes("3 a 5%"))
ok("cartão no horário", conversa([...ate, "pix", "posso pagar no cartão?"]).estado.motivo === "quer link de pagamento")
ok("escolhe e pergunta o valor", conversa([oi, "2, e qual o valor?"]).estado.passo === "dados")
ok("pix e valor", conversa([oi, "1", "quanto é no pix?"]).ultimas[0].includes("97"))
ok("mudou para vídeo", conversa([...ate, "na verdade prefiro vídeo"]).estado.formato === "Vídeo gravado")
ok("aleatório: espera, não repete na hora", conversa([oi, "kkkk to nervosa"]).ultimas.length === 0)
ok("aleatório: pergunta depois de esperar", conversa([oi, "kkkk to nervosa", "<3min>"]).ultimas[0] === "Foto e áudio ou vídeos, meu bem?")
for (const f of ["ele não me dá valor", "eu desisti dele mas ainda amo", "não quero mais sofrer", "quanto mais eu corro atrás pior", "me senti enganada", "ele é um ser humano difícil", "será que ele volta?", "como ele se sente?", "faz quanto tempo que ele não me procura", "amanhã faz 1 ano que terminamos", "ele me mandou um vídeo ontem", "não recebi mais mensagem dele", "a gente se conheceu online"]) { const r = conversa([oi, "1", f]); ok("relato: " + f, r.estado.passo === "dados" && r.ultimas.length === 0, [r.ultimas, r.estado.motivo]) }
// depois da chave
const pago = [...ate, "pix", "sim"]
ok("pede a chave de novo", conversa([...pago, "manda a chave de novo?"]).ultimas.join() === "<CHAVE>")
ok("paga mais tarde", conversa([...pago, "vou pagar mais tarde"]).ultimas[0].startsWith("Tudo bem"), conversa([...pago, "vou pagar mais tarde"]).ultimas)
ok("troca o horário", conversa([...pago, "posso trocar pra amanhã às 15h?"]).ultimas[0].includes("amanhã, terça-feira, às 15h"), conversa([...pago, "posso trocar pra amanhã às 15h?"]).ultimas)
ok("quer remarcar", conversa([...pago, "preciso mudar o horário", "amanhã às 16h"]).ultimas[0] === "Perfeito, meu bem! Então fica amanhã, terça-feira, às 16h.", conversa([...pago, "preciso mudar o horário", "amanhã às 16h"]).ultimas)
ok("paguei agora", conversa([...pago, "paguei agora"]).ultimas[0].includes("comprovante"))
// qual leitura
const love = "Com a leitura Intenções do Love, você explora os sentimentos. 3 perguntas por apenas R$ 49"
const alem = "Na leitura Além dos Sentimentos, utilizo Tarot e Baralho Cigano. De R$120 por apenas R$97."
const isso = "Quero saber mais sobre isso"
ok("isso + anúncio Além", conversa([isso], false, { ...c, anuncio: alem }).ultimas.length === 4)
ok("isso + anúncio Love não manda a errada", conversa([isso], false, { ...c, anuncio: love }).estado.motivo === "quer outra leitura")
ok("isso sem anúncio pergunta", conversa([isso]).ultimas[1].endsWith("foi a Intenções do Love ou a Além dos Sentimentos?"))
ok("isso e responde", conversa([isso, "além dos sentimentos"]).ultimas.length === 3)
ok("isso e responde 6", conversa([isso, "a de 6 perguntas"]).estado.passo === "formato")
ok("isso e responde love", conversa([isso, "intenções do love"]).estado.motivo === "quer outra leitura")
for (const f of ["a dos sentimentos", "a segunda", "a de 6", "a de 97", "2"]) ok("qual leitura: " + f, conversa([isso, f]).estado.passo === "formato", conversa([isso, f]).ultimas)
for (const f of ["a do love", "a de 3 perguntas", "a primeira"]) ok("qual leitura: " + f, conversa([isso, f]).estado.motivo === "quer outra leitura")
ok("não lembra qual", conversa([isso, "não lembro", "a mais completa, dos sentimentos"]).estado.passo === "formato" && conversa([isso, "não lembro"]).ultimas[1].endsWith("?"))
{ const r = conversa([oi, "pix", "foto", "Ana Clara 10/10/2000", "sim"]); ok("pix escolhido não espera o sobrenome", r.ultimas[1] === "<CHAVE>" && r.ultimas.at(-1)!.includes("o seu sobrenome"), r.tudo.slice(5)) }
ok("valor de cara", conversa(["Oi, qual o valor da Além dos Sentimentos?"]).ultimas.length === 5)

{ // lembra do que já foi dito
  const tudo = (...f: string[]) => conversa([oi, ...f])
  const vezes = (r: any, x: string) => r.tudo.filter((m: string) => m.includes(x)).length
  const a = tudo("qual o valor?", "1")
  ok("valor no começo não repete depois", vezes(a, "R$ 97") === 1 && a.ultimas.at(-1)!.includes("Qual forma de pagamento"), a.ultimas)
  ok("sem perguntar, o valor sai uma vez", vezes(tudo("1"), "R$ 97") === 1)
  const b = tudo("1", "qual o valor?", "Bruna Souza 10/05/1990, somos namorados", "pix", "sim")
  ok("valor, dados, pix, chave", b.ultimas[1] === "<CHAVE>" && !b.ultimas.join().includes("97"), b.ultimas)
  const d = tudo("1", "Bruna", "quanto é?", "quero sim", "pix", "sim", "Souza, 10/05/1990")
  ok("valor no meio e dados pela metade", chaveUma(d) && d.ultimas[0] === "Perfeito, meu bem! Já anotei.", d.tudo.slice(7))
  const e = tudo("1", "Bruna Souza 10/05/1990, namoramos", "pix", "sim")
  ok("dados certos não pede de novo", e.ultimas[1] === "<CHAVE>" && vezes(e, "seu nome completo") === 1 && vezes(e, "sua data de nascimento") === 0, e.tudo.slice(4))
  const g = conversa(["Oi, quero a Além dos Sentimentos. Bruna Souza 10/05/1990, ele Carlos, somos casados", "2"])
  ok("mandou tudo de cara", g.ultimas[0].includes("Já anotei") && vezes(g, "nome completo") === 0, g.ultimas)
  const h = tudo("quero pagar no pix", "1", "Bruna Souza 10/05/1990")
  ok("pix antes da hora não pergunta de novo", h.ultimas[0].includes("hoje às 11h30") && vezes(h, "Qual forma") === 0, h.tudo.slice(4))
  ok("dados pela metade no formato", tudo("2, Bruna 10/05/1990").ultimas[0].includes("também do seu sobrenome"), tudo("2, Bruna 10/05/1990").ultimas)
  const cobra = conversa([...ate, "<3min>"])
  ok("dados completos cobra o pagamento", cobra.ultimas[0] === "Entendi, meu bem. Só faltou a forma de pagamento. Qual você prefere, link de pagamento ou Pix?", cobra.ultimas)
  ok("lembrete: no jeito dela sai igual", jeitoDela({ mensagens: cobra.ultimas, estado: cobra.estado }, cobra.estado).mensagens[0] === cobra.ultimas[0])
  for (const [f, quer] of [["1", "link"], ["o primeiro", "link"], ["2", "pix"], ["pix", "pix"], ["link", "link"], ["pode ser", "pix"]]) {
    const x = conversa([...ate, "<3min>", f])
    ok("depois do lembrete " + f + " é " + quer, quer === "pix" ? x.estado.pagamento === "pix" : x.ultimas[0].startsWith("Claro, meu bem! No link"), [x.estado.pagamento, ...x.ultimas])
  }
  ok("resposta do valor", tudo("valor?").ultimas[0].startsWith("Claro, meu bem! Hoje ela está saindo com 20% de desconto"))
  for (const f of ["ele quer mais jogos e menos amor", "ele tem outras mulheres", "ela fez outros jogos com ele por muito tempo e ele acreditou nela"]) ok("relato não é outra leitura: " + f, tudo("1", f).ultimas.length === 0, tudo("1", f).ultimas)
  // toda interrupção termina com pergunta
  for (const [n, p] of Object.entries(pontos)) for (const f of ["qual o valor?", "é seguro?", "é presencial?", "quais as perguntas?", "não, quero antes"]) { const r = conversa([...p.ate, f]); ok("termina perguntando: " + n + " / " + f, r.ultimas.at(-1)!.trim().endsWith("?"), r.ultimas) }
}

{ // não quer o próximo: mostra opções e ela escolhe
  const op = [...ate, "pix", "não posso nesse"]
  const r = conversa(op)
  ok("mostra 3 opções", r.ultimas.length === 2 && r.ultimas[0].includes("não precisa estar online") && r.estado.opcoes?.length === 3 && !r.ultimas[1].includes("11h30") && r.ultimas[1].endsWith("Qual fica melhor para você?"), r.ultimas)
  for (const f of ["tem outros horários?", "quais horários você tem?", "outro horário", "tem outras opções?", "não, tem outro?"]) ok("opções: " + f, conversa([...ate, "pix", f]).estado.opcoes?.length === 3, conversa([...ate, "pix", f]).ultimas)
  for (const [f, i] of [["1", 0], ["2", 1], ["o segundo", 1], ["pode ser o 3", 2], ["o último", 2], ["a primeira", 0]] as const) { const x = conversa([...op, f]); ok("escolhe: " + f, x.ultimas[1] === "<CHAVE>" && x.estado.horario === r.estado.opcoes![i], [x.ultimas, x.estado.horario]) }
  const h = new Date(new Date(r.estado.opcoes![1]).getTime() - 3 * 3600_000).getUTCHours()
  ok("escolhe pela hora", conversa([...op, "às " + h + "h"]).estado.horario === r.estado.opcoes![1], conversa([...op, "às " + h + "h"]).ultimas)
  ok("sim não escolhe", conversa([...op, "pode ser"]).ultimas[0].includes("Qual desses"))
  ok("nenhum: mostra outros", (() => { const x = conversa([...op, "não, nenhum"]); return x.estado.opcoes?.length === 3 && !x.estado.opcoes.some((o) => r.estado.opcoes!.includes(o)) })(), conversa([...op, "não, nenhum"]).ultimas)
  ok("fora das opções", conversa([...op, "tem quarta às 15h?"]).ultimas[0].includes("quarta-feira"), conversa([...op, "tem quarta às 15h?"]).ultimas)
  ok("opções e quer antes", conversa([...op, "não tem antes?"]).ultimas[0].includes("hoje às 11h30"), conversa([...op, "não tem antes?"]).ultimas)
  ok("opções e valor", conversa([...op, "qual o valor?"]).ultimas[1].includes("Qual desses"))
}
{ // o que vai para a agenda
  const d = (...f: string[]) => conversa([oi, "2", ...f, "pix", "sim", img]).estado
  const a = d("Meu nome é bruna de souza araújo, nasci 10/05/1990. Ele é o José Roberto 03/02/88, somos casados e ele anda distante")
  ok("dados para a agenda", a.nomeBonito === "Bruna de Souza Araújo" && a.nascimento === "1990-05-10" && a.nomeDele === "José Roberto" && a.nascimentoDele === "1988-02-03" && a.relato!.includes("anda distante") && a.formato === "Vídeo gravado", a)
  const b = d("Bruna Souza", "10 de maio de 1990", "só sei o nome dele, José Roberto", "ele sumiu faz 1 mês")
  ok("dados em pedaços", b.nomeBonito === "Bruna Souza" && b.nascimento === "1990-05-10" && b.nomeDele === "José Roberto" && !b.relato!.includes("pix"), b)
  const e = d("Bruna Souza\n10/05/1990\nCarlos Lima\n03/02/1988")
  ok("dados em lista", e.nomeBonito === "Bruna Souza" && e.nomeDele === "Carlos Lima" && e.nascimentoDele === "1988-02-03", e)
  ok("ele sumiu não é nome", d("Bruna Souza 10/05/1990, ele sumiu").nomeDele === undefined)
  ok("data que não existe", conversa([oi, "1", "Bruna Souza 45/13/1990", "pix", "sim"]).ultimas.at(-1)!.includes("data de nascimento"))
  const j = conversa([oi, "1", "Ana 10/10/2000", "pix", "sim", "Ribeiro"]).estado
  ok("emenda o sobrenome", j.nomeBonito === "Ana Ribeiro", j)
}

ok("não troca ao dizer quando paga", conversa([...ate, "pix", "sim", "pago amanhã às 10h"]).estado.passo === "comprovante")

{ // respondeu enquanto o bot ainda digitava: lê antes de falar por cima
  const tx = (texto: string): Entrada[] => [{ texto, tipo: "texto" }]
  // devolve o que sai de verdade se `fala` chegar logo antes da mensagem `quando`
  const sai = (falas: string[], pergunta: string, fala: string, quando: number) => {
    const r = responder(conversa(falas).estado, tx(pergunta), c)
    const out: string[] = []
    for (let i = 0; i < r.mensagens.length; i++) { const m = aindaMandar(r, i, i >= quando ? tx(fala) : [], c); if (m === null) break; out.push(m) }
    return { out, r }
  }
  const a = sai([oi], "qual o valor?", "vídeo", 1)
  ok("print: respondeu vídeo antes de ele perguntar", a.out.length === 1 && a.out[0].includes("97"), a.out)
  ok("print: e segue com vídeo", responder(a.r.estado, tx("vídeo"), c).estado.formato === "Vídeo gravado")
  for (const f of ["foto", "2", "obrigada", "hmm tá caro"]) ok("não pergunta por cima: " + f, sai([oi], "qual o valor?", f, 1).out.length === 1)
  const inicio = responder({ passo: "inicio" }, tx(oi), c)
  ok("'tudo bem' não corta a explicação", inicio.mensagens.every((_, i) => aindaMandar(inicio, i, tx("tudo bem e vc?"), c) !== null))
  ok("escolheu durante a explicação", aindaMandar(inicio, 2, tx("quero vídeo"), c) !== null && aindaMandar(inicio, 3, tx("quero vídeo"), c) === null)
  const d = sai([oi], "1", "pix", 2)
  ok("disse pix antes: valor sai, pergunta não", d.out[2].includes("97") && !d.out[2].includes("Qual forma"), d.out)
  ok("sem nada novo manda tudo", sai([oi], "qual o valor?", "x", 9).out.length === 2)
  ok("chave não é cortada", sai([...ate, "pix"], "sim", "obrigada", 0).out.includes("<CHAVE>"))
}
{ // cumprimento não é nome
  for (const f of ["Oiii", "Opa", "Kkkk", "Olá", "Nossa", "Entendi", "Legal"]) ok("não é nome: " + f, conversa([oi, f, "2"]).estado.nome === undefined && conversa([oi, "2", f]).estado.nome === undefined, conversa([oi, "2", f]).estado.nome)
  const z = conversa([oi, "Oiii", "qual o valor?", "ah, prefiro o 2", "Maria Olimpia de Meleu", "é sobre o Zé, ele é meu ex, quero saber se ele me quer ainda", "quero link de pagamento"])
  ok("print do Zé", z.estado.nomeBonito === "Maria Olimpia de Meleu" && z.estado.nomeDele === "Zé" && z.estado.formato === "Vídeo gravado" && !z.estado.relato!.includes("link") && z.tudo.some((x) => x.includes("do seu nome completo, data")), z.estado)
  const y = conversa([oi, "1", "ele me traiu", "Bruna Souza 10/05/1990", "pix", "sim"])
  ok("relato antes do nome", y.ultimas[1] === "<CHAVE>" && y.estado.nomeBonito === "Bruna Souza", y.estado)
  const m = conversa([oi, "Oiii", "qual o valor?", "vídeo", "Maria Olimpia de Meleu", "10/05/1980", "pix", "sim"])
  ok("conversa do Rafael", m.ultimas[1] === "<CHAVE>" && m.estado.nomeBonito === "Maria Olimpia de Meleu", [m.ultimas, m.estado.nomeBonito])
}

{ // link de pagamento
  const cl = { ...c, link: { url: "<LINK>", valor: 102 } }
  const k = (...f: (string | Entrada)[]) => conversa(f, false, cl)
  for (const f of ["link", "prefiro o link", "2", "link pfv", "quero link de pagamento", "cartão", "não tenho pix"]) { const r = k(...ate, f); ok("link oferece horário: " + f, r.estado.passo === "horario" && r.estado.pagamento === "link" && r.ultimas[0].includes("R$ 102") && r.ultimas[0].endsWith("Pode ser?"), r.ultimas) }
  const f = k(...ate, "link", "pode ser")
  ok("link completo", f.ultimas[1] === "<LINK>" && !f.tudo.includes("<CHAVE>") && f.ultimas[2].startsWith("Me envia o comprovante por aqui"), f.ultimas)
  { const u = k(oi, "1", "link", "sim").ultimas; ok("link vai antes dos dados", u[1] === "<LINK>" && u.at(-1)!.startsWith("Para confirmar o seu agendamento"), u) }
  ok("link e comprovante", k(...ate, "link", "sim", img).estado.passo === "fim")
  ok("link antes da hora", k(oi, "quero pagar com link", "1", "Bruna Souza 10/05/1990", "sim").ultimas[1] === "<LINK>", k(oi, "quero pagar com link", "1", "Bruna Souza 10/05/1990", "sim").ultimas)
  ok("pix não manda link", k(...ate, "pix", "sim").ultimas[1] === "<CHAVE>")
  ok("troca pix por link no horário", k(...ate, "pix", "posso pagar no cartão?", "sim").ultimas[1] === "<LINK>", k(...ate, "pix", "posso pagar no cartão?", "sim").ultimas)
  ok("troca pix por link depois da chave", k(...ate, "pix", "sim", "prefiro o link").ultimas[1] === "<LINK>")
  ok("troca link por pix", k(...ate, "link", "sim", "vou fazer no pix mesmo").ultimas[1] === "<CHAVE>", k(...ate, "link", "sim", "vou fazer no pix mesmo").ultimas)
  ok("troca link por pix no horário", k(...ate, "link", "melhor no pix", "sim").ultimas[1] === "<CHAVE>", k(...ate, "link", "melhor no pix", "sim").ultimas)
  ok("link de novo", k(...ate, "link", "sim", "manda o link de novo").ultimas[1] === "<LINK>")
  ok("paguei pelo link", k(...ate, "link", "sim", "paguei no link").ultimas[0].includes("comprovante"))
  for (const p of Object.values(pontos)) {
    ok("boleto não", conversa([...p.ate, "aceita boleto?"], false, cl).ultimas[0].startsWith("Boleto eu não trabalho") && !conversa([...p.ate, "aceita boleto?"], false, cl).estado.motivo)
    ok("parcelar", conversa([...p.ate, "pode parcelar?"], false, cl).ultimas[0].includes("R$ 102"), conversa([...p.ate, "pode parcelar?"], false, cl).ultimas)
    ok("link das leituras não é pagamento", conversa([...p.ate, "me manda o link das leituras"], false, cl).ultimas[1].includes("/leituras"))
  }
  for (const a of [["link"], ["link", "sim"]]) {
    const fim = a.length === 2
    for (const f of ["muito caro", "ficou caro no link", "nossa, 102? tá caro", "não quero o link, tá caro", "deixa o link, muito alto", "no pix fica quanto?", "e no pix é 97?", "não quero pagar acréscimo", "tem outra forma de pagamento?", "sem acréscimo não tem?", "desisti do link", "não quero mais o link", "deixa, tá caro"]) {
      const r = k(...ate, ...a, f)
      ok("oferece o Pix: " + f, r.ultimas.length === 1 && r.ultimas[0].includes("R$ 97") && r.ultimas[0].endsWith("Pode ser no Pix?") && !r.estado.motivo, r.ultimas)
      for (const x of ["sim", "pode ser", "quero", "manda", "ok", "tá bom", "prefiro o pix"]) { const z = k(...ate, ...a, f, x); ok("aceitou o Pix: " + f + " / " + x, z.estado.pagamento === "pix" && (fim ? z.ultimas[1] === "<CHAVE>" : z.ultimas[0].includes("fica no Pix") && z.ultimas[1].endsWith("?")), z.ultimas) }
    }
    ok("achou caro de novo encerra", k(...ate, ...a, "tá caro", "ainda tá caro").estado.motivo === "não quis agora", k(...ate, ...a, "tá caro", "ainda tá caro").ultimas)
    ok("desistiu depois do Pix encerra", k(...ate, ...a, "tá caro", "não, obrigada").estado.motivo === "não quis agora")
    ok("desistiu de vez encerra", k(...ate, ...a, "não vou querer, obrigada").estado.motivo === "não quis agora")
    ok("não no Pix continua no link", k(...ate, ...a, "tá caro", "não").estado.pagamento === "link" && !k(...ate, ...a, "tá caro", "não").estado.motivo, k(...ate, ...a, "tá caro", "não").ultimas)
    ok("quer o link mesmo assim", k(...ate, ...a, "tá caro", "não, manda o link mesmo").ultimas.some((x) => x.includes("link de pagamento")), k(...ate, ...a, "tá caro", "não, manda o link mesmo").ultimas)
    ok("não tem pix volta ao link", k(...ate, ...a, "tá caro", "não tenho pix").ultimas[0].includes("link de pagamento"), k(...ate, ...a, "tá caro", "não tenho pix").ultimas)
    ok("comprovante depois de achar caro", !fim || k(...ate, ...a, "tá caro", img).estado.passo === "fim")
  }
  ok("caro no link até o fim", k(...ate, "link", "tá caro", "pode ser", "pode ser", img).estado.passo === "fim", k(...ate, "link", "tá caro", "pode ser", "pode ser").ultimas)
  // o valor do link sai uma vez só na conversa
  for (const f of [["link", "sim"], ["cartão", "pode ser"], ["não tenho pix", "sim"], ["link", "não", "2", "link"], ["pix", "posso pagar no cartão?", "sim"], ["link", "sim", "manda o link de novo"], ["link", "tá caro", "não", "sim"], ["link", "pode parcelar?", "sim"], ["pix", "sim", "prefiro o link", "manda o link de novo"]]) {
    const r = k(...ate, ...f), n = r.tudo.filter((x) => x.includes("R$ 102")).length
    ok("valor do link uma vez: " + f.join(" / "), n === 1 && r.tudo.includes("<LINK>"), r.tudo.slice(-6))
  }
  ok("link antes de tudo, uma vez", k(oi, "quero pagar com link", "1", "Bruna Souza 10/05/1990", "sim").tudo.filter((x) => x.includes("R$ 102")).length === 1)
  ok("print: link sem repetir", k(...ate, "link", "pode ser").ultimas[0] === "Perfeito, meu bem! Vou te enviar o link de pagamento.", k(...ate, "link", "pode ser").ultimas)
  ok("perguntou de novo o valor do link", k(...ate, "link", "quanto fica no link?").ultimas[0].includes("R$ 102"), k(...ate, "link", "quanto fica no link?").ultimas)
  ok("caro sem link encerra", k(...ate, "pix", "tá caro").estado.motivo === "não quis agora")
  ok("aceita cartão no começo com link", k(oi, "aceita cartão?").ultimas[0].includes("R$ 102"))
}

{ // não mandou nada dele
  const b = [oi, "1", "Bruna Souza 10/05/1990\nsomos casados"]
  const p = [...b, "pix", "sim"]
  const x = conversa(p, false, c, true)
  ok("pede o nome dele depois da chave", chaveUma(x) && x.ultimas.length === 3 && x.ultimas[2].includes("me manda também o nome dele") && x.ultimas[2].endsWith("?"), x.ultimas)
  for (const [f, nome, data] of [["José", "José"], ["josé", 1], ["José Roberto", "José Roberto"], ["o nome dele é Zé", "Zé"], ["José 10/05/1985", "José", "1985-05-10"], ["Carlos Lima\n03/02/1980", "Carlos Lima", "1980-02-03"]] as [string, string | number, string?][]) {
    const q = conversa([...p, f], false, c, "foto")
    ok("pede foto só sem a data: " + f, q.ultimas.at(-1)!.endsWith("Tem alguma foto dele?") === !data, q.ultimas)
    const r = conversa([...p, f], false, c, true)
    ok("mandou o dele: " + f, chaveUma(r) && (nome === 1 ? Boolean(r.estado.nomeDele) : r.estado.nomeDele === nome) && r.estado.nascimentoDele === data && r.estado.nome === "bruna souza", [r.ultimas, r.estado])
  }
  for (const f of ["não sei", "não", "não lembro o nome completo", "precisa?", "pode ser sem o nome?", "não tem ninguém", "sim", "manda a chave", "ok", "terminamos mês passado", "sumiu"]) {
    const r = conversa([...p, f], false, c, true)
    ok("não souber não trava: " + f, (f === "manda a chave" || chaveUma(r)) && !r.estado.nomeDele && !r.estado.motivo && r.estado.passo === "comprovante", [r.ultimas, r.estado.nomeDele])
  }
  ok("já disse que não sabe: não pergunta", conversa([oi, "1", "Bruna Souza 10/05/1990, não sei os dados dele, somos casados", "pix", "sim"], false, c, true).ultimas[1] === "<CHAVE>")
  const j = conversa([oi, "1", "Bruna", "somos casados", "pix", "sim"], false, c, true)
  ok("falta dela e dele numa pergunta só", j.ultimas.length === 3 && j.ultimas[2].includes("sobrenome") && j.ultimas[2].endsWith("e o nome dele, tá bom?"), j.ultimas)
  const j2 = conversa([oi, "1", "Bruna", "somos casados", "pix", "sim", "Souza 10/05/1990"], false, c, true)
  ok("só José é o nome dele", conversa([oi, "1", "Bruna Souza 10/05/1990 e o dele é só José", "pix", "sim"], false, c, true).estado.nomeDele === "José")
  ok("e não pede de novo", chaveUma(j2) && j2.ultimas[0] === "Perfeito, meu bem! Já anotei.", j2.ultimas)
  const cedo = conversa([oi, "Agisa Maria Santos 23/12/1991", "vídeo"], false, c, true)
  ok("teste do Rafael: dados cedo", cedo.ultimas[0].includes("Já anotei os seus dados. Me manda também o nome dele?"), cedo.ultimas)
  { const u = conversa([oi, "1", "Bruna Souza 10/05/1990", "ela é minha namorada", "pix", "sim"], false, c, true).ultimas; ok("mulher", u.at(-1)!.includes("nome dela"), u) }
  { const u = conversa([...b, "link", "sim"], false, { ...c, link: { url: "<LINK>", valor: 102 } }, true).ultimas; ok("com link", u[1] === "<LINK>" && u.at(-1)!.includes("me manda também o nome dele"), u) }
}

{ // conversa real de 27/12: a data dela não pode ir para o marido, e a chave não espera dado
  const p = [oi, "video", "Selene Borba", "é meu marido, o Clovis", "06/09/90", "pix", "sim"]
  const a = conversa(p, false, c, true)
  ok("real: chave na hora e pede a data dela", chaveUma(a) && a.ultimas[1] === "<CHAVE>" && a.ultimas.at(-1)!.includes("sua data de nascimento"), a.ultimas)
  const b = conversa([...p, "06/09/90"], false, c, true)
  ok("real: a data que ela mandou é dela", b.estado.nascimento === "1990-09-06" && !b.estado.nascimentoDele && b.ultimas[0].startsWith("Perfeito, meu bem!"), [b.ultimas, b.estado])
  ok("real: confirma no comprovante", conversa([...p, "06/09/90", { texto: "comprovante", tipo: "imagem" }], false, c, true).estado.passo === "fim")
}

{ // conversa comum depois da chave não vira nome, e quem já pagou não é cobrado de novo
  const base = [oi, "1", "Bruna 10/05/1990", "pix", "sim"]
  for (const f of ["e aí", "combinado", "amém", "recebeu?", "é nubank", "Caixa", "tá bom", "vou pagar agora", "Vou no banco", "tô sem saldo", "pode deixar", "ta certo amiga", "Deus abençoe", "caiu a internet", "meu celular descarregou"]) for (const q of [base, [oi, "1", "Bruna Souza 10/05/1990", "pix", "sim"]]) {
    const r = conversa([...q, f], false, c, true)
    ok("não é nome: " + f, ["bruna", "bruna souza"].includes(r.estado.nome!) && !r.estado.nomeDele && r.estado.passo === "comprovante" && chaveUma(r), [r.estado.nome, r.estado.nomeDele, r.ultimas])
  }
  ok("não chegou: manda de novo", conversa([...base, "não chegou"], false, c, true).ultimas[1] === "<CHAVE>")
  ok("a foto não era o comprovante: manda a chave", conversa([...base, img, "me manda a chave de novo"], false, c, true).ultimas.includes("<CHAVE>"), conversa([...base, img, "me manda a chave de novo"], false, c, true).ultimas)
  ok("pagou e quer outro horário: ela assume", conversa([...base, img, "tem outro horário?"], false, c, true).estado.passo === "humano")
}

{ // conversa real de cliente antiga (27/12), com nomes trocados
  const D = "Rogério de Almeida Prado \nNascimento  08/03/1976\n\nMarta cristina  da silva de Souza \nNascimento  22/09/1977"
  const base = [oi, "foto", D, "pix", "sim"], q = "Então farei esta pergunta substituir se ela já está com alguém ou não ok"
  const a = conversa(base, false, c, true).estado
  ok("dois nomes: guarda os dois e avisa para conferir", a.nomeBonito === "Marta Cristina da Silva de Souza" && a.nascimento === "1977-09-22" && a.nomeDele === "Rogério de Almeida Prado" && a.nascimentoDele === "1976-03-08" && a.quemEQuem === true, a)
  ok("disse quem é quem: sem aviso", !conversa([oi, "foto", "Marta Souza 22/09/1977\nele Rogério Prado 08/03/1976"], false, c, true).estado.quemEQuem)
  for (const p of [[oi, "foto", D], base, [...base, "Amanhã vou estar no trabalho mas as 15:00 dou uma parada pra falar com vc..."]]) {
    const r = conversa([...p, q], false, c, true)
    ok("troca de pergunta não é troca de horário", r.ultimas[0] === "Pode sim, meu bem! Já anotei a sua pergunta." && r.estado.perguntasDela?.length === 1 && !r.ultimas.join().includes("horários:"), r.ultimas)
  }
}

{ // o que eles são
  const v = (...f: string[]) => conversa([oi, "1", ...f], false, c, true)
  const so = ["Bruna Souza 10/05/1990\nnome dele: José Roberto", "pix", "sim"]
  ok("só os dados: pergunta o que são", chaveUma(v(...so)) && v(...so).ultimas.at(-1) === "Enquanto isso, me conta: o que vocês são hoje? Namorados, casados, ex, crush?", v(...so).ultimas)
  for (const f of ["ex", "crush", "namorados", "Noivos", "somos ficantes", "nada ainda", "não quero falar", "não sei", "ele é meu ex", "amantes", "é complicado", "a gente se conheceu na faculdade", "ok"]) {
    const r = v(...so, f)
    ok("contou e segue: " + f, chaveUma(r) && r.estado.nomeDele === "José Roberto" && !r.estado.motivo && r.estado.passo === "comprovante", [r.ultimas, r.estado.nomeDele])
  }
  ok("guarda ex no relato", v(...so, "ex").estado.relato!.endsWith("ex"), v(...so, "ex").estado.relato)
  const nada = ["Bruna Souza 10/05/1990", "pix", "sim"]
  ok("falta nome e relação: uma mensagem", v(...nada).ultimas.length === 3 && v(...nada).ultimas[2].includes("nome dele") && v(...nada).ultimas[2].endsWith("crush?"), v(...nada).ultimas)
  for (const [f, n] of [["José, meu ex", "José"], ["Zé, somos casados", "Zé"], ["Carlos Lima 03/02/1980 ficantes", "Carlos Lima"], ["Noivos", undefined], ["não sei, é crush", undefined], ["rolo", undefined]] as [string, string?][]) { const r = v(...nada, f); ok("os dois juntos: " + f, chaveUma(r) && r.estado.nomeDele === n, [r.ultimas, r.estado.nomeDele]) }
  ok("deu só o nome: confirma a relação", v(...nada, "José").ultimas.join().endsWith("E o que vocês são hoje? Namorados, casados, ex, crush?"), v(...nada, "José").ultimas)
  ok("e aí segue", chaveUma(v(...nada, "José", "ex")) && chaveUma(v(...nada, "José", "não quero dizer")) && chaveUma(v(...nada, "não")))
  for (const f of ["namoramos", "ele é meu ex", "terminamos faz 2 meses", "meu marido", "é só crush"]) ok("já contou, não pergunta: " + f, !v("Bruna Souza 10/05/1990\nnome dele: José Roberto", f, "pix", "sim").tudo.join().includes("vocês são hoje"))
  const cedo = conversa([oi, "Bruna Souza 10/05/1990, ele é meu ex, José Lima", "vídeo", "pix", "sim"], false, c, true)
  ok("contou antes do formato", cedo.ultimas[1] === "<CHAVE>" && cedo.estado.relato!.includes("ex"), [cedo.ultimas, cedo.estado])
  const f = v("Bruna", "pix", "sim")
  ok("falta tudo", f.ultimas.length === 3 && f.ultimas[2].includes("sobrenome") && f.ultimas[2].includes("nome dele") && f.ultimas[2].endsWith("crush?"), f.ultimas)
  { const r = v("Bruna", "pix", "sim", "Souza 10/05/1990, José, somos casados"); ok("mandou tudo de uma vez", chaveUma(r) && r.estado.nome === "bruna souza" && r.estado.nomeDele === "José", [r.ultimas, r.estado]) }
}

{ // palavras grudadas (teste de 27/12: "onome dele" virou o nome dele)
  for (const f of ["onome dele é Percival Jones", "o nomedele é Percival Jones", "onomedele é Percival Jones", "eonome dele é Percival Jones", "nomedele: Percival Jones", "o nome delee Percival Jones"]) {
    const r = conversa([oi, "2", "Marcia Clodoval\n21/03/85, " + f + "\nsou casada, acho que ele me trai", "pix", "sim"], false, c, true)
    ok("grudado: " + f, r.estado.nomeDele === "Percival Jones" && r.estado.nomeBonito === "Marcia Clodoval" && r.ultimas[1] === "<CHAVE>", [r.estado.nomeDele, r.estado.nomeBonito, r.ultimas])
  }
  ok("meunome", conversa([oi, "2", "meunome é Marcia Clodoval 21/03/85"], false, c, true).estado.nomeBonito === "Marcia Clodoval")
}

{ // as duas leituras
  const l39 = { livres: livres.slice(2), link: { url: "<LINK39>", valor: 55 } }
  const cd: Contexto = { ...c, leituras: { alem: { livres, link: { url: "<LINK97>", valor: 102 } }, love: l39 } }
  const k = (...f: (string | Entrada)[]) => conversa(f, false, cd, true)
  const love = "Oi, quero saber da Intenções do Love", dados = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  const a = k(love)
  ok("love: explica com 3 perguntas", a.tudo[1].includes("Intenções do Love") && a.tudo[1].includes("3 perguntas") && a.estado.leitura === "love" && a.tudo.length === 4, a.tudo)
  ok("love: valor", k(love, "quanto custa?").ultimas[0] === "Claro, meu bem! Hoje ela está saindo com 25% de desconto, de R$ 66 por R$ 49, as 3 perguntinhas.", k(love, "quanto custa?").ultimas)
  ok("love: comprovante e desconto juntos", k(love, "1").tudo.some((m) => m.startsWith("Vou precisar também do comprovante de pagamento para estar confirmando seu agendamento.\nEla está saindo com 25% de desconto, de R$ 66 por R$ 49, as 3 perguntinhas.\n")), k(love, "1").tudo)
  ok("love: nunca fala 97 nem 6 perguntas", !/97|6 perguntas|102|120/.test(k(love, "quais são as perguntas?", "como funciona?", "qual a diferença entre foto e vídeo?", "2", dados, "link", "tá caro", "não", "sim", "manda o link de novo", img).tudo.join(" ")), k(love, "quais são as perguntas?", "como funciona?", "2", dados, "link", "tá caro", "não", "sim").tudo)
  ok("love: link certo", k(love, "1", dados, "link", "sim").ultimas[1] === "<LINK39>" && k(love, "1", dados, "link").ultimas[0].includes("R$ 55"), k(love, "1", dados, "link", "sim").ultimas)
  ok("love: pix até o fim", k(love, "1", dados, "pix", "sim", img).estado.passo === "fim")
  ok("love: caro oferece 39", k(love, "1", dados, "link", "tá caro").ultimas[0].includes("R$ 49"))
  ok("love: usa os horários dela", new Date(k(love, "1", dados, "pix").estado.horario!).getTime() === l39.livres[0].getTime())
  ok("alem: link certo", k(oi, "1", dados, "link", "sim").ultimas[1] === "<LINK97>")
  for (const [an, id] of [["O que ele sente, mas não demonstra? Com a leitura Intenções do Love, você explora. 3 perguntas por apenas R$ 49", "love"], ["O que as mensagens não dizem? Na leitura Além dos Sentimentos, utilizo Tarot. De R$120 por apenas R$97.", "alem"]] as const) {
    for (const f of ["Olá! Quero saber mais sobre isso", "oi", "quanto custa?", "Tenho interesse"]) {
      ok("pelo anúncio: " + id + " " + f, conversa([f], false, { ...cd, anuncio: an }, true).estado.leitura === id)
      const r = responder({ passo: "inicio", anuncio: an }, [{ texto: f, tipo: "texto" }], cd)
      ok("pelo clique: " + id + " " + f, r.estado.leitura === id && r.estado.passo === "formato")
    }
  }
  for (const [f, id] of [["a de 39", "love"], ["a primeira", "love"], ["intenções do love", "love"], ["a intenções", "love"], ["sentimentos", "alem"], ["a de 3 perguntas", "love"], ["3", "love"], ["a segunda", "alem"], ["além dos sentimentos", "alem"], ["a de 97", "alem"], ["6", "alem"]] as const) ok("diz qual: " + f, k("oi", f).estado.leitura === id && k("oi", f).estado.passo === "formato", k("oi", f).estado)
  ok("sintonia vai para ela", k("oi, quero a sintonia do amor").estado.passo === "humano")
  for (const p of [[], ["1"], ["1", dados], ["1", dados, "pix"]]) {
    const n = " (" + p.length + ")"
    const t = k(oi, ...p, "na verdade quero a intenções do love")
    ok("troca para a de 39" + n, t.estado.leitura === "love" && t.ultimas[0].includes("R$ 49") && t.ultimas.at(-1)!.endsWith("?"), [t.ultimas, t.estado])
    const v = k(love, ...p, "prefiro a além dos sentimentos")
    ok("troca para a de 97" + n, v.estado.leitura === "alem" && v.ultimas[0].includes("R$ 97"), v.ultimas)
    const q = k(oi, ...p, "e a intenções do love, como é?")
    ok("pergunta da outra" + n, q.estado.leitura === "alem" && q.ultimas[0].includes("R$ 49") && q.ultimas[1] === "Qual das duas você prefere?", q.ultimas)
    for (const [f, id] of [["a de 39", "love"], ["a mais barata", "love"], ["a segunda", "love"], ["a além dos sentimentos", "alem"], ["a primeira", "alem"], ["a de 6 perguntas", "alem"]] as const) { const z = k(oi, ...p, "e a intenções do love, como é?", f); ok("escolhe depois" + n + " " + f, z.estado.leitura === id && z.ultimas.at(-1)!.endsWith("?") && !z.estado.motivo, [z.ultimas, z.estado.leitura]) }
  }
  ok("troca guarda os dados", k(oi, "1", dados, "quero a de 39", "pix", "sim").ultimas[1] === "<CHAVE>" && k(oi, "1", dados, "quero a de 39", "link", "sim").ultimas[1] === "<LINK39>", k(oi, "1", dados, "quero a de 39", "pix", "sim").ultimas)
  ok("mesma leitura não troca", k(love, "quero a intenções do love mesmo").estado.leitura === "love" && !k(love, "quero a intenções do love mesmo").ultimas.join().includes("Qual das duas"))
  ok("depois da chave, trocar é com ela", k(oi, "1", dados, "pix", "sim", "quero a intenções do love").estado.passo === "humano")
  // limite por dia
  const d = (x: string) => new Date(x)
  const tres = [d("2026-12-28T13:30:00Z"), d("2026-12-28T17:00:00Z"), d("2026-12-29T01:00:00Z")]
  ok("3 no dia fecha o dia (hora de Brasília)", diasCheios(tres, 3).has("2026-12-28") && diasCheios(tres, 3).size === 1 && diasCheios(tres.slice(1), 3).size === 0)
  const dia1 = diaBsb(livres[0]), cheio: Contexto = { ...cd, leituras: { ...cd.leituras, love: { ...l39, livres: livres.filter((x) => diaBsb(x) !== dia1) } } }
  const h = conversa([love, "1", dados, "pix", "não tem para hoje?"], false, cheio, true)
  ok("dia cheio oferece o próximo", h.ultimas[0].startsWith("Não temos para hoje") && diaBsb(new Date(h.estado.horario!)) !== dia1, h.ultimas)
}

{ // responde ao que a pessoa pediu sobre horário, como gente
  const dom = new Date("2026-12-27T13:50:00-03:00"), dia = (x: string) => new Date(x + "-03:00")
  const cx: Contexto = { ...c, agora: dom, livres: ["2026-12-28T10:00:00", "2026-12-28T10:30:00", "2026-12-28T15:30:00", "2026-12-28T16:00:00", "2026-12-29T10:00:00", "2026-12-29T14:00:00", "2026-12-31T10:00:00"].map(dia) }
  const u = (f: string, ctx = cx) => conversa([...ate, "pix", f], false, ctx, true)
  const hoje: Contexto = { ...cx, livres: [dia("2026-12-27T17:00:00"), ...cx.livres] }
  for (const f of ["não pode ser à tarde?", "não pode ser de tarde?", "tem de tarde?", "queria à tarde", "não posso de manhã", "de manhã não posso", "de manhã eu não consigo", "não posso de manhã, tem de tarde?", "não dá de manhã", "não posso amanhã de manhã"]) {
    const r = u(f); ok("tarde: " + f, /^(Claro|Sem problema), meu bem! Tenho às 15h30\.$/.test(r.ultimas[0]) && "|" + r.ultimas[1] === AVISO, r.ultimas)
  }
  ok("hoje cheio, o mesmo", u("não pode ser hoje?").ultimas[0] === "Não temos para hoje, meu bem. O próximo horário disponível é esse mesmo, amanhã, segunda-feira, às 10h. Pode ser?", u("não pode ser hoje?").ultimas)
  const h = conversa([...ate, "pix", "de amanhã eu não consigo de manhã", "não pode ser hoje?"], false, hoje, true)
  ok("hoje tem", h.ultimas[0] === "Claro, meu bem! Tenho hoje às 17h. Pode ser?", h.ultimas)
  ok("noite não tem", u("tem à noite?").ultimas.join("|") === "À noite eu não tenho, meu bem. O mais perto que eu tenho é às 16h." + AVISO, u("tem à noite?").ultimas)
  ok("dia cheio", u("tem na quarta?").ultimas.join("|") === "Na quarta-feira eu não tenho horário, meu bem. O mais perto que eu tenho é quinta-feira, dia 31/12, às 10h." + AVISO, u("tem na quarta?").ultimas)
  ok("outro dia que tem", u("tem na terça de tarde?").ultimas.join("|") === "Claro, meu bem! Tenho terça-feira, dia 29/12, às 14h." + AVISO, u("tem na terça de tarde?").ultimas)
  ok("amanhã não", /^Sem problema, meu bem! Tenho terça-feira, dia 29\/12/.test(u("amanhã não posso").ultimas[0]), u("amanhã não posso").ultimas)
  ok("só não", u("não posso").ultimas[1].startsWith("Tenho também estes horários:"), u("não posso").ultimas)
  ok("aceita depois", !conversa([...ate, "pix", "não pode ser à tarde?", "pode"], false, cx, true).estado.motivo && conversa([...ate, "pix", "não pode ser à tarde?", "pode"], false, cx, true).ultimas[1] === "<CHAVE>")
}

{ // só o nome dele: aceita, pede foto, e a foto nunca vira comprovante antes da chave
  const k = (...f: (string | Entrada)[]) => conversa(f, false, c, "foto")
  const sem = "Bruna Souza 10/05/1990\nnome dele: José Roberto\nsomos casados", legenda: Entrada = { texto: "essa é a foto dele", tipo: "imagem" }
  const PEDE = "Sem a data de nascimento dele não tem problema, tá? Tem alguma foto dele?"
  const p = [oi, "1", sem, "pix", "sim"]
  ok("pede foto depois da chave", chaveUma(k(...p)) && k(...p).ultimas.at(-1) === PEDE, k(...p).ultimas)
  ok("com nascimento não pede", k(oi, "1", sem.replace("Roberto", "Roberto 03/02/1988"), "pix", "sim").ultimas[1] === "<CHAVE>")
  ok("legenda: foto dele", k(...p, legenda).ultimas[0] === "Recebi a foto, meu bem!" && k(...p, legenda, img).estado.passo === "fim", k(...p, legenda).ultimas)
  ok("disse que pagou: a imagem é o comprovante", k(...p, "ja fiz o pix", img).estado.passo === "fim" && k(...p, "não tenho", img).estado.passo === "fim", k(...p, "ja fiz o pix", img).ultimas)
  ok("foto sem dizer: pergunta", k(...p, img).ultimas[0] === "Recebi, meu bem! Essa é a foto dele ou o comprovante?" && k(...p, img, "comprovante").estado.passo === "fim" && k(...p, img, "foto dele", img).estado.passo === "fim", k(...p, img).ultimas)
  for (const f of ["não tenho", "não", "nao tenho nenhuma"]) { const r = k(...p, f); ok("sem foto: " + f, chaveUma(r) && r.ultimas[0] === "Não tem problema, meu bem!" && k(...p, f, img).estado.passo === "fim", r.ultimas) }
  ok("tenho sim", k(...p, "tenho sim").ultimas.join() === "Me manda por aqui, por favor?", k(...p, "tenho sim").ultimas)
  ok("tenho, e manda", k(...p, "tenho sim", legenda).estado.foto === "tem" && k(...p, "tenho sim", legenda, img).estado.passo === "fim")
  const tarde = [...p, "tenho sim", "depois eu te mando", img]
  ok("foto atrasada: pergunta", k(...tarde).ultimas[0] === "Recebi, meu bem! Essa é a foto dele ou o comprovante?" && k(...tarde).estado.passo === "comprovante", [k(...tarde).ultimas, k(...tarde).estado])
  ok("era a foto", k(...tarde, "a foto dele").estado.passo === "comprovante" && k(...tarde, "a foto dele", img).estado.passo === "fim", k(...tarde, "a foto dele").ultimas)
  ok("era o comprovante", k(...tarde, "o comprovante").estado.passo === "fim", k(...tarde, "o comprovante").ultimas)
  for (const f of ["tem só o nome, pode ser?", "só tenho o nome dele, pode ser?", "tenho só o nome, tem problema?", "não sei a data de nascimento dele, pode ser?"]) {
    const r = k(oi, "1", "Bruna Souza 10/05/1990", f)
    ok("só o nome: " + f, r.ultimas.join() === "Pode sim, meu bem! Me manda o nome dele, e se tiver alguma foto, me manda também?", r.ultimas)
    const r2 = k(oi, "1", sem, f)
    ok("já deu o nome: " + f, r2.ultimas.join() === "Pode sim, meu bem! Tem alguma foto dele?", r2.ultimas)
    { const r = k(oi, "1", "Bruna Souza 10/05/1990", "pix", "sim", f); ok("só o nome depois da chave: " + f, chaveUma(r) && r.ultimas[0]?.startsWith("Pode sim, meu bem!"), r.ultimas) }
  }
  for (const i of [img, legenda]) for (const q of [[oi, "1", sem], [oi, "1", sem, "tem só o nome, pode ser?"], [oi, "1", sem, "pix"], [oi, "1"]]) {
    let r = k(...q, i)
    if (!r.estado.pagamento) { // ainda mandando os dados: espera quieto e só depois pergunta
      ok("foto: não fala por cima " + q.length, r.ultimas.length === 0 && r.estado.foto === "tem" && r.estado.passo === "dados", r.ultimas)
      r = k(...q, i, "<3min>"); ok("foto: depois pergunta " + q.length, r.ultimas.length === 1 && r.ultimas[0].endsWith("?") && !r.estado.motivo, r.ultimas)
    } else ok("foto antes da chave nunca confirma " + q.length, r.estado.passo !== "fim" && !r.estado.motivo && r.ultimas[0]?.startsWith("Recebi a foto") && r.ultimas.at(-1)!.endsWith("?") && !r.ultimas.join().includes("ficou para"), [r.ultimas, r.estado.passo])
  }
  ok("foto adiantada não pede de novo", k(oi, "1", sem, img, "pix", "sim").ultimas[1] === "<CHAVE>", k(oi, "1", sem, img, "pix", "sim").ultimas)
  ok("foto e aceite juntos", conversa([oi, "1", sem, "pix", [img, { texto: "pode ser", tipo: "texto" }]], false, c, "foto").ultimas[1] === "<CHAVE>")
  ok("sem foto, no começo", k(oi, "1", sem, "tem só o nome, pode ser?", "não tenho").ultimas[0] === "Não tem problema, meu bem!", k(oi, "1", sem, "tem só o nome, pode ser?", "não tenho").ultimas)
  ok("tem foto, no começo", k(oi, "1", sem, "tem só o nome, pode ser?", "sim").ultimas.join() === "Me manda por aqui, por favor?")
  ok("não tem a data nem deu o nome", chaveUma(k(oi, "1", "Bruna Souza 10/05/1990", "pix", "sim", "não tenho a data", "não")) && chaveUma(k(oi, "1", "Bruna Souza 10/05/1990", "pix", "sim", "não tenho a data", "José", "somos casados")))
  ok("comprovante cedo demais", k(oi, "1", sem, { texto: "paguei, segue o comprovante", tipo: "imagem" }).estado.passo === "humano")
  ok("trocando horário com chave já enviada", k(...p, "não tenho", "quero trocar o horário", img).estado.passo === "humano")
}

{ // duas Intenções do Love para a mesma pessoa: um atendimento, o dobro do valor e do tempo
  const h = (d: string) => new Date(d + ":00-03:00")
  const um = ["2026-12-29T10:30", "2026-12-29T14:00", "2026-12-30T10:30"].map(h), dois = ["2026-12-30T10:30", "2026-12-30T14:00"].map(h)
  const cd = { ...c, agora: h("2026-12-28T19:50"), livres: um, leituras: { alem: { livres: um, link: { url: "<L97>", valor: 102 } }, love: { livres: um, link: { url: "<L39>", valor: 55 }, comMais: (_: number, d?: boolean) => (d ? dois : um) } } } as Contexto
  const k = (...f: (string | Entrada)[]) => conversa(f, false, cd, "foto")
  const love = "Oi, quero saber da Intenções do Love", dados = "Marina Souza Prado 14/12/1979\nele Leonardo Reis 11/10/1977\nsomos casados"
  const OFERTA = "Dá sim, meu bem! Cada leitura fica R$ 49, e as duas ficam R$ 98. Pode ser?"
  const onde = { formato: [love], dados: [love, "2"], completo: [love, "2", dados], horario: [love, "2", dados, "pix"], comprovante: [love, "2", dados, "pix", "sim"] }
  for (const [nome, p] of Object.entries(onde)) for (const f of ["dá pra fazer de 2 pessoas ao mesmo tempo?", "quero 2 de 39", "queria duas leituras", "posso fazer para dois homens?", "quero mais uma leitura", "quero fazer duas intenções do love"]) {
    const r = k(...p, f); ok(`duas em ${nome}: ${f}`, r.ultimas.join("|") === OFERTA, r.ultimas)
  }
  for (const [nome, p] of Object.entries(onde)) {
    const r = k(...p, "quero duas leituras", "sim")
    ok("aceitou as duas: " + nome, r.estado.dupla === true && totalDe(r.estado) === 98 && r.ultimas[0].includes("As duas ficam R$ 98") && !r.ultimas.includes("<L39>"), [r.ultimas, r.estado])
    const n = k(...p, "quero duas leituras", "não, só uma")
    ok("ficou com uma: " + nome, !n.estado.dupla && totalDe(n.estado) === 49 && n.ultimas[0] === "Tudo bem, meu bem! Então fica só uma.", n.ultimas)
    const v = k(...p, "quero duas leituras", "sim", "melhor só uma")
    ok("voltou para uma: " + nome, !v.estado.dupla && v.ultimas[0].includes("por R$ 49"), v.ultimas)
  }
  { const r = k(...onde.horario, "quero duas leituras", "sim"); ok("duas: muda para um dia com as duas vagas", r.estado.horario === dois[0].toISOString() && r.ultimas.join().includes("30/12") && !r.ultimas.join().includes("certeza") && r.ultimas.at(-1)!.includes("Pode ser?"), r.ultimas) }
  { const r = k(love, "quero duas leituras", "sim", "2"); ok("duas no começo: pede os dados dos dois uma vez", r.ultimas[0].includes("dos dois também") && !r.tudo.join().includes("das duas pessoas"), r.tudo) }
  { const r = k(...onde.completo, "quero duas leituras", "sim", "Pedro Alves 02/03/1980", "pix", "sim", { texto: "", tipo: "imagem" })
    ok("duas até o comprovante", r.estado.passo === "fim" && r.estado.nomeBonito === "Marina Souza Prado" && r.estado.nomeDele === "Leonardo Reis" && r.estado.nomeOutro === "Pedro Alves" && r.estado.nascimento === "1979-12-14" && r.estado.nascimentoDele === "1977-10-11" && r.estado.dadosDupla?.join().includes("02/03/1980") === true && totalDe(r.estado) === 98, [r.tudo.slice(-8), r.estado]) }
  { const r = k(love, "2", "quero duas leituras", "sim", "Leonardo Reis 11/10/1977 e Pedro Alves 02/03/1980", "Marina Souza Prado 14/12/1979")
    ok("os dois antes dela", r.estado.nomeBonito === "Marina Souza Prado" && r.estado.nascimento === "1979-12-14" && r.estado.nomeDele === "Leonardo Reis" && r.estado.nomeOutro === "Pedro Alves", r.estado) }
  { const r = k(love, "2", dados, "link", "quero duas leituras", "sim"); ok("duas no link: é com ela", r.estado.passo === "humano" && r.ultimas[0].includes("R$ 98, mais o acréscimo"), r.ultimas) }
  { const r = k("oi, quero duas intenções do love"); ok("duas na primeira mensagem", r.estado.dupla === true && r.ultimas.join().includes("as duas ficam R$ 98"), r.ultimas) }
  { const r = k(...onde.completo, "quero duas leituras", "sim", "quanto fica?"); ok("duas: valor", r.ultimas[0] === "As duas leituras ficam R$ 98, meu bem.", r.ultimas) }
  for (const f of ["2", "quero o 2", "quero as duas perguntas", "qual a diferença das duas leituras?", "eu gosto de duas pessoas", "faz dois anos que terminamos"]) ok("não é pedido de duas: " + f, !k(love, f).estado.ofereceuDupla && !k(love, f).estado.dupla, k(love, f).ultimas)
  // Limite do dia: 2 vagas. Quem leva duas precisa do dia vazio, e depois fecha o dia
  const d28 = h("2026-12-28T10:00")
  ok("limite 2: um marcado ainda cabe um", !diasCheios([d28], 2).has("2026-12-28") && diasCheios([d28, d28], 2).has("2026-12-28"))
  ok("limite 2: um marcado não cabe duas", diasCheios([d28], 2, 2).has("2026-12-28") && diasCheios([], 2, 2).size === 0)
}

{ // perguntas a mais: R$ 20 cada
  const l = (link: string, valor: number) => ({ livres, link: { url: link, valor }, comMais: () => livres.slice(3) })
  const cd: Contexto = { ...c, leituras: { alem: l("<LINK97>", 102), love: l("<LINK39>", 55) } }
  const k = (...f: (string | Entrada)[]) => conversa(f, false, cd, "foto")
  const love = "Oi, quero saber da Intenções do Love", dados = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  const QUANTAS = "Dá sim, meu bem! Cada pergunta a mais fica R$ 20. Quantas você quer acrescentar?"
  const onde = { formato: [oi], dados: [oi, "1"], completo: [oi, "1", dados], horario: [oi, "1", dados, "pix"], comprovante: [oi, "1", dados, "pix", "sim"] }
  for (const [nome, p] of Object.entries(onde)) {
    for (const f of ["da pra aumentar o numero d eperguntas?", "posso acrescentar perguntas?", "dá pra fazer mais perguntas?", "tem como colocar perguntas extras?", "quero mais perguntas"]) ok(nome + " extra: " + f, k(...p, f).ultimas.join() === QUANTAS, k(...p, f).ultimas)
    for (const f of ["quero mais 2 perguntas", "quanto fica com mais duas perguntas?", "posso acrescentar 2 perguntas?", "dá pra aumentar para 8 perguntas?"]) ok(nome + " com número: " + f, k(...p, f).ultimas.join() === "Dá sim, meu bem! Cada pergunta a mais fica R$ 20. Com mais 2 perguntas, fica R$ 137. Pode ser?", k(...p, f).ultimas)
    for (const f of ["2", "duas", "quero mais 2", "2 perguntas"]) { const r = k(...p, "posso acrescentar perguntas?", f); ok(nome + " quantas: " + f, r.estado.extras === 2 && r.ultimas[0].startsWith("Perfeito, meu bem! Com mais 2 perguntas, fica R$ 137") && r.ultimas.at(-1)!.endsWith("?") && !r.estado.motivo && !r.estado.nome?.includes("pergunta"), [r.ultimas, r.estado]) }
    ok(nome + " aceita", k(...p, "quero mais 2 perguntas", "pode ser").estado.extras === 2)
    const n = k(...p, "posso acrescentar perguntas?", "não, deixa assim"); ok(nome + " desiste", !n.estado.extras && n.ultimas[0] === "Tudo bem, meu bem!" && !n.estado.motivo, [n.ultimas, n.estado.motivo])
  }
  ok("love com mais 1", k(love, "1", dados, "quero mais uma pergunta", "sim").ultimas[0].includes("Com mais 1 pergunta, fica R$ 69."), k(love, "1", dados, "quero mais uma pergunta", "sim").ultimas)
  ok("valor com extras", k(oi, "1", dados, "quero mais 2 perguntas", "sim", "quanto fica?").ultimas[0].includes("R$ 137"))
  ok("extras até o fim", k(oi, "1", dados, "quero mais 2 perguntas", "sim", "pix", "sim", img).estado.passo === "fim" && k(oi, "1", dados, "quero mais 2 perguntas", "sim", "pix", "sim").ultimas[1] === "<CHAVE>", k(oi, "1", dados, "quero mais 2 perguntas", "sim", "pix", "sim").ultimas)
  ok("extras nunca mandam o link com valor antigo", !/LINK97/.test([...k(oi, "1", dados, "quero mais 2 perguntas", "sim", "link").tudo, ...k(oi, "1", dados, "link", "quero mais 2 perguntas", "sim", "sim").tudo].join()))
  ok("horário que não cabe muda", k(oi, "1", dados, "pix", "quero mais 2 perguntas", "sim").ultimas[1].startsWith("Como a leitura fica maior, o horário muda. Tenho horário"), k(oi, "1", dados, "pix", "quero mais 2 perguntas", "sim").ultimas)
  for (const f of ["tenho só mais uma pergunta", "não quero mais perguntas"]) ok("não é extra: " + f, k(oi, "1", dados, f).estado.extraPergunta === undefined)
  // conversa real de 27/12
  const real = k(oi, "quanto custa?", "ahh ótimo", "foto e áudio", "da pra aumentar o numero d eperguntas?", "ahh, mudei de ideia acho que video é melhor", "meu no é Claudia Helena Tavares")
  ok("ahh ótimo não é nome", real.estado.nomeBonito === "Claudia Helena Tavares" && real.estado.formato === "Vídeo gravado", [real.estado, real.tudo])
  ok("corrige o nome", conversa([oi, "1", "Ana Lima", "meu nome é Claudia Helena Tavares"], false, cd, "foto").estado.nomeBonito === "Claudia Helena Tavares")
  // sem enrolação
  for (const p of Object.values(onde)) { const r = k(...p, "você acredita em vidas passadas?"); ok("não sabe: fica quieto e segue vivo", r.ultimas.length === 0 && r.estado.duvidas?.length === 1 && r.estado.passo !== "humano", [r.ultimas, r.estado]) }
  ok("depois da dúvida continua", k(oi, "1", dados, "você acredita em vidas passadas?", "pix", "sim").ultimas[1] === "<CHAVE>")
}

{ // data de qualquer jeito, e só a data
  for (const f of ["10/05/1990", "10.05.1990", "10-05-1990", "10 05 1990", "10051990", "100590", "10/5/90", "10.5.90", "10-05-90", "10 05 90", "10,05,1990", "10/051990", "1005/1990", "1005 1990", "10_05_1990", "10|05|1990", "10\\05\\1990", "10 / 05 / 1990", "1990-05-10", "10 de maio de 1990", "10 maio 1990", "10 mai 90", "10/mai/1990", "10maio1990", "10 de Maio 1990", "10 do 5 de 1990", "10 do 05 de 1990", "dia 10 mês 5 ano 1990", "10º de maio de 1990", "nasci em 10.05.1990", "nasci dia 10 de maio de 1990"]) {
    ok("só a data: espera primeiro: " + f, conversa([oi, "1", f], false, c, "foto").ultimas.length === 0)
    const so = conversa([oi, "1", f, "<3min>"], false, c, "foto")
    ok("só a data pede o nome: " + f, so.estado.nascimento === "1990-05-10" && /^Me manda o seu nome completo.*\?$/.test(so.ultimas.join()), [arrumarData(f), so.estado.nascimento, so.ultimas])
    const com = conversa([oi, "1", "Bruna Souza " + f], false, c, "foto").estado
    ok("nome e data: " + f, com.nascimento === "1990-05-10" && com.nomeBonito === "Bruna Souza", [com.nascimento, com.nomeBonito])
    const dois = conversa([oi, "1", "Bruna Souza " + f + "\nele: Carlos Lima 03.02.1988"], false, c, "foto").estado
    ok("os dois: " + f, dois.nascimento === "1990-05-10" && dois.nascimentoDele === "1988-02-03" && dois.nomeDele === "Carlos Lima", dois)
  }
  ok("primeiro de março", conversa([oi, "1", "Bruna Souza primeiro de março de 1985"]).estado.nascimento === "1985-03-01")
  for (const f of ["31/02/1990", "45/13/1990"]) ok("data que não existe: " + f, !conversa([oi, "1", "Bruna Souza " + f]).estado.temData)
  for (const f of ["tenho 34 anos", "às 15h30", "51999887766", "43655746000146", "pode ser às 15h?", "amanhã 28/12"]) ok("não é data: " + f, arrumarData(f) === f, arrumarData(f))
  // Ano impossível: corrige pela lógica, sem perguntar
  for (const [f, certo] of [["14/12/1079", "1979-12-14"], ["14/12/1379", "1979-12-14"], ["14/12/1879", "1979-12-14"], ["14/12/2979", "1979-12-14"], ["14/12/2079", "1979-12-14"], ["14/12/979", "1979-12-14"], ["14121079", "1979-12-14"], ["14 de dezembro de 1079", "1979-12-14"], ["14/12/79", "1979-12-14"], ["10/05/1005", "2005-05-10"], ["10/05/2005", "2005-05-10"], ["10/05/05", "2005-05-10"], ["10/05/1945", "1945-05-10"]]) {
    const e = conversa([oi, "1", "Bruna Souza " + f + "\nele: Carlos Lima " + f.replace("14", "15")], false, c, "foto").estado
    ok("ano corrigido: " + f, e.nascimento === certo && e.nomeBonito === "Bruna Souza" && e.nascimentoDele === certo.replace("12-14", "12-15"), [e.nascimento, e.nascimentoDele, e.nomeBonito])
  }
  // Sem palpite certo: pergunta a data de novo
  for (const f of ["10/05/2026", "10/05/26", "10/05/1909", "10/05/2022"]) {
    const x = conversa([oi, "1", "Bruna Souza " + f, "<3min>"], false, c, "foto")
    ok("ano sem palpite, pergunta: " + f, !x.estado.temData && x.ultimas.join().includes("data de nascimento"), [x.estado.nascimento, x.ultimas])
  }
  { const x = conversa([oi, "1", "Bruna Souza 10/05/199", "<3min>", "pix", "sim"], false, c, "foto")
    ok("ano pela metade: pede a data depois da chave", !x.estado.temData && x.ultimas.includes("<CHAVE>") && x.ultimas.at(-1)!.includes("data de nascimento"), x.ultimas) }
  const r = conversa([oi, "1", "10.05.1990", "<3min>", "Bruna Souza"], false, c, "foto")
  ok("respondeu o nome: segue", r.ultimas[0] === "Perfeito, meu bem!" && r.ultimas[1].endsWith("Pix ou link de pagamento?") && r.estado.nomeBonito === "Bruna Souza", r.ultimas)
  ok("só o nome: lembra da data", conversa([oi, "1", "Bruna Souza", "<3min>"], false, c, "foto").ultimas[0] === "Me manda a sua data de nascimento, com dia, mês e ano, meu bem?")
  ok("só a data e pix", conversa([oi, "1", "100590", "pix", "sim"], false, c, "foto").ultimas.at(-1)!.includes("o seu nome completo"), conversa([oi, "1", "100590", "pix", "sim"], false, c, "foto").ultimas)
}

for (const [h, f] of [["2026-12-28T17:00:00", "hoje às 17h"], ["2026-12-29T15:30:00", "amanhã às 15h30"], ["2026-12-30T14:00:00", "quarta às 14h"], ["2027-01-03T14:00:00", "domingo às 14h"], ["2027-01-05T14:00:00", "terça, dia 05/01, às 14h"]]) {
  const r = responder({ passo: "comprovante", nome: "bruna souza", nomeCompleto: true, temData: true, horario: new Date(h + "-03:00").toISOString() }, [img], c)
  ok("confirma: " + f, r.ultimas === undefined && r.mensagens[1].endsWith("mandar as suas?") && r.mensagens[0] === `Tá bom, meu bem, ficou para ${f}.` && r.estado.passo === "fim", r.mensagens)
}

{ // não deu para saber o anúncio
  const cd: Contexto = { ...c, leituras: { alem: { livres, link: null }, love: { livres, link: null } } }
  const ANUNCIO = "Meu bem, não tá aparecendo aqui para mim qual foi o anúncio que você clicou. Você pode só me confirmar se foi a Intenções do Love ou a Além dos Sentimentos?"
  for (const f of ["Olá! Posso saber mais informações sobre isso?", "quero saber mais sobre isso", "Tenho interesse"]) ok("anúncio não veio: " + f, conversa([f], false, cd).ultimas[1] === ANUNCIO, conversa([f], false, cd).ultimas)
  ok("anúncio veio sem dizer qual", conversa(["oi"], false, { ...cd, anuncio: "Descubra hoje mesmo!" }).ultimas[1] === ANUNCIO)
  ok("não fala de anúncio com quem não veio de um", !conversa(["oi, quero uma leitura"], false, cd).ultimas[1].includes("anúncio"))
  for (const f of ["não sei", "não lembro", "qual a diferença?"]) { const r = conversa(["quero saber mais sobre isso", f], false, cd); ok("não sabe qual: " + f, r.ultimas[0].includes("3 perguntas") && r.ultimas[0].includes("tem 6") && r.ultimas[1] === "Qual das duas você prefere?", r.ultimas) }
}

{ // trocar perguntas: pode, só precisa mandar qual
  const dados = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  const k = (...f: (string | Entrada)[]) => conversa(f, false, c, "foto")
  for (const p of [[oi], [oi, "1"], [oi, "1", dados], [oi, "1", dados, "pix"], [oi, "1", dados, "pix", "sim"]]) {
    for (const f of ["posso trocar uma pergunta?", "dá pra mudar as perguntas?", "posso trocar a pergunta 3?", "posso fazer as minhas perguntas?", "queria alterar uma das perguntas", "posso trocar 2 perguntas?", "posso tirar uma pergunta e colocar outra?"]) {
      const r = k(...p, f); ok("pode trocar: " + f, r.ultimas.join() === "Pode sim, meu bem! Me manda qual você quer tirar e qual pergunta quer colocar no lugar?" && !r.estado.motivo, r.ultimas)
      for (const q of ["ele tem outra?", "tira a 4 e coloca se ele tem outra mulher no lugar", "quero saber se ele vai voltar"]) { const z = k(...p, f, q); ok("anota: " + q, z.ultimas[0] === "Anotado, meu bem!" && z.ultimas.at(-1)!.endsWith("?") && z.estado.perguntasDela?.[0] === q && !z.estado.motivo, [z.ultimas, z.estado.perguntasDela]) }
    }
    const j = k(...p, "posso trocar a pergunta 4 por: ele tem outra?"); ok("já disse qual", j.ultimas[0] === "Pode sim, meu bem! Já anotei a sua pergunta." && j.estado.perguntasDela?.length === 1, j.ultimas)
  }
  ok("troca e vai até o fim", k(oi, "1", dados, "posso trocar uma pergunta?", "ele tem outra?", "pix", "sim", img).estado.passo === "fim")
  ok("pergunta a mais também anota", k(oi, "1", dados, "quero mais uma pergunta", "sim", "ele tem outra?").estado.perguntasDela?.length === 1)
  ok("preço no meio não vira pergunta", k(oi, "1", dados, "posso trocar uma pergunta?", "quanto custa?").ultimas[0].includes("R$ 97"))
}

{ // vídeo, foto e áudio digitados errado
  const dados = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  for (const f of ["vídeo", "video", "Vídeo", "VIDEO", "vedo", "vê deu", "v deu", "V deu", "ve deu", "vdeu", "vídiu", "vidiu", "vidio", "vídio", "vedio", "vdeo", "vdo", "videu", "vidoe", "viedo", "vido", "vid", "bideo", "videos", "vidios", "videooo", "quero vidiu", "pode ser vedo", "prefiro o vidio", "em v deu", "vidio gravado"]) ok("vídeo errado: " + f, conversa([oi, f], false, c, "foto").estado.formato === "Vídeo gravado", conversa([oi, f], false, c, "foto").estado)
  for (const f of ["fotografia", "fotografias", "fotogrfia e audio", "fotografia e áudio", "foto grafia", "fotinha", "fotinho", "fotinha e audio", "FTO", "Fto", "ft", "fotus", "photo", "foto", "fotu", "fto e audio", "foto e aldio", "foto e audiu", "fotos e áudios", "aldio", "audeo", "auido"]) ok("foto errado: " + f, conversa([oi, f], false, c, "foto").estado.formato === "Foto e áudio", conversa([oi, f], false, c, "foto").estado)
  ok("troca para vidiu depois", conversa([oi, "foto", dados, "pix", "mudei de ideia, quero em vidiu"], false, c, "foto").estado.formato === "Vídeo gravado")
  for (const f of ["ele ainda me ve", "minha vida", "tenho duvida", "estou vendo", "ele tem vindo aqui", "sou viuva", "Ovidio Prado", "ele é um veado", "devido a isso", "vivido", "adiou"]) ok("não é vídeo: " + f, !/\b(video|audio|foto)/.test(normalizar(f)), normalizar(f))
  ok("nome continua certo", conversa([oi, "vidiu", dados], false, c, "foto").estado.nomeBonito === "Bruna Souza")
}

{ // não precisa estar online
  const dados = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  const k = (...f: (string | Entrada)[]) => conversa(f, false, c, "foto")
  const EXPLICA = "Não tem problema, meu bem! Você não precisa estar online na hora da leitura. Esse horário é só para eu iniciar o seu atendimento, e você vê no momento que quiser."
  const TROCA = "Tem certeza que deseja trocar o horário para mais tarde?"
  const h = [oi, "1", dados, "pix"], pago = [...h, "sim"]
  const inicial = k(...h).estado.horario
  const falas = ["vou estar no trabalho", "nesse horário vou estar trabalhando", "não vou estar online", "não posso ficar online nessa hora", "vou estar ocupada", "vou estar em outro canto", "vou estar fazendo outra coisa", "trabalho nesse horário", "estou no trabalho nesse horário", "tenho médico", "vou estar sem internet", "vou sair", "trabalho de manhã", "não vou conseguir ficar on"]
  for (const f of falas) {
    for (const p of [h, pago]) { const r = k(...p, f); ok("ocupada: " + f, r.ultimas.join("|") === EXPLICA + "|" + TROCA && r.estado.horario === inicial && !r.estado.motivo, [r.ultimas, r.estado.motivo]) }
    for (const p of [[oi], [oi, "1"], [oi, "1", dados]]) { const r = k(...p, f); ok("ocupada antes do horário: " + f, r.ultimas[0] === EXPLICA && r.ultimas.at(-1)!.endsWith("?") && !r.ultimas.includes(TROCA) && !r.estado.motivo, r.ultimas) }
    const s = k(...h, f, "sim"); ok("quer trocar: " + f, /Tenho|tenho/.test(s.ultimas.join()) && s.ultimas.at(-1)!.endsWith("?") && !s.ultimas.join().includes("<CHAVE>") && s.estado.passo === "horario" && s.estado.horario !== inicial, [s.ultimas, s.estado.horario])
  }
  for (const f of ["não", "não, pode deixar", "não precisa", "deixa esse mesmo", "ah então pode deixar nesse horário"]) {
    const r = k(...h, "vou estar no trabalho", f); ok("mantém: " + f, r.ultimas.includes("<CHAVE>") && r.estado.horario === inicial, r.ultimas)
    const q = k(...pago, "vou estar no trabalho", f); ok("mantém depois da chave: " + f, q.ultimas[0] === "Perfeito, meu bem!" && q.estado.horario === inicial && q.estado.passo === "comprovante", q.ultimas)
  }
  for (const f of ["ah entendi", "ok", "tá bom", "pode ser"]) {
    const r = k(...h, "vou estar no trabalho", f); ok("na dúvida confirma: " + f, r.ultimas[0] === "Então deixo hoje às 11h30 mesmo, meu bem?" && k(...h, "vou estar no trabalho", f, "sim").ultimas.includes("<CHAVE>"), r.ultimas)
    ok("na dúvida confirma depois da chave: " + f, k(...pago, "vou estar no trabalho", f, "sim").estado.horario === inicial && k(...pago, "vou estar no trabalho", f, "sim").ultimas[0] === "Perfeito, meu bem!", k(...pago, "vou estar no trabalho", f, "sim").ultimas)
  }
  for (const f of ["sim, à tarde", "quero à tarde", "sim, amanhã"]) { const r = k(...h, "vou estar no trabalho", f); ok("já diz quando: " + f, r.estado.passo === "horario" && r.estado.horario !== inicial && r.ultimas.at(-1)!.endsWith("?"), r.ultimas) }
  { const r = k(...pago, "vou estar no trabalho", "sim"); ok("troca depois da chave", r.estado.horario !== inicial && r.ultimas.at(-1)!.endsWith("?") && !r.estado.motivo, [r.ultimas, r.estado]) }
  for (const f of ["vou estar no trabalho, só posso depois das 16h", "vou estar ocupada, tem mais tarde?", "trabalho até 15h, tem à tarde?", "tenho médico, queria mais tarde", "vou estar no trabalho, só chego às 17h", "não vou estar online, prefiro à tarde"]) for (const p of [h, pago]) for (const sim of ["sim", "sim, porque vou estar no trabalho", "tenho certeza", "quero trocar sim"]) {
    const r = k(...p, f, sim); ok("troca sem repetir: " + f + " / " + sim, !r.ultimas.join().includes("online") && r.estado.horario !== inicial && r.estado.passo !== "humano" && r.ultimas.length > 0, [r.ultimas, r.estado.motivo])
  }
  ok("já aceitou", k(...h, "vou estar no trabalho mas pode ser").ultimas[0] === EXPLICA && k(...h, "vou estar no trabalho mas pode ser").ultimas.includes("<CHAVE>"))
  for (const f of ["preciso estar online?", "tem que ficar online?", "posso ver depois?", "posso ouvir mais tarde?"]) { const r = k(...h, f); ok("pergunta: " + f, r.ultimas[0].startsWith("Não precisa, meu bem! Você não precisa") && !r.ultimas.includes(TROCA) && r.estado.horario === inicial, r.ultimas) }
  for (const f of ["ele vai estar no trabalho", "ele trabalha de manhã", "ele está viajando"]) ok("é dele: " + f, !k(oi, "1", f).ultimas.join().includes("online"))
}

{ // trocou só o horário: não manda a chave nem o link de novo
  for (const f of ["não posso hoje", "não vou poder hoje", "não vou conseguir hoje", "hoje não posso", "hoje não dá", "não rola hoje"]) for (const p of [["pix"], ["pix", "sim"]]) {
    const r = conversa([oi, "1", "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados", ...p, f], false, c, "foto"); ok("não pode hoje, oferece outro dia: " + f, r.ultimas.join().includes("Tenho amanhã"), r.ultimas)
  }
  for (const f of ["hoje não consigo pagar", "não consigo fazer o pix hoje"]) ok("é o pagamento, não o horário: " + f, !conversa([oi, "1", "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados", "pix", "sim", f], false, c, "foto").ultimas.join().includes("Tenho"))
  const cl: Contexto = { ...c, link: { url: "<LINK>", valor: 102 } }
  const dados = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  const vezes = (r: { tudo: string[] }, x: string) => r.tudo.filter((m) => m === x).length
  for (const [forma, x, outra, y] of [["pix", "<CHAVE>", "link", "<LINK>"], ["link", "<LINK>", "pix", "<CHAVE>"]]) {
    const k = (...f: (string | Entrada)[]) => conversa([oi, "1", dados, forma, "sim", ...f], false, cl, "foto")
    ok("manda uma vez: " + forma, vezes(k(), x) === 1, k().tudo)
    for (const f of [["tem mais tarde?", "2"], ["não posso nesse horário", "2"], ["não vou poder hoje", "sim"], ["hoje não posso", "sim"], ["hoje não dá", "sim"], ["não consigo nessa hora", "2"], ["vou estar no trabalho", "sim", "2"], ["vou estar no trabalho, só posso depois das 16h", "sim", "sim"], ["pode ser às 17h?", "sim"], ["pode ser amanhã?", "sim"], ["vou estar no trabalho", "não"], ["tem mais tarde?", "2", "tem amanhã?", "sim"]]) {
      const r = k(...f); ok("não repete " + forma + ": " + f.join(" / "), vezes(r, x) === 1 && r.estado.passo === "comprovante" && /aguardo do comprovante/.test(r.ultimas.at(-1)!), [r.ultimas, r.estado.passo, r.estado.motivo])
      ok("depois da troca o comprovante fecha: " + f.join(" / "), k(...f, img).estado.passo === "fim" && k(...f, img).ultimas[0].startsWith("Tá bom, meu bem, ficou para"), k(...f, img).ultimas)
    }
    const t = k("tem mais tarde?", "2", outra === "pix" ? "prefiro pix" : "prefiro o link"); ok("trocou a forma: manda a nova, " + outra, vezes(t, y) === 1 && vezes(t, x) === 1, t.ultimas)
    const u = k(outra === "pix" ? "prefiro pix" : "prefiro o link", "tem mais tarde?", "2"); ok("trocou a forma e depois o horário: " + outra, vezes(u, y) === 1 && vezes(u, x) === 1, u.ultimas)
  }
  ok("pediu a chave de novo: manda", conversa([oi, "1", dados, "pix", "sim", "tem mais tarde?", "2", "me manda a chave de novo"], false, cl, "foto").ultimas.includes("<CHAVE>"))
}

{ // toda troca de horário avisa que não precisa estar online, uma vez, e dá para voltar ao primeiro
  const dados = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  // Caso real do Rafael: domingo 14h47, o primeiro horário é segunda à tarde e de manhã só tem na terça
  const agora2 = new Date("2026-12-27T14:47:00-03:00")
  const dia = (d: string, ...hs: string[]) => hs.map((h) => new Date(`2026-12-${d}T${h}:00-03:00`))
  const cr: Contexto = { ...c, agora: agora2, link: { url: "<LINK>", valor: 102 }, livres: [...dia("28", "15:30", "16:00", "17:00"), ...dia("29", "10:00", "10:30", "14:00"), ...dia("30", "10:00", "14:00")] }
  const k = (...f: (string | Entrada)[]) => conversa([oi, "1", dados, "link", ...f], false, cr, "foto")
  const antes = k().estado.horario
  for (const f of ["queria de manhã", "ah, eu queria de manhã. tem?", "tem de manhã?", "pode ser de manhã?", "só posso de manhã"]) {
    const r = k(f)
    ok("Rafael: " + f, r.ultimas.join("|") === "Tenho de manhã sim, meu bem, mas o próximo é só na terça-feira, às 10h." + AVISO, r.ultimas)
    for (const s of ["sim", "tenho certeza", "quero sim", "pode ser"]) { const z = k(f, s); ok("quer mesmo: " + f + " / " + s, z.estado.horario === cr.livres[3].toISOString() && z.ultimas.includes("<LINK>"), z.ultimas) }
    for (const s of ["não", "não precisa", "não, pode deixar o outro", "deixa o de antes", "prefiro o anterior", "então deixa na segunda mesmo", "deixa como estava", "pode ser o primeiro"]) { const z = k(f, s); ok("volta para o primeiro: " + f + " / " + s, z.estado.horario === antes && z.ultimas.includes("<LINK>"), z.ultimas) }
    for (const s of ["ah entendi", "ah tá", "deixa", "ah então deixa", "deixa quieto", "não sabia"]) { const z = k(f, s), y = k(f, s, "sim"); ok("confirma o primeiro: " + f + " / " + s, z.ultimas.join() === "Então deixo amanhã, segunda-feira, às 15h30 mesmo, meu bem?" && y.estado.horario === antes && y.ultimas.includes("<LINK>"), [z.ultimas, y.ultimas]) }
    const o = k(f, "tem à tarde?"); ok("avisa uma vez só: " + f, !o.ultimas.join().includes("online") && o.ultimas.at(-1)!.endsWith("?"), o.ultimas)
  }
  for (const f of ["não posso", "outro horário", "não", "tem outros horários?", "não posso amanhã", "pode ser às 17h?", "tem mais tarde?", "tem na quarta?", "prefiro terça", "não consigo nesse horário"]) for (const p of [[], ["sim"]]) {
    if (f === "não" && p.length) continue
    const r = k(...p, f); ok("avisa: " + f, r.ultimas.join().includes("não precisa estar online") && r.ultimas.at(-1)!.endsWith("?"), r.ultimas)
  }
  for (const f of ["não tem para hoje?", "tem hoje?", "não tem mais cedo?", "queria agora"]) { const r = k(f); ok("hoje ou mais cedo não leva aviso: " + f, r.ultimas.length === 1 && !r.ultimas[0].includes("online"), r.ultimas) }
  ok("não tem hoje, diz que não tem", /^Não temos para hoje/.test(k("não tem para hoje?").ultimas[0]), k("não tem para hoje?").ultimas)
  { const r = k("sim", "queria de manhã", "não"); ok("volta depois do link sem repetir", r.estado.horario === antes && r.tudo.filter((m) => m === "<LINK>").length === 1, r.ultimas) }
  ok("obrigada encerra", k("queria de manhã", "deixa, obrigada").estado.motivo === "não quis agora", k("queria de manhã", "deixa, obrigada").ultimas)
}

// Travas
for (const f of ["você é um robô?", "isso é IA?", "to falando com uma pessoa real?"]) { const r = conversa([oi, f]); ok("robô: " + f, r.estado.passo === "humano" && r.ultimas.length === 0) }
ok("ia de 'eu ia'", conversa([oi, "1", "eu ia casar com ele"]).estado.passo === "dados", conversa([oi, "1", "eu ia casar com ele"]).estado)
ok("risco", conversa([oi, "não quero mais viver"]).ultimas[0].includes("188"))
ok("luto", conversa([oi, "1", "ele faleceu"]).estado.passo === "humano")
ok("desiste", conversa([oi, "vou pensar"]).estado.motivo === "não quis agora")
ok("ela não quer mais ele", conversa([oi, "1", "ele disse que não quer mais"]).estado.passo === "dados")
ok("depois de parar fica quieto", conversa([oi, "vou pensar", "obrigada"]).ultimas.length === 0 && conversa([oi, "vou pensar", "ok", "boa noite"]).ultimas.length === 0)
ok("voltou: continua de onde parou", conversa([oi, "vou pensar", "oi, voltei, quero fazer"]).ultimas.join("|") === "Que bom que você voltou, meu bem!|Você prefere foto e áudio ou vídeos?")
ok("nunca oferece fora do expediente", livres.every((d) => { const b = new Date(d.getTime() - 3 * 3600_000); const m = b.getUTCHours() * 60 + b.getUTCMinutes(); return b.getUTCDay() === 0 ? m >= 840 && m + 60 <= 1110 : (m >= 630 && m + 60 <= 750) || (m >= 840 && m + 60 <= 1170) }))

// ---- Clientes de mentira de 27/12: o que cada um achou de errado ----
{
  const d = (x: string, ...hs: string[]) => hs.map((h) => new Date(`2026-12-${x}T${h}:00-03:00`))
  const lv = [...d("27", "17:00", "17:30"), ...d("28", "10:30", "14:00", "18:30"), ...d("30", "10:30", "14:00")]
  const cx = { agora: new Date("2026-12-27T15:10:00-03:00"), horaLocal: 15, foraDoBrasil: false, livres: lv, chavePix: "<CHAVE>", link: { url: "<L97>", valor: 102 }, leituras: { alem: { livres: lv, link: { url: "<L97>", valor: 102 } }, love: { livres: lv, link: { url: "<L39>", valor: 55 } } } } as Contexto
  const fala = (...fs: string[]) => {
    let e: Estado = { passo: "inicio" }, u: string[] = []
    for (const f of ["Quero saber da Além dos Sentimentos", ...fs]) {
      const r = responder(e, [f === "[foto]" ? { texto: "", tipo: "imagem" } : f === "[audio]" ? { texto: "", tipo: "audio" } : { texto: f, tipo: "texto" }], cx)
      e = r.estado; u = r.mensagens
    }
    return { e, u: u.join("|") }
  }
  const D = "Erica Rosa 20/05/1990 ele Paulo Reis 13/11/1988 casados"
  const tem = (nome: string, parte: string, ...fs: string[]) => { const r = fala(...fs); ok("cliente: " + nome, parte ? r.u.includes(parte) : r.u === "", r.u) }
  const campo = (nome: string, k: keyof Estado, v: unknown, ...fs: string[]) => { const r = fala(...fs); ok("cliente: " + nome, r.e[k] === v, r.e[k]) }
  campo("chamada de vídeo não escolhe vídeo", "formato", undefined, "vc faz por chamada de video?")
  campo("pergunta não é nome", "nome", undefined, "2", "é sigiloso?")
  campo("sobrenome Dias", "nomeBonito", "Carla Dias", "2", "Carla Dias 100590")
  campo("sobrenome depois", "nomeBonito", "Patricia Gomes de Lima", "1", "Patricia", "Gomes de Lima", "21/08/85")
  campo("signo não é nome", "nomeBonito", "Marta Rocha", "1", "sou de peixes", "Marta Rocha")
  campo("nome e idade", "nomeBonito", "Kelly Cristina Barros", "2", "me chamo Kelly Cristina Barros tenho 34 anos")
  campo("nome dele minúsculo", "nomeDele", "Wellington Silva", "1", "josiane de oliveira 22081988", "wellington silva 100385")
  campo("ele Rafa", "nomeDele", "Rafa", "quero em video, Paula Neves 1/2/93, ele Rafa, somos ex, pago no pix")
  campo("os dois juntos", "nomeDele", "Paulo Reis", "1", "Erica Rosa e Paulo Reis 20/05/1990 e 13/11/1988 casados")
  campo("tudo grudado", "nascimento", "1997-06-15", "1", "meunome é Jessica Nunes nasci15/06/1997")
  for (const f of ["podeser", "deu erro", "manda de novo", "pago", "nenhum", "oi, voltei"]) campo("não é nome: " + f, "nome", undefined, "1", f)
  campo("leitura para a filha", "nomeBonito", "Julia Martins", "é pra minha filha, posso?", "2", "o nome dela é Julia Martins 03/04/2001 e ele Kevin Souza 05/06/2000")
  campo("leitura para a filha: ele", "nomeDele", "Kevin Souza", "é pra minha filha, posso?", "2", "o nome dela é Julia Martins 03/04/2001 e ele Kevin Souza 05/06/2000")
  tem("caro oferece a de 39", "R$ 49", "tá caro")
  campo("caro aceita a de 39", "leitura", "love", "tá caro", "quero")
  tem("caro recusa a de 39", "fico à disposição", "tá caro", "não")
  tem("voltou", "Que bom que você voltou", "vou pensar", "oi, voltei, quero fazer")
  tem("não é de graça", "Não, meu bem", "é de graça?")
  tem("tira pergunta", "Intenções do Love", "2", "quero só 3 perguntas")
  tem("8 perguntas", "R$ 137", "2", "quero 8 perguntas")
  tem("amarração", "só com leituras", "faz trabalho de amarração?")
  tem("mapa astral", "suelensilva.com.br/leituras", "vc faz mapa astral?")
  tem("áudio pede para escrever", "não consigo ouvir áudio", "[audio]")
  campo("dois áudios: passa para ela", "passo", "humano", "[audio]", "[audio]")
  tem("insegura", "7 dias", "2", "ai nao sei se faço")
  tem("não repete a mesma resposta", "Qual forma de pagamento", "2", "ai nao sei se faço", "tenho medo")
  tem("dia 30", "dia 30", "1", D, "pix", "tem dia 30?")
  tem("semana que vem", "segunda", "1", D, "pix", "só semana que vem")
  ok("cliente: não posso hoje e não: não manda a chave", !fala("1", D, "pix", "nao posso hoje", "nao").u.includes("<CHAVE>"), fala("1", D, "pix", "nao posso hoje", "nao").u)
  tem("outro depois da chave", "Qual fica melhor", "1", D, "pix", "sim", "tem outro?")
  tem("sim para a lista, duas vezes", "Então deixo", "1", D, "pix", "tem outro horario?", "sim", "sim")
  tem("nenhum mostra os próximos", "Qual fica melhor", "1", D, "pix", "tem outro horario?", "nenhum")
  tem("joinha aceita", "<CHAVE>", "1", D, "pix", "👍")
  tem("fiz o pagamento", "comprovante", "1", D, "pix", "sim", "fiz o pagamento")
  tem("paga amanhã", "Pode sim", "1", D, "pix", "sim", "posso pagar amanhã?")
  tem("paga depois da leitura", "pagamento é antes", "1", D, "pix", "sim", "posso pagar depois da leitura?")
  tem("não copia: manda de novo", "<CHAVE>", "1", D, "pix", "sim", "nao to conseguindo copiar")
  campo("não consegue pagar: passa para ela", "passo", "humano", "1", D, "pix", "sim", "deu erro", "deu erro")
  campo("já paguei sem chave: passa para ela", "passo", "humano", "1", D, "ja fiz o pix")
  tem("que horas", "Hoje às 17h", "1", D, "pix", "sim", "que horas vai ser?")
  campo("não, vídeo", "formato", "Vídeo gravado", "foto", "nao, video")
  campo("pode ser foto?", "formato", "Foto e áudio", "2", D, "pix", "sim", "pode ser foto?")
  campo("no link, pediu a chave: vira Pix", "pagamento", "pix", "1", D, "link", "sim", "manda a chave")
  for (const f of ["qual o nome que aparece no pix?", "essa chave é de quem?", "ta em nome de quem?", "qual nome da conta?"]) tem("nome no Pix: " + f, "Aparece Flávia Suelen da Silva", "1", D, "pix", "sim", f)
  for (const f of ["é Flávia Suelen da Silva?", "apareceu flavia suelen da silva", "Flávia Suelen da Silva, tá certo?", "flavia suellen?"]) { tem("confirma o nome: " + f, "Isso mesmo", "1", D, "pix", "sim", f); campo("não vira nome: " + f, "nome", undefined, "1", f) }
  campo("cliente Flávia", "nomeBonito", "Flávia Souza Lima", "1", "Flávia Souza Lima 01/02/1990")
  campo("Flávia da Silva é cliente", "nomeBonito", "Flávia da Silva", "1", "Flávia da Silva 01/02/1990")
  tem("nome dele não é o do Pix", "", "1", "Erica Rosa 20/05/1990", "o nome dele é Paulo Reis")
  for (const f of ["e vc responde as 3 perguntas?", "é você que faz as perguntas?", "Você faz as perguntas?", "é vc mesma que responde as perguntas?", "vc que faz a leitura?", "quem responde as perguntas?", "quem faz a leitura?", "é você quem vai fazer a leitura?", "vai ser vc que responde as perguntas", "as perguntas é você que responde?", "vc responde todas as perguntas né?", "tu que responde"].filter((x) => !/^vai ser|^tu que responde$/.test(x))) {
    tem("ela que responde: " + f, "Sou eu que respondo", f)
    tem("ela que responde, volta ao formato: " + f, "foto e áudio ou vídeos?", f)
    campo("ela que responde, segue: " + f, "passo", "formato", f)
    tem("ela que responde, depois da chave: " + f, "Sou eu que respondo", "1", D, "pix", "sim", f)
  }
  for (const f of ["vc faz a leitura hoje?", "vc faz leitura de trabalho?", "você é robô?", "vc faz mais perguntas?", "posso trocar as perguntas?", "quais as perguntas?", "é você que está respondendo aqui?"]) ok("não é quem responde: " + f, !fala(f).u.includes("Sou eu que respondo"), fala(f).u)
  // Não atropelar quem está mandando os dados
  for (const f of ["Marina Souza Prado", "Marina Souza Prado 11/10/1977", "11/10/1977", "namoramos faz tempo", "meu nome é marina prado", "vou te mandar os dados", "perai"]) {
    const a = fala(f); ok("espera os dados: " + f, a.u === "" && a.e.passo === "formato", a.u)
    const b = fala("Boa noite", f, "Leonardo Prado 02/03/1980", "ele sumiu faz um mes"); ok("não desiste no meio dos dados: " + f, b.u === "" && b.e.passo === "formato", b.u)
    const l = lembrete(b.e); ok("depois pergunta uma vez: " + f, l.mensagens.length === 1 && l.mensagens[0].includes("foto e áudio ou vídeos?") && lembrete(l.estado).mensagens.length === 0, l.mensagens.join())
    ok("escolheu depois dos dados: " + f, responder(l.estado, [{ texto: "foto e audio", tipo: "texto" }], cx).estado.formato === "Foto e áudio")
    ok("espera longa: " + f, esperaMs({ passo: "formato" }, [{ texto: f, tipo: "texto" }]) === 30_000)
  }
  {
    // A conversa real: nome e data, foto, história, e só depois o Pix, sem nunca escolher o formato
    const h = "a gente se conheceu no trabalho faz dois anos e desde o mes passado ele ficou frio comigo, nao responde direito e eu fico sem saber o que pensar"
    const a = fala("Marina Souza Prado 11/10/1977", "[foto]", h)
    ok("história: quieto", a.u === "" && a.e.passo === "formato" && a.e.foto === "tem" && a.e.nomeBonito === "Marina Souza Prado", a.u + JSON.stringify(a.e))
    ok("história: guarda o relato", Boolean(a.e.relato?.includes("ficou frio")))
    const l = lembrete(a.e)
    const diz = (e: Estado, texto: string) => responder(e, [{ texto, tipo: "texto" }], cx)
    const p = diz(l.estado, "Pix")
    ok("Pix sem escolher: oferece o horário antes da chave", p.estado.passo === "horario" && p.mensagens.join("|").includes("Pode ser?") && !p.mensagens.includes("<CHAVE>"), p.mensagens.join("|"))
    const s = diz(p.estado, "sim")
    ok("aceitou: manda a chave e pergunta o formato", s.mensagens.includes("<CHAVE>") && s.mensagens.at(-1)!.includes("foto e áudio ou vídeos?"), s.mensagens.join("|"))
    const v = diz(s.estado, "pode ser video")
    ok("pega o formato depois da chave", v.estado.formato === "Vídeo gravado" && v.estado.passo === "comprovante" && !v.mensagens.includes("<CHAVE>"), v.mensagens.join("|"))
    const k = responder(s.estado, [{ texto: "", tipo: "imagem" }], cx)
    ok("foto depois da chave é comprovante", Boolean(k.estado.recebeu) || k.estado.passo === "fim", JSON.stringify(k.estado.passo))
  }
  for (const f of ["ele me mandou uma foto com outra mulher ontem e eu fiquei muito mal com isso, chorei a noite toda", "estamos juntos há 2 anos", "temos dois filhos", "ele me mandou um audio dizendo que nao queria mais nada comigo e depois sumiu de vez"]) ok("história não escolhe formato: " + f, !fala(f).e.formato, fala(f).e.formato)
  for (const f of ["a gente ficou dois anos juntos e ele sumiu do nada no mes passado, eu prefiro video", "o video", "dois", "2", "a segunda opção"]) ok("escolheu vídeo: " + f, fala(f).e.formato === "Vídeo gravado", fala(f).e.formato)
  { const r = responder(fala().e, ["Marina Souza Prado 11/10/1977", "a gente ficou dois anos juntos e ele sumiu do nada no mes passado", "foto"].map((texto) => ({ texto, tipo: "texto" as const })), cx); ok("tudo junto, com a escolha no fim", r.estado.formato === "Foto e áudio" && r.estado.nomeBonito === "Marina Souza Prado", r.estado.formato) }
  {
    const p = fala("1", "Marina Souza Prado 11/10/1977 ele Paulo Reis 13/11/1988 casados", "pix").e
    const manda = (x: Partial<Entrada>) => responder(p, [{ texto: "", tipo: "texto", ...x }], cx)
    const ed = manda({ texto: "Marina Souza Prado 10/11/1977", editada: true })
    ok("editou a data: corrige e não repete a pergunta", ed.estado.nascimento === "1977-11-10" && ed.estado.nascimentoDele === "1988-11-13" && ed.mensagens.length === 0 && ed.estado.horario === p.horario, ed.mensagens.join("|") + ed.estado.nascimento)
    for (const f of ["minha data certa é 10/11/1977", "errei, é 10/11/1977", "Corrigi minha data de nascimento.", "corrigi a data"]) { const x = manda({ texto: f }); ok("correção não repete: " + f, x.mensagens.length === 0 && x.estado.passo === "horario" && (!f.includes("77") || x.estado.nascimento === "1977-11-10"), x.mensagens.join("|") + x.estado.nascimento) }
    ok("depois da correção, o sim vale", responder(ed.estado, [{ texto: "sim", tipo: "texto" }], cx).mensagens.includes("<CHAVE>"))
  }
  {
    const v = fala("2", D, "pix", "sim", "a leitura é online?")
    ok("online em vídeo: um vídeo para cada pergunta", v.u === "Sim, meu bem! O meu atendimento é online, com vídeos gravados, tá?|Você vai receber 6 vídeos gravados separadamente, detalhados, um para cada pergunta.", v.u)
    const f = fala("1", D, "pix", "sim", "é online?"); ok("online em foto e áudio", f.u.includes("é online") && f.u.includes("por áudio") && !f.u.includes("vídeos gravados"), f.u)
    const love = responder({ ...v.e, leitura: "love", interrupcoes: 0 }, [{ texto: "vai ser online?", tipo: "texto" }], cx).mensagens.join("|"); ok("online: 3 vídeos na Intenções", love.includes("3 vídeos gravados"), love)
    ok("história com online não é pergunta", fala("a gente se conheceu online").u === "")
    const so: Estado = { ...v.e, soComprovante: true }
    for (const x of ["oi?", "é online?", "Paulo Reis", "não posso às 17h", "obrigada"]) { const r = responder(so, [{ texto: x, tipo: "texto" }], cx); ok("só comprovante: calado: " + x, r.mensagens.length === 0 && r.estado.passo === "comprovante", r.mensagens.join("|")) }
    for (const tipo of ["imagem", "documento"] as const) { const r = responder(so, [{ texto: "", tipo }], cx); ok("só comprovante: confirma e termina: " + tipo, r.estado.passo === "fim" && r.mensagens.length === 2, r.mensagens.join("|") + r.estado.passo) }
  }
  {
    const g = "As duas são com tarot e baralho cigano, meu bem. A Além dos Sentimentos tem 6 perguntas e sai por R$ 97. A Intenções do Love tem 3 perguntas e sai por R$ 49."
    ok("divide mensagem grande", separar(g).length === 2 && separar(g).join(" ") === g, separar(g))
    ok("não divide a pequena", separar("Tenho horário amanhã, às 17h. Pode ser?").length === 1)
    ok("lista e link inteiros", separar("1. a\n" + g).length === 1 && separar(g + " https://x.com").length === 1)
    ok("pergunta curta não vai sozinha", separar(g + " Pode ser?").at(-1)!.length > 40)
  }
  {
    // Nome de homem nunca é o da cliente
    const q = (...fs: string[]) => { const e = fala("2", ...fs).e; return [e.nomeBonito, e.nascimento, e.nomeDele, e.nascimentoDele].join(" ; ") }
    const casal = "Marina Souza Prado ; 1979-12-14 ; Leonardo Reis Prado ; 1977-10-11"
    ok("ela e depois ele", q("Marina Souza Prado \n14/12/1979", "Leonardo Reis Prado \n11/10/1977") === casal, q("Marina Souza Prado \n14/12/1979", "Leonardo Reis Prado \n11/10/1977"))
    ok("ele e depois ela", q("Leonardo Reis Prado \n11/10/1977", "Marina Souza Prado \n14/12/1979") === casal, q("Leonardo Reis Prado \n11/10/1977", "Marina Souza Prado \n14/12/1979"))
    ok("ele antes, na mesma mensagem", q("Leonardo Reis Prado 11/10/1977\nMarina Souza Prado 14/12/1979") === casal, q("Leonardo Reis Prado 11/10/1977\nMarina Souza Prado 14/12/1979"))
    ok("só o dele: não vira o dela", q("Leonardo Reis Prado 11/10/1977") === " ;  ; Leonardo Reis Prado ; 1977-10-11", q("Leonardo Reis Prado 11/10/1977"))
    ok("nome dele e a data em outra mensagem", q("Leonardo Reis Prado", "11/10/1977") === " ;  ; Leonardo Reis Prado ; 1977-10-11", q("Leonardo Reis Prado", "11/10/1977"))
    ok("só o dele: pede o dela depois da chave", fala("2", "Leonardo Reis Prado 11/10/1977", "pix", "sim").u.includes("<CHAVE>") && fala("2", "Leonardo Reis Prado 11/10/1977", "pix", "sim").u.includes("seu nome completo"), fala("2", "Leonardo Reis Prado 11/10/1977", "pix", "sim").u)
    ok("cliente homem que diz o nome", q("meu nome é Leonardo Reis Prado 11/10/1977").startsWith("Leonardo Reis Prado ; 1977-10-11"), q("meu nome é Leonardo Reis Prado 11/10/1977"))
    for (const n of ["Socorro Lima Dias", "Conceição Alves Rocha", "Rosário Pinto Melo"]) ok("nome de mulher: " + n, q(n + " 14/12/1979").startsWith(n), q(n + " 14/12/1979"))
  }
  {
    // Já fechou as 3 Intenções de segunda (28/12): oferece terça, mesmo com espaço na agenda, e aguenta a insistência
    const h = (d: string) => new Date(d + ":00-03:00")
    const cheios = diasCheios(["2026-12-28T10:30", "2026-12-28T11:15", "2026-12-28T14:00"].map(h), 3)
    ok("3 no dia lota, 2 não", cheios.has("2026-12-28") && diasCheios(["2026-12-28T10:30", "2026-12-28T11:15"].map(h), 3).size === 0)
    const todos = ["2026-12-28T16:00", "2026-12-28T18:00", "2026-12-29T10:30", "2026-12-29T14:00", "2026-12-30T10:30"].map(h)
    const love = todos.filter((d) => !cheios.has(diaBsb(d)))
    const cc = { ...cx, agora: h("2026-12-27T19:50"), livres: todos, leituras: { alem: { livres: todos, link: null }, love: { livres: love, link: { url: "<L39>", valor: 55 } } } } as Contexto
    const s = (...fs: string[]) => { let e: Estado = { passo: "inicio" }; const m: string[] = []; for (const f of ["Quero saber da Intenções do Love", "2", "Marina Souza Prado 14/12/1979 ele Leonardo Reis 11/10/1977 casados", "pix", ...fs]) { const r = responder(e, [{ texto: f, tipo: "texto" }], cc); e = r.estado; m.push(r.mensagens.join("|")) } return { e, m: m.slice(4), u: m.at(-1)! } }
    ok("dia lotado: oferece terça", s().e.horario === h("2026-12-29T10:30").toISOString())
    for (const f of [["tem amanhã?", "mas não tem mesmo amanhã?", "nem um encaixe amanhã?"], ["preciso para amanhã, é urgente", "não, só amanhã", "amanhã não dá mesmo?"]]) {
      const r = s(...f); ok("insiste: sempre não, sem repetir, no mesmo horário: " + f[0], new Set(r.m).size === 3 && r.m.every((x) => x.includes("29/12") && !x.includes("28/12") && !x.includes("Tem certeza") && !x.includes("Hoje")) && r.e.horario === h("2026-12-29T10:30").toISOString(), r.m)
      ok("insistiu 4 vezes: quieto: " + f[0], s(...f, "e amanhã?").u === "", s(...f, "e amanhã?").u)
      ok("depois de insistir, aceita: " + f[0], s(...f, "tá bom, pode ser").u.includes("<CHAVE>"), s(...f, "tá bom, pode ser").u)
      ok("depois de insistir, desiste: " + f[0], s(...f, "então deixa").u === "Claro, meu bem, fico à disposição, tá? Qualquer coisa é só chamar 💜", s(...f, "então deixa").u)
    }
    { const r = s("não posso terça"); ok("não posso terça: vai para quarta", r.u.includes("30/12") && !r.u.includes("29/12"), r.u) }
    { const r = s("não tem para hoje?", "nem hoje mais tarde?"); ok("insiste em hoje", r.u.includes("mas não tem para hoje"), r.m) }
  }
  for (const f of ["foto e áudio", "2", "pix", "Pix", "sim", "Boa Noite", "quanto custa?", "Pode ser", "Muito Obrigada"]) ok("espera curta: " + f, esperaMs({ passo: "formato" }, [{ texto: f, tipo: "texto" }]) === 8_000)
  ok("dados: relato espera mais", esperaMs({ passo: "dados" }, [{ texto: "ele sumiu faz um mes", tipo: "texto" }]) === 30_000)
  for (const f of ["pix", "no pix", "link", "sim", "quanto fica?"]) ok("dados: decidiu, não demora: " + f, esperaMs({ passo: "dados" }, [{ texto: f, tipo: "texto" }]) === 8_000)
  tem("px, s", "<CHAVE>", "ft e aud", D, "px", "s")
}

{ // 28/12: insistiu no "agora" de madrugada, "Cerro" virou nome, e nome dele foi parar no motivo
  const d = (x: string) => new Date(x + ":00-03:00")
  const cx: Contexto = { ...c, agora: d("2026-12-28T20:00"), horaLocal: 20, livres: ["2026-12-29T10:00", "2026-12-29T10:30", "2026-12-29T14:00", "2026-12-30T10:00"].map(d) }
  const tx = (x: string): Entrada => ({ texto: x, tipo: "texto" })
  const juntos = ["Bruno Rodrigues Caldas", "Tainá da Silva Moura", "09-04-2003", "Ele é 30 de novembro", "Não dá pra fazer agora", "?"].map(tx)
  const a = conversa([oi, "2", "Cerro", "pix", juntos], false, cx, true)
  ok("dados e agora juntos", a.ultimas[0].startsWith("Não temos para hoje, meu bem. O próximo horário disponível é"), a.ultimas)
  ok("cerro não é nome", a.estado.nomeBonito === "Tainá da Silva Moura" && a.estado.nomeDele === "Bruno Rodrigues Caldas" && a.estado.nascimento === "2003-04-09", a.estado)
  const op = [oi, "2", "pix", "não posso, tem outro horário?"]
  const r = [["Agora amiga eu quero fazer"], ["quero hoje"], ["quero agora"]].flat().map((_, i, l) => conversa([...op, ...l.slice(0, i + 1)], false, cx, true).ultimas.join("|"))
  ok("lista: quero agora não é sim", r[0].startsWith("Não temos para hoje") && r[1].startsWith("Eu entendo a tua frustração, meu bem, mas não tem para hoje.") && r[2].startsWith("Eu não consigo fazer encaixe") && r.every((x) => x.includes("amanhã, terça-feira, às 10h")), r)
  const af = (...f: string[]) => conversa([oi, "2", "pix", ...f], false, cx, true)
  const ACOLHE = "Nossa, meu bem, eu super entendo o quanto isso é difícil para você.|Mas, infelizmente, eu realmente só tenho horário para amanhã, terça-feira, às 10h. Posso deixar para você?"
  for (const f of ["quero para agora, estou ansiosa", "to com ansiedade", "estou desesperada", "tô desesperada, não tem hoje?", "não to bem", "eu quero agora, to muito nervosa"]) ok("acolhe: " + f, af(f).ultimas.join("|") === ACOLHE, af(f).ultimas)
  ok("acolhe depois de insistir", af("quero agora", "quero hoje", "to com ansiedade").ultimas.join("|") === ACOLHE, af("quero agora", "quero hoje", "to com ansiedade").ultimas)
  ok("acolhe uma vez só", !af("to ansiosa", "quero agora, to ansiosa").ultimas.join().includes("super entendo") && af("to ansiosa", "quero agora, to ansiosa").ultimas.join().includes("hoje"), af("to ansiosa", "quero agora, to ansiosa").ultimas)
  ok("acolheu e ela aceitou", af("quero agora, to ansiosa", "sim").ultimas.includes("<CHAVE>"), af("quero agora, to ansiosa", "sim").ultimas)
  ok("aceitou ansiosa", af("pode ser, to ansiosa").ultimas.includes("<CHAVE>"), af("pode ser, to ansiosa").ultimas)
  { const r = conversa([oi, "quero para agora, estou ansiosa"], false, cx, true); ok("acolhe no começo", r.ultimas[0].startsWith("Nossa, meu bem, eu super entendo") && r.ultimas.at(-1)!.endsWith("?"), r.ultimas) }
  { const r = conversa([oi, "1", "estou desesperada, ele sumiu faz um mês"], false, cx, true); ok("desespero no relato não vira horário", !r.ultimas.join().includes("horário"), r.ultimas) }
  const dados = conversa([oi, "1", "Joana Alves de Souza 01/03/1973\nAdemario Barbosa de Lima sempre confundo o dia nascimento 05 ou 06/10/1971 somos ficantes"], false, cx, true).estado
  ok("nome dele no começo da frase", dados.nomeDele === "Ademario Barbosa de Lima" && dados.nascimentoDele === "1971-10-06", dados)
  ok("motivo sem os dados", separarMotivo(dados).motivo === "somos ficantes" && separarMotivo(dados).conferir.length === 1, separarMotivo(dados))
  const m = (relato: string, nomeDele: string) => separarMotivo({ passo: "fim", relato, nomeBonito: "Joana Alves de Souza", nomeDele }).motivo
  for (const h of ["O Paulo me bloqueou no dia 10/11/2026 e sumiu, quero saber se volta", "Paulo me bloqueou ontem", "Somos crushs, a anos.\nEle me bloqueou em tudo."]) ok("história inteira: " + h, m(h, "Paulo") === h, m(h, "Paulo"))
  ok("só dados: sem motivo", m("Joana Alves de Souza 01/03/1973\nPaulo Reis 10/02/1980", "Paulo Reis") === null)
  for (const [h, v] of [["00:29", false], ["00:30", true], ["03:00", true], ["05:29", true], ["05:30", false], ["23:59", false]] as const) ok("madrugada " + h, ehMadrugada(d("2026-12-28T" + h)) === v)
}

{ // 28/12: "É 39,00?" depois da chave ficava sem resposta
  const cl: Contexto = { ...c, link: { url: "<LINK>", valor: 102 } }
  const v = (...f: string[]) => conversa([...ate, ...f], false, cl).ultimas.join("|")
  for (const f of ["É 97,00?", "é 97?", "97 né", "o valor é 97 mesmo?", "são 97 reais?", "É R$97,00?", "é 97,90?", "posso mandar 97?"]) ok("confirma o valor: " + f, v("pix", "sim", f) === "Isso, meu bem, é R$ 97 mesmo.|Pode fazer nessa chave que eu te enviei, a do CNPJ. Assim que fizer, me manda o comprovante por aqui, tá bom?", v("pix", "sim", f))
  ok("valor errado", v("pix", "sim", "é 120?").startsWith("O valor é R$ 97, meu bem.|"), v("pix", "sim", "é 120?"))
  ok("valor no link", v("link", "sim", "é 102?").startsWith("Isso, meu bem, é R$ 102 mesmo.|Pode pagar nesse link"), v("link", "sim", "é 102?"))
  ok("97 no link", v("link", "sim", "não é 97?").startsWith("No Pix é R$ 97, meu bem. No link fica R$ 102"), v("link", "sim", "não é 97?"))
  ok("valor antes da chave volta ao horário", v("pix", "é 97?").startsWith("Isso, meu bem, é R$ 97 mesmo.|") && v("pix", "é 97?").includes("Posso deixar"), v("pix", "é 97?"))
  const love = conversa(["Oi, quero saber da Intenções do Love", "2", "Bruna Souza 10/05/1990", "pix", "sim", "É 49,00?"], false, { ...cl, leituras: { alem: { livres, link: null }, love: { livres, link: null } } } as Contexto)
  ok("anúncio antigo de 39: diz o valor de agora", conversa(["Oi, quero saber da Intenções do Love", "2", "Bruna Souza 10/05/1990", "pix", "sim", "não é 39?"], false, { ...cl, leituras: { alem: { livres, link: null }, love: { livres, link: null } } } as Contexto).ultimas[0] === "O valor é R$ 49, meu bem.")
  for (const f of ["a de 49", "a leitura de 49", "a de 39"]) ok("lê a Love: " + f, conversa(["oi, quero saber da Além dos Sentimentos", "2", "quero " + f], false, { ...cl, leituras: { alem: { livres, link: null }, love: { livres, link: null } } } as Contexto).estado.leitura === "love")
  ok("confirma os 49", love.ultimas[0] === "Isso, meu bem, é R$ 49 mesmo.", love.ultimas)
  for (const f of ["tem às 14?", "tenho 39 anos, pode?", "ele tem 39?", "10/05/1997", "às 10:30?", "é 3?"]) ok("não é valor: " + f, valorPerguntado(normalizar(f)) === null)
  ok("tem que agendar?", conversa([oi, "se for por foto e video tem que agendar horario tambem?"]).ultimas[0].startsWith("Sim, meu bem, mas é só para eu iniciar"), conversa([oi, "se for por foto e video tem que agendar horario tambem?"]).ultimas)
}

{ // 28/12: cliente real. "é ela não ele", "Podee" virou nome e o horário foi oferecido duas vezes
  for (const f of ["Podee", "Simm", "siiim", "Simsim, ja mando", "okkk", "Podeee ser", "clarooo", "issoo", "Taa"]) {
    const r = conversa([oi, "2", "pix", f]); ok("esticada aceita: " + f, r.estado.passo === "comprovante" && !r.estado.nomeBonito, [r.ultimas, r.estado.nomeBonito])
  }
  for (const f of ["Otto Isso", "Ana Simões", "Tadeu Claros", "Aaron", "Não sei", "Pode ser", "Isabella"]) ok("não mexe: " + f, desesticar(f) === f, desesticar(f))
  for (const f of ["ta, e ela nao ele hehe", "nao e ele, e ela", "e ela, nao e ele", "e uma mulher", "minha namorada me deixou"]) ok("é ela: " + f, lerParceira(f) === true, "")
  for (const f of ["ele ta com ela", "ele e casado com uma mulher", "ele tem outra", "nao e ele que me procura", "sou uma mulher"]) ok("não é parceira: " + f, lerParceira(f) === null, "")
  const g = [oi, "2", "Ta, é ela nao ele hehehhee"], r = conversa(g), k = conversa([...g, "pix", "Podee"])
  ok("é ela: entende", r.estado.parceira === true && r.ultimas.join() === "Claro, amiga, sem problema nenhum! Me conta dela então 🥰", r.ultimas)
  ok("é ela: nunca mais diz dele", !/\bd?ele\b/.test(k.ultimas.join(" ")) && /nome dela/.test(k.ultimas.join(" ")), k.ultimas)
  ok("é ela: jeito", jeitoDela({ mensagens: ["Me manda os dados dele também. Namorados, casados?"], estado: { passo: "dados", parceira: true } }, { passo: "dados" }).mensagens[0] === "Me manda os dados dela também. Namoradas, casadas?", "")
  for (const f of ["Mas é uma pessoa tirando ne? Nao IA? Pq cai numa dessas esses dias", "nao é ia né?", "é uma pessoa mesmo?"]) { const q = conversa([oi, "2", f]); ok("pergunta de IA é da Suelen: " + f, q.estado.passo === "humano" && !q.ultimas.length, [q.ultimas, q.estado.passo]) }
  for (const f of ["eu nao ia?", "ele é uma pessoa que tira tudo de mim"]) ok("não é pergunta de IA: " + f, conversa([oi, "2", f]).estado.passo !== "humano", "")
}
{ // 28/12: ela assumiu, o bot só ouve; pagou sem os dados: espera calado (31/12) e só agenda com eles
  let e: Estado = { passo: "comprovante", leitura: "love", formato: "Vídeo gravado", pagamento: "pix", horario: c.livres[0].toISOString(), soComprovante: true, parceira: true, mandouChave: true, enviado: "<CHAVE>", aguardaDados: true, pediuDados: 1 }
  const diz = (texto: string, tipo: "texto" | "imagem" = "texto") => { const r = responder(e, [{ texto, tipo }], c); e = r.estado; return r }
  ok("ouve: quieto", !diz("Vou fazer o pix aquii").mensagens.length, "")
  const p = diz("", "imagem"); ok("ouve: pagou sem os dados, guarda e fica quieto", !p.mensagens.length && e.recebeu === true && e.passo === "comprovante", p.mensagens)
  for (const f of ["Hahaha taaa", "obrigada", "ja te mando", "to no trabalho"]) { const r = diz(f); ok("ouve: não cobra: " + f, !r.mensagens.length && e.passo === "comprovante", r.mensagens) }
  const d = diz("Clara Nunes Dias 10/10/1990"); ok("ouve: espera o nome dela", !d.mensagens.length && d.lembrarEmMin === 3 && e.passo === "comprovante", [d.mensagens, e])
  const f = diz("Bia Leal 11/11/1991"); ok("ouve: com os dados, agenda", e.passo === "fim" && f.mensagens[0].startsWith("Tá bom, meu bem, ficou para") && e.nomeBonito === "Clara Nunes Dias" && e.nomeDele === "Bia Leal", [f.mensagens, e.nomeBonito, e.nomeDele])
}
{ // 28/12: o jeito dela. A frase muda, a regra não
  const j = (ms: string[], e = {}) => jeitoDela({ mensagens: ms, estado: { passo: "formato" } }, { passo: "formato", ...e })
  ok("jeito: hoje não", j(["Não temos para hoje, meu bem. O próximo horário disponível é amanhã, terça-feira, às 15h30.", "Você prefere foto e áudio ou vídeos?"]).mensagens.join("|") === "Hoje não, meu bem. Tenho para amanhã às 15h30.|Se der para você, me diz se prefere foto e áudio ou vídeo, que a gente já deixa reservado, tá?", j(["Não temos para hoje, meu bem. O próximo horário disponível é amanhã, terça-feira, às 15h30."]).mensagens)
  ok("jeito: data curta", j(["Tenho sexta-feira, dia 01/01, às 14h e domingo, dia 03/01, às 15h."]).mensagens[0] === "Tenho sexta, dia 1º, às 14h e domingo, dia 3, às 15h.", j(["Tenho sexta-feira, dia 01/01, às 14h e domingo, dia 03/01, às 15h."]).mensagens)
  ok("jeito: meu bem uma vez sim, outra não", j(["Claro, meu bem!", "Sim, meu bem!"]).mensagens.join() === "Claro, meu bem!,Sim!" && j(["Claro, meu bem!"], { trato: true }).mensagens[0] === "Claro!", j(["Claro, meu bem!", "Sim, meu bem!"]).mensagens)
  const cvv = "Meu bem, li o que você escreveu, meu bem. CVV, no 188."; ok("jeito: não mexe no CVV", j([cvv], { trato: true }).mensagens[0] === cvv, "")
  {
    const fonte = ["Me conta: você quer seguir com a Além dos Sentimentos ou gostou mais de outra?", "Enquanto isso, me diz: você prefere foto e áudio ou vídeos?", "Para confirmar o seu agendamento, só preciso que você me mande também o seu nome completo, tá bom? E me diz também: você prefere foto e áudio ou vídeos?", "Enquanto isso, me conta: o que vocês são hoje? Namorados, casados?", "Só falta o seu nome completo, meu bem, para eu confirmar o seu agendamento.", "Eu entendo a tua frustração, meu bem, mas para hoje não tem mesmo.", "Meu bem, esse horário acabou de ser preenchido. ", "Tem certeza que deseja trocar o horário para mais tarde?", "Você prefere foto e áudio ou vídeos?"]
    for (const f of fonte) { const m = j([f]).mensagens[0]; ok("jeito: sem cara de robô: " + f, m !== f && !/(me conta|me diz|me diz também): |formatos|frustração|agendamento|preenchido|deseja/.test(m), m) }
    const pede = "Entendi, meu bem. Só faltou a forma de pagamento. Qual você prefere, link de pagamento ou Pix?"
    ok("jeito: frase do pagamento intacta", j([pede], { trato: true }).mensagens[0] === pede, "")
  }
  ok("jeito: chave intacta", j(["43655746000146"]).mensagens[0] === "43655746000146", "")
  ok("jeito: mesma frase", mesmaFrase("O mais cedo que eu tenho é hoje às 17h, meu bem.", "O mais cedo que eu tenho é hoje às 17h.") && mesmaFrase("Perfeito, meu bem! Já anotei.", "Tá bom! Já anotei.") && !mesmaFrase("Tenho às 14h.", "Tenho às 15h."), "")
}
{ // 28/12: insistir em hoje antes de escolher o formato nunca fica no vácuo nem repete a frase
  const L = ["29T15:30", "30T14:00"].map((x) => new Date(`2026-12-${x}:00-03:00`))
  const cz = { ...c, agora: new Date("2026-12-28T17:04:00-03:00"), livres: L, leituras: undefined }
  for (const passo of ["formato", "dados"] as const) {
    let e: Estado = { passo, leitura: "love", formato: passo === "dados" ? "Vídeo gravado" : undefined }
    const falas: string[] = []
    for (const f of ["tem agenda pra hoje?", "eu queria pra hoje mesmo", "nao tem mesmo pra hoje?", "mas eu queria pra hoje"]) { const r = responder(e, [{ texto: f, tipo: "texto" }], cz); e = r.estado; falas.push(r.mensagens[0] ?? "") }
    ok("insiste em hoje: " + passo, new Set(falas).size === 4 && falas[1].startsWith("Eu entendo a tua frustração") && falas[2].startsWith("Eu não consigo") && falas[3] === "", falas)
  }
}
{ // 28/12: pergunta de confirmação antes de pagar nunca fica sem resposta, e sem repetir o aguardo
  const dd = "Bruna Souza 10/05/1990\nnome dele: José Roberto 03/02/1988\nsomos casados"
  const v = (...f: string[]) => conversa([oi, "2", dd, "pix", "sim", ...f], false, c, true).ultimas
  for (const [f, r] of [
    ["o nome é Flávia mesmo?", "Flávia Suelen da Silva"], ["é essa chave mesmo?", "essa chave que eu te enviei"], ["essa chave é sua?", "Flávia Suelen da Silva"], ["essa chave é de quem?", "Flávia Suelen da Silva"], ["é cnpj né?", "CNPJ"],
    ["aparece outro nome aqui", "O nome certo é Flávia"], ["são 6 perguntas né?", "são 6 perguntas"], ["são 3 perguntas?", "São 6 perguntas, meu bem"], ["é em vídeo né?", "vídeos gravados"], ["é tarot e baralho cigano né?", "Tarot e baralho cigano"],
    ["é com a Suelen?", "Quem faz a sua leitura é a Suelen"], ["posso mandar o comprovante aqui?", "Pode sim"], ["depois de pagar já tá agendado?", "eu confirmo o seu horário"], ["meus dados tão certos?", "Anotei sim"], ["anotou o nome dele?", "José Roberto"],
    ["ninguém vai ficar sabendo né?", "Sigilo"], ["você me avisa quando começar?", "Aviso sim"], ["demora?", "no horário que a gente marcar"], ["é a além dos sentimentos né?", "Isso mesmo"], ["to nervosa", "Eu te entendo"], ["obrigada pela atenção", "Imagina"], ["ficou hoje às 11h30?", "Isso, meu bem!"],
  ]) ok("confirma: " + f, v(f).join("|").includes(r), v(f))
  ok("aguardo só uma vez", v("é essa chave mesmo?", "são 6 perguntas né?").length === 1, v("é essa chave mesmo?", "são 6 perguntas né?"))
  for (const f of ["vc é a Suelen?", "a chave não funcionou, é essa mesmo?", "ele vai voltar né?"]) ok("não confirma à toa: " + f, !/Isso( mesmo)?, meu bem|Sim, meu bem/.test(v(f).join()), v(f))
}

// Agradeceu, recusou ou só queria para hoje: agradece também e encerra, sem insistir
{
  const TCHAU = "Claro, meu bem, fico à disposição, tá? Qualquer coisa é só chamar 💜"
  const noite = new Date("2026-12-28T20:40:00-03:00")
  const semHoje: Contexto = { ...c, agora: noite, horaLocal: 20, livres: horariosLivres(exp, ocupados, 60, noite) }
  const s = (...f: string[]) => conversa([...ate, "pix", ...f], false, semHoje)
  const fim = (r: ReturnType<typeof s>) => r.ultimas.join("|") === TCHAU && Boolean(r.estado.pausou)
  for (const f of ["Queria hoje, mas obrigada", "eu queria pra hoje. Obrigada!", "não, eu queria hoje", "Ah não, queria pra hoje mesmo", "Ah queria hoje, então deixa", "queria agora, obrigada", "Obrigada", "muito obrigada", "não posso amanhã, obrigada", "não posso amanhã, mas obrigada", "gratidão", "eu não vou querer", "não vou querer, obrigada", "obrigada pela atenção", "não, obrigada"]) {
    const r = s(f); ok("agradece e encerra: " + f, fim(r), r.ultimas)
    for (const d of ["obrigada", "muito obrigada", "gratidão"]) ok("depois fica quieto: " + f + " / " + d, s(f, d).ultimas.length === 0, s(f, d).ultimas)
  }
  for (const f of ["queria hoje", "é que eu queria hoje mesmo"]) { const r = s("tem pra hoje?", f); ok("já disse que não tem e ela só queria hoje: " + f, fim(r), r.ultimas); ok("não repete a despedida: " + f, s("tem pra hoje?", f, "eu queria hoje").ultimas.length === 0) }
  for (const f of ["tem pra hoje?", "queria pra hoje", "não tem hoje?", "não posso amanhã, tem quinta? obrigada", "não posso de manhã, só à tarde, obrigada", "pode ser, obrigada", "tá bom, obrigada", "sim, obrigada", "pode ser sim, não tem problema, obrigada", "obrigada, pode ser às 16h", "tem mais tarde? obrigada", "não, prefiro mais tarde, obrigada"]) { const r = s(f); ok("não encerra: " + f, !r.estado.pausou && r.ultimas.length > 0, [r.ultimas, r.estado.motivo]) }
  const volta = s("queria hoje, obrigada", "pode ser amanhã então"); ok("mudou de ideia: continua", !volta.estado.pausou && volta.ultimas.length > 0, volta.ultimas)
  ok("com vaga hoje oferece", !conversa([...ate, "pix", "queria hoje, obrigada"]).estado.pausou)
  ok("cumprimento não encerra", !conversa([oi, "tudo bem, obrigada"], false, semHoje).estado.pausou)
  const inf = conversa([oi, "obrigada pela informação"], false, semHoje); ok("obrigada pela informação encerra", inf.ultimas.join() === TCHAU, inf.ultimas)
}

{ // 31/12: "faço o pix agora ou na hora?" recebia o horário de novo, ou ficava sem resposta
  const E = "É agora, meu bem, porque eu preciso do comprovante para reservar o seu horário, tá?"
  const etapas = { formato: [oi], dados: ate, horario: [...ate, "pix"], comprovante: [...ate, "pix", "pode ser"] }
  for (const [nome, p] of Object.entries(etapas)) {
    for (const f of ["ai faco o pix agora ou na hora ?", "é agora ou na hora do agendamento?", "pago agora ou no dia?", "o pagamento é na hora do agendamento?", "tenho que pagar agora", "posso pagar na hora?", "é pra pagar agora ou na hora da leitura", "na hora ou já faço o pix?"]) { const r = conversa([...p, f]); ok(`${nome}: quando paga: ${f}`, r.ultimas[0] === E && r.estado.passo !== "humano" && (nome === "comprovante" ? r.ultimas.length === 1 : r.ultimas.length === 2), [r.ultimas, r.estado.passo]) }
    const g = conversa([...p, "posso pagar agora?"]); ok(nome + ": posso pagar agora", g.ultimas[0].startsWith("Pode sim, meu bem!"), g.ultimas)
    for (const f of ["vou pagar agora", "faço o pix agora", "a leitura é agora ou na hora marcada?", "ele pagou na hora?", "quero agora", "paguei agora"]) { const r = conversa([...p, f]); ok(`${nome}: não é dúvida de quando paga: ${f}`, r.ultimas[0] !== E, r.ultimas) }
  }
  ok("é agora? depois da chave", conversa([...etapas.comprovante, "é agora?"]).ultimas.join() === E)
  ok("pix agora ou na hora já segue no pix", conversa([...ate, "faço o pix agora ou na hora?"]).estado.passo === "horario" && conversa([...ate, "faço o pix agora ou na hora?", "pode ser"]).ultimas.includes("<CHAVE>"))
}

{ // 31/12: toda pergunta personalizada fica anotada, em qualquer etapa
  const q = (x: string) => perguntasDaLeitura(x)
  for (const f of ["Será que ele volta?", "quero saber se ele me ama", "ele tá com outra?", "o que ele sente por mim", "A gente vai casar?", "quando ele vai me procurar?", "Bom dia, ele pensa em mim?", "será que vou casar?"]) ok("é pergunta: " + f, q(f).length === 1, q(f))
  for (const f of ["quanto custa?", "ela é por vídeo?", "e o nome dele precisa?", "ele vai ficar sabendo?", "tem horário hoje?", "somos casados", "ele sumiu faz 2 meses", "é agora ou na hora?", "quando ela fica pronta?", "Carlos 03/02/1988", "ela demora?", "faço o pix pra ele?", "quem é flávia?"]) ok("não é pergunta da leitura: " + f, q(f).length === 0, q(f))
  ok("lista numerada", q("1- ele me ama\n2- ele tem outra pessoa\n3) a gente volta").join("|") === "ele me ama|ele tem outra pessoa|a gente volta", q("1- ele me ama\n2- ele tem outra pessoa\n3) a gente volta"))
  ok("duas na mesma linha", q("ele me ama? ele vai voltar?").length === 2)
  for (const [nome, p] of Object.entries({ formato: [oi], dados: [oi, "1"], horario: [...ate, "pix"], comprovante: [...ate, "pix", "pode ser"] })) {
    const e = conversa([...p, "será que ele volta pra mim?", "será que ele volta pra mim?"]).estado
    ok("anota em " + nome, e.perguntasDela?.join("|") === "será que ele volta pra mim?" && !e.duvidas, [e.perguntasDela, e.duvidas])
  }
  ok("chega até o agendamento", conversa([...ate, "ele tem outra?", "pix", "pode ser", img]).estado.perguntasDela?.join() === "ele tem outra?")
}

{ // 31/12: nada de falar a mesma coisa com outras palavras
  const roda = (falas: (string | Entrada)[], ctx = c) => {
    let e: Estado = { passo: "inicio" }, ultimas: string[] = []
    const ditas: string[] = []
    for (const f of falas) { const r = semRepetir(jeitoDela(responder(e, [typeof f === "string" ? { texto: f, tipo: "texto" } : f], ctx), e), ditas, "<CHAVE>"); e = r.estado; ultimas = r.mensagens; ditas.push(...r.mensagens.flatMap(separar)) }
    return { ditas, ultimas, estado: e }
  }
  const pedidos = (d: string[]) => d.filter((m) => /(me manda|precisando|vou precisar d|só falta).*(seu nome completo|seu sobrenome|sua data de nascimento|seus dados)/i.test(m)).length
  const um = roda([oi, "1", "pix", "queria pra agora"])
  ok("não oferece de novo o mesmo horário", um.ultimas.join() === "É o mais cedo que eu consigo, meu bem.", um.ultimas)
  const chave = roda([oi, "1", "pix", "pode ser"])
  ok("com a chave não pede os dados de novo", chave.ultimas.at(-1) === "<CHAVE>" && pedidos(chave.ditas) === 1, chave.ultimas)
  const pagou = roda([oi, "1", "pix", "pode ser", img])
  ok("depois do comprovante pede o que falta, uma vez", pagou.estado.passo === "comprovante" && pagou.ultimas.join().includes("nome completo"), pagou.ultimas)
  const fechou = roda([oi, "1", "pix", "pode ser", img, "Bruna Souza 10/05/1990"]); ok("e fecha com os dados", fechou.estado.passo === "fim", [fechou.ultimas, fechou.estado.passo])
  ok("quem já mandou os dados não ouve de novo", pedidos(roda([oi, "1", "Bruna Souza 10/05/1990", "pix", "pode ser", img]).ditas) === 1)
  const duvida = roda([oi, "é confiável?"]); ok("dúvida não traz a pergunta de volta", duvida.ultimas.length === 1 && !duvida.ultimas[0].includes("vídeo"), duvida.ultimas)
  ok("outro horário continua saindo", roda([oi, "1", "pix", "só na quarta"]).ultimas.join().includes("quarta"))
  ok("a chave nunca some", roda([oi, "1", "Bruna Souza 10/05/1990", "pix", "sim"]).ditas.includes("<CHAVE>"))
  // Ela assumiu: o bot lê calado
  let e: Estado = { ...roda([oi, "1", "pix", "pode ser"]).estado, passo: "humano", motivo: "a Suhelen assumiu" }
  for (const f of ["Bruna Souza 10/05/1990", "será que ele volta?"]) e = soEscutar(e, { texto: f, tipo: "texto" })
  ok("lê os dados calado", e.passo === "humano" && Boolean(e.nomeCompleto && e.temData) && e.perguntasDela?.length === 1, e)
  const volta = responder({ ...e, passo: "comprovante" }, [img], c); ok("voltou e não pede de novo", volta.estado.passo === "fim", volta.mensagens)
  const soEla: Estado = { ...chave.estado, soComprovante: true }
  const r1 = responder(soEla, [img], c); ok("ela na conversa: comprovante sem dados fica quieto", !r1.mensagens.length && r1.estado.recebeu === true, r1.mensagens)
  ok("e agenda quando os dados chegam", responder(r1.estado, [{ texto: "Bruna Souza 10/05/1990, ele Carlos", tipo: "texto" }], c).estado.passo === "fim")
}

{ // 31/12: folder ou as próprias. Só as próprias são anotadas
  const base: Estado = { passo: "comprovante", leitura: "love", nome: "ana souza", nomeCompleto: true, temData: true, nomeDele: "Beto", formato: "Foto e áudio", horario: c.livres[0].toISOString() }
  const fim = "Assim que eu iniciar o seu atendimento, eu te aviso por aqui 😘"
  const falar = (falas: string[], de = concluir(base, c).estado) => {
    let e = de, ult: string[] = []
    for (const f of falas) { const r = f === "<tempo>" ? lembrete(e) : jeitoDela(responder(e, [f === "<audio>" ? { texto: "", tipo: "audio" } : { texto: f, tipo: "texto" }], c), e); e = r.estado; ult = r.mensagens }
    return { e, ult }
  }
  ok("folder: pergunta no fim", concluir(base, c).mensagens[1].endsWith("mandar as suas?") && concluir(base, c).lembrarEmMin === 20, "")
  for (const x of [{ perguntasDela: ["ele me ama?"] }, { soComprovante: true }, { agendado: "x" }]) { const r = concluir({ ...base, ...x }, c); ok("folder: não pergunta", r.mensagens[1] === fim && !r.estado.escolhe && !r.lembrarEmMin, r.mensagens) }
  for (const f of ["do folder mesmo", "pode ser as do folder?", "as suas mesmo", "não tenho, pode ser essas", "não quero mandar, pode ser as do folder", "tanto faz", "você que sabe", "as 3 do anúncio", "ok", "obrigada", "sim", "pode ser"]) { const { e, ult } = falar([f]); ok("folder: fecha e não anota: " + f, ult.at(-1) === fim && !e.escolhe && !e.perguntasDela?.length, [ult, e.perguntasDela]) }
  for (const f of ["as minhas", "quero mandar as minhas", "prefiro mandar", "a segunda opção", "prefiro as minhas, não as do folder", "posso mandar as minhas?", "eu mesma mando", "quero as minhas mesmo", "posso mudar as perguntas?"]) { const { e, ult } = falar([f]); ok("próprias: " + f, ult.join() === "Pode mandar, meu bem! São 3 perguntas, tá?" && e.escolhe === "dela", ult) }
  const p = falar(["as minhas", "ja mando", "1. Ele ainda me ama?\n2. Vou conseguir um emprego novo?\n3. Ele tem outra?"])
  ok("próprias: anota as 3", p.e.perguntasDela?.length === 3 && p.ult.at(-1) === fim && p.e.escolhe === "anotou", [p.ult, p.e.perguntasDela])
  ok("próprias: espera calado", ["ja mando", "calma to pensando", "ok"].every((f) => !falar(["as minhas", f]).ult.length), "")
  for (const f of ["Ele vai voltar pra mim?", "quero saber sobre meu trabalho também", "Será que vou conseguir comprar minha casa?"]) { const r = falar([f]); ok("próprias: já mandou direto: " + f, r.e.perguntasDela?.length === 1 && r.ult.at(-1) === fim, [r.ult, r.e.perguntasDela]) }
  for (const f of ["que horas mesmo?", "posso mudar o horário?", "vai demorar muito?", "vou receber hoje?"]) { const r = falar([f]); ok("folder: outro assunto é da Suelen: " + f, !r.ult.length && !r.e.perguntasDela?.length, [r.ult, r.e.perguntasDela]) }
  ok("folder: mostra a lista", falar(["quais são as perguntas do folder?"]).ult.length === 2 && falar(["que folder?", "essas mesmo"]).ult.at(-1) === fim, "")
  ok("folder: não respondeu, fecha uma vez", falar(["<tempo>"]).ult.join() === fim && !falar(["<tempo>", "<tempo>"]).ult.length && !falar(["<tempo>", "obrigada"]).ult.length && falar(["<tempo>", "as do folder"]).ult.join() === "Perfeito, meu bem! 😘", falar(["<tempo>", "as do folder"]).ult)
  ok("folder: robô e áudio", falar(["vc é um robô?"]).e.passo === "humano" && falar(["<audio>"]).ult.length === 1 && !falar(["<audio>", "<audio>"]).ult.length, "")
  ok("folder: depois de anotar fica quieto", !falar(["as minhas", "Ele me ama?", "E ele volta?"]).ult.length && perguntasEscolhidas("Vou passar no concurso?", p.e).length === 1, "")
}

{ // 02/01: nome e dia sem o ano são dados; "tá tudo aqui" não trava; com os dados na mão pede o comprovante
  const D = "Bruna Souza Reis 10/05/1990\nMarcela rosa de Castro Lima 20 de maio\n\nSomos colegas de trabalho"
  const fala = (falas: string[]) => { let e: Estado = { passo: "inicio" }, ult: string[] = []; for (const f of falas) { const r = jeitoDela(responder(e, [f === "<img>" ? img : { texto: f, tipo: "texto" }], c), e); e = r.estado; ult = r.mensagens } return { e, ult } }
  const a = fala([oi, "1", D, "pix", "pode ser"])
  ok("sem ano: lê as duas pessoas", a.e.nomeDele === "Marcela Rosa de Castro Lima" && a.e.diaDele === "20 de maio" && a.e.nascimento === "1990-05-10", a.e)
  ok("sem ano: depois da chave pede o comprovante", /comprovante/.test(a.ult.at(-1) ?? "") && a.ult.includes("<CHAVE>") && !/nome|foto/.test(a.ult.join()), a.ult)
  ok("sem ano: agenda com o comprovante", fala([oi, "1", D, "pix", "pode ser", "<img>"]).e.passo === "fim")
  ok("sem ano: fica fora do motivo", !/maio/.test(separarMotivo(a.e).motivo ?? ""), separarMotivo(a.e))
  for (const x of ["Carlos Lima 20/05", "ele Carlos Lima 20 de maio", "Carlos Lima, 20/5"]) { const r = fala([oi, "1", "Ana Souza 10/05/1990\n" + x + "\nnamorados", "pix", "sim"]); ok("sem ano: " + x, r.e.nomeDele === "Carlos Lima" && Boolean(r.e.diaDele), r.e) }
  const h = fala([oi, "1", "Ana Souza 10/05/1990\nterminamos dia 20 de maio\nele sumiu 20/04", "pix", "sim"]); ok("sem ano: história não vira nome", !h.e.nomeDele && !h.e.diaDele, h.e)
  for (const x of ["Tá tudo aqui", "já mandei", "ja te passei os dados", "está ali em cima"]) { const r = fala([oi, "1", "Ana Souza 10/05/1990, somos ex", "pix", "sim", x]); ok("já mandou: " + x, /comprovante/.test(r.ult.join()) && !/nome/.test(r.ult.join()), r.ult) }
  const s = fala([oi, "1", "pix", "sim", "já mandei os dados", "<img>"]); ok("já mandou e o bot não leu: é com ela", s.e.passo === "humano" && s.e.recebeu === true && !s.ult.length, s)
}

console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo")
console.log("SITUACOES: " + total)
process.exit(falhas ? 1 : 0)
