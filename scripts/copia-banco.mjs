// Cópia de segurança dos dados do Sobra Vida (só leitura no banco).
//
// Uso:  npm run copia-banco                      → salva em Documentos\Sobra Vida - copias
//       npm run copia-banco -- "D:\X"            → salva na pasta indicada
//       npm run copia-banco -- --cifrar-antigas  → também cifra as cópias antigas em texto aberto
//
// Segunda cópia na nuvem (pedido do dono, 10/12/2026): a pasta cifrada também vai para
// G:\Meu Drive\Sobra Vida - copias (Google Drive), se o Drive estiver no computador.
// Outra pasta: SOBRA_VIDA_COPIA_NUVEM=<pasta> no .env.copia.local; "nao" desliga.
// Só vai a cópia CIFRADA: as abertas (_aberta) nunca saem do computador.
//
// A estrutura do banco já está guardada no Git (supabase/migrations); aqui ficam os DADOS,
// um arquivo por tabela, CIFRADO com senha (scripts/cifra-copia.mjs; para abrir:
// npm run abrir-copia), mais um resumo aberto só com a contagem de linhas e a versão do código.
// A cópia contém dados pessoais: fica FORA do projeto e nunca vai para o GitHub.

import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve, relative, isAbsolute } from "node:path";
import { gravarCifrado, senhaDasCopias } from "./cifra-copia.mjs";

const PROJETO = resolve(import.meta.dirname, "..");
const argumentos = process.argv.slice(2);
const CIFRAR_ANTIGAS = argumentos.includes("--cifrar-antigas");
const PASTA_ESCOLHIDA = argumentos.find((a) => !a.startsWith("--"));
// Antes de ler o banco: sem senha, não há cópia.
const SENHA = senhaDasCopias({ criarSeFaltar: true });

// Tabelas do esquema public, na ordem em que teriam de ser restauradas (pais antes dos filhos).
const ORDEM = [
  "perfis",
  "grupos",
  "categorias",
  "centros_custo",
  "formas_pagamento",
  "empresas", // antes das contas e dos bens, que apontam para a empresa (R24)
  "contas_financeiras",
  "pessoas",
  "bens",
  "avaliacoes_bens",
  "importacoes",
  "dividas", // antes dos lançamentos: as prestações apontam para a dívida (R22)
  "contas_fixas",
  "imoveis_venda", // investimento em imóveis: depois dos bens e antes dos lançamentos, que apontam para ele
  "lancamentos",
  "limites_gastos",
  "saldos_dividas",
  "ativos", // carteira de investimentos (R14)
  "operacoes_ativos", // depois dos lançamentos: o provento pode apontar para a receita
  "cotacoes_ativos",
  "titulos_renda_fixa", // renda fixa (R14, etapa 3)
  "movimentos_renda_fixa",
  "vendas_imoveis", // antes dos gastos, que podem apontar para uma venda
  "gastos_imoveis",
  "planos_futuro", // Pensando no futuro (R18, etapa 2)
];

function consultar(sql) {
  // Uma linha de comando só: o SQL vem deste script, nunca de fora.
  const r = spawnSync(`npx.cmd supabase db query --remote --read-only --output-format json ${sql}`, {
    cwd: PROJETO,
    encoding: "utf8",
    shell: true,
    maxBuffer: 512 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`Consulta falhou:\n${r.stderr || r.stdout}`);
  const inicio = r.stdout.indexOf("{");
  return JSON.parse(r.stdout.slice(inicio)).rows;
}

const aspas = (sql) => `"${sql.replace(/"/g, '\\"')}"`;
const q = (sql) => consultar(aspas(sql));

// Confere se apareceu tabela nova que ainda não está na lista: melhor falhar do que copiar pela metade.
const existentes = q(
  "select table_name as t from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1",
).map((l) => l.t);
const faltando = existentes.filter((t) => !ORDEM.includes(t));
if (faltando.length > 0) {
  console.error(`Tabelas novas fora da cópia: ${faltando.join(", ")}. Inclua-as em ORDEM no script.`);
  process.exit(1);
}

const carimbo = new Date()
  .toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" })
  .replace(" ", "_")
  .replace(/:/g, "")
  .slice(0, 15);
const base = PASTA_ESCOLHIDA ? resolve(PASTA_ESCOLHIDA) : join(homedir(), "Documents", "Sobra Vida - copias");
const pasta = join(base, carimbo);
const dentro = relative(PROJETO, pasta);
if (!dentro.startsWith("..") && !isAbsolute(dentro)) {
  console.error("A cópia tem dados pessoais e não pode ficar dentro da pasta do projeto.");
  process.exit(1);
}
mkdirSync(pasta, { recursive: true });

const resumo = { criada_em: new Date().toISOString(), commit: "", cifrada: "AES-256-GCM (npm run abrir-copia)", tabelas: {} };
try {
  resumo.commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: PROJETO, encoding: "utf8" }).trim();
} catch {}

