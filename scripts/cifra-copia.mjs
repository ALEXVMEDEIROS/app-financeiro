// Cifra das cópias de segurança do banco (ponto do ROPA, 04/12/2026).
// AES-256-GCM, chave derivada da senha com scrypt; cada arquivo tem sal e IV próprios.
// Formato do arquivo .cifrado: "SVC1" | sal (16) | iv (12) | etiqueta (16) | dados cifrados.
//
// A senha vem de SOBRA_VIDA_SENHA_COPIA ou do arquivo .env.copia.local na raiz do projeto
// (fora do Git, pelo .gitignore). Se não existir, uma senha forte é criada e gravada nesse
// arquivo; o dono deve guardá-la também no gerenciador de senhas: sem ela, as cópias não abrem.

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const MAGICO = Buffer.from("SVC1");
const PROJETO = resolve(import.meta.dirname, "..");
export const ARQUIVO_SENHA = join(PROJETO, ".env.copia.local");
export const EXTENSAO = ".cifrado";

const chave = (senha, sal) => scryptSync(senha, sal, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

/** Senha das cópias. Com `criarSeFaltar`, cria uma nova e avisa (sem mostrá-la). */
export function senhaDasCopias({ criarSeFaltar = false } = {}) {
  if (process.env.SOBRA_VIDA_SENHA_COPIA) return process.env.SOBRA_VIDA_SENHA_COPIA;
  if (existsSync(ARQUIVO_SENHA)) {
    const linha = readFileSync(ARQUIVO_SENHA, "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith("SOBRA_VIDA_SENHA_COPIA="));
    const senha = linha?.slice("SOBRA_VIDA_SENHA_COPIA=".length).trim();
    if (senha) return senha;
  }
  if (!criarSeFaltar) {
    throw new Error(`Senha das cópias não encontrada (${ARQUIVO_SENHA} ou SOBRA_VIDA_SENHA_COPIA).`);
  }
  const senha = randomBytes(24).toString("base64url");
  writeFileSync(
    ARQUIVO_SENHA,
    "# Senha das cópias de segurança do Sobra Vida. Guarde também no seu gerenciador de senhas:\n" +
      "# sem ela, nenhuma cópia cifrada pode ser aberta. Nunca envie este arquivo a ninguém.\n" +
      `SOBRA_VIDA_SENHA_COPIA=${senha}\n`,
    { encoding: "utf8", flag: "wx" },
  );
  console.log(`\nSenha nova das cópias criada em ${ARQUIVO_SENHA}.`);
  console.log("Abra esse arquivo e guarde a senha também no seu gerenciador de senhas.\n");
  return senha;
}

export function cifrar(dados, senha) {
  const sal = randomBytes(16);
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(senha, sal), iv);
  const cifrado = Buffer.concat([c.update(dados), c.final()]);
  return Buffer.concat([MAGICO, sal, iv, c.getAuthTag(), cifrado]);
}

export function decifrar(arquivo, senha) {
  if (!arquivo.subarray(0, 4).equals(MAGICO)) throw new Error("Arquivo não é uma cópia cifrada do Sobra Vida.");
  const sal = arquivo.subarray(4, 20);
  const iv = arquivo.subarray(20, 32);
  const etiqueta = arquivo.subarray(32, 48);
  const d = createDecipheriv("aes-256-gcm", chave(senha, sal), iv);
  d.setAuthTag(etiqueta);
  try {
    return Buffer.concat([d.update(arquivo.subarray(48)), d.final()]);
  } catch {
    throw new Error("Não foi possível abrir: senha errada ou arquivo danificado.");
  }
}

/** Grava `conteudo` cifrado em `caminho + .cifrado` e confere abrindo de novo. */
export function gravarCifrado(caminho, conteudo, senha) {
  const dados = Buffer.from(conteudo, "utf8");
  writeFileSync(caminho + EXTENSAO, cifrar(dados, senha));
  const relido = decifrar(readFileSync(caminho + EXTENSAO), senha);
  if (!relido.equals(dados)) throw new Error(`${caminho}: arquivo cifrado não confere.`);
}
