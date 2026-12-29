import { Suspense } from "react";
import { AbasComEndereco, AbasVisual } from "./abas-visual";

// Atalhos entre os relatórios, no topo de cada um.
export const RELATORIOS = [
  {
    href: "/relatorios/resultado",
    rotulo: "Resultado do ano",
    texto: "Receitas e despesas de cada mês por grupo e categoria, realizado ou previsto, e a lucratividade.",
  },
  {
    href: "/relatorios/centros",
    rotulo: "Por centro de custo",
    texto: "Quanto entrou, saiu e sobrou no Pessoal e no Profissional, no mês ou no ano.",
  },
  {
    href: "/relatorios/fluxo",
    rotulo: "Fluxo de caixa",
    texto: "O saldo dia a dia no mês, com o que já aconteceu e o que está previsto, de todas as contas ou de uma.",
  },
  {
    href: "/relatorios/juros",
    rotulo: "Juros e multas",
    texto: "Quanto os atrasos custaram no ano, de onde vieram e os descontos obtidos.",
  },
] as const;

export function AbasRelatorios({ atual }: { atual: (typeof RELATORIOS)[number]["href"] }) {
  return (
    <Suspense fallback={<AbasVisual abas={RELATORIOS} atual={atual} empresa={null} />}>
      <AbasComEndereco abas={RELATORIOS} atual={atual} />
    </Suspense>
  );
}
