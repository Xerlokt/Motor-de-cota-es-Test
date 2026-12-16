/**
 * Fluxo da Fase 5 no navegador (app em localhost:3000).
 * Senhas: V1_PW, V2_PW, ADMIN_PW (do ambiente ou de .smoke-credenciais.local).
 */
import { resolve } from "node:path";
import { chromium, type Page } from "playwright";
// Contas dedicadas ao smoke (smoke-*@teste.com); senhas em .smoke-credenciais.local (fora do Git).
try { process.loadEnvFile(resolve(import.meta.dirname, "..", ".smoke-credenciais.local")); } catch { /* usa o ambiente */ }
const base = process.env.APP_URL ?? "http://localhost:3000";
const falhas: string[] = [];
const ok = (c: boolean, m: string) => { console.log(c ? "OK  " : "FALHA", m); if (!c) falhas.push(m); };
async function entrar(p: Page, email: string, senha: string) {
  await p.goto(`${base}/login`); await p.fill("#email", email); await p.fill("#senha", senha);
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 }), p.click("button[type=submit]")]);
}
const browser = await chromium.launch();
try {
  const v1 = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await entrar(v1, "smoke-vendedor@teste.com", process.env.V1_PW!);

  // negociação nova + cotação com plano escolhido
  await v1.goto(`${base}/negociacoes/nova`);
  await v1.fill("#nome", "Maria Souza"); await v1.fill("#celular", "(11) 98888-7777"); await v1.fill("#email", "maria.sigilo@example.com");
  await v1.selectOption("#uf", "SP"); await v1.selectOption("#tipo", "carro");
  await v1.fill("#marca", "Hyundai"); await v1.fill("#modelo", "Creta Attitude 1.6 16V Flex Aut."); await v1.fill("#ano_modelo", "2018"); await v1.fill("#valor_fipe", "77.829,00");
  await v1.fill("#placa", "ABC1D23").catch(() => {});
  await v1.click("text=Criar negociação e cotar"); await v1.waitForURL(/negociacoes\/[0-9a-f-]{36}/);
  const urlNeg = v1.url().split("?")[0]!;
  await v1.waitForSelector("text=Principal");
  await v1.check("input[name=plano][value=principal]"); await v1.waitForURL(/plano=principal/);
  await v1.click("text=Gerar cotação"); await v1.waitForSelector(".aviso.ok");
  ok(true, "cotação gerada");

  // link da proposta no cotador
  const abrir = v1.locator("table a", { hasText: "Abrir proposta" }).first();
  const href = (await abrir.getAttribute("href"))!;
  ok(/\/p\/[0-9a-f-]{36}$/.test(href), "negociação tem link da proposta (/p/<token>)");
  ok((await v1.locator("table a", { hasText: "Enviar por WhatsApp" }).first().getAttribute("href"))!.startsWith("https://wa.me/5511988887777"), "botão de WhatsApp do cliente");
  const token = href.split("/p/")[1]!;

  // proposta abre SEM sessão, no celular, sem rolagem lateral
  const anon = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  const resp = await anon.goto(`${base}/p/${token}`);
  ok(resp?.status() === 200 && !anon.url().includes("/login"), "proposta abre sem login");
  const html = (await anon.content()) + (await anon.textContent("body"));
  ok(/Proposta nº/.test(html) && html.includes("RotaSegura"), "mostra a marca e o número");
  ok(html.includes("Hyundai") && html.includes("Principal") && html.includes("Plano escolhido"), "mostra veículo e planos, com o escolhido destacado");
  ok(!html.includes("98888") && !html.includes("maria.sigilo") && !html.includes("ABC1D23"), "não vaza celular, e-mail nem placa do cliente");
  ok(/Olá, Maria!/.test(html), "usa o primeiro nome do cliente");
  const zapHref = await anon.locator("a.zap").getAttribute("href");
  ok(!!zapHref && zapHref.startsWith("https://wa.me/55119999900"), "botão de WhatsApp do vendedor");
  const rolagem = await anon.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(rolagem <= 0, `375px sem rolagem horizontal (sobra ${rolagem}px)`);
  const cab = resp!.headers();
  ok((cab["cache-control"] ?? "").includes("no-store") && (cab["x-robots-tag"] ?? "").includes("noindex"), "no-store e noindex na proposta");
  await anon.screenshot({ path: "tmp-shots/proposta-375.png", fullPage: true });
  await anon.setViewportSize({ width: 1280, height: 900 });
  await anon.screenshot({ path: "tmp-shots/proposta-1280.png", fullPage: true });

  // token inexistente / lixo: 404 sem vazar nada
  for (const t of ["11111111-1111-4111-8111-aaaaaaaaaaaa", "abc", "x%27%20OR%201%3D1"]) {
    const r = await anon.goto(`${base}/p/${t}`);
    ok(r?.status() === 404 && (await anon.textContent("body"))!.includes("Proposta não encontrada"), `token inválido (${t.slice(0, 12)}) devolve 404`);
  }
  // sem login a Configuração e o funil continuam fechados
  await anon.goto(`${base}/negociacoes`); ok(anon.url().includes("/login"), "funil exige login");

  // funil: mover persiste
  await v1.goto(`${base}/negociacoes`);
  const card = v1.locator(".coluna[data-etapa=cotacao] .card-funil", { hasText: "Maria Souza" }).first();
  ok((await card.count()) === 1, "negociação aparece na coluna Cotação do funil");
  await card.locator("summary").click();
  await card.locator("select[name=etapa]").selectOption("em_negociacao");
  await card.locator("button", { hasText: "Mover" }).click(); await v1.waitForSelector(".aviso.ok");
  await v1.reload();
  ok((await v1.locator(".coluna[data-etapa=em_negociacao] .card-funil", { hasText: "Maria Souza" }).count()) >= 1, "mover etapa persiste (após recarregar)");
  const c2 = v1.locator(".coluna[data-etapa=em_negociacao] .card-funil", { hasText: "Maria Souza" }).first();
  await c2.locator("summary").click(); await c2.locator("select[name=etapa]").selectOption("perdida");
  await c2.locator("input[name=motivo]").fill("Achou caro"); await c2.locator("button", { hasText: "Mover" }).click();
  await v1.waitForSelector(".coluna[data-etapa=perdida] .card-funil", { timeout: 15000 });
  ok((await v1.locator(".coluna[data-etapa=perdida]", { hasText: "Achou caro" }).count()) === 1, "perdida guarda o motivo");
  await v1.screenshot({ path: "tmp-shots/funil.png", fullPage: true });

  // cotações e início
  await v1.goto(`${base}/cotacoes`);
  ok((await v1.textContent("tbody"))!.includes("Maria Souza"), "histórico de cotações mostra a cotação");
  await v1.goto(`${base}/`);
  const inicio = (await v1.textContent("body"))!;
  ok(/cotações geradas hoje/.test(inicio) && /negociações em aberto/.test(inicio), "Início mostra o resumo do dia");
  await v1.screenshot({ path: "tmp-shots/inicio.png", fullPage: true });

  // outro vendedor não vê a cotação alheia; admin vê
  const v2 = await (await browser.newContext()).newPage();
  await entrar(v2, "smoke-vendedor2@teste.com", process.env.V2_PW!);
  await v2.goto(`${base}/cotacoes`);
  ok(!(await v2.textContent("body"))!.includes("Maria Souza"), "outro vendedor não vê a cotação alheia");
  await v2.goto(`${base}/negociacoes`); ok(!(await v2.textContent("body"))!.includes("Maria Souza"), "nem a negociação no funil");
  if (process.env.ADMIN_PW) {
    const adm = await (await browser.newContext()).newPage();
    await entrar(adm, "smoke-admin@teste.com", process.env.ADMIN_PW);
    await adm.goto(`${base}/cotacoes`);
    ok((await adm.textContent("body"))!.includes("Maria Souza"), "admin vê todas as cotações");
  }
} finally { await browser.close(); }
console.log(falhas.length ? `\n${falhas.length} falha(s)` : "\nTudo certo");
process.exit(falhas.length ? 1 : 0);
