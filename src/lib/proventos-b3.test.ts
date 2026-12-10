import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { chaveDoProvento, lerDataB3, lerMovimentacaoB3, lerValorB3, separarProduto, tipoDoAtivoB3 } from "./proventos-b3";
import { lerXlsx } from "./xlsx";

// Planilha de exemplo com dados fictícios, no formato da "Movimentação" da B3.
const CAB = ["Entrada/Saída", "Data", "Movimentação", "Produto", "Instituição", "Quantidade", "Preço unitário", "Valor da Operação"];
const LINHAS = [
  CAB,
  ["Credito", "26/11/2026", "Dividendo", "AAAA4 - EMPRESA EXEMPLO S/A", "CORRETORA X", "700", "0.08", "56.17"],
  ["Credito", "26/11/2026", "Juros Sobre Capital Próprio", "AAAA4 - EMPRESA EXEMPLO S/A", "CORRETORA X", "700", "0.12", "69.2"],
  ["Credito", "25/11/2026", "Rendimento", "FFFF11 - FUNDO EXEMPLO FII RESP LIM", "CORRETORA X", "10", "0.8", "8"],
  ["Debito", "18/11/2026", "RESGATE ANTECIPADO/", "CDB - BANCO EXEMPLO", "CORRETORA X", "52903", "0.01", "529.11"],
  ["Credito", "28/10/2026", "APLICAÇÃO", "CDB - BANCO EXEMPLO", "CORRETORA X", "736339", "0.01", "7363.39"],
  ["Credito", "22/12/2025", "Bonificação em Ativos", "AAAA4 - EMPRESA EXEMPLO S/A", "CORRETORA X", "48.5", "-", "-"],
  ["Credito", "21/09/2026", "Rendimento", "BBBB3 - OUTRA EMPRESA S.A.", "CORRETORA X", "600", "-", "-"],
  ["Credito", "31/02/2026", "Dividendo", "AAAA4 - EMPRESA EXEMPLO S/A", "CORRETORA X", "1", "1", "1"],
];

describe("leitura da movimentação da B3", () => {
  it("separa os proventos do resto", () => {
    const r = lerMovimentacaoB3(LINHAS);
    expect(r.erroGeral).toBeUndefined();
    expect(r.proventos).toEqual([
      { linha: 2, data: "2026-11-26", codigo: "AAAA4", nome: "EMPRESA EXEMPLO S/A", tipoAtivo: "acao", tipoProvento: "dividendo", valor: 56.17, instituicao: "CORRETORA X" },
      { linha: 3, data: "2026-11-26", codigo: "AAAA4", nome: "EMPRESA EXEMPLO S/A", tipoAtivo: "acao", tipoProvento: "jcp", valor: 69.2, instituicao: "CORRETORA X" },
      { linha: 4, data: "2026-11-25", codigo: "FFFF11", nome: "FUNDO EXEMPLO FII RESP LIM", tipoAtivo: "fii", tipoProvento: "rendimento", valor: 8, instituicao: "CORRETORA X" },
    ]);
    expect(r.foraDoEscopo).toEqual([
      { tipo: "RESGATE ANTECIPADO", quantidade: 1 },
      { tipo: "APLICAÇÃO", quantidade: 1 },
      { tipo: "Bonificação em Ativos", quantidade: 1 },
    ]);
    expect(r.problemas).toEqual([
      { linha: 8, motivo: "sem valor recebido" },
      { linha: 9, motivo: "data que não deu para ler" },
    ]);
  });

  it("recusa planilha que não é a movimentação", () => {
    expect(lerMovimentacaoB3([["Produto", "Quantidade"], ["X", "1"]]).erroGeral).toMatch(/Movimentação/);
    expect(lerMovimentacaoB3([["Movimentação", "Data"], ["Dividendo", "01/01/2026"]]).erroGeral).toMatch(/Faltam colunas/);
  });

  it("lê datas, valores e produtos", () => {
    expect(lerDataB3("05/03/2026")).toBe("2026-03-05");
    expect(lerDataB3("46087")).toBe("2026-03-06");
    expect(lerDataB3("2026-13-01")).toBeNull();
    expect(lerValorB3("1349.7")).toBe(1349.7);
    expect(lerValorB3("1.234,56")).toBe(1234.56);
    expect(lerValorB3("0.125")).toBe(0.13);
    expect(lerValorB3("-")).toBeNull();
    expect(separarProduto("XPML11 - XP MALLS FDO INV IMOB FII")).toEqual({ codigo: "XPML11", nome: "XP MALLS FDO INV IMOB FII" });
    expect(separarProduto("Tesouro IPCA+ 2035")).toBeNull();
    expect(tipoDoAtivoB3("XP MALLS FDO INV IMOB FII")).toBe("fii");
    expect(tipoDoAtivoB3("ITAUSA S.A.")).toBe("acao");
    expect(chaveDoProvento("AAAA4", "2026-11-26", "jcp", 69.2)).toBe("AAAA4|2026-11-26|jcp|6920");
  });
});

