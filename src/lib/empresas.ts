// Minhas empresas (R24): as empresas de que a pessoa é dona. Funções puras (validação e CNPJ).
// Visão gerencial: o app não faz a contabilidade da empresa nem apura impostos.

import { lerDecimal } from "./investimentos";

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
      atividade: atividade || null,
      observacao: observacao || null,
      data_saida: dataSaida || null,
    },
  };
}
