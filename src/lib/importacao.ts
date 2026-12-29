// Importação de lançamentos por CSV (F5, sessões 10 a 12).
// Tudo aqui é função pura: lê o texto do arquivo, confere cada linha contra o
// cadastro do usuário (categorias, contas, centros, formas, pessoas) e devolve
// as linhas prontas para gravar ou os erros de cada uma. Nada é gravado aqui.
//
// Modelo (docs/PLANO-TECNICO-F4.md): separador ponto e vírgula, valores no
// formato brasileiro (1.234,56), datas DD/MM/AAAA, primeira linha com os nomes
// das colunas (em qualquer ordem).

import { dataValida } from "./datas";
import { lerValor, VALOR_MAXIMO } from "./dinheiro";
import { normalizar } from "./filtros";

export const LIMITE_LINHAS = 5000;
export const LIMITE_OBSERVACAO = 500;
export const LIMITE_NOME_PESSOA = 120;

export type TipoImportado = "receita" | "despesa" | "transferencia";

/** Colunas do modelo, na ordem em que aparecem no arquivo para baixar. */
export const COLUNAS = [
  "tipo",
  "vencimento",
  "pagamento",
  "valor",
  "juros",
  "multa",
  "desconto",
  "categoria",
  "conta",
  "conta_destino",
  "pessoa",
  "centro_custo",
  "forma_pagamento",
  "observacao",
] as const;
export type Coluna = (typeof COLUNAS)[number];
const OBRIGATORIAS: Coluna[] = ["tipo", "vencimento", "valor", "conta"];

/** O que o usuário já tem cadastrado, para conferir os nomes do arquivo. */
export type Cadastro = {
  categorias: { id: string; nome: string; grupo: string; natureza: "receita" | "despesa"; ativa: boolean }[];
  contas: { id: string; nome: string; instituicao: string | null; ativa: boolean }[];
  centros: { id: string; nome: string; ativo: boolean }[];
  formas: { id: string; nome: string; ativa: boolean }[];
  pessoas: { id: string; nome: string }[];
};

/** Uma linha pronta para gravar (os ids já resolvidos). */
export type LinhaImportada = {
  linha: number; // número da linha no arquivo (1 = cabeçalho)
  tipo: TipoImportado;
  data_lancamento: string;
  data_vencimento: string;
  data_pagamento: string | null;
  valor: number;
  juros: number;
  multa: number;
  desconto: number;
  categoria_id: string | null;
  conta_id: string;
  conta_destino_id: string | null;
  centro_custo_id: string | null;
  forma_pagamento_id: string | null;
  pessoa_id: string | null;
  pessoa_nova: string | null; // nome a cadastrar antes de gravar
  observacao: string | null;
};

export type ErroDeLinha = { linha: number; mensagens: string[] };

export type ResultadoImportacao = {
  /** Problema que impede ler o arquivo inteiro (cabeçalho, tamanho). */
  erroGeral: string | null;
  linhas: LinhaImportada[];
  erros: ErroDeLinha[];
  /** Pessoas que não existem e serão cadastradas na gravação. */
  pessoasNovas: string[];
  /** Colunas do arquivo que não fazem parte do modelo (são ignoradas). */
  colunasIgnoradas: string[];
};

// ---------------------------------------------------------------------------
// Leitura do CSV
// ---------------------------------------------------------------------------

/**
 * Separa o texto em linhas e campos. Aceita campos entre aspas (com ; e quebras
 * de linha dentro, e "" para uma aspa), BOM no início e fim de linha \r\n.
 * Devolve cada linha com o número dela no arquivo.
 */
export function lerCsv(texto: string, separador = ";"): { numero: number; campos: string[] }[] {
  const t = texto.replace(/^﻿/, "");
  const resultado: { numero: number; campos: string[] }[] = [];
  let campos: string[] = [];
  let campo = "";
  let entreAspas = false;
  let numero = 1;
  let inicioDaLinha = 1;

  const fecharLinha = () => {
    campos.push(campo);
    if (!(campos.length === 1 && campos[0].trim() === "")) resultado.push({ numero: inicioDaLinha, campos });
    campos = [];
    campo = "";
  };

  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (entreAspas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          entreAspas = false;
        }
      } else {
        if (c === "\n") numero++;
        campo += c;
      }
    } else if (c === '"' && campo.trim() === "") {
      campo = "";
      entreAspas = true;
    } else if (c === separador) {
      campos.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      fecharLinha();
      numero++;
      inicioDaLinha = numero;
    } else {
      campo += c;
    }
  }
  if (campo !== "" || campos.length > 0) fecharLinha();
  return resultado;
}

