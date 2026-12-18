import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { ENDERECO_DO_SITE } from "@/lib/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(ENDERECO_DO_SITE),
  title: "Sobra Vida",
  description: "Finanças em ordem, sobra mais vida. Controle financeiro para profissionais liberais e autônomos, com o que é seu e o que é da sua empresa.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Sobra Vida",
    images: [{ url: "/previa.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Sobra Vida: finanças em ordem, sobra mais vida" }],
  },
  twitter: { card: "summary_large_image" },
  // Instalado no iPhone ("Adicionar à Tela de Início"): abre em tela cheia com o nome curto.
  appleWebApp: { capable: true, title: "Sobra Vida", statusBarStyle: "default" },
};

// Cor da barra do navegador e do app instalado, no modo claro e no escuro.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f5f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0f141f" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script do menu lateral marca data-menu no <html> antes de a página aparecer.
    <html lang="pt-BR" className={`${inter.variable} ${manrope.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
