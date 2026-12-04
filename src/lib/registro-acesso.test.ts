import { describe, expect, it } from "vitest";
import { ipValido, marcaDeAcesso } from "./registro-acesso";

describe("marcaDeAcesso", () => {
  it("muda com o dia, a conta e o IP, e não mostra nenhum deles", () => {
    const base = marcaDeAcesso("2026-12-04", "conta-a", "200.1.1.1");
    expect(base).toMatch(/^2026-12-04\.[0-9a-f]{16}$/);
    expect(base).not.toContain("200.1.1.1");
    expect(marcaDeAcesso("2026-12-05", "conta-a", "200.1.1.1")).not.toBe(base);
    expect(marcaDeAcesso("2026-12-04", "conta-b", "200.1.1.1")).not.toBe(base);
    expect(marcaDeAcesso("2026-12-04", "conta-a", "200.1.1.2")).not.toBe(base);
    expect(marcaDeAcesso("2026-12-04", "conta-a", "200.1.1.1")).toBe(base);
  });
});

describe("ipValido", () => {
  it("aceita IPv4 e IPv6", () => {
    expect(ipValido("200.1.1.1")).toBe(true);
    expect(ipValido("2804:14c:1:2::10")).toBe(true);
  });
  it("recusa desconhecido e lixo", () => {
    expect(ipValido("desconhecido")).toBe(false);
    expect(ipValido("")).toBe(false);
    expect(ipValido("1.2.3")).toBe(false);
    expect(ipValido("abc")).toBe(false);
  });
});
