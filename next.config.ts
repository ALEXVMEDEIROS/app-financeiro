import type { NextConfig } from "next";

// Cabeçalhos de segurança em todas as respostas (sessão F5-21). O HTTPS
// obrigatório (Strict-Transport-Security) já vem da Vercel.
const CABECALHOS_SEGURANCA = [
  // O navegador não tenta adivinhar o tipo dos arquivos.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Outros sites recebem só o domínio de origem, nunca o caminho (que pode ter filtros).
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Nenhum site pode exibir o Sobra Vida dentro de um quadro (evita cliques enganados).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  // O app não usa câmera, microfone, localização nem pagamentos do navegador.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:caminho*", headers: CABECALHOS_SEGURANCA }];
  },
  cacheComponents: true,
  // A importação de lançamentos envia um CSV de até 2 MB (src/lib/importacao.ts).
  experimental: {
    serverActions: { bodySizeLimit: "3mb" },
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
