/**
 * Gera os prints do manual em docs/manual/ (app em localhost:3000, contas do smoke).
 * Cria uma negociação de exemplo ("Maria Souza") no banco em uso.
 */
import { resolve } from "node:path";
import { chromium } from "playwright";
try { process.loadEnvFile(resolve(import.meta.dirname, "..", ".smoke-credenciais.local")); } catch { /* usa o ambiente */ }
const base = process.env.APP_URL ?? "http://localhost:3000";
const pasta = resolve(import.meta.dirname, "..", "docs", "manual");
const foto = (n: string) => ({ path: resolve(pasta, n) });

const browser = await chromium.launch();
// Só nas capturas: tira o selo do Next (modo dev) e deixa a barra fixa no fluxo da página.
const limpar = `document.addEventListener("DOMContentLoaded",()=>{const s=document.createElement("style");s.textContent="nextjs-portal{display:none!important}.rodape-fixo{position:static!important;box-shadow:none!important}";document.head.appendChild(s)})`;
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.addInitScript(limpar);
  const p = await ctx.newPage();

  await p.goto(`${base}/login`);
  await p.fill("#email", "smoke-vendedor@teste.com");
  await p.screenshot(foto("01-login.png"));
  await p.fill("#senha", process.env.V1_PW!);
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login")), p.click("button[type=submit]")]);
  await p.screenshot(foto("02-inicio.png"));

  await p.goto(`${base}/negociacoes/nova`);
  await p.fill("#nome", "Maria Souza"); await p.fill("#celular", "(11) 98888-7777"); await p.fill("#email", "maria@exemplo.com");
  await p.selectOption("#uf", "SP"); await p.selectOption("#tipo", "carro");
  await p.fill("#marca", "Hyundai"); await p.fill("#modelo", "Creta Attitude 1.6 16V Flex Aut."); await p.fill("#ano_modelo", "2018"); await p.fill("#valor_fipe", "77.829,00");
  await p.screenshot({ ...foto("03-nova-negociacao.png"), fullPage: true });
  await p.click("text=Criar negociação e cotar"); await p.waitForURL(/negociacoes\/[0-9a-f-]{36}/);
  await p.waitForSelector("text=Principal");
  await p.screenshot({ ...foto("04-cotador.png"), fullPage: true });

  await p.selectOption("#cupom", "10"); await p.waitForURL(/cupom=10/);
  await p.check("input[name=plano][value=principal]"); await p.waitForURL(/plano=principal/);
  const adicional = p.locator("input[name=ad__principal]").first();
  if (await adicional.count()) { await adicional.check(); await p.waitForURL(/ad__principal=/); }
  await p.fill("input[name=adesao__principal]", "200,00"); await p.locator("input[name=adesao__principal]").blur(); await p.waitForURL(/adesao__principal=200/);
  await p.screenshot({ ...foto("05-ajustes.png"), fullPage: true });

  await p.click("text=Gerar cotação"); await p.waitForSelector(".aviso.ok");
  await p.locator("table").last().scrollIntoViewIfNeeded();
  await p.screenshot({ ...foto("06-cotacao-gerada.png"), fullPage: true });

  const href = (await p.locator("table a", { hasText: "Abrir proposta" }).first().getAttribute("href"))!;
  const ctxAnon = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  await ctxAnon.addInitScript(limpar);
  const anon = await ctxAnon.newPage();
  await anon.goto(href);
  await anon.screenshot({ ...foto("07-proposta.png"), fullPage: true });
  const ctxCel = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  await ctxCel.addInitScript(limpar);
  const cel = await ctxCel.newPage();
  await cel.goto(href);
  await cel.screenshot({ ...foto("08-proposta-celular.png") });

  await p.goto(`${base}/negociacoes`);
  await p.screenshot({ ...foto("09-funil.png"), fullPage: true });
  await p.goto(`${base}/cotacoes`);
  await p.screenshot({ ...foto("10-cotacoes.png"), fullPage: true });
  console.log("Prints gerados em docs/manual/");
} finally { await browser.close(); }
