import { describe, expect, it } from "vitest";
import { destinoDoBloqueio } from "./bloqueio";

const V = "3";
const ok = { exclusao_pedida_em: null, termos_versao: "3" };
const emExclusao = { exclusao_pedida_em: "2026-12-06T12:00:00Z", termos_versao: "3" };
const semAceite = { exclusao_pedida_em: null, termos_versao: "2" };

describe("destinoDoBloqueio", () => {
  it("deixa passar quem está em dia", () => {
    expect(destinoDoBloqueio("/painel", "", ok, V)).toBeNull();
    expect(destinoDoBloqueio("/lancamentos", "?mes=2026-12", ok, V)).toBeNull();
  });

  it("sem perfil, não decide (o layout cuida)", () => {
    expect(destinoDoBloqueio("/painel", "", null, V)).toBeNull();
  });

  it("conta em exclusão vai para a tela de exclusão", () => {
    expect(destinoDoBloqueio("/painel", "", emExclusao, V)).toBe("/conta-em-exclusao");
    expect(destinoDoBloqueio("/configuracoes/meus-dados", "", emExclusao, V)).toBe("/conta-em-exclusao");
    expect(destinoDoBloqueio("/aceitar-termos", "", emExclusao, V)).toBe("/conta-em-exclusao");
  });

  it("conta em exclusão ainda cancela e baixa os dados", () => {
    expect(destinoDoBloqueio("/conta-em-exclusao", "", emExclusao, V)).toBeNull();
    expect(destinoDoBloqueio("/configuracoes/meus-dados/exportar", "", emExclusao, V)).toBeNull();
  });

  it("exclusão vale mesmo sem o aceite dos termos", () => {
    const ambos = { exclusao_pedida_em: "2026-12-06T12:00:00Z", termos_versao: "1" };
    expect(destinoDoBloqueio("/painel", "", ambos, V)).toBe("/conta-em-exclusao");
  });

  it("sem o aceite da versão atual, pede o aceite e volta para onde ia", () => {
    expect(destinoDoBloqueio("/lancamentos", "?mes=2026-12", semAceite, V)).toBe(
      "/aceitar-termos?proxima=%2Flancamentos%3Fmes%3D2026-12",
    );
    expect(destinoDoBloqueio("/painel", "", { exclusao_pedida_em: null, termos_versao: null }, V)).toBe(
      "/aceitar-termos?proxima=%2Fpainel",
    );
  });

  it("sem o aceite, a própria tela de aceite e a exportação ficam livres", () => {
    expect(destinoDoBloqueio("/aceitar-termos", "?proxima=/painel", semAceite, V)).toBeNull();
    expect(destinoDoBloqueio("/configuracoes/meus-dados/exportar", "", semAceite, V)).toBeNull();
  });

  it("não confunde caminhos parecidos", () => {
    expect(destinoDoBloqueio("/conta-em-exclusao-falsa", "", emExclusao, V)).toBe("/conta-em-exclusao");
  });
});