for (const tabela of [...ORDEM.filter((t) => existentes.includes(t)), "auth.users"]) {
  // Dos usuários, só o necessário para religar os dados a cada login (sem senhas).
  const origem = tabela === "auth.users" ? "(select id, email, created_at from auth.users) t" : `public.${tabela} t`;
  const [{ dados }] = q(`select coalesce(json_agg(t), '[]'::json) as dados from ${origem}`);
  const [{ n }] = q(`select count(*)::int as n from ${origem}`);
  if (dados.length !== n) throw new Error(`${tabela}: copiadas ${dados.length} de ${n} linhas.`);
  const arquivo = `${tabela.replace(".", "_")}.json`;
  const texto = JSON.stringify(dados, null, 1);
  if (JSON.parse(texto).length !== n) throw new Error(`${tabela}: conteúdo não confere.`);
  // Grava só a versão cifrada e confere abrindo de novo.
  gravarCifrado(join(pasta, arquivo), texto, SENHA);
  resumo.tabelas[tabela] = n;
  console.log(`${tabela.padEnd(20)} ${String(n).padStart(6)} linhas`);
}

writeFileSync(join(pasta, "_resumo.json"), JSON.stringify(resumo, null, 2), "utf8");
console.log(`\nCópia conferida e salva (cifrada) em:\n${pasta}`);

// Política de privacidade (versão 2): cópias de segurança ficam no máximo 30 dias.
// Só depois de a cópia nova estar conferida, apaga as pastas de cópia (nome
// aaaa-mm-dd_hhmm, e as abertas por abrir-copia, com _aberta) com mais de 30 dias.
// Outras pastas nunca são tocadas.
const LIMITE_DIAS = 30;
function apagarAntigas(dir, onde) {
  for (const nome of readdirSync(dir)) {
    const m = nome.match(/^(\d{4})-(\d{2})-(\d{2})_\d{4}(_aberta)?$/);
    if (!m) continue;
    const dias = (Date.now() - Date.UTC(+m[1], +m[2] - 1, +m[3])) / 86_400_000;
    if (dias > LIMITE_DIAS) {
      rmSync(join(dir, nome), { recursive: true, force: true });
      console.log(`Cópia antiga apagada${onde} (mais de ${LIMITE_DIAS} dias): ${nome}`);
    }
  }
}
apagarAntigas(base, "");

// Segunda cópia, no Google Drive: só as pastas cifradas (aaaa-mm-dd_hhmm), nunca as abertas.
function pastaDaNuvem() {
  let escolhida = process.env.SOBRA_VIDA_COPIA_NUVEM;
  if (!escolhida) {
    try {
      const linha = readFileSync(join(PROJETO, ".env.copia.local"), "utf8").split(/\r?\n/).find((l) => l.startsWith("SOBRA_VIDA_COPIA_NUVEM="));
      escolhida = linha?.slice("SOBRA_VIDA_COPIA_NUVEM=".length).trim();
    } catch {}
  }
  if (escolhida?.toLowerCase() === "nao") return null;
  if (escolhida) return resolve(escolhida);
  return existsSync("G:\\Meu Drive") ? join("G:\\Meu Drive", "Sobra Vida - copias") : null;
}
const nuvem = PASTA_ESCOLHIDA ? null : pastaDaNuvem();
if (nuvem) {
  try {
    mkdirSync(nuvem, { recursive: true });
    // Leva também as cifradas dos últimos 30 dias que ainda não estão lá.
    for (const nome of readdirSync(base)) {
      if (!/^\d{4}-\d{2}-\d{2}_\d{4}$/.test(nome) || existsSync(join(nuvem, nome))) continue;
      const arquivos = readdirSync(join(base, nome));
      if (arquivos.some((a) => a.endsWith(".json") && a !== "_resumo.json")) continue; // cópia antiga ainda aberta: não sobe
      cpSync(join(base, nome), join(nuvem, nome), { recursive: true });
      console.log(`Copiada para o Google Drive: ${nome}`);
    }
    apagarAntigas(nuvem, " do Google Drive");
    console.log(`Segunda cópia (cifrada) no Google Drive: ${join(nuvem, carimbo)}`);
  } catch (e) {
    console.error(`Aviso: não foi possível copiar para o Google Drive (${e.message}). A cópia no computador está feita.`);
  }
} else if (!PASTA_ESCOLHIDA) {
  console.log("Aviso: Google Drive não encontrado; a cópia ficou só no computador.");
}

// Cópias feitas antes de 04/12/2026 estavam em texto aberto: cifra cada arquivo,
// confere abrindo de novo e só então apaga o arquivo aberto.
if (CIFRAR_ANTIGAS) {
  for (const nome of readdirSync(base)) {
    if (!/^\d{4}-\d{2}-\d{2}_\d{4}$/.test(nome)) continue;
    const dir = join(base, nome);
    const abertos = readdirSync(dir).filter((a) => a.endsWith(".json") && a !== "_resumo.json");
    for (const a of abertos) {
      gravarCifrado(join(dir, a), readFileSync(join(dir, a), "utf8"), SENHA);
      rmSync(join(dir, a));
    }
    if (abertos.length) console.log(`Cópia antiga cifrada: ${nome} (${abertos.length} arquivos)`);
  }
}
