import { describe, expect, it } from "vitest";
import { autorizouOfertas } from "./ofertas";

const DIA = "2026-12-27T12:00:00Z";

describe("autorização de novidades e ofertas", () => {
  it("vale só para quem aceitou e não retirou", () => {
    expect(autorizouOfertas({ ofertas_aceitas_em: DIA, ofertas_retiradas_em: null })).toBe(true);
    expect(autorizouOfertas({ ofertas_aceitas_em: DIA, ofertas_retiradas_em: DIA })).toBe(false);
    expect(autorizouOfertas({ ofertas_aceitas_em: null, ofertas_retiradas_em: null })).toBe(false);
  });
  it("sem perfil, não está autorizado", () => {
    expect(autorizouOfertas(null)).toBe(false);
    expect(autorizouOfertas(undefined)).toBe(false);
  });
});
