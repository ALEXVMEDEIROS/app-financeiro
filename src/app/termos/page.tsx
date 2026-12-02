import type { Metadata } from "next";
import { PaginaLegal } from "@/components/pagina-legal";
import { TERMOS_DE_USO } from "@/lib/termos";

export const metadata: Metadata = {
  title: "Termos de uso · Sobra Vida",
  description: "Regras de uso do Sobra Vida, app de finanças pessoais.",
};

export default function PaginaTermos() {
  return <PaginaLegal titulo="Termos de uso" texto={TERMOS_DE_USO} />;
}
