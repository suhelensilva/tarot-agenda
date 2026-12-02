// Guarda segredos (ex.: token da Meta) criptografados no banco com AES-256-GCM.
// A chave sai do segredo do servidor (NEXTAUTH_SECRET): quem lê o banco sozinho não vê o token.
// Se o segredo do servidor mudar, o token salvo deixa de abrir e é só colar de novo.

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto"

function key(purpose: string) {
  const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET
  if (!secret) throw new Error("Falta o segredo do servidor (NEXTAUTH_SECRET).")
  return createHash("sha256").update(`${secret}:${purpose}`).digest()
}

/** Texto → "v1:iv:tag:conteúdo" (base64). */
export function seal(text: string, purpose = "meta-ads") {
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key(purpose), iv)
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()])
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":")
}

/** Abre o que seal() fechou. Erro se foi mexido ou se a chave mudou. */
export function unseal(sealed: string, purpose = "meta-ads") {
  const [version, iv, tag, data] = sealed.split(":")
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Segredo salvo em formato desconhecido.")
  const decipher = createDecipheriv("aes-256-gcm", key(purpose), Buffer.from(iv, "base64"))
  decipher.setAuthTag(Buffer.from(tag, "base64"))
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8")
}
