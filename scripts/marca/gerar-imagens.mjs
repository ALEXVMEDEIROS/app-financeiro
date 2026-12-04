// Gera as imagens da marca que não são telas do app:
//   public/previa.jpg          prévia do link (WhatsApp, redes), 1200 x 630, em JPG: o WhatsApp
//                              não mostrava a versão PNG com paleta de cores
//   public/icone-192.png e icone-512.png              ícones do app instalado
//   public/icone-mascara-512.png                      ícone "maskable" (Android recorta em círculo)
// Uso: node scripts/marca/gerar-imagens.mjs
// A prévia é desenhada em HTML e fotografada pelo Edge sem janela, para usar as
// mesmas fontes do site (Manrope e Inter, do Google Fonts).
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import sharp from "sharp";

const PUBLICO = resolve(import.meta.dirname, "../../public");
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

// Mesmo desenho de src/app/icon.svg e src/components/marca.tsx.
const S = `<path d="M64 35 C61 25 37 24 36 39 C35 52 67 50 67 64 C67 80 38 81 34 70" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round"/><path d="M64 35 C66 21 78 14 89 13 C89 26 80 35 64 35 Z" fill="#c9a46a"/><path d="M67 32 L84 18" stroke="#16213a" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/>`;
const simbolo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104"><rect width="104" height="104" rx="24" fill="#16213a"/>${S}</svg>`;
// Maskable: fundo cheio e o S dentro da "zona segura" (80% do centro).
const mascara = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 104"><rect width="104" height="104" fill="#16213a"/><g transform="translate(15.6 15.6) scale(0.7)">${S}</g></svg>`;

for (const lado of [192, 512]) {
  await sharp(Buffer.from(simbolo)).resize(lado, lado).png().toFile(join(PUBLICO, `icone-${lado}.png`));
}
await sharp(Buffer.from(mascara)).resize(512, 512).png().toFile(join(PUBLICO, "icone-mascara-512.png"));

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500&family=Manrope:wght@800&display=block" rel="stylesheet">
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body { background: #f6f5f2; font-family: Inter, sans-serif; color: #1b2130; position: relative; }
  .faixa { position: absolute; left: 0; top: 0; bottom: 0; width: 24px; background: #223154; }
  .faixa::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 180px; background: #a8834e; }
  .conteudo { position: absolute; left: 110px; top: 0; bottom: 0; right: 80px; display: flex; flex-direction: column; justify-content: center; gap: 34px; }
  .marca { display: flex; align-items: center; gap: 34px; }
  .marca svg { width: 168px; height: 168px; }
  .nome { font-family: Manrope, sans-serif; font-weight: 800; font-size: 118px; letter-spacing: -3px; color: #16213a; }
  .nome span { color: #a8834e; }
  .frase { font-family: Manrope, sans-serif; font-weight: 800; font-size: 54px; letter-spacing: -1px; color: #223154; }
  .texto { font-size: 32px; color: #5b6170; line-height: 1.35; max-width: 900px; }
  .site { position: absolute; right: 80px; bottom: 48px; font-size: 28px; font-weight: 500; color: #8a6a3b; }
</style></head><body>
<div class="faixa"></div>
<div class="conteudo">
  <div class="marca">${simbolo}<div class="nome">Sobra <span>Vida</span></div></div>
  <div class="frase">Finanças em ordem. Sobra mais vida.</div>
  <div class="texto">Controle financeiro pessoal para profissionais liberais e autônomos.</div>
</div>
<div class="site">sobravida.com.br</div>
</body></html>`;

const pasta = mkdtempSync(join(tmpdir(), "sv-previa-"));
const arquivo = join(pasta, "previa.html");
writeFileSync(arquivo, html, "utf8");
const foto = join(pasta, "previa.png");
execFileSync(EDGE, [
  "--headless=new", "--hide-scrollbars", "--no-first-run", `--user-data-dir=${join(pasta, "perfil")}`,
  "--window-size=1200,630", "--virtual-time-budget=8000", `--screenshot=${foto}`, `file:///${arquivo.replace(/\\/g, "/")}`,
], { stdio: "ignore" });
// Garante 1200 x 630 exatos; JPG comum (sem progressivo), o formato mais aceito pelo WhatsApp.
await sharp(foto).resize(1200, 630, { fit: "cover", position: "left top" }).flatten({ background: "#f6f5f2" }).jpeg({ quality: 88, progressive: false, mozjpeg: false }).toFile(join(PUBLICO, "previa.jpg"));
rmSync(pasta, { recursive: true, force: true });
console.log("ok: previa.jpg, icone-192.png, icone-512.png, icone-mascara-512.png");
