/**
 * Cliente para a Evolution API (WhatsApp)
 * Docs: https://doc.evolution-api.com
 */

const BASE_URL  = process.env.EVOLUTION_API_URL?.replace(/\/$/, "") ?? ""
const GLOBAL_KEY = process.env.EVOLUTION_API_KEY ?? ""

function headers() {
  return {
    "Content-Type": "application/json",
    "apikey": GLOBAL_KEY,
  }
}

export function isConfigured() {
  return Boolean(BASE_URL && GLOBAL_KEY)
}

/** Cria uma instância nova (uma por usuária) */
export async function createInstance(instanceName: string) {
  const res = await fetch(`${BASE_URL}/instance/create`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      instanceName,
      integration: "WHATSAPP-BAILEYS",
      qrcode: true,
    }),
  })
  if (!res.ok) throw new Error(`Evolution createInstance: ${res.status} ${await res.text()}`)
  return res.json()
}

/** Busca o QR code de uma instância */
export async function getQrCode(instanceName: string) {
  const res = await fetch(`${BASE_URL}/instance/connect/${instanceName}`, {
    headers: headers(),
  })
  if (!res.ok) throw new Error(`Evolution getQrCode: ${res.status} ${await res.text()}`)
  return res.json() as Promise<{ code?: string; base64?: string; count?: number }>
}

/** Estado da conexão */
export async function getConnectionState(instanceName: string) {
  const res = await fetch(`${BASE_URL}/instance/connectionState/${instanceName}`, {
    headers: headers(),
  })
  if (!res.ok) throw new Error(`Evolution connectionState: ${res.status} ${await res.text()}`)
  const data = await res.json() as { instance?: { state?: string; profileName?: string; profilePicUrl?: string } }
  return data.instance ?? {}
}

/** Busca info da instância (número conectado) */
export async function getInstanceInfo(instanceName: string) {
  const res = await fetch(`${BASE_URL}/instance/fetchInstances?instanceName=${instanceName}`, {
    headers: headers(),
  })
  if (!res.ok) return null
  const data = await res.json() as Array<{ instance?: { instanceName?: string; status?: string; owner?: string } }>
  return Array.isArray(data) ? data[0] : null
}

/** Apaga/desconecta uma instância */
export async function deleteInstance(instanceName: string) {
  const res = await fetch(`${BASE_URL}/instance/delete/${instanceName}`, {
    method: "DELETE",
    headers: headers(),
  })
  return res.ok
}

/** Envia mensagem de texto. delayMs = tempo mostrando "digitando…" antes de enviar. */
export async function sendText(instanceName: string, phone: string, text: string, delayMs?: number) {
  // Garante formato internacional sem +
  const number = phone.replace(/\D/g, "")
  const res = await fetch(`${BASE_URL}/message/sendText/${instanceName}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      number,
      text,
      ...(delayMs ? { delay: delayMs } : {}),
    }),
  })
  if (!res.ok) throw new Error(`Evolution sendText: ${res.status} ${await res.text()}`)
  return res.json()
}

/** Mostra "digitando…" sem mandar nada. Se falhar, não atrapalha o envio. */
export async function sendTyping(instanceName: string, phone: string, ms: number) {
  await fetch(`${BASE_URL}/chat/sendPresence/${instanceName}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ number: phone.replace(/\D/g, ""), presence: "composing", delay: ms }),
  }).catch(() => null)
}

/** Envia imagem (por URL pública) com legenda, mostrando "digitando…" antes. */
export async function sendImage(instanceName: string, phone: string, mediaUrl: string, caption: string, delayMs?: number) {
  // Grupo vem como "1203...@g.us" e vai inteiro; número de pessoa vai só com dígitos
  const number = phone.includes("@g.us") ? phone : phone.replace(/\D/g, "")
  const res = await fetch(`${BASE_URL}/message/sendMedia/${instanceName}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      number,
      mediatype: "image",
      media: mediaUrl,
      caption,
      ...(delayMs ? { delay: delayMs } : {}),
    }),
  })
  if (!res.ok) throw new Error(`Evolution sendMedia: ${res.status} ${await res.text()}`)
  return res.json()
}

/** Grupos em que o WhatsApp conectado está (para escolher onde mandar a imagem do dia). */
export async function fetchGroups(instanceName: string) {
  const res = await fetch(`${BASE_URL}/group/fetchAllGroups/${instanceName}?getParticipants=false`, {
    headers: headers(),
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`Evolution fetchAllGroups: ${res.status} ${await res.text()}`)
  const data = await res.json() as Array<{ id?: string; subject?: string; size?: number }>
  return (Array.isArray(data) ? data : [])
    .filter((g) => g.id?.endsWith("@g.us"))
    .map((g) => ({ id: g.id as string, name: g.subject || "(sem nome)", size: g.size ?? null }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
}
