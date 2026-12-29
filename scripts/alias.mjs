// Deixa os scripts usarem o código da agenda ("@/lib/...") direto pelo node.
import { register } from "node:module"
import { pathToFileURL } from "node:url"
const src = new URL("../src/", import.meta.url).href
register("data:text/javascript," + encodeURIComponent(
  `export const resolve = (s, c, n) => n(s === "next/server" ? "next/server.js" : s.startsWith("@/") ? ${JSON.stringify(src)} + s.slice(2) + ".ts" : s, c)`), pathToFileURL("./"))
