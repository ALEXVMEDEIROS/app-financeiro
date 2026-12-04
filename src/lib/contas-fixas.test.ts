import { describe, expect, it } from "vitest";
import {
  descricaoDaFixa,
  descricaoDosMeses,
  lerDia,
  lerMes,
  lerMeses,
  primeiroMesSugerido,
  ultimoMes,
  vencimentoNoMes,
} from "./contas-fixas";

describe("vencimentoNoMes", () => {
  it("usa o dia escolhido ou o último dia do mês", () => {
    expect(vencimentoNoMes("2026-12", 10)).toBe("2026-12-10");
    expect(vencimentoNoMes("2027-02", 31)).toBe("2027-02-28");
    expect(vencimentoNoMes("2028-02", 30)).toBe("2028-02-29");
    expect(vencimentoNoMes("2027-04", 31)).toBe("2027-04-30");
  });
});

describe("primeiroMesSugerido", () => {
  it("mês atual se o vencimento ainda não passou", () => {
    expect(primeiroMesSugerido("2026-12-04", 10)).toBe("2026-12");
    expect(primeiroMesSugerido("2026-12-04", 4)).toBe("2026-12");
  });
  it("próximo mês se já passou, virando o ano", () => {
    expect(primeiroMesSugerido("2026-12-04", 1)).toBe("2027-01");
    expect(primeiroMesSugerido("2026-11-20", 5)).toBe("2026-12");
  });
});

describe("leitura dos campos", () => {
  it("dia de 1 a 31", () => {
    expect(lerDia("10")).toBe(10);
    expect(lerDia(" 1 ")).toBe(1);
    expect(lerDia("0")).toBeNull();
    expect(lerDia("32")).toBeNull();
    expect(lerDia("1,5")).toBeNull();
    expect(lerDia("")).toBeNull();
  });
  it("mês AAAA-MM", () => {
    expect(lerMes("2026-12")).toBe("2026-12");
    expect(lerMes("2026-13")).toBeNull();
    expect(lerMes("12/2026")).toBeNull();
  });
});

describe("descricaoDaFixa", () => {
  it("texto curto, com aviso nos dias do fim do mês", () => {
    expect(descricaoDaFixa(1500, 10)).toBe("R$ 1.500,00 todo dia 10");
    expect(descricaoDaFixa(80, 31)).toBe("R$ 80,00 todo dia 31 (ou no último dia do mês)");
  });
});


describe("número de meses", () => {
  it("último mês, virando o ano", () => {
    expect(ultimoMes("2027-03", 10)).toBe("2027-12");
    expect(ultimoMes("2027-01", 7)).toBe("2027-07");
    expect(ultimoMes("2026-12", 3)).toBe("2027-02");
    expect(ultimoMes("2027-05", 1)).toBe("2027-05");
  });
  it("leitura: vazio é sem fim", () => {
    expect(lerMeses("")).toEqual({ meses: null });
    expect(lerMeses(" 10 ")).toEqual({ meses: 10 });
    expect(lerMeses("0")).toHaveProperty("erro");
    expect(lerMeses("601")).toHaveProperty("erro");
    expect(lerMeses("2,5")).toHaveProperty("erro");
  });
  it("texto", () => {
    expect(descricaoDosMeses("2027-03", 10)).toBe("10 meses, de mar/2027 a dez/2027");
    expect(descricaoDosMeses("2027-01", 1)).toBe("1 mês, em jan/2027");
  });
});
