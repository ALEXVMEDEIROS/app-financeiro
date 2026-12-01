import { describe, expect, it } from "vitest";
import { motivoErroSenha } from "./erro-senha";

describe("motivoErroSenha", () => {
  it("senha igual à atual (pelo código ou pela mensagem do Supabase)", () => {
    expect(motivoErroSenha({ code: "same_password", status: 422, message: "x" })).toBe("mesma-senha");
    expect(
      motivoErroSenha({ status: 422, message: "New password should be different from the old password." }),
    ).toBe("mesma-senha");
  });
  it("sessão do link expirada", () => {
    expect(motivoErroSenha({ code: "session_not_found", message: "x" })).toBe("sessao-expirada");
    expect(motivoErroSenha({ status: 401, message: "Unauthorized" })).toBe("sessao-expirada");
    expect(motivoErroSenha({ message: "Auth session missing!" })).toBe("sessao-expirada");
  });
  it("qualquer outro erro", () => {
    expect(motivoErroSenha({ status: 500, message: "Internal error" })).toBe("outro");
  });
});