// Monta um .xlsx mínimo (ZIP com textos compartilhados e uma aba), como o Excel grava.
function montarXlsx(linhas: string[][], numerosNaColuna: number[] = []): Uint8Array {
  const textos: string[] = [];
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const letra = (i: number) => String.fromCharCode(65 + i);
  const linhasXml = linhas
    .map((l, r) => {
      const cels = l
        .map((v, c) => {
          if (v === "") return "";
          if (r > 0 && numerosNaColuna.includes(c) && /^[\d.]+$/.test(v)) return `<c r="${letra(c)}${r + 1}"><v>${v}</v></c>`;
          textos.push(v);
          return `<c r="${letra(c)}${r + 1}" t="s"><v>${textos.length - 1}</v></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cels}</row>`;
    })
    .join("");
  const arquivos: [string, string][] = [
    ["xl/sharedStrings.xml", `<?xml version="1.0"?><sst>${textos.map((t) => `<si><t>${esc(t)}</t></si>`).join("")}</sst>`],
    ["xl/worksheets/sheet1.xml", `<?xml version="1.0"?><worksheet><sheetData>${linhasXml}</sheetData></worksheet>`],
  ];
  const partes: Buffer[] = [];
  const central: Buffer[] = [];
  let pos = 0;
  for (const [nome, conteudo] of arquivos) {
    const dados = deflateRawSync(Buffer.from(conteudo));
    const n = Buffer.from(nome);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(dados.length, 18);
    local.writeUInt32LE(Buffer.byteLength(conteudo), 22);
    local.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(dados.length, 20);
    c.writeUInt32LE(Buffer.byteLength(conteudo), 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(pos, 42);
    partes.push(local, n, dados);
    central.push(c, n);
    pos += 30 + n.length + dados.length;
  }
  const cd = Buffer.concat(central);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(arquivos.length, 8);
  fim.writeUInt16LE(arquivos.length, 10);
  fim.writeUInt32LE(cd.length, 12);
  fim.writeUInt32LE(pos, 16);
  return new Uint8Array(Buffer.concat([...partes, cd, fim]));
}

describe("leitor de .xlsx", () => {
  it("lê textos compartilhados, números e células vazias", () => {
    const bytes = montarXlsx(
      [
        ["A", "B & C", "", "D"],
        ["x", "1.5", "", "y"],
      ],
      [1],
    );
    expect(lerXlsx(bytes)).toEqual([
      ["A", "B & C", "", "D"],
      ["x", "1.5", "", "y"],
    ]);
  });

  it("lê a planilha de movimentação de ponta a ponta", () => {
    const r = lerMovimentacaoB3(lerXlsx(montarXlsx(LINHAS, [5, 6, 7])));
    expect(r.proventos.map((p) => [p.codigo, p.tipoProvento, p.valor])).toEqual([
      ["AAAA4", "dividendo", 56.17],
      ["AAAA4", "jcp", 69.2],
      ["FFFF11", "rendimento", 8],
    ]);
  });

  it("recusa arquivo que não é .xlsx", () => {
    expect(() => lerXlsx(new TextEncoder().encode("isto não é uma planilha"))).toThrow(/xlsx/);
  });
});
