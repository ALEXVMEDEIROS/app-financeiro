// Leitor de um markdown simples, só o necessário para os textos dos Termos de uso
// e da Política de privacidade: títulos (###), parágrafos, listas numeradas
// (1.), listas com marcador (-) e tabelas (| a | b |). Sem HTML: o texto vira
// blocos, e a página monta os elementos (nada é injetado como HTML).

export type Bloco =
  | { tipo: "titulo"; texto: string }
  | { tipo: "paragrafo"; texto: string }
  | { tipo: "lista"; numerada: boolean; itens: string[] }
  | { tipo: "tabela"; cabecalho: string[]; linhas: string[][] };

function celulas(linha: string): string[] {
  return linha
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

export function lerTextoLegal(texto: string): Bloco[] {
  const linhas = texto.replace(/\r\n/g, "\n").split("\n");
  const blocos: Bloco[] = [];
  let i = 0;
  while (i < linhas.length) {
    const linha = linhas[i].trim();
    if (linha === "") {
      i++;
      continue;
    }
    if (linha.startsWith("### ")) {
      blocos.push({ tipo: "titulo", texto: linha.slice(4).trim() });
      i++;
      continue;
    }
    if (linha.startsWith("|")) {
      const grupo: string[] = [];
      while (i < linhas.length && linhas[i].trim().startsWith("|")) grupo.push(linhas[i++].trim());
      const [cab, , ...resto] = grupo;
      blocos.push({ tipo: "tabela", cabecalho: celulas(cab), linhas: resto.map(celulas) });
      continue;
    }
    const numerada = /^\d+\.\s/.test(linha);
    if (numerada || linha.startsWith("- ")) {
      const itens: string[] = [];
      const marca = numerada ? /^\d+\.\s+/ : /^-\s+/;
      while (i < linhas.length && marca.test(linhas[i].trim())) itens.push(linhas[i++].trim().replace(marca, ""));
      blocos.push({ tipo: "lista", numerada, itens });
      continue;
    }
    const partes: string[] = [];
    while (i < linhas.length) {
      const l = linhas[i].trim();
      if (l === "" || l.startsWith("### ") || l.startsWith("|") || /^\d+\.\s/.test(l) || l.startsWith("- ")) break;
      partes.push(l);
      i++;
    }
    blocos.push({ tipo: "paragrafo", texto: partes.join(" ") });
  }
  return blocos;
}
