import { describe, expect, it } from "vitest";
import { chavesDaTentativa, ipDoPedido } from "./limite";

describe("chavesDaTentativa", () => {
  it("só IP sem e-mail; IP e e-mail + IP com e-mail", () => {
    expect(chavesDaTentativa("cadastrar", "1.2.3.4")).toHaveLength(1);
    expect(chavesDaTentativa("entrar", "1.2.3.4", "a@b.com")).toHaveLength(2);
  });

  it("devolve resumos SHA-256, sem o IP nem o e-mail", () => {
    for (const c of chavesDaTentativa("entrar", "1.2.3.4", "fulano@exemplo.com")) {
      expect(c).toMatch(/^[0-9a-f]{64}$/);
      expect(c).not.toContain("1.2.3.4");
    }
  });

  it("e-mail não diferencia maiúsculas; ação e IP diferenciam", () => {
    const [, a] = chavesDaTentativa("entrar", "1.2.3.4", "Fulano@Exemplo.com ");
    const [, b] = chavesDaTentativa("entrar", "1.2.3.4", "fulano@exemplo.com");
    expect(a).toBe(b);
    expect(chavesDaTentativa("recuperar", "1.2.3.4")[0]).not.toBe(chavesDaTentativa("entrar", "1.2.3.4")[0]);
    expect(chavesDaTentativa("entrar", "1.2.3.5")[0]).not.toBe(chavesDaTentativa("entrar", "1.2.3.4")[0]);
  });
});

describe("ipDoPedido", () => {
  it("usa o primeiro endereço de x-forwarded-for", () => {
    expect(ipDoPedido("200.1.1.1, 10.0.0.1", "10.0.0.2")).toBe("200.1.1.1");
  });
  it("cai para x-real-ip e depois para 'desconhecido'", () => {
    expect(ipDoPedido(null, "200.2.2.2")).toBe("200.2.2.2");
    expect(ipDoPedido("", null)).toBe("desconhecido");
  });
});
