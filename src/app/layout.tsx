import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import { ENDERECO_DO_SITE } from "@/lib/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL(ENDERECO_DO_SITE),
  title: "Sobra Vida",
  description: "Finanças em ordem, sobra mais vida. Gestão financeira pessoal para profissionais liberais e autônomos.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Sobra Vida",
    images: [{ url: "/telas/painel-computador.png", width: 1920, height: 1200, alt: "Painel do Sobra Vida com dados fictícios" }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${manrope.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
