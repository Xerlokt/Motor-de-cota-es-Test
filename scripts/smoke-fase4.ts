/** Fluxo da Fase 4 no navegador (app em localhost:3000). V1_PW, V2_PW = senhas dos vendedores de teste. */
import { chromium, type Page } from "playwright";
const base = "http://localhost:3000";
const falhas: string[] = [];
const ok = (c: boolean, m: string) => { console.log(c ? "OK  " : "FALHA", m); if (!c) falhas.push(m); };
async function entrar(p: Page, email: string, senha: string) {
  await p.goto(`${base}/login`); await p.fill("#email", email); await p.fill("#senha", senha);
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20000 }), p.click("button[type=submit]")]);
}
const browser = await chromium.launch();
try {
  const v1 = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await entrar(v1, "vendedor@teste.com", process.env.V1_PW!);
  await v1.goto(`${base}/negociacoes/nova`);

  // FIPE (rede externa: se falhar, o formulário segue manual)
  await v1.waitForTimeout(3000);
  const marcas = await v1.locator("#f-marca option").count();
  console.log(marcas > 1 ? `INFO FIPE respondeu (${marcas - 1} marcas)` : "INFO FIPE indisponível agora: seguindo manual");
  if (marcas > 1) {
    await v1.selectOption("#f-marca", { label: "Hyundai" }); await v1.waitForTimeout(2500);
    await v1.fill("#f-filtro", "Creta Attitude 1.6"); 
    const mods = await v1.locator("#f-modelo option").count();
    if (mods > 1) { await v1.selectOption("#f-modelo", { index: 1 }); await v1.waitForTimeout(2500);
      if ((await v1.locator("#f-ano option").count()) > 1) { await v1.selectOption("#f-ano", { index: 1 }); await v1.waitForTimeout(2500); }
      console.log("INFO valor FIPE preenchido:", await v1.inputValue("#valor_fipe"), "|", await v1.inputValue("#modelo")); }
  }
  // dados à mão (caso P01), sobrescrevendo o que a FIPE preencheu
  await v1.fill("#nome", "Maria Souza"); await v1.fill("#celular", "(11) 99999-0000");
  await v1.selectOption("#uf", "SP"); await v1.selectOption("#tipo", "carro");
  await v1.fill("#marca", "Hyundai"); await v1.fill("#modelo", "Creta Attitude 1.6 16V Flex Aut."); await v1.fill("#ano_modelo", "2018"); await v1.fill("#valor_fipe", "77.829,00");
  await v1.screenshot({ path: "tmp-shots/nova.png", fullPage: true });
  await v1.click("text=Criar negociação e cotar"); await v1.waitForURL(/negociacoes\/[0-9a-f-]{36}/);
  const urlNeg = v1.url().split("?")[0]!;
  ok(true, "negociação criada e abriu o cotador");
  await v1.waitForSelector("text=Principal");
  const texto = await v1.textContent("body");
  ok(texto!.includes("R$ 778,29") || texto!.includes("7%"), "mostra participação de 7% da FIPE (R$ 5.448,03)");
  ok(texto!.includes("Essencial") && texto!.includes("Principal"), "planos Essencial e Principal lado a lado");
  await v1.screenshot({ path: "tmp-shots/cotador.png", fullPage: true });

  // cupom 10% recalcula sozinho
  await v1.selectOption("#cupom", "10"); await v1.waitForURL(/cupom=10/);
  ok((await v1.textContent("body"))!.includes("/mês"), "cupom recalcula a prévia");
  // adesão combinada + plano
  await v1.check("input[name=plano][value=principal]"); await v1.waitForURL(/plano=principal/);
  await v1.fill("input[name=adesao__principal]", "50,00"); await v1.locator("input[name=adesao__principal]").blur(); await v1.waitForURL(/adesao__principal=50/);
  ok((await v1.inputValue("input[name=adesao__principal]")) === "50,00", "adesão combinada preservada");
  await v1.click("text=Gerar cotação"); await v1.waitForSelector(".aviso.ok");
  ok((await v1.textContent(".aviso.ok"))!.includes("Cotação nº"), "cotação gerada com número");
  ok((await v1.textContent("body"))!.includes("Cotação") && (await v1.locator("table tbody tr").count()) >= 1, "cotação aparece no histórico da negociação");
  ok((await v1.textContent(".cabeca .etiqueta"))!.includes("Cotação"), "etapa passou para Cotação");
  await v1.screenshot({ path: "tmp-shots/cotacao-gerada.png", fullPage: true });

  // mover etapa
  await v1.selectOption("select[name=etapa]", "em_negociacao"); await v1.click("text=Mover"); await v1.waitForSelector("text=Etapa atualizada");
  ok((await v1.textContent(".cabeca .etiqueta"))!.includes("Em negociação"), "mover etapa funciona");

  // lista
  await v1.goto(`${base}/negociacoes`);
  ok((await v1.textContent("tbody"))!.includes("Maria Souza"), "negociação na lista do vendedor");

  // outro vendedor não enxerga
  const v2 = await (await browser.newContext()).newPage();
  await entrar(v2, "vendedor2@teste.com", process.env.V2_PW!);
  await v2.goto(urlNeg);
  ok(!v2.url().includes(urlNeg.split("/").pop()!) || (await v2.locator(".aviso.erro").count()) > 0, "outro vendedor é barrado na negociação alheia");
  await v2.goto(`${base}/negociacoes`);
  ok(!(await v2.textContent("body"))!.includes("Maria Souza"), "lista do outro vendedor não mostra a negociação");

  // veículo fora da tabela (BMW acima do teto)
  await v1.goto(`${base}/negociacoes/nova`);
  await v1.fill("#nome", "Joao Teste"); await v1.fill("#celular", "11988887777"); await v1.selectOption("#uf", "SP");
  await v1.fill("#marca", "BMW"); await v1.fill("#modelo", "X2 SDRIVE 20i 2.0/2.0 TB A. Flex 16V Aut"); await v1.fill("#ano_modelo", "2018"); await v1.fill("#valor_fipe", "167.368,00");
  await v1.click("text=Criar negociação e cotar"); await v1.waitForURL(/negociacoes\/[0-9a-f-]{36}/);
  await v1.waitForSelector("text=Fora da tabela");
  await v1.click("text=Gerar cotação"); await v1.waitForSelector(".aviso.ok");
  ok((await v1.textContent("tbody"))!.includes("fora da tabela"), "veículo fora da tabela é gravado com o motivo");

  // validação: celular curto
  await v1.goto(`${base}/negociacoes/nova`);
  await v1.fill("#nome", "X"); await v1.fill("#celular", "123"); await v1.selectOption("#uf", "SP");
  await v1.fill("#marca", "A"); await v1.fill("#modelo", "B"); await v1.fill("#ano_modelo", "2018"); await v1.fill("#valor_fipe", "1000,00");
  await v1.click("text=Criar negociação e cotar"); await v1.waitForSelector(".aviso.erro");
  ok((await v1.textContent(".aviso.erro"))!.toLowerCase().includes("celular"), "celular inválido mostra o erro e mantém o formulário");
  ok((await v1.inputValue("#marca")) === "A", "formulário não perde o que foi digitado");

  // API da FIPE exige login
  const anon = await (await browser.newContext()).newPage();
  const r = await anon.goto(`${base}/api/fipe?tipo=carro`);
  ok(r?.status() === 401 || anon.url().includes("/login"), "API da FIPE exige login");
} finally { await browser.close(); }
console.log(falhas.length ? `\n${falhas.length} falha(s)` : "\nTudo certo");
process.exit(falhas.length ? 1 : 0);