/** Descobre o separador pela primeira linha: ponto e vírgula (padrão) ou vírgula. */
export function separadorDoArquivo(texto: string): ";" | "," {
  const primeira = texto.replace(/^﻿/, "").split(/\r?\n/, 1)[0] ?? "";
  const pv = (primeira.match(/;/g) ?? []).length;
  const v = (primeira.match(/,/g) ?? []).length;
  return v > pv ? "," : ";";
}

// ---------------------------------------------------------------------------
// Conversões de campos
// ---------------------------------------------------------------------------

/** Nome comparável: sem acento, minúsculas, espaços simples. */
export function chave(texto: string): string {
  return normalizar(texto).replace(/\s+/g, " ").trim();
}

/** "10/03/2026" (ou "10/3/2026", ou "2026-03-10") → "2026-03-10"; null se inválida. */
export function lerData(texto: string): string | null {
  const t = texto.trim();
  let iso: string | null = null;
  const br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (br) iso = `${br[3]}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;
  else if (/^\d{4}-\d{2}-\d{2}$/.test(t)) iso = t;
  return iso && dataValida(iso) ? iso : null;
}

function lerTipo(texto: string): TipoImportado | null {
  const t = chave(texto);
  if (t === "receita") return "receita";
  if (t === "despesa") return "despesa";
  if (t === "transferencia") return "transferencia";
  return null;
}

/** Busca por nome; devolve o item, "ambiguo" se houver mais de um, ou null. */
/** Planilhas antigas ainda trazem os nomes usados até 29/12/2026. */
const NOME_NOVO_DO_CENTRO: Record<string, string> = { casa: "pessoal", trabalho: "profissional" };

function acharUm<T>(itens: T[], combina: (item: T) => boolean): T | "ambiguo" | null {
  const achados = itens.filter(combina);
  if (achados.length === 1) return achados[0];
  return achados.length > 1 ? "ambiguo" : null;
}

// ---------------------------------------------------------------------------
// Conferência
// ---------------------------------------------------------------------------

/**
 * Lê o arquivo e confere cada linha. `hoje` (AAAA-MM-DD) impede pagamento no
 * futuro, como no formulário de lançamento.
 */
export function conferirImportacao(texto: string, cadastro: Cadastro, hoje: string): ResultadoImportacao {
  const vazio = (erroGeral: string): ResultadoImportacao => ({
    erroGeral, linhas: [], erros: [], pessoasNovas: [], colunasIgnoradas: [],
  });

  const registros = lerCsv(texto, separadorDoArquivo(texto));
  if (registros.length === 0) return vazio("O arquivo está vazio.");

  // Cabeçalho
  const [cabecalho, ...dados] = registros;
  const indice = new Map<Coluna, number>();
  const colunasIgnoradas: string[] = [];
  cabecalho.campos.forEach((nome, i) => {
    const k = chave(nome).replace(/[ -]/g, "_") as Coluna;
    if ((COLUNAS as readonly string[]).includes(k) && !indice.has(k)) indice.set(k, i);
    else if (nome.trim() !== "") colunasIgnoradas.push(nome.trim());
  });
  const faltando = OBRIGATORIAS.filter((c) => !indice.has(c));
  if (faltando.length > 0) {
    return vazio(
      `Faltam colunas obrigatórias na primeira linha: ${faltando.join(", ")}. Use o modelo para baixar como base.`,
    );
  }
  if (dados.length === 0) return vazio("O arquivo só tem a linha dos nomes das colunas, sem lançamentos.");
  if (dados.length > LIMITE_LINHAS) {
    return vazio(`O arquivo tem ${dados.length} lançamentos. O limite é ${LIMITE_LINHAS} por importação: divida em partes.`);
  }

  const contasAtivas = cadastro.contas;
  const pessoasPorChave = new Map(cadastro.pessoas.map((p) => [chave(p.nome), p]));
  const pessoasNovas = new Map<string, string>(); // chave → nome como veio no arquivo
  const linhas: LinhaImportada[] = [];
  const erros: ErroDeLinha[] = [];

  const acharConta = (nome: string, rotulo: string, msgs: string[]) => {
    const k = chave(nome);
    let achada = acharUm(contasAtivas, (c) => c.instituicao !== null && chave(`${c.instituicao} · ${c.nome}`) === k);
    if (achada === null) achada = acharUm(contasAtivas, (c) => chave(c.nome) === k);
    if (achada === null) {
      msgs.push(`${rotulo} "${nome}" não existe. Cadastre a conta antes ou corrija o nome.`);
      return null;
    }
    if (achada === "ambiguo") {
      msgs.push(`Há mais de uma conta chamada "${nome}". Escreva com a instituição, como "Banco · ${nome}".`);
      return null;
    }
    if (!achada.ativa) {
      msgs.push(`${rotulo} "${nome}" está desativada. Reative a conta para importar nela.`);
      return null;
    }
    return achada;
  };

  for (const { numero, campos } of dados) {
    const v = (c: Coluna) => {
      const i = indice.get(c);
      return i === undefined ? "" : (campos[i] ?? "").trim();
    };
    const msgs: string[] = [];

    // Tipo
    const tipo = lerTipo(v("tipo"));
    if (!tipo) msgs.push(`Tipo "${v("tipo")}" inválido: use receita, despesa ou transferencia.`);

    // Datas
    const vencimento = lerData(v("vencimento"));
    if (!v("vencimento")) msgs.push("Falta o vencimento.");
    else if (!vencimento) msgs.push(`Vencimento "${v("vencimento")}" inválido: use DD/MM/AAAA.`);
    let pagamento: string | null = null;
    if (v("pagamento")) {
      pagamento = lerData(v("pagamento"));
      if (!pagamento) msgs.push(`Pagamento "${v("pagamento")}" inválido: use DD/MM/AAAA ou deixe vazio (em aberto).`);
      else if (pagamento > hoje) msgs.push("O pagamento não pode ser no futuro. Deixe vazio para ficar em aberto.");
    }

    // Valores
    const valorTexto = v("valor");
    const valor = valorTexto ? lerValor(valorTexto) : null;
    if (!valorTexto) msgs.push("Falta o valor.");
    else if (valor === null) msgs.push(`Valor "${valorTexto}" inválido: use o formato 1.234,56.`);
    else if (valor <= 0) msgs.push("O valor precisa ser maior que zero. O tipo já diz se é receita ou despesa.");
    else if (valor > VALOR_MAXIMO) msgs.push("Valor acima do máximo aceito.");
    const encargo = (c: "juros" | "multa" | "desconto") => {
      const tx = v(c);
      if (!tx) return 0;
      const n = lerValor(tx);
      if (n === null || n < 0) {
        msgs.push(`${c[0].toUpperCase()}${c.slice(1)} "${tx}" inválido: use o formato 12,30 ou deixe vazio.`);
        return 0;
      }
      return n;
    };
    const juros = encargo("juros");
    const multa = encargo("multa");
    const desconto = encargo("desconto");
    if (tipo === "transferencia" && juros + multa + desconto > 0) {
      msgs.push("Transferência não tem juros, multa nem desconto.");
    }
    if (valor !== null && valor > 0 && valor + juros + multa - desconto < 0) {
      msgs.push("O desconto é maior que o valor com juros e multa.");
    }

    // Categoria
    let categoria_id: string | null = null;
    const categoriaTexto = v("categoria");
    if (tipo === "transferencia") {
      if (categoriaTexto) msgs.push("Transferência não tem categoria: deixe a coluna vazia.");
    } else if (tipo) {
      if (!categoriaTexto) msgs.push(`Falta a categoria da ${tipo}.`);
      else {
        const k = chave(categoriaTexto);
        const daNatureza = cadastro.categorias.filter((c) => c.natureza === tipo);
        let achada = acharUm(daNatureza, (c) => chave(`${c.grupo} · ${c.nome}`) === k);
        if (achada === null) achada = acharUm(daNatureza, (c) => chave(c.nome) === k);
        if (achada === null) {
          const deOutroTipo = cadastro.categorias.some((c) => c.natureza !== tipo && chave(c.nome) === k);
          msgs.push(
            deOutroTipo
              ? `A categoria "${categoriaTexto}" é de ${tipo === "receita" ? "despesa" : "receita"}, mas a linha é ${tipo}.`
              : `A categoria "${categoriaTexto}" não existe no seu plano de contas.`,
          );
        } else if (achada === "ambiguo") {
          msgs.push(`Há mais de uma categoria "${categoriaTexto}". Escreva com o grupo, como "Grupo · ${categoriaTexto}".`);
        } else if (!achada.ativa) {
          msgs.push(`A categoria "${categoriaTexto}" está desativada no plano de contas.`);
        } else {
          categoria_id = achada.id;
        }
      }
    }

    // Contas
    let conta_id: string | null = null;
    let conta_destino_id: string | null = null;
    if (!v("conta")) msgs.push("Falta a conta.");
    else conta_id = acharConta(v("conta"), "A conta", msgs)?.id ?? null;
    if (tipo === "transferencia") {
      if (!v("conta_destino")) msgs.push("Transferência precisa da conta de destino (coluna conta_destino).");
      else {
        conta_destino_id = acharConta(v("conta_destino"), "A conta de destino", msgs)?.id ?? null;
        if (conta_id && conta_destino_id && conta_id === conta_destino_id) {
          msgs.push("A conta de destino precisa ser diferente da conta de origem.");
        }
      }
    } else if (v("conta_destino")) {
      msgs.push("Só transferência tem conta de destino: deixe a coluna vazia.");
    }

    // Opcionais
    let centro_custo_id: string | null = null;
    if (v("centro_custo")) {
      const nomeCentro = chave(v("centro_custo"));
      const achado =
        acharUm(cadastro.centros, (c) => chave(c.nome) === nomeCentro) ??
        acharUm(cadastro.centros, (c) => chave(c.nome) === NOME_NOVO_DO_CENTRO[nomeCentro]);
      if (achado === null || achado === "ambiguo" || !achado.ativo) msgs.push(`Centro de custo "${v("centro_custo")}" não existe ou está desativado.`);
      else centro_custo_id = achado.id;
    }
    let forma_pagamento_id: string | null = null;
    if (v("forma_pagamento")) {
      const achada = acharUm(cadastro.formas, (f) => chave(f.nome) === chave(v("forma_pagamento")));
      if (achada === null || achada === "ambiguo" || !achada.ativa) msgs.push(`Forma de pagamento "${v("forma_pagamento")}" não existe ou está desativada.`);
      else forma_pagamento_id = achada.id;
    }
    let pessoa_id: string | null = null;
    let pessoa_nova: string | null = null;
    const pessoaTexto = v("pessoa").replace(/\s+/g, " ");
    if (pessoaTexto) {
      if (tipo === "transferencia") msgs.push("Transferência não tem pessoa: deixe a coluna vazia.");
      else if (pessoaTexto.length > LIMITE_NOME_PESSOA) msgs.push(`Nome da pessoa com mais de ${LIMITE_NOME_PESSOA} caracteres.`);
      else {
        const existente = pessoasPorChave.get(chave(pessoaTexto));
        if (existente) pessoa_id = existente.id;
        else {
          const k = chave(pessoaTexto);
          if (!pessoasNovas.has(k)) pessoasNovas.set(k, pessoaTexto);
          pessoa_nova = pessoasNovas.get(k)!;
        }
      }
    }
    const observacao = v("observacao");
    if (observacao.length > LIMITE_OBSERVACAO) msgs.push(`Observação com mais de ${LIMITE_OBSERVACAO} caracteres.`);

    if (msgs.length > 0 || !tipo || !vencimento || valor === null || !conta_id) {
      erros.push({ linha: numero, mensagens: msgs.length > 0 ? msgs : ["Linha incompleta."] });
      continue;
    }
    linhas.push({
      linha: numero,
      tipo,
      data_lancamento: pagamento && pagamento < vencimento ? pagamento : vencimento,
      data_vencimento: vencimento,
      data_pagamento: pagamento,
      valor,
      juros,
      multa,
      desconto,
      categoria_id,
      conta_id,
      conta_destino_id,
      centro_custo_id,
      forma_pagamento_id,
      pessoa_id,
      pessoa_nova,
      observacao: observacao || null,
    });
  }

  // Uma pessoa nova só é cadastrada se alguma linha válida usar o nome.
  const usadas = new Set(linhas.map((l) => l.pessoa_nova).filter(Boolean));
  return {
    erroGeral: null,
    linhas,
    erros,
    pessoasNovas: [...pessoasNovas.values()].filter((n) => usadas.has(n)),
    colunasIgnoradas,
  };
}

// ---------------------------------------------------------------------------
// Arquivo enviado
// ---------------------------------------------------------------------------

/** Tamanho máximo do arquivo enviado (5.000 lançamentos cabem com folga). */
export const LIMITE_BYTES = 2 * 1024 * 1024;

/**
 * Transforma os bytes do arquivo em texto. Tenta UTF-8 (o "CSV UTF-8" do Excel
 * e o modelo do app); se não for, usa Windows-1252, que é como o Excel salva o
 * "CSV (separado por vírgulas)" no Windows em português.
 */
export function decodificarArquivo(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// ---------------------------------------------------------------------------
// Modelo para baixar
// ---------------------------------------------------------------------------

/** Escreve um campo de CSV, com aspas quando precisa. */
export function campoCsv(texto: string): string {
  return /[;"\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/**
 * Modelo para baixar: cabeçalho e exemplos que usam o plano de contas padrão.
 * Começa com BOM para o Excel abrir os acentos certos.
 */
export function modeloCsv(): string {
  const exemplos: Record<Coluna, string>[] = [
    {
      tipo: "despesa", vencimento: "05/03/2026", pagamento: "05/03/2026", valor: "1.850,00", juros: "", multa: "",
      desconto: "", categoria: "Aluguel ou financiamento", conta: "Conta corrente", conta_destino: "",
      pessoa: "Imobiliária Exemplo", centro_custo: "Pessoal", forma_pagamento: "Boleto", observacao: "Aluguel de março",
    },
    {
      tipo: "despesa", vencimento: "10/03/2026", pagamento: "14/03/2026", valor: "289,90", juros: "1,20", multa: "5,80",
      desconto: "", categoria: "Energia", conta: "Conta corrente", conta_destino: "", pessoa: "", centro_custo: "Pessoal",
      forma_pagamento: "Pix", observacao: "Paga com atraso",
    },
    {
      tipo: "receita", vencimento: "15/03/2026", pagamento: "15/03/2026", valor: "4.500,00", juros: "", multa: "",
      desconto: "", categoria: "Honorários e serviços", conta: "Conta corrente", conta_destino: "",
      pessoa: "Cliente Exemplo", centro_custo: "Profissional", forma_pagamento: "Transferência bancária", observacao: "",
    },
    {
      tipo: "despesa", vencimento: "20/04/2026", pagamento: "", valor: "149,90", juros: "", multa: "", desconto: "",
      categoria: "Internet e telefone", conta: "Conta corrente", conta_destino: "", pessoa: "", centro_custo: "Pessoal",
      forma_pagamento: "Boleto", observacao: "Em aberto: sem data de pagamento",
    },
    {
      tipo: "transferencia", vencimento: "25/03/2026", pagamento: "25/03/2026", valor: "1.000,00", juros: "", multa: "",
      desconto: "", categoria: "", conta: "Conta corrente", conta_destino: "Poupança", pessoa: "", centro_custo: "",
      forma_pagamento: "", observacao: "Reserva do mês",
    },
  ];
  const linhas = [COLUNAS.join(";"), ...exemplos.map((e) => COLUNAS.map((c) => campoCsv(e[c])).join(";"))];
  return `﻿${linhas.join("\r\n")}\r\n`;
}
