// Arquivo .zip simples, sem compressão ("stored"), escrito à mão para não trazer
// uma biblioteca só para isso. Serve para a exportação "Meus dados" (F5, sessão 15):
// poucos arquivos de texto, que o Windows, o macOS e o celular abrem sem programa extra.
// Nomes em UTF-8 (bit 11 ligado), para os acentos aparecerem certos.

const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 (o mesmo do zip e do gzip). */
export function crc32(dados: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < dados.length; i++) c = TABELA_CRC[(c ^ dados[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Data e hora no formato do MS-DOS, que o zip usa. */
function dataDos(d: Date): { hora: number; dia: number } {
  return {
    hora: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    dia: ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

export type ArquivoZip = { nome: string; conteudo: string | Uint8Array };

/** Monta o .zip com os arquivos na ordem dada. */
export function criarZip(arquivos: ArquivoZip[], quando: Date = new Date()): Uint8Array {
  const codificar = new TextEncoder();
  const { hora, dia } = dataDos(quando);
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let posicao = 0;

  for (const a of arquivos) {
    const nome = codificar.encode(a.nome);
    const dados = typeof a.conteudo === "string" ? codificar.encode(a.conteudo) : a.conteudo;
    const crc = crc32(dados);

    const local = new Uint8Array(30 + nome.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true); // versão necessária
    l.setUint16(6, 0x0800, true); // nomes em UTF-8
    l.setUint16(8, 0, true); // sem compressão
    l.setUint16(10, hora, true);
    l.setUint16(12, dia, true);
    l.setUint32(14, crc, true);
    l.setUint32(18, dados.length, true);
    l.setUint32(22, dados.length, true);
    l.setUint16(26, nome.length, true);
    l.setUint16(28, 0, true);
    local.set(nome, 30);

    const c = new Uint8Array(46 + nome.length);
    const v = new DataView(c.buffer);
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(4, 20, true); // feito por
    v.setUint16(6, 20, true); // versão necessária
    v.setUint16(8, 0x0800, true);
    v.setUint16(10, 0, true);
    v.setUint16(12, hora, true);
    v.setUint16(14, dia, true);
    v.setUint32(16, crc, true);
    v.setUint32(20, dados.length, true);
    v.setUint32(24, dados.length, true);
    v.setUint16(28, nome.length, true);
    // extra, comentário, disco, atributos internos e externos: zero
    v.setUint32(42, posicao, true);
    c.set(nome, 46);

    partes.push(local, dados);
    central.push(c);
    posicao += local.length + dados.length;
  }

  const tamanhoCentral = central.reduce((s, c) => s + c.length, 0);
  const fim = new Uint8Array(22);
  const f = new DataView(fim.buffer);
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, arquivos.length, true);
  f.setUint16(10, arquivos.length, true);
  f.setUint32(12, tamanhoCentral, true);
  f.setUint32(16, posicao, true);

  const total = new Uint8Array(posicao + tamanhoCentral + fim.length);
  let i = 0;
  for (const p of [...partes, ...central, fim]) {
    total.set(p, i);
    i += p.length;
  }
  return total;
}
