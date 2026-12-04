import { describe, expect, it } from "vitest";
import { ehVersaoAntiga } from "./versao-antiga";

describe("ehVersaoAntiga", () => {
  it("reconhece os erros de aba aberta antes da versão nova", () => {
    expect(ehVersaoAntiga(new Error('Failed to find Server Action "7f1a". This request might be from an older or newer deployment.'))).toBe(true);
    expect(ehVersaoAntiga({ name: "ChunkLoadError", message: "Loading chunk 123 failed." })).toBe(true);
    expect(ehVersaoAntiga(new TypeError("Failed to fetch dynamically imported module: /_next/x.js"))).toBe(true);
  });
  it("não confunde com outros erros", () => {
    expect(ehVersaoAntiga(new Error("Failed to fetch"))).toBe(false);
    expect(ehVersaoAntiga(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(ehVersaoAntiga(null)).toBe(false);
  });
});
