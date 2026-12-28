// node --experimental-strip-types scripts/testar-proximo-horario.mts
// @ts-expect-error o Node precisa do .ts no caminho
import { turnosDoDia, sugestaoNoDia, type Ocupado } from "../src/lib/proximo-horario.ts"
const m = (t: string) => { const [h, x] = t.split(":").map(Number); return h * 60 + x }
const f = (n: number | null) => n === null ? "nenhum" : `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`
const t = turnosDoDia({ startTime: "10:00", endTime: "20:30", lunchStart: "12:30", lunchEnd: "14:00" })
const o = (...x: [string, string][]): Ocupado[] => x.map(([a, b]) => ({ ini: m(a), fim: m(b) }))
let falhas = 0
const ver = (nome: string, veio: number | null, certo: string) => { if (f(veio) !== certo) { falhas++; console.log("FALHOU", nome, f(veio), "esperado", certo) } }
ver("dia vazio", sugestaoNoDia(t, [], null, 0, 60), "10:00")
ver("cabe antes do almoço", sugestaoNoDia(t, o(["9:30", "11:01"]), m("11:01"), 0, 60), "11:01")
ver("encosta no almoço", sugestaoNoDia(t, [], m("11:30"), 0, 60), "11:30")
ver("invadiria o almoço", sugestaoNoDia(t, o(["9:30", "12:01"]), m("12:01"), 0, 30), "14:00")
ver("invadiria por 1 min", sugestaoNoDia(t, [], m("11:31"), 0, 60), "14:00")
ver("no meio do almoço", sugestaoNoDia(t, [], null, m("13:10"), 30), "14:00")
ver("já passou, tarde", sugestaoNoDia(t, [], null, m("15:20"), 30), "15:20")
ver("fim do dia sem espaço", sugestaoNoDia(t, o(["10:00", "20:10"]), m("20:10"), 0, 30), "nenhum")
ver("fim do dia, espaço antes", sugestaoNoDia(t, o(["10:00", "11:01"], ["14:00", "20:10"]), m("20:10"), 0, 60), "11:01")
ver("esse espaço já passou", sugestaoNoDia(t, o(["10:00", "11:01"], ["14:00", "20:10"]), m("20:10"), m("13:00"), 60), "nenhum")
ver("manhã trancada", sugestaoNoDia(t, o(["10:00", "14:00"]), null, 0, 30), "14:00")
ver("dia trancado", sugestaoNoDia(t, o(["0:00", "24:00"]), null, 0, 30), "nenhum")
ver("não atende no dia", sugestaoNoDia(turnosDoDia(null), [], null, 0, 30), "nenhum")
ver("sem almoço", sugestaoNoDia(turnosDoDia({ startTime: "10:00", endTime: "18:30" }), [], m("12:20"), 0, 60), "12:20")
console.log(falhas ? `${falhas} falha(s)` : "Tudo certo")
