import type { MetadataRoute } from "next"

// Permite instalar o sistema no celular como app ("Adicionar à tela inicial")
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mística Agenda",
    short_name: "Mística",
    description: "Agenda, clientes e financeiro para tarólogas",
    start_url: "/dashboard/agenda",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0a0f",
    theme_color: "#7c3aed",
    lang: "pt-BR",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
