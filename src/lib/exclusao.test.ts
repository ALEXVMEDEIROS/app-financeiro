import { describe, expect, it } from "vitest";
import { confirmaEmail, dataBrasilia, dataDaExclusao, diasRestantes } from "./exclusao";

describe("exclusão da conta", () => {
  const pedido = "2026-12-01T22:30:00Z"; // 19:30 em Brasília

  it("30 dias depois do pedido", () => {
    expect(dataDaExclusao(pedido).toISOString()).toBe("2026-12-31T22:30:00.000Z");
    expect(dataBrasilia(dataDaExclusao(pedido))).toBe("31/12/2026");
  });
  it("dias restantes, arredondando para cima e sem passar de zero", () => {
    expect(diasRestantes(pedido, new Date("2026-12-01T22:30:00Z"))).toBe(30);
    expect(diasRestantes(pedido, new Date("2026-12-02T10:00:00Z"))).toBe(30);
    expect(diasRestantes(pedido, new Date("2026-12-31T20:00:00Z"))).toBe(1);
    expect(diasRestantes(pedido, new Date("2027-01-05T00:00:00Z"))).toBe(0);
  });
  it("confirmação pelo e-mail", () => {
    expect(confirmaEmail("  Maria@Exemplo.com ", "maria@exemplo.com")).toBe(true);
    expect(confirmaEmail("maria@exemplo.co", "maria@exemplo.com")).toBe(false);
    expect(confirmaEmail("", "")).toBe(false);
  });
});
