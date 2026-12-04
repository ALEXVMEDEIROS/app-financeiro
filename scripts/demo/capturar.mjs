// Captura as telas do app (login de demonstração, dados fictícios) com o Edge sem janela.
// Uso: node scripts/demo/capturar.mjs <pasta-de-saida> [nome=/caminho@seletor,...]
// Sem a lista, tira as telas da página inicial. Com "@seletor", rola até o elemento antes da foto.
// Antes: build e "next start -p 3100" com NEXT_PUBLIC_SUPABASE_URL e _PUBLISHABLE_KEY da HOMOLOGAÇÃO;
// depois, um build normal. As imagens escolhidas vão para public/telas/.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const SAIDA = process.argv[2];
const BASE = "http://localhost:3100";
const env = Object.fromEntries(
  readFileSync("C:/Projetos/app-financeiro/.env.demo.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
mkdirSync(SAIDA, { recursive: true });
const perfil = join(tmpdir(), `sv-captura-${Date.now()}`);
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", [
  "--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${perfil}`, "--no-first-run", "--hide-scrollbars", "about:blank",
]);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

let alvo;
for (let i = 0; i < 40 && !alvo; i++) {
  await espera(250);
  try {
    const lista = await (await fetch("http://127.0.0.1:9333/json")).json();
    alvo = lista.find((t) => t.type === "page");
  } catch {}
}
if (!alvo) throw new Error("Edge não abriu");
const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0;
const pendentes = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pendentes.has(m.id)) { pendentes.get(m.id)(m); pendentes.delete(m.id); }
});
const cdp = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  pendentes.set(id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const avaliar = async (expr) => (await cdp("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result.value;
async function ir(caminho) {
  await cdp("Page.navigate", { url: BASE + caminho });
  for (let i = 0; i < 60; i++) {
    await espera(250);
    if ((await avaliar("document.readyState")) === "complete") break;
  }
  await espera(1500);
}
async function tamanho(largura, altura, escala, celular) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: largura, height: altura, deviceScaleFactor: escala, mobile: celular });
}
async function foto(nome) {
  const { data } = await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  writeFileSync(join(SAIDA, nome), Buffer.from(data, "base64"));
  console.log("ok", nome);
}

await cdp("Page.enable");
await cdp("Runtime.enable");
await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
await tamanho(1280, 800, 1, false);

// Login de demonstração
await ir("/entrar");
await avaliar(`document.getElementById("email").focus()`);
await cdp("Input.insertText", { text: env.DEMO_EMAIL });
await avaliar(`document.getElementById("senha").focus()`);
await cdp("Input.insertText", { text: env.DEMO_SENHA });
await avaliar(`document.getElementById("senha").form.querySelector('button[type="submit"]').click()`);
for (let i = 0; i < 40; i++) {
  await espera(250);
  if (!(await avaliar("location.pathname")).startsWith("/entrar")) break;
}
let onde = await avaliar("location.pathname");
if (onde.startsWith("/entrar")) throw new Error("login de demonstração não entrou");
// Versão nova dos termos: o login de demonstração aceita (só na homologação).
await ir("/painel");
onde = await avaliar("location.pathname");
if (onde.startsWith("/aceitar-termos")) {
  await avaliar(`(() => { const f = document.querySelector('form:has(input[type="checkbox"])'); f.querySelector('input[type="checkbox"]').click(); f.querySelector('button[type="submit"]').click(); })()`);
  for (let i = 0; i < 40; i++) {
    await espera(250);
    if (!(await avaliar("location.pathname")).startsWith("/aceitar-termos")) break;
  }
  onde = await avaliar("location.pathname");
  if (onde.startsWith("/aceitar-termos")) throw new Error("aceite dos termos não passou");
}

const PADRAO = [
  ["painel", "/painel"],
  ["lancamentos", "/lancamentos"],
  ["resultado", "/relatorios/resultado"],
  ["fluxo", "/relatorios/fluxo"],
  ["contas", "/contas"],
];
const TELAS = process.argv[3]
  ? process.argv[3].split(",").map((t) => [t.slice(0, t.indexOf("=")), t.slice(t.indexOf("=") + 1)])
  : PADRAO;
async function rolar(caminho) {
  const [, seletor] = caminho.split("@");
  if (seletor) await avaliar(`document.querySelector(${JSON.stringify(seletor)})?.scrollIntoView({ block: "start" }); window.scrollBy(0, -88)`); // a barra do topo fica fixa
  await espera(300);
}
for (const [nome, caminho] of TELAS) {
  await tamanho(1280, 800, 1.5, false);
  await ir(caminho.split("@")[0]);
  await rolar(caminho);
  await foto(`${nome}-computador.png`);
  await tamanho(390, 844, 2, true);
  await ir(caminho.split("@")[0]);
  await rolar(caminho);
  await foto(`${nome}-celular.png`);
}

ws.close();
edge.kill();
await espera(800);
try { rmSync(perfil, { recursive: true, force: true }); } catch {}
