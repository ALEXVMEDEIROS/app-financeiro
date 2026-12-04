// Abre (decifra) uma cópia de segurança do Sobra Vida, para conferir ou restaurar.
//
// Uso:  npm run abrir-copia -- "C:\Users\...\Sobra Vida - copias\2026-12-04_1800"
//
// Os arquivos abertos vão para uma pasta irmã com "_aberta" no nome (ex.: 2026-12-04_1800_aberta),
// que tem dados pessoais em texto: apague-a assim que terminar. O copia-banco também a apaga
// sozinho depois de 30 dias. A pasta nunca pode ficar dentro do projeto.

import { mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { EXTENSAO, decifrar, senhaDasCopias } from "./cifra-copia.mjs";

const PROJETO = resolve(import.meta.dirname, "..");
const origem = process.argv[2] && resolve(process.argv[2]);
if (!origem || !existsSync(origem)) {
  console.error('Informe a pasta da cópia: npm run abrir-copia -- "<pasta da cópia>"');
  process.exit(1);
}
const destino = `${origem}_aberta`;
const dentro = relative(PROJETO, destino);
if (!dentro.startsWith("..") && !isAbsolute(dentro)) {
  console.error("A cópia aberta tem dados pessoais e não pode ficar dentro da pasta do projeto.");
  process.exit(1);
}

const senha = senhaDasCopias();
const cifrados = readdirSync(origem).filter((a) => a.endsWith(EXTENSAO));
if (cifrados.length === 0) {
  console.error("Nenhum arquivo cifrado nessa pasta.");
  process.exit(1);
}
mkdirSync(destino, { recursive: true });

const resumo = existsSync(join(origem, "_resumo.json")) ? JSON.parse(readFileSync(join(origem, "_resumo.json"), "utf8")) : null;
for (const a of cifrados) {
  const texto = decifrar(readFileSync(join(origem, a)), senha).toString("utf8");
  const linhas = JSON.parse(texto).length;
  const tabela = a.slice(0, -EXTENSAO.length - ".json".length).replace("auth_users", "auth.users");
  const esperado = resumo?.tabelas?.[tabela];
  if (esperado !== undefined && esperado !== linhas) {
    throw new Error(`${tabela}: ${linhas} linhas, o resumo diz ${esperado}.`);
  }
  writeFileSync(join(destino, a.slice(0, -EXTENSAO.length)), texto, "utf8");
  console.log(`${tabela.padEnd(20)} ${String(linhas).padStart(6)} linhas`);
}
if (resumo) copyFileSync(join(origem, "_resumo.json"), join(destino, "_resumo.json"));
console.log(`\nCópia ${basename(origem)} aberta e conferida em:\n${destino}\nApague essa pasta quando terminar.`);
