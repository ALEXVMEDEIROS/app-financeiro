// Roda o app no computador ligado ao banco de TESTE (homologação), na porta 3001.
// Uso: node scripts/dev-homolog.mjs   (as variáveis vêm de .env.homolog.local)
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const env = { ...process.env };
for (const linha of readFileSync(new URL("../.env.homolog.local", import.meta.url), "utf8").split(/\r?\n/)) {
  const m = linha.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}
if (!env.NEXT_PUBLIC_SUPABASE_URL?.includes("vrphyuecrarshififyfl")) {
  console.error("Este script só roda com o banco de teste.");
  process.exit(1);
}
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
spawn("npx.cmd", ["next", "dev", "-p", "3001"], { stdio: "inherit", env, shell: true });
