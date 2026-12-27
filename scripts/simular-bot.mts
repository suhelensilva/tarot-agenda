// @ts-nocheck
// Simula conversas do bot sem WhatsApp nem banco: node --experimental-strip-types scripts/simular-bot.mts
import { responder, lembrete, horariosLivres, type Estado, type Entrada, type Contexto } from "../src/lib/bot-fluxo.ts"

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

let falhas = 0
const ok = (nome: string, v: boolean, extra: unknown = "") => { if (!v) { falhas++; console.log("FALHOU:", nome, extra) } }

function conversa(falas: (string | Entrada | Entrada[])[], ver = false, ctx = c) {
  let estado: Estado = { passo: "inicio" }
  const tudo: string[] = []
  let ultimas: string[] = []
  for (const f of falas) {
    const ent = typeof f === "string" ? [{ texto: f, tipo: "texto" as const }] : Array.isArray(f) ? f : [f]
    const r = f === "<3min>" ? lembrete(estado) : responder(estado, ent, ctx)
    estado = r.estado; ultimas = r.mensagens; tudo.push(...r.mensagens)
    if (ver) { console.log("\nCLIENTE:", ent.map((e) => e.texto || `[${e.tipo}]`).join(" / ")); r.mensagens.forEach((m) => console.log("   BOT:", m)); if (r.estado.motivo) console.log("   >>", r.estado.passo, r.estado.motivo) }
  }
  return { estado, tudo, ultimas }
}
const img: Entrada = { texto: "", tipo: "imagem" }
const oi = "Oi, posso saber mais informações sobre isso?"

