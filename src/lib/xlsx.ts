import { inflateRawSync } from "node:zlib";

// Leitor mínimo de planilha Excel (.xlsx), só no servidor: abre o arquivo (um ZIP),
// lê a primeira aba e devolve as células como texto, linha a linha. Serve para
// arquivos como a "Movimentação" da Área do Investidor da B3. Não avalia fórmulas
// (usa o último valor calculado, que o Excel guarda) nem lê formatação.

const LIMITE_DESCOMPACTADO = 20 * 1024 * 1024;

type Entrada = { nome: string; metodo: number; tamanho: number; inicio: number };

/** Índice do ZIP (diretório central). */
function entradasDoZip(b: Uint8Array): Entrada[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let fim = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      fim = i;
      break;
    }
  }
  if (fim < 0) throw new Error("não é um arquivo .xlsx");
  const total = v.getUint16(fim + 10, true);
  let p = v.getUint32(fim + 16, true);
  const lista: Entrada[] = [];
  const dec = new TextDecoder();
  for (let n = 0; n < total; n++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new Error("arquivo .xlsx danificado");
    const metodo = v.getUint16(p + 10, true);
    const tamanho = v.getUint32(p + 20, true);
    const lenNome = v.getUint16(p + 28, true);
    const lenExtra = v.getUint16(p + 30, true);
    const lenComent = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nome = dec.decode(b.subarray(p + 46, p + 46 + lenNome));
    if (local + 30 > b.length || v.getUint32(local, true) !== 0x04034b50) throw new Error("arquivo .xlsx danificado");
    const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    lista.push({ nome, metodo, tamanho, inicio });
    p += 46 + lenNome + lenExtra + lenComent;
  }
  return lista;
}

function lerEntrada(b: Uint8Array, e: Entrada): string {
  const dados = b.subarray(e.inicio, e.inicio + e.tamanho);
  let bruto: Uint8Array;
  if (e.metodo === 0) bruto = dados;
  else if (e.metodo === 8) bruto = inflateRawSync(dados, { maxOutputLength: LIMITE_DESCOMPACTADO });
  else throw new Error("compactação não suportada");
  return new TextDecoder().decode(bruto);
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
function desescapar(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTIDADES[e.toLowerCase()],
  );
}

/** Texto de um <si> ou <is>: junta todos os <t> (texto com formatação vem em pedaços). */
const textoDe = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => desescapar(m[1])).join("");

/** Número da coluna a partir da referência da célula ("C12" → 2). */
function coluna(ref: string): number {
  const letras = ref.match(/^[A-Z]+/)?.[0] ?? "A";
  let n = 0;
  for (const l of letras) n = n * 26 + (l.charCodeAt(0) - 64);
  return n - 1;
}

/** Lê a primeira aba de um .xlsx. Linhas vazias saem; células vazias viram "". */
export function lerXlsx(bytes: Uint8Array): string[][] {
  const entradas = entradasDoZip(bytes);
  const achar = (nome: string) => entradas.find((e) => e.nome === nome);
  const compartilhadas = achar("xl/sharedStrings.xml");
  const textos = compartilhadas ? lerEntrada(bytes, compartilhadas).split(/<si[\s>]/).slice(1).map(textoDe) : [];
  const aba =
    achar("xl/worksheets/sheet1.xml") ??
    entradas.filter((e) => /^xl\/worksheets\/[^/]+\.xml$/.test(e.nome)).sort((a, b) => a.nome.localeCompare(b.nome))[0];
  if (!aba) throw new Error("a planilha não tem nenhuma aba");
  const xml = lerEntrada(bytes, aba);

  const linhas: string[][] = [];
  for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const linha: string[] = [];
    for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1];
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const tipo = attrs.match(/\bt="([^"]+)"/)?.[1];
      const corpo = c[2] ?? "";
      const v = corpo.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let valor = "";
      if (tipo === "s") valor = textos[Number(v)] ?? "";
      else if (tipo === "inlineStr") valor = textoDe(corpo);
      else if (v !== undefined) valor = desescapar(v);
      const col = ref ? coluna(ref) : linha.length;
      while (linha.length < col) linha.push("");
      linha[col] = valor.trim();
    }
    if (linha.some((x) => x !== "")) linhas.push(linha);
  }
  return linhas;
}
