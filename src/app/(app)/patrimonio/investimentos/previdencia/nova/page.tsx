import { redirect } from "next/navigation";

// Endereço curto: a previdência usa o mesmo cadastro da renda fixa, no modo "plano".
export default function PaginaNovaPrevidencia() {
  redirect("/patrimonio/investimentos/renda-fixa/nova?tipo=previdencia");
}
