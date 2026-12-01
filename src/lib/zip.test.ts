import { describe, expect, it } from "vitest";
import { crc32, criarZip } from "./zip";

/** Lê de volta o zip pelo diretório central (o que os programas de descompactar fazem). */
function lerZip(zip: Uint8Array): { nome: string; texto: string }[] {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const fim = zip.length - 22;
  expect(v.getUint32(fim, true)).toBe(0x06054b50);
  const qtd = v.getUint16(fim + 10, true);
  let p = v.getUint32(fim + 16, true);
  const dec = new TextDecoder();
  const lista: { nome: string; texto: string }[] = [];
  for (let i = 0; i < qtd; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const tamanho = v.getUint32(p + 20, true);
    const n = v.getUint16(p + 28, true);
    const nome = dec.decode(zip.subarray(p + 46, p + 46 + n));
    const local = v.getUint32(p + 42, true);
    expect(v.getUint32(local, true)).toBe(0x04034b50);
    const inicio = local + 30 + v.getUint16(local + 26, true);
    const dados = zip.subarray(inicio, inicio + tamanho);
    expect(crc32(dados)).toBe(v.getUint32(p + 16, true));
    lista.push({ nome, texto: dec.decode(dados) });
    p += 46 + n;
  }
  return lista;
}

describe("zip", () => {
  it("crc32 do valor de referência", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("os arquivos voltam iguais, com nomes acentuados e pastas", () => {
    const zip = criarZip([
      { nome: "LEIA-ME.txt", conteudo: "olá" },
      { nome: "dados-completos/lançamentos.csv", conteudo: "a;b\r\n1;2\r\n" },
      { nome: "vazio.csv", conteudo: "" },
    ]);
    expect(lerZip(zip)).toEqual([
      { nome: "LEIA-ME.txt", texto: "olá" },
      { nome: "dados-completos/lançamentos.csv", texto: "a;b\r\n1;2\r\n" },
      { nome: "vazio.csv", texto: "" },
    ]);
  });
});
