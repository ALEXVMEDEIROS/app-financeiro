import { describe, expect, it } from "vitest";
import { destinoDoLink, tipoDoLink } from "./link-email";

describe("tipoDoLink", () => {
  it("aceita os tipos dos e-mails do app", () => {
    for (const t of ["email", "signup", "recovery", "email_change"]) expect(tipoDoLink(t)).toBe(t);
  });
  it("recusa outros tipos e valores vazios", () => {
    for (const t of ["magiclink", "invite", "RECOVERY", "", null]) expect(tipoDoLink(t)).toBeNull();
  });
});

describe("destinoDoLink", () => {
  it("recuperação vai para a nova senha, mesmo com outro destino pedido", () => {
    expect(destinoDoLink("recovery", "/lancamentos")).toBe("/nova-senha");
  });
  it("troca de e-mail volta ao painel com aviso", () => {
    expect(destinoDoLink("email_change", "/painel")).toBe("/painel?aviso=email-trocado");
  });
  it("cadastro segue o destino pedido", () => {
    expect(destinoDoLink("email", "/painel")).toBe("/painel");
    expect(destinoDoLink(null, "/painel")).toBe("/painel");
  });
});
