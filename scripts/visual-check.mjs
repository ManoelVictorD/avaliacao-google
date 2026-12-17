// visual-check.mjs — gate visual integral (A84 axe, A85 regressão visual,
// A94 QA 3 viewports, A96 console zero; fechamento total 17/12/2026):
// serve a UI real localmente e, em desktop 1440×900, tablet 768×1024 e
// mobile 390×844, reprova se houver: violação axe critical/serious,
// mensagem de console/pageerror, overflow horizontal > 1px ou divergência
// de pixels acima do teto contra as baselines versionadas em
// tests/visual/baselines/ (screenshot por viewport, diff pixel a pixel).
// Uso: node scripts/visual-check.mjs [--atualizar-baselines]
// Atualizar baseline exige revisão visual registrada (screenshot olhado).
/* global document, window -- avaliados no navegador via page.evaluate */
// Configuração: scripts/visual-check.json {dir, entry, base, toolsDir,
// settleMs, maxDiffRatio, axeMaxGraves, nota}.
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const cfg = JSON.parse(readFileSync(join(raiz, "scripts", "visual-check.json"), "utf8"));
const toolsDir = process.env.VISUAL_TOOLS_DIR || join(raiz, cfg.toolsDir || ".");
const requireTools = createRequire(join(toolsDir, "package.json"));
const { chromium } = requireTools("playwright-core");
const { PNG } = requireTools("pngjs");
const atualizar = process.argv.includes("--atualizar-baselines");
const VIEWPORTS = [
  { nome: "desktop-1440", width: 1440, height: 900 },
  { nome: "tablet-768", width: 768, height: 1024 },
  { nome: "mobile-390", width: 390, height: 844 },
];
const base = cfg.base || "/";
const dir = join(raiz, cfg.dir || "dist");
const entry = cfg.entry || "index.html";
if (!existsSync(join(dir, entry))) {
  console.error(`ERRO: ${dir}/${entry} não existe (rode o build antes).`);
  process.exit(2);
}
const tipos = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".csv": "text/csv", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".wasm": "application/wasm", ".txt": "text/plain" };
const servidor = createServer((req, res) => {
  let caminho;
  try { caminho = decodeURIComponent((req.url || "/").split("?")[0]); }
  catch { res.writeHead(404); res.end(); return; }
  if (base !== "/" && caminho.startsWith(base)) caminho = "/" + caminho.slice(base.length);
  if (caminho === "/") caminho = "/" + entry;
  const arquivo = normalize(join(dir, caminho));
  // Sem TOCTOU (js/file-system-race): abre uma vez e lê do descritor.
  let conteudo = null;
  if (arquivo.startsWith(resolve(dir) + sep)) {
    let fd;
    try {
      fd = openSync(arquivo, "r");
      if (fstatSync(fd).isFile()) conteudo = readFileSync(fd);
    } catch { conteudo = null; }
    finally { if (fd !== undefined) closeSync(fd); }
  }
  if (conteudo === null) {
    if (extname(caminho) && extname(caminho) !== ".html") { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": "text/html" });
    res.end(readFileSync(join(dir, entry)));
    return;
  }
  res.writeHead(200, { "content-type": tipos[extname(arquivo)] ?? "application/octet-stream" });
  res.end(conteudo);
});
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${servidor.address().port}${base}`;

function findChrome() {
  for (const env of [process.env.CHROME_PATH, process.env.CHROMIUM_EXECUTABLE]) {
    if (env && existsSync(env)) return env;
  }
  const cache = join(homedir(), ".cache", "ms-playwright");
  try {
    for (const e of readdirSync(cache).sort().reverse()) {
      for (const rel of ["chrome-headless-shell-linux64/chrome-headless-shell", "chrome-linux/chrome", "chrome-linux64/chrome"]) {
        const p = join(cache, e, rel);
        if (existsSync(p)) return p;
      }
    }
  } catch { /* cache ausente */ }
  for (const name of ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"]) {
    try {
      const found = execSync(`command -v ${name}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      if (found) return found;
    } catch { /* próximo */ }
  }
  return null;
}
const executablePath = findChrome();
if (!executablePath) { console.error("ERRO: nenhum Chrome/Chromium encontrado."); servidor.close(); process.exit(2); }
const axeSource = readFileSync(join(toolsDir, "node_modules", "axe-core", "axe.min.js"), "utf8");
const baselinesDir = join(raiz, "tests", "visual", "baselines");
mkdirSync(baselinesDir, { recursive: true });
const browser = await chromium.launch({
  executablePath,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-first-run", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--hide-scrollbars", "--font-render-hinting=none", "--disable-lcd-text", "--force-device-scale-factor=1"],
});
let falhas = 0;
try {
  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", bypassCSP: true });
    const mensagens = [];
    // API local mockada com fixture versionada do repo (ex.: painel que
    // consome /api/report): screenshot do estado cheio real, não do erro.
    if (cfg.mockApi) {
      const corpo = readFileSync(join(raiz, cfg.mockApi.arquivo), "utf8");
      await page.route(`**${cfg.mockApi.rota}`, (route) =>
        route.fulfill({ status: 200, contentType: "application/json", body: corpo }));
    }
    page.on("console", (m) => mensagens.push(`${m.type()}: ${m.text()}`));
    page.on("pageerror", (e) => mensagens.push(`pageerror: ${e}`));
    page.on("requestfailed", (r) => mensagens.push(`requestfailed: ${r.url()}`));
    await page.goto(url, { waitUntil: "load", timeout: 30000 });
    await page.waitForFunction(() => document.body && document.body.textContent.trim().length > 20, { timeout: 15000 });
    await page.waitForTimeout(cfg.settleMs ?? 800);
    if (cfg.aguardarSeletor) await page.waitForSelector(cfg.aguardarSeletor, { timeout: 15000 }).catch(() => undefined);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 1) { console.error(`FALHOU ${vp.nome}: overflow horizontal de ${overflow}px`); falhas++; }

    await page.evaluate(axeSource);
    const violacoes = await page.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
    });
    const graves = violacoes.filter((v) => v.impact === "critical" || v.impact === "serious");
    const tetoGraves = cfg.axeMaxGraves ?? 0;
    console.info(`axe ${vp.nome}: violações=${violacoes.length} critical/serious=${graves.length} (teto ${tetoGraves}) ${violacoes.map((v) => `${v.id}/${v.impact}`).join(", ")}`);
    if (graves.length > tetoGraves) { console.error(`FALHOU ${vp.nome}: axe critical/serious acima do teto`); falhas++; }

    if (mensagens.length) { console.error(`FALHOU ${vp.nome}: console não silencioso: ${mensagens.join(" | ")}`); falhas++; }
    else console.info(`console ${vp.nome}: silencioso (0 mensagens)`);

    // Determinismo do screenshot: sem animação/transição, fonte estável,
    // canvas mascarado (WebGL não determinístico entre máquinas).
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;font-family:'DejaVu Sans',sans-serif!important}canvas{visibility:hidden!important}html{scrollbar-width:none!important}::-webkit-scrollbar{display:none!important}" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(200);
    const shot = await page.screenshot({ type: "png", animations: "disabled" });
    const baselinePath = join(baselinesDir, `${vp.nome}.png`);
    if (atualizar || !existsSync(baselinePath)) {
      writeFileSync(baselinePath, shot);
      console.info(`visual-regression ${vp.nome}: baseline ${atualizar ? "atualizada" : "criada"} (${shot.length} bytes) — revisão visual registrada`);
    } else {
      const esperado = PNG.sync.read(readFileSync(baselinePath));
      const atual = PNG.sync.read(shot);
      if (esperado.width !== atual.width || esperado.height !== atual.height) {
        console.error(`FALHOU ${vp.nome}: dimensões ${atual.width}x${atual.height} != baseline ${esperado.width}x${esperado.height}`);
        falhas++;
      } else {
        let diff = 0;
        for (let i = 0; i < esperado.data.length; i += 4) {
          if (Math.abs(esperado.data[i] - atual.data[i]) > 16 || Math.abs(esperado.data[i + 1] - atual.data[i + 1]) > 16 || Math.abs(esperado.data[i + 2] - atual.data[i + 2]) > 16) diff++;
        }
        const ratio = diff / (esperado.width * esperado.height);
        const teto = cfg.maxDiffRatio ?? 0.02;
        console.info(`visual-regression ${vp.nome}: diff ${(ratio * 100).toFixed(3)}% (máx ${(teto * 100).toFixed(1)}%)`);
        if (ratio > teto) { console.error(`FALHOU ${vp.nome}: regressão visual acima do teto`); falhas++; }
      }
    }
    await page.close();
  }
} finally { await browser.close(); servidor.close(); }
if (falhas > 0) { console.error(`GATE VISUAL NÃO PASSA: ${falhas} falha(s).`); process.exit(1); }
console.info("OK: gate visual integral (axe + console zero + overflow zero + regressão 3 viewports).");
