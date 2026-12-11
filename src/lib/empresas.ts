// Minhas empresas (R24): as empresas de que a pessoa é dona. Funções puras (validação e CNPJ).
// Visão gerencial: o app não faz a contabilidade da empresa nem apura impostos.

import { lerValor, TEXTO_VALOR_MAXIMO, VALOR_MAXIMO } from "./dinheiro";
import { lerDecimal } from "./investimentos";

/** A parte da pessoa na empresa: capital social × participação (%), em centavos exatos. */
export const valorDaParte = (capital: number, participacao: number) => Math.round(capital * participacao) / 100;

/** "50%", "33,33%". */
export const formatarPercentual = (p: number) => `${p.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

export const REGIMES = [
  { valor: "mei", rotulo: "MEI" },
  { valor: "simples", rotulo: "Simples Nacional" },
  { valor: "presumido", rotulo: "Lucro Presumido" },
  { valor: "real", rotulo: "Lucro Real" },
  { valor: "outro", rotulo: "Outro ou não sei" },
] as const;
export type Regime = (typeof REGIMES)[number]["valor"];
export const nomeDoRegime = (r: string) => REGIMES.find((x) => x.valor === r)?.rotulo ?? r;

/** Só os 14 dígitos (o CNPJ alfanumérico de 2026 ainda não é aceito aqui). */
export const digitosCnpj = (t: string) => t.replace(/\D/g, "");

/** Confere os dois dígitos verificadores do CNPJ. */
export function cnpjValido(t: string): boolean {
  const d = digitosCnpj(t);
  if (!/^\d{14}$/.test(d) || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = [...base].reduce((s, c, i) => s + Number(c) * pesos[i], 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(d.slice(0, 12)) === Number(d[12]) && dv(d.slice(0, 13)) === Number(d[13]);
}

/** 12.345.678/0001-90 */
export function formatarCnpj(t: string | null | undefined): string {
  const d = digitosCnpj(t ?? "");
  if (d.length !== 14) return t ?? "";
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

export type ErrosEmpresa = {
  nome?: string;
  razao_social?: string;
  cnpj?: string;
  regime?: string;
  participacao?: string;
  capital_social?: string;
  atividade?: string;
  observacao?: string;
  data_saida?: string;
};
export type EmpresaValidada = {
  nome: string;
  razao_social: string | null;
  cnpj: string | null;
  regime: Regime;
  participacao: number;
  capital_social: number | null;
  atividade: string | null;
  observacao: string | null;
  data_saida: string | null;
};

export function validarEmpresa(
  c: {
    nome: string;
    razaoSocial: string;
    cnpj: string;
    regime: string;
    participacao: string;
    /** Opcional: em branco, a empresa fica sem capital social. */
    capitalSocial?: string;
    atividade: string;
    observacao: string;
    dataSaida: string;
  },
  hoje: string,
): { erros: ErrosEmpresa; empresa?: EmpresaValidada } {
  const erros: ErrosEmpresa = {};
  const limpo = (t: string) => t.trim().replace(/\s+/g, " ");
  const nome = limpo(c.nome);
  if (!nome) erros.nome = 'Dê um nome, como o nome fantasia ("Clínica Bem Estar").';
  else if (nome.length > 120) erros.nome = "Use até 120 caracteres.";
  const razao = limpo(c.razaoSocial);
  if (razao.length > 160) erros.razao_social = "Use até 160 caracteres.";
  const cnpj = digitosCnpj(c.cnpj);
  if (c.cnpj.trim() && !cnpjValido(cnpj)) erros.cnpj = "CNPJ inválido. Confira os 14 números ou deixe em branco.";
  const regime = c.regime as Regime;
  if (!REGIMES.some((r) => r.valor === regime)) erros.regime = "Escolha o regime de tributação (ou \"Outro ou não sei\").";
  const textoP = c.participacao.replace("%", "").trim();
  const participacao = lerDecimal(textoP);
  if (participacao === null || !/^[\d.,]+$/.test(textoP) || participacao <= 0 || participacao > 100 || (textoP.split(",")[1]?.length ?? 0) > 2)
    erros.participacao = "Digite a sua parte na empresa, de 0,01 a 100 (100 se a empresa é só sua).";
  const textoCapital = (c.capitalSocial ?? "").trim();
  const capital = textoCapital ? lerValor(textoCapital) : null;
  if (textoCapital && (capital === null || capital < 0)) erros.capital_social = "Digite o capital social, como 100.000,00, ou deixe em branco.";
  else if (capital !== null && capital > VALOR_MAXIMO) erros.capital_social = TEXTO_VALOR_MAXIMO;
  const atividade = limpo(c.atividade);
  if (atividade.length > 120) erros.atividade = "Use até 120 caracteres.";
  const observacao = c.observacao.trim();
  if (observacao.length > 500) erros.observacao = "Use até 500 caracteres.";
  const dataSaida = c.dataSaida.trim();
  if (dataSaida && (!/^\d{4}-\d{2}-\d{2}$/.test(dataSaida) || dataSaida < "1990-01-01")) erros.data_saida = "Digite uma data válida ou deixe em branco.";
  else if (dataSaida > hoje) erros.data_saida = "A data não pode ser depois de hoje.";
  if (Object.keys(erros).length) return { erros };
  return {
    erros,
    empresa: {
      nome,
      razao_social: razao || null,
      cnpj: cnpj || null,
      regime,
      participacao: Math.round(participacao! * 100) / 100,
      capital_social: capital,
      atividade: atividade || null,
      observacao: observacao || null,
      data_saida: dataSaida || null,
    },
  };
}

/**
 * Mistura (R24, etapa 3): acertos possíveis para o dinheiro que passou de um dono para outro
 * (null = a pessoa). Despesa paga pela conta de um para o outro: de quem pagou para o dono;
 * receita recebida na conta de um sendo do outro: do dono para quem recebeu.
 */
export type Acerto = "pro_labore" | "lucros" | "emprestimo" | "aporte";
export function acertosPossiveis(de: string | null, para: string | null): { valor: Acerto; rotulo: string }[] {
  if (de === para) return [];
  if (de && !para)
    return [
      { valor: "pro_labore", rotulo: "Pró-labore (retirada)" },
      { valor: "lucros", rotulo: "Distribuição de lucros (retirada)" },
      { valor: "emprestimo", rotulo: "Empréstimo da empresa para você (você devolve)" },
    ];
  if (!de && para)
    return [
      { valor: "aporte", rotulo: "Aporte: dinheiro seu posto na empresa" },
      { valor: "emprestimo", rotulo: "Empréstimo seu para a empresa (ela devolve)" },
    ];
  return [{ valor: "emprestimo", rotulo: "Empréstimo entre as empresas" }];
}

/** Quem está de cada lado do dinheiro, conforme o tipo do lançamento misturado. */
export function ladosDaMistura(tipo: "receita" | "despesa", donoDaConta: string | null, dono: string | null) {
  return tipo === "despesa" ? { de: donoDaConta, para: dono } : { de: dono, para: donoDaConta };
}

/** Nome do acerto como aparece nos relatórios (igual ao SQL de resultado_mensal). */
export function nomeDoAcerto(acerto: string | null | undefined, mistura: boolean): string {
  switch (acerto) {
    case "pro_labore":
      return "Pró-labore";
    case "lucros":
      return "Distribuição de lucros";
    case "emprestimo":
      return "Empréstimo";
    case "aporte":
      return "Aporte";
    default:
      return mistura ? "Mistura a acertar" : "Outras retiradas";
  }
}
