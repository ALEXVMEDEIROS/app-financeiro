import type { Metadata } from "next";
import { PaginaLegal } from "@/components/pagina-legal";
import { POLITICA_DE_PRIVACIDADE } from "@/lib/termos";

export const metadata: Metadata = {
  title: "Política de privacidade · Sobra Vida",
  description: "Quais dados o Sobra Vida trata, para quê, por quanto tempo e como exercer seus direitos (LGPD).",
};

export default function PaginaPrivacidade() {
  return <PaginaLegal titulo="Política de privacidade" texto={POLITICA_DE_PRIVACIDADE} />;
}
