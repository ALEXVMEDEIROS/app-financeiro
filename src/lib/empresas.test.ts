import { describe, expect, it } from "vitest";
import { acertosPossiveis, cnpjValido, formatarCnpj, formatarPercentual, ladosDaMistura, nomeDoAcerto, nomeDoRegime, validarEmpresa, valorDaParte } from "./empresas";

// CNPJs fictícios gerados só para teste (dígitos verificadores corretos).
const valido = "11.222.333/0001-81";

describe("CNPJ", () => {
  it("confere os dígitos verificadores", () => {
    expect(cnpjValido(valido)).toBe(true);
    expect(cnpjValido("11222333000181")).toBe(true);
    expect(cnpjValido("11.222.333/0001-82")).toBe(false);
    expect(cnpjValido("11111111111111")).toBe(false);
    expect(cnpjValido("123")).toBe(false);
  });
  it("formata", () => {
    expect(formatarCnpj("11222333000181")).toBe(valido);
    expect(formatarCnpj(null)).toBe("");
  });
});

describe("validarEmpresa", () => {
  const base = { nome: " Clínica  Teste ", razaoSocial: "", cnpj: "", regime: "simples", participacao: "100", atividade: "", observacao: "", dataSaida: "" };
  it("aceita só com nome, regime e participação", () => {
    expect(validarEmpresa(base, "2026-12-11").empresa).toEqual({
      nome: "Clínica Teste", razao_social: null, cnpj: null, regime: "simples", participacao: 100, capital_social: null, atividade: null, observacao: null, data_saida: null,
    });
    expect(nomeDoRegime("presumido")).toBe("Lucro Presumido");
  });
  it("guarda o CNPJ só com os números", () => {
    expect(validarEmpresa({ ...base, cnpj: valido }, "2026-12-11").empresa?.cnpj).toBe("11222333000181");
  });
  it("recusa o que está errado", () => {
    const e = validarEmpresa({ ...base, nome: "", cnpj: "11.222.333/0001-00", regime: "x", participacao: "150", dataSaida: "2027-01-01" }, "2026-12-11").erros;
    expect(Object.keys(e).sort()).toEqual(["cnpj", "data_saida", "nome", "participacao", "regime"]);
    expect(validarEmpresa({ ...base, participacao: "0" }, "2026-12-11").erros.participacao).toBeTruthy();
    expect(validarEmpresa({ ...base, participacao: "33,33%" }, "2026-12-11").empresa?.participacao).toBe(33.33);
  });
  it("capital social é opcional e entra no patrimônio pela participação", () => {
    expect(validarEmpresa(base, "2026-12-11").empresa?.capital_social).toBeNull();
    expect(validarEmpresa({ ...base, capitalSocial: "100.000,00" }, "2026-12-11").empresa?.capital_social).toBe(100000);
    expect(validarEmpresa({ ...base, capitalSocial: "abc" }, "2026-12-11").erros.capital_social).toBeTruthy();
    expect(validarEmpresa({ ...base, capitalSocial: "-10" }, "2026-12-11").erros.capital_social).toBeTruthy();
    expect(valorDaParte(100000, 50)).toBe(50000);
    expect(valorDaParte(10000, 33.33)).toBe(3333);
    expect(valorDaParte(1234.57, 33.33)).toBe(411.48);
    expect(formatarPercentual(33.33)).toBe("33,33%");
  });
});

describe("mistura (R24, etapa 3)", () => {
  it("despesa paga pela empresa para a pessoa: da empresa para a pessoa, retirada ou empréstimo", () => {
    const l = ladosDaMistura("despesa", "emp", null);
    expect(l).toEqual({ de: "emp", para: null });
    expect(acertosPossiveis(l.de, l.para).map((a) => a.valor)).toEqual(["pro_labore", "lucros", "emprestimo"]);
  });
  it("despesa da empresa paga pela pessoa: aporte ou empréstimo", () => {
    const l = ladosDaMistura("despesa", null, "emp");
    expect(acertosPossiveis(l.de, l.para).map((a) => a.valor)).toEqual(["aporte", "emprestimo"]);
  });
  it("receita da empresa recebida na conta pessoal: da empresa para a pessoa", () => {
    expect(ladosDaMistura("receita", null, "emp")).toEqual({ de: "emp", para: null });
  });
  it("entre empresas só empréstimo; mesmo dono não é mistura", () => {
    expect(acertosPossiveis("a", "b").map((a) => a.valor)).toEqual(["emprestimo"]);
    expect(acertosPossiveis("a", "a")).toEqual([]);
    expect(acertosPossiveis(null, null)).toEqual([]);
  });
  it("nome do acerto igual ao do relatório", () => {
    expect(nomeDoAcerto(null, true)).toBe("Mistura a acertar");
    expect(nomeDoAcerto(null, false)).toBe("Outras retiradas");
    expect(nomeDoAcerto("aporte", true)).toBe("Aporte");
  });
});