// Conversa inteira, impressa para ler
conversa([oi, "foto e áudio", "Bruna Souza 10/05/1990", "ele é Carlos, 03/02/1988. somos namorados", "<3min>", "pix", "não posso, tem de tarde?", "pode ser", img], true)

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
const ate = [oi, "1", "Bruna 10/05/1990"]
ok("pula ocupado", conversa([...ate, "pix"]).ultimas[0].includes("hoje às 11h30"), conversa([...ate, "pix"]).ultimas)
ok("não aceita sozinho", conversa([...ate, "pix"]).estado.passo === "horario")
ok("link chama ela", conversa([...ate, "prefiro o link"]).estado.motivo === "quer link de pagamento")
for (const f of ["Pix pfv", "pix por favor", "pode ser pix", "pode ser", "pode ser pode ser", "Pode ser o número 1", "1", "sim", "no pix", "vou de pix"]) ok("é pix: " + f, conversa([...ate, f]).estado.passo === "horario", conversa([...ate, f]).estado)
for (const f of ["2", "o segundo", "pode ser o 2", "link pfv", "pode ser o link"]) ok("é link: " + f, conversa([...ate, f]).estado.motivo === "quer link de pagamento", conversa([...ate, f]).estado)
ok("dados e pode ser juntos", conversa([oi, "1", [{ texto: "Bruna 10/05/1990", tipo: "texto" }, { texto: "pode ser", tipo: "texto" }]]).estado.passo === "horario")
ok("relato com número não é pagamento", conversa([oi, "1", "ficamos juntos 2 anos, pode ser que ele volte"]).estado.passo === "dados")
ok("exemplo real", conversa([oi, "Boa noite, bem e vc? 1 foto e áudio"]).estado.formato === "Foto e áudio")
ok("pode ser no formato pergunta", conversa([oi, "pode ser"]).ultimas[0] === "Foto e áudio ou vídeos, meu bem?")
ok("3 mensagens nos dados", conversa([oi, "1"]).ultimas.length === 3)
ok("pix ganha do link", conversa([...ate, "link não, pix"]).estado.passo === "horario")
ok("sem link/pix espera", conversa(ate).ultimas.length === 0)
ok("lembra uma vez", conversa([...ate, "<3min>", "<3min>"]).ultimas.length === 0)
ok("aceita", conversa([...ate, "pix", "pode ser"]).ultimas[1] === "<CHAVE>")
ok("pede 15h", conversa([...ate, "pix", "pode ser às 15h?"]).ultimas[0].includes("hoje às 15h"), conversa([...ate, "pix", "pode ser às 15h?"]).ultimas)
ok("às 3 da tarde", conversa([...ate, "pix", "as 3 da tarde"]).ultimas[0].includes("às 15h"))
ok("amanhã de manhã", conversa([...ate, "pix", "amanhã de manhã"]).ultimas[0].includes("amanhã, terça-feira, às 10h30"), conversa([...ate, "pix", "amanhã de manhã"]).ultimas)
ok("hoje não", conversa([...ate, "pix", "hoje não posso"]).ultimas[0].includes("amanhã"))
ok("quarta", conversa([...ate, "pix", "só na quarta"]).ultimas[0].includes("quarta-feira"))
ok("20h não existe", conversa([...ate, "pix", "tem às 20h?"]).ultimas[0].startsWith("Nesse eu não tenho"), conversa([...ate, "pix", "tem às 20h?"]).ultimas)
ok("sexta 1/1 trancada", !conversa([...ate, "pix", "sexta"]).ultimas[0].includes("01/01"), conversa([...ate, "pix", "sexta"]).ultimas)
for (const f of ["Pode sim, não tem nada antes?", "tem mais cedo?", "não tem antes?"]) { const r = conversa([...ate, "pix", f]); ok("antes: " + f, r.ultimas[0].startsWith("Esse é o primeiro") && r.ultimas[0].includes("hoje às 11h30"), r.ultimas) }
ok("antes e aceita", conversa([...ate, "pix", "não tem nada antes?", "pode ser"]).ultimas[1] === "<CHAVE>")
ok("antes, havendo", conversa([...ate, "pix", "amanhã de tarde", "tem mais cedo?"]).ultimas[0].includes("Tenho horário"), conversa([...ate, "pix", "amanhã de tarde", "tem mais cedo?"]).ultimas)
ok("depois das 16h", conversa([...ate, "pix", "só depois das 16h"]).ultimas[0].includes("hoje às 16h"), conversa([...ate, "pix", "só depois das 16h"]).ultimas)
ok("amanhã antes das 15h", conversa([...ate, "pix", "amanhã antes das 15h"]).ultimas[0].includes("amanhã, terça-feira, às 10h30"), conversa([...ate, "pix", "amanhã antes das 15h"]).ultimas)
{ // a conversa do print de 27/12: domingo 10h26, primeiro livre é segunda 10h30
  const ag = new Date("2026-12-27T10:26:00-03:00")
  const hojeCheio = [{ startTime: new Date("2026-12-27T14:00:00-03:00"), endTime: new Date("2026-12-27T18:30:00-03:00") }]
  const cx = { ...c, agora: ag, horaLocal: 10, livres: horariosLivres(exp, hojeCheio, 60, ag) }
  const b = [oi, "2", "Bruna 10/05/1990", "pix"]
  const u = (...f: string[]) => conversa([...b, ...f], false, cx).ultimas.join(" | ")
  ok("print: oferece", u().includes("amanhã, segunda-feira, às 10h30"), u())
  ok("print: antes", u("Pode sim, não tem nada antes?").startsWith("Esse é o primeiro"), u("Pode sim, não tem nada antes?"))
  ok("print: 11 e volta 10h30", /Fica amanhã, segunda-feira, às 10h30.*<CHAVE>/.test(u("não", "quero as 10h30")), u("não", "quero as 10h30"))
  ok("print: amanhãs as 11h", /Fica amanhã, segunda-feira, às 11h\..*<CHAVE>/.test(u("não", "só terça", "amanhãs as 11h então")), u("não", "só terça", "amanhãs as 11h então"))
  ok("não posso às 10h30", u("não posso às 10h30").includes("amanhã, segunda-feira, às 11h."), u("não posso às 10h30"))
  ok("não, quero 15h", u("não, quero às 15h").includes("Fica amanhã, segunda-feira, às 15h"), u("não, quero às 15h"))
  ok("terça e depois às 16h fica na terça", u("terça", "às 16h").includes("Fica terça-feira, dia 29/12, às 16h"), u("terça", "às 16h"))
  ok("tem às 20h no dia", u("tem amanhã às 20h?").includes("Nesse eu não tenho, meu bem. Tenho horário amanhã, segunda-feira, às 18h30"), u("tem amanhã às 20h?"))
  for (const f of ["queria para antes", "queria pra antes", "não tem antes?", "tem mais cedo?"]) ok("antes: " + f, u(f).startsWith("Esse é o primeiro"), u(f))
  for (const f of ["queria para agora", "queria pra agora", "tem agora?", "é urgente", "não tem agora?", "queria para hoje", "queria pra hoje", "não tem para hoje?", "você não tem para hoje?", "vc não tem pra hoje", "tem hoje?", "hoje não tem?", "queria para hoje de tarde", "preciso o quanto antes"]) ok("hoje cheio: " + f, u(f) === "Hoje eu não tenho mais horário, meu bem. O primeiro que eu tenho é amanhã, segunda-feira, às 10h30. Pode ser?", u(f))
  ok("hoje cheio e aceita", u("não tem para hoje?", "pode ser então").includes("<CHAVE>"), u("não tem para hoje?", "pode ser então"))
  const cy = { ...cx, livres: horariosLivres(exp, [], 60, ag) } // domingo com a tarde livre
  const v = (...f: string[]) => conversa([...b, ...f], false, cy).ultimas.join(" | ")
  for (const f of ["queria para agora", "tem agora?", "é urgente"]) ok("hoje livre: " + f, v(f) === "O mais cedo que eu tenho é hoje às 14h, meu bem. Pode ser?", v(f))
  for (const f of ["queria para hoje", "não tem para hoje?", "tem hoje?"]) ok("volta para hoje: " + f, v("só amanhã", f).includes("hoje às 14h"), v("só amanhã", f))
  ok("agora não posso", !v("agora não posso").includes("mais cedo que eu tenho"), v("agora não posso"))
  ok("hoje não posso", v("hoje não posso").includes("amanhã"), v("hoje não posso"))
  ok("tem para hoje no começo", conversa([oi, "tem para hoje?"], false, cy).ultimas.join("|") === "O mais cedo que eu tenho é hoje às 14h, meu bem.|Você prefere foto e áudio ou vídeos?")
  ok("queria pra hoje nos dados", conversa([oi, "1", "queria para hoje"], false, cx).ultimas[0].startsWith("Hoje eu não tenho mais"))
  for (const f of ["ele tem outra agora", "hoje ele me bloqueou", "quero saber o que ele sente agora", "a gente conversou hoje"]) ok("relato: " + f, conversa([oi, "1", f], false, cx).ultimas.length === 0, conversa([oi, "1", f], false, cx).ultimas)
  ok("desiste depois de muita volta", conversa([...b, "não", "não", "não", "não", "não", "não", "não"], false, cx).estado.passo === "humano")
}
ok("cobra os dados", conversa([oi, "1", "pix", "sim"]).ultimas.length === 3)
ok("horário sumiu", conversa([...ate, "pix"]).estado.passo === "horario" && responder(conversa([...ate, "pix"]).estado, [{ texto: "sim", tipo: "texto" }], { ...c, livres: livres.slice(1) }).mensagens[0].includes("preenchido"))
ok("comprovante", conversa([...ate, "pix", "sim", img]).estado.passo === "fim")
ok("frase final", conversa([...ate, "pix", "sim", img]).ultimas.join() === "Agendamento confirmado! Assim que eu iniciar o seu atendimento, eu te aviso, tá bom?")
for (const f of ["obrigada", "que horas vai ser?", "você é robô?", "pix", img]) ok("quieto depois do fim", conversa([...ate, "pix", "sim", img, f]).ultimas.length === 0)
ok("nunca confirma pagamento", !conversa([...ate, "pix", "sim", img]).ultimas.join().includes("pagamento confirmado"))
ok("paguei sem foto", conversa([...ate, "pix", "sim", "paguei"]).ultimas[0].includes("comprovante"))
ok("nasci às 3h não vira horário", conversa([oi, "1", "pix", "Bruna, nasci 10/05/1990 às 3h"]).estado.passo === "horario")

