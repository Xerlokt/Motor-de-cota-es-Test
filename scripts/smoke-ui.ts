/** Teste de fumaça no navegador (precisa do app em localhost:3000). Uso: ADMIN_PW=.. VEND_PW=.. npx tsx scripts/smoke-ui.ts */
import { chromium, type Page } from "playwright";

const base = "http://localhost:3000";
const { ADMIN_PW, VEND_PW } = process.env;
const falhas: string[] = [];
const ok = (cond: boolean, msg: string) => { console.log(cond ? "OK  " : "FALHA", msg); if (!cond) falhas.push(msg); };

async function entrar(page: Page, email: string, senha: string) {
  await page.goto(`${base}/login`);
  await page.fill("#email", email); await page.fill("#senha", senha);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 }), page.click("button[type=submit]")]);
}

const browser = await chromium.launch();
try {
  const anon = await (await browser.newContext()).newPage();
  await anon.goto(`${base}/configuracao/regionais`);
  ok(anon.url().includes("/login"), "anônimo é mandado ao login");
  await anon.fill("#email", "admin@teste.com"); await anon.fill("#senha", "errada"); await anon.click("button[type=submit]");
  await anon.waitForSelector(".aviso.erro");
  ok((await anon.textContent(".aviso.erro"))!.includes("incorretos"), "senha errada mostra erro");

  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const a = await ctxA.newPage();
  await entrar(a, "admin@teste.com", ADMIN_PW!);
  ok(a.url() === `${base}/`, "admin entra no início");
  await a.screenshot({ path: "tmp-shots/inicio.png" });
  for (const r of ["regionais", "bases", "servicos", "adicionais", "planos", "tabelas", "usuarios"]) {
    const resp = await a.goto(`${base}/configuracao/${r}`);
    ok(resp?.status() === 200 && (await a.locator("table").count()) > 0, `admin vê /configuracao/${r}`);
    await a.screenshot({ path: `tmp-shots/${r}.png` });
  }
  // criar e excluir regional
  await a.goto(`${base}/configuracao/regionais`);
  await a.fill("#nome", "Regional Teste"); await a.fill("#ufs", ""); await a.click(".pagina form:has(#nome) button[type=submit]");
  await a.waitForSelector(".aviso.ok");
  ok((await a.textContent("tbody"))!.includes("Regional Teste"), "regional criada aparece");
  await a.fill("#nome", "Regional Teste"); await a.click(".pagina form:has(#nome) button[type=submit]");
  await a.waitForSelector(".aviso.erro");
  ok((await a.textContent(".aviso.erro"))!.toLowerCase().includes("já existe"), "nome repetido é recusado");
  a.once("dialog", (d) => d.accept());
  await a.locator("tr", { hasText: "Regional Teste" }).getByRole("button", { name: "Excluir" }).click();
  await a.waitForSelector(".aviso.ok");
  ok(!(await a.textContent("tbody"))!.includes("Regional Teste"), "regional excluída some");
  // editor de plano e tabela abrem
  const plano = await a.goto(`${base}/configuracao/planos`);
  const href = await a.locator("a:has-text('Editar')").first().getAttribute("href");
  await a.goto(`${base}${href}`); await a.waitForSelector("text=Salvar plano");
  await a.screenshot({ path: "tmp-shots/plano.png", fullPage: true });
  ok(plano?.status() === 200, "editor de plano abre");
  await a.goto(`${base}/configuracao/tabelas`);
  const ht = await a.locator("a:has-text('Editar')").first().getAttribute("href");
  await a.goto(`${base}${ht}`); await a.waitForSelector("text=Salvar tabela");
  ok((await a.locator(".editor-faixas tbody tr").count()) > 0, "editor de tabela mostra faixas");
  await a.click("text=Salvar tabela"); await a.waitForURL(/configuracao\/tabelas\?ok=/);
  ok(true, "salvar tabela sem alterar funciona (validação do domínio passa)");

  const ctxV = await browser.newContext();
  const v = await ctxV.newPage();
  await entrar(v, "vendedor@teste.com", VEND_PW!);
  ok(v.url() === `${base}/`, "vendedor entra no início");
  ok((await v.locator("nav >> text=Configuração").count()) === 0, "vendedor não vê o menu Configuração");
  await v.goto(`${base}/configuracao/regionais`);
  ok(!v.url().includes("/configuracao"), "vendedor barrado na Configuração");
  await v.click("text=Sair"); await v.waitForURL(/login/);
  await v.goto(`${base}/`);
  ok(v.url().includes("/login"), "depois de sair, volta ao login");
} finally { await browser.close(); }
console.log(falhas.length ? `\n${falhas.length} falha(s)` : "\nTudo certo");
process.exit(falhas.length ? 1 : 0);
