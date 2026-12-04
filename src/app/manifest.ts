import type { MetadataRoute } from "next";

// App instalável no celular ("Adicionar à tela inicial" / "Instalar app"):
// abre direto no painel, em tela cheia, com o nome e o símbolo da marca.
// Ícones gerados por scripts/marca/gerar-imagens.mjs.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sobra Vida",
    short_name: "Sobra Vida",
    description: "Finanças em ordem. Sobra mais vida.",
    lang: "pt-BR",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    background_color: "#f6f5f2",
    theme_color: "#16213a",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icone-mascara-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