// Travas
for (const f of ["você é um robô?", "isso é IA?", "to falando com uma pessoa real?"]) { const r = conversa([oi, f]); ok("robô: " + f, r.estado.passo === "humano" && r.ultimas.length === 0) }
ok("ia de 'eu ia'", conversa([oi, "1", "eu ia casar com ele"]).estado.passo === "dados", conversa([oi, "1", "eu ia casar com ele"]).estado)
ok("risco", conversa([oi, "não quero mais viver"]).ultimas[0].includes("188"))
ok("luto", conversa([oi, "1", "ele faleceu"]).estado.passo === "humano")
ok("desiste", conversa([oi, "vou pensar"]).estado.motivo === "não quis agora")
ok("ela não quer mais ele", conversa([oi, "1", "ele disse que não quer mais"]).estado.passo === "dados")
ok("depois de parar fica quieto", conversa([oi, "vou pensar", "oi"]).ultimas.length === 0)
ok("nunca oferece fora do expediente", livres.every((d) => { const b = new Date(d.getTime() - 3 * 3600_000); const m = b.getUTCHours() * 60 + b.getUTCMinutes(); return b.getUTCDay() === 0 ? m >= 840 && m + 60 <= 1110 : (m >= 630 && m + 60 <= 750) || (m >= 840 && m + 60 <= 1170) }))

console.log(falhas ? `\n${falhas} falha(s)` : "\nTudo certo")
process.exit(falhas ? 1 : 0)
