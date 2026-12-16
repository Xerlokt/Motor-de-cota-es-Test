# Plano: Motor de Cotações (proteção veicular)

Teste prático Full Stack Júnior, entrega até **quinta-feira, 17/12 às 19h**.
Fontes: `playbook.md` (regras R1–R26), `manual-do-teste-motor-de-cotacoes.pdf` e `dados.json`.

**Método:** TypeScript, SOLID, Clean Architecture e TDD (teste vermelho → verde → refactor → commit).
**Stack:** Next.js + TypeScript + Supabase.
**Commits:** sempre com `Co-Authored-By: Claude` (exigência do teste).

## Regra de processo (vale para toda fase)

Ao concluir cada fase:
1. Rodar `npm test` e `npm run typecheck`.
2. Pedir a outro agente que revise o que foi feito: o que está ruim e o que pode melhorar.
3. Se algum teste falhar, descobrir a causa antes de seguir.
4. Corrigir o que for relevante, registrar o resultado e só então commitar e avançar.

## Status

| Fase | Descrição | Status |
|---|---|---|
| 0 | Setup | Concluída |
| 1 | Motor de cálculo | Concluída e revisada (100 testes, P01–P10 ao centavo) |
| 2 | Persistência (Supabase) | Concluída, revisada e no ar (migrations aplicadas e catálogo carregado no Supabase) |
| 3 | Auth e Configuração (admin) | Concluída e revisada (260 testes + teste de fumaça no navegador: `scripts/smoke-ui.ts`; migrations 0003/0004 aplicadas; admin e vendedor de teste criados com `npm run user:criar`) |
| 4 | Negociação e Cotador (UI) | Concluída e revisada (308 testes; migration 0005 aplicada; fluxo completo no navegador com FIPE real: `scripts/smoke-fase4.ts`) |
| 5 | Proposta pública e Funil | Concluída e revisada (332 testes; smoke no navegador `scripts/smoke-fase5.ts`, 23 verificações) |
| 6 | Entrega | Encerrada em 16/12 (banco limpo, contas smoke removidas, checklist verificado). Histórico: app no ar em https://motor-de-cota-es-test.vercel.app (smoke 23/23 e P01–P10 ok); README e manual prontos. Banco limpo em 16/12 (`npm run db:limpar-testes -- --sim`; refazer depois de qualquer smoke/print novo). Acessos do recrutador criados (admin@, vendedor@, vendedor2@teste.com; senhas em `.acessos-recrutador.local`, fora do Git). No FIM: `npm run db:limpar-testes -- --sim` e depois `npm run user:remover-smoke -- --sim`. Falta: Site URL no Supabase, repo público, entregar |

## Arquitetura (Clean Architecture)

Dependências sempre apontam para dentro: `presentation → application → domain`. `infrastructure` implementa as portas definidas em `application`.

```
src/
  domain/            # TS puro, sem framework nem I/O
    money.ts            # centavos (inteiro) + arredondamento meio centavo pra cima (R17)
    errors.ts           # códigos de erro (uf_sem_regional, uf_obrigatoria, ...)
    types.ts            # modelo do catálogo (espelha o dados.json)
    calcular-cotacao.ts # orquestrador das regras
    services/           # uma regra por módulo (SRP)
      regional-resolver     (R1-R3)
      tabela-vigente        (R4)
      normalizer            (R7)
      categoria-classifier  (R5, R6, R8, R9)
      faixa-finder          (R10, R11)
      planos                (R12, R13, R18)
      precificacao          (R14-R16)
      adicionais            (R19-R21)
      desconto              (R22-R24)
      validade              (R25)
  application/
    ports/              # CatalogRepository, CotacaoRepository, NegociacaoRepository, Clock, FipeGateway
    use-cases/          # CalcularCotacao, GerarCotacao (R26), CriarNegociacao, MoverEtapa, ObterProposta
  infrastructure/
    supabase/           # repositórios (chave de serviço só no servidor)
    fipe/               # FipeGateway (API parallelum) + entrada manual
    seed/               # importador do dados.json
  presentation/ (app/)  # Next.js: rotas, server actions, componentes
tests/
  unit/  integration/  conformance/  e2e/
```

SOLID na prática:
- **S:** cada regra é um módulo com uma responsabilidade.
- **O:** novas regras entram por composição.
- **D:** os serviços dependem de interfaces; `Clock` e repositórios são injetados.
- **I:** interfaces pequenas.
- Categorias e planos vêm dos dados, nunca fixos no código.

## Fase 0: Setup (concluída)

- Projeto TypeScript estrito, Vitest, `.gitignore` com `.env` fora do Git, `git init`.
- Next.js e ESLint entram na Fase 2, quando houver telas.

## Fase 1: Motor de cálculo (concluída)

Domínio puro, sem banco. Cada item tem testes em `tests/unit/`.

1. Arredondamento (R17): 7% de R$ 25.801,50 → R$ 1.806,11; 10% de R$ 264,67 → R$ 238,20.
2. Regional (R1–R3): UF em qualquer caixa, `uf_sem_regional`, `uf_obrigatoria`, `regional_fora_da_base`, `base_inexistente`.
3. Tabela vigente (R4): pontas inclusivas, `vigente_ate` nulo, a mais recente vence, `sem_tabela_vigente`.
4. Normalização (R7): `"VW - VolksWagen"` → `VWVOLKSWAGEN`.
5. Categoria (R5, R6, R8, R9): versão vence família, família mais longa, desempate, `nao_coberto`, `ano_nao_coberto`, caminhão direto.
6. Faixa e teto (R10, R11): pontas inclusivas, `sem_faixa`, `acima_do_teto`.
7. Planos (R12, R13, R18): ordem, `sem_plano_na_faixa`, `plano_indisponivel`, serviços como texto.
8. Adesão, participação e rastreador (R14–R16).
9. Adicionais, cupom, adesão combinada e validade (R19–R25): `adicionais_conflitantes`, `entrada_invalida`, +7 dias.
10. Conformidade: P01–P10 do `dados.json` ao centavo, incluindo `qtd_servicos` (`tests/conformance/`).
11. Casos extras criados a partir das regras (`tests/conformance/regras-extras.test.ts`).

**Pronto quando:** `npm test` e `npm run typecheck` passam.

### Revisão da Fase 1 (agente independente)

Corrigido, cada item com teste novo em `tests/conformance/robustez-entrada.test.ts`:
- `ano_modelo: null` virava `ano_nao_coberto`; agora conta como ausente (R9).
- `cupom_pct: null` dava `entrada_invalida`; todo opcional `null` agora conta como ausente.
- `vigente_ate` vazio (`null`, `undefined` ou `""`) vale como sem fim (R4).
- Data inexistente (`2026-02-30`, `2026-13-45`) agora é `entrada_invalida`.
- Fora da tabela devolve `mensagem` pronta para o vendedor (R8 pede "Sem plano disponível para esse veículo").
- Dois testes fracos reforçados (cupom em todos os planos sem fórmula duplicada; teto exato exige `ok`).

Decisões registradas (o playbook não fixa):
- **Ordem dos erros:** validação da entrada (inclui cupom) → R1/R2/R3 (base, UF, regional) → R4. Base inexistente sai antes de UF inválida.
- **R21:** adicionais conflitantes derrubam a cotação mesmo em plano que não é o escolhido, porque a regra vale "no mesmo plano" e cada plano guarda os seus marcados.
- **Marca duplicada na mesma categoria:** em empate vence a primeira entrada. O `dados.json` não tem marcas duplicadas.

## Fase 2: Persistência (Supabase)

- Instalar Next.js e configurar o cliente Supabase (variáveis em `.env`, nunca no Git).
- Migrations: regionais, bases, categorias, serviços, adicionais, planos, tabelas, faixas, listas de veículos, usuários, negociações, cotações (retrato).
- Seed a partir do `dados.json`: tudo no banco, nada fixo no código.
- Portas em `application/ports` e repositórios Supabase em `infrastructure/`.
- Caso de uso `GerarCotacao` (R26): grava o retrato imutável (número sequencial, data e hora, quem cotou, regional, tabela, faixa, categoria, veículo, FIPE, adesão original e final, participação e, por plano, serviços como texto, adicionais, mensalidades e escolhido). Fora da tabela também grava, com o motivo.
- **Testes:** integração em banco de teste; a cotação antiga não muda quando a tabela muda; os 10 casos passam lendo do banco.

### Resultado da Fase 2

- Caso de uso `GerarCotacao` (R26), portas em `application/ports`, repositórios em memória e SQL.
- Migrations `supabase/migrations/0001_catalogo.sql` e `0002_cotacoes.sql`; RLS ligado em todas as tabelas (sem política: só o servidor acessa até a Fase 3).
- Retrato imutável por trigger (UPDATE, DELETE e TRUNCATE recusados).
- `npm run db:migrate` e `npm run db:seed` (o seed recusa catálogo já preenchido sem `--force`).
- Testes de SQL rodam em Postgres real via PGlite; o round-trip seed→banco é igual ao `dados.json` e os 10 casos batem lendo do banco.
- `CachedCatalogRepository` (TTL de 60 s + `invalidar()`) evita recarregar ~0,5 MB a cada cotação.

Revisão por agente independente, corrigido com testes novos:
- Entrada que o banco recusaria (ano 2018.5, FIPE gigante, caractere nulo, usuário sem uuid) virava erro 500 e perdia a gravação; agora é `entrada_invalida` antes de gravar.
- `schema_migrations` ficava sem RLS (aberta para a chave anon do Supabase).
- SSL era desligado por texto "localhost" em qualquer parte da URL; agora decide pelo host.
- Pool: handler de erro, descarte de conexão quebrada e `rollback` seguro.

Supabase conectado (projeto `feihkuubsqdjujtwdehn`): `supabase db push` aplicou as migrations, `npm run db:seed` carregou o catálogo e `npm run db:verify` (só leitura) confirma que os 10 casos batem lendo do banco real. Segredos ficam só no `.env.local` (fora do Git); `.env.example` lista os nomes.

Pendências conhecidas para as próximas fases:
- `data_cotacao` vem da entrada: a API da Fase 3/4 deve fixá-la em America/Sao_Paulo.
- `carregar()` lê com várias conexões, sem snapshot: durante uma edição da Configuração pode ler catálogo misto. Resolver com transação `repeatable read` ou versão do catálogo ao implementar a Configuração.
- Papel do app: em produção, usar um papel sem UPDATE/DELETE em `cotacoes` (o trigger não protege contra o dono do schema).
- `numero` pode ter lacunas se um INSERT falhar (identity). Aceito: com a validação, falhas não deveriam ocorrer.
- Gravar nome da regional e da categoria no retrato (hoje só os ids).

## Fase 3: Auth e Configuração (admin)

- Supabase Auth com perfis admin e vendedor, middleware e RLS.
- Sem login, ninguém vê nem muda a Configuração.
- CRUD de regionais (e seus estados), bases (e as regionais que atendem), serviços, adicionais e preços, planos (composição por regional e adicionais oferecidos), tabelas de preço (vigência e faixas) e usuários.
- **Testes:** acesso negado sem login e sem perfil; CRUD pelos casos de uso.

## Fase 4: Negociação e Cotador (UI)

- Nova negociação: cliente (nome, celular, e-mail) e veículo (placa, tipo, marca, modelo, ano, FIPE, estado).
- FIPE pela API `fipe.parallelum.com.br/api/v2`, com digitação manual como alternativa.
- Tela de cotação com os planos lado a lado (mensalidade, adesão, participação e serviços).
- Ajustes: plano, adicionais, cupom (5/10/15%) e adesão combinada.
- Gerar a cotação; veículo fora da tabela mostra o motivo ao vendedor.
- **Testes:** casos de uso com fakes e testes de componente.

## Fase 5: Proposta pública e Funil

- Link público sem login (`/p/[token]`), com a marca da seguradora (nome e identidade a criar), responsivo, com validade e botão de WhatsApp do vendedor.
- Funil: Novo lead → Cotação → Em negociação → Venda ou Perdida, com movimentação entre etapas.
- Início com o resumo do dia; Cotações com o histórico e a proposta de cada uma.
- **Testes:** a proposta abre sem sessão; mover etapa persiste; e2e (Playwright) do cliente até a proposta.

## Fase 6: Entrega

- Deploy (Vercel), README com como rodar, manual de cotação com imagens e usuários de teste.
- Observações: o que ficou de fora e as decisões tomadas.

Checklist final (seção 9 do playbook):
- [ ] O app abre numa aba anônima.
- [ ] O login de teste entra.
- [ ] Repositório público, commits com Claude como coautor.
- [ ] Nenhuma chave secreta no código; a chave de serviço do Supabase nunca vai pro navegador.
- [ ] Sem login, ninguém vê nem muda a Configuração.
- [ ] Tabelas carregadas: dá pra cotar assim que abrir.
- [ ] Os 10 casos de conferência batem ao centavo.
- [ ] Do cliente até a proposta, sem travar, e a negociação aparece no funil.
- [ ] Todo botão faz alguma coisa.
- [ ] A proposta abre sem login e funciona no celular.
- [ ] README explica como rodar.
- [ ] Manual de como cotar no link enviado.

## Verificação em qualquer fase

- `npm test` (unitários, conformância e, depois, integração).
- `npm run typecheck`.
- Nenhum arquivo de `src/domain/` importa Next, Supabase ou `fetch`.

## Revisão da Fase 3c (UI/Auth)

Corrigido: criar com nome repetido sobrescrevia (agora `criar: true` recusa), erro ao salvar plano/tabela novos dava 404 e perdia a edição (agora `useActionState` mantém o formulário), payload malformado virava erro genérico, tipo de veículo fixo em "carro".
Pendências menores: validar números no cliente com `aria-invalid`, avisos por código em vez de texto na URL, `aria-label` nos botões "Remover", CSP quando houver a proposta pública, `next` do proxy sem query/caixa.

## Revisão da Fase 4 (negociação e cotador)

Corrigido: o formulário do cotador recarregava a cada tecla (agora só select/radio/checkbox, e campo de texto ao sair); gerar cotação não desfaz uma etapa já adiantada (`moverSe` condicional) nem esconde a cotação gravada se mover a etapa falhar; cupom ilegível agora chega ao motor e é recusado; códigos da FIPE validados (sem `..`), cache limitado e chamadas iguais deduplicadas; zero km (32000) vale como ano corrente; id que não é uuid é "não encontrada" e falha de banco não vira "não encontrada"; `podeVer` movido para `application/acesso.ts`.
Decisões: o valor FIPE pode ser digitado à mão (fallback exigido pelo playbook); a base é escolhida no cotador (o perfil do vendedor não guarda base).
Pendências menores: CHECKs de tamanho em marca/modelo/motivo na migration 0005, `fonte` do valor (fipe/manual), `VALIDATE CONSTRAINT` da FK depois, try/catch na prévia da página.

## Resultado da Fase 5

- Proposta pública `/p/[token]` (`ObterProposta`): sem login, só o primeiro nome do cliente, sem celular/e-mail/placa/ids, 404 para token inválido, `no-store`/`noindex`/`no-referrer`, validade R25 no dia de São Paulo, botão de WhatsApp do vendedor, 375px sem rolagem lateral.
- Links no cotador e em Cotações (abrir, copiar, enviar ao cliente por WhatsApp); funil em colunas com "Mover" e motivo da perda; `/cotacoes` (histórico, vendedor só o dele); Início com o resumo do dia (`Painel`).
- Revisão por agente: sem críticos. Corrigido: host do link validado (`presentation/endereco.ts`); testes de fuso/virada de mês e de visibilidade da cotação feita por admin.
- Pendências menores: consultas com limite no banco (Painel lê todas as cotações); `vendas_hoje` usa `atualizada_em` (falta data de fechamento); DTO explícito do `resultado` na proposta; definir `NEXT_PUBLIC_APP_URL` na Vercel.
- **Contas do smoke** (`smoke-vendedor@`, `smoke-vendedor2@`, `smoke-admin@teste.com`): senhas em `.smoke-credenciais.local` (fora do Git, só na máquina do Gian). Rodar: `npx next dev -p 3000` e `npx tsx scripts/smoke-fase5.ts` (lê o arquivo sozinho). Trocar senha de um login: `USER_PASSWORD=... npm run user:senha -- email`.

---

## RETOMADA: o que já existe e o que falta (atualizado em 15/12/2026)

**Estado (atualizado em 16/12): Fase 5 também concluída; falta a Fase 6.** Fases 0 a 4 concluídas, revisadas e no GitHub (último commit `e769438`). 308 testes, typecheck e `next build` verdes. Prazo de entrega: **quinta 17/12/2026 às 19h** (sobram o dia 16 e a manhã/tarde do dia 17 para as Fases 5 e 6).

**Como retomar**
1. `cd` para a pasta do projeto; `npm test` e `npm run typecheck` devem estar verdes.
2. Rodar o app: `npx next dev -p 3000` (precisa do `.env.local`, ignorado pelo Git: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`, `SUPABASE_SECRET_KEY`). Nunca colocar valores no chat ou no código.
3. Para fechar o servidor de teste, parar só o processo da porta 3000 (não matar todos os `node.exe`).
4. Testes no navegador: `scripts/smoke-ui.ts` (Fase 3) e `scripts/smoke-fase4.ts` (Fase 4), com Playwright; senhas por variáveis de ambiente (`ADMIN_PW`, `VEND_PW`, `V1_PW`, `V2_PW`). Chrome extension não estava conectada; Playwright funciona.
5. Banco real: `npx supabase db push --dry-run --remote` e depois `--yes --remote` **só com OK do usuário**. Migrations aplicadas até a `0005`. `npm run db:verify` confere P01–P10 no Supabase.
6. Regra de processo: ao fim de cada fase, `npm test` + `npm run typecheck`, revisão por outro agente (Agent), corrigir (teste vermelho antes), atualizar este arquivo, commitar com `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` e dar push.

**Usuários de teste (Supabase Auth, criados com `npm run user:criar -- email "Nome" admin|vendedor [whatsapp]`)**
- `admin@teste.com` (admin), `vendedor@teste.com` (vendedor, WhatsApp 5511999990000), `vendedor2@teste.com` (vendedor). As senhas foram mostradas no chat; para a entrega, **recriar/trocar por senhas escolhidas** (`USER_PASSWORD=... npm run user:criar`) e listá-las no README/manual. O usuário ainda precisa **redefinir a senha do banco** (apareceu no chat) e atualizar `.env.local` e a variável na Vercel.

**Onde está cada coisa (para a Fase 5 reaproveitar)**
- Domínio: `src/domain/` (motor `calcular-cotacao.ts`, `cotacao-retrato.ts` com `CotacaoRetrato` {numero, token, criada_em, usuario_nome, negociacao_id, veiculo, entrada, resultado}, `negociacao.ts` com `ETAPAS`, `podeMover`, `data.ts` com `hojeEmSaoPaulo`).
- Casos de uso: `src/application/use-cases/` (`negociacoes.ts`, `cotar-negociacao.ts` [previa/gerar/cotacoesDaNegociacao], `gerar-cotacao.ts`, `configurar-catalogo.ts`, `gerenciar-usuarios.ts`). Portas em `application/ports/`. `CotacaoRepository` já tem `buscarPorToken`, `buscarPorNumero`, `listar`, `listarPorNegociacao`.
- Composição: `src/infrastructure/container.ts` (`container().negociacoes`, `.cotar`, `.cotacoes`, `.perfis`, `.fipe`, `.catalogoParaCotar`...). Páginas em `src/app/(app)/` (layout com topo e `NavLink`), login em `src/app/login`, proxy em `src/proxy.ts` (política em `application/politica-de-rotas.ts`: `/login` e `/p/*` são públicas), estilos em `src/app/globals.css`, marca em `src/presentation/marca.ts` (RotaSegura · Proteção Veicular, azul #0b3d91, âmbar #f2a900).
- Helpers de tela: `presentation/formatacao.ts` (reais↔centavos, bps, datas), `presentation/server/{sessao,acoes}.ts` (`exigirAtorNaPagina`, `executar`, `comAviso`), `ui/aviso.tsx`.

**FASE 5: o que fazer (nesta ordem, TDD)**
1. **Proposta pública `/p/[token]`** (sem login; fora do grupo `(app)`): ler `buscarPorToken` (validar formato uuid; token errado = 404 genérico). Mostrar: marca da seguradora, número, data, validade (R25: data+7 dias; se vencida, avisar "proposta vencida"), cliente/veículo (só o necessário: nome do cliente e veículo; **não** expor celular/e-mail do cliente, nem id de usuário), planos lado a lado do retrato (nome, serviços como texto, adicionais marcados, mensalidade original/final, cupom, adesão original/final, plano escolhido destacado), participação, rastreador (só informa), e para "fora da tabela" a mensagem com o motivo. Botão **WhatsApp do vendedor** (`https://wa.me/<whatsapp>?text=...`; o número vem de `perfis.whatsapp` do `usuario_id` do retrato; sem número, esconder o botão e mostrar o nome do vendedor). Responsivo (testar largura 375px), cara de documento, `robots: noindex`. Considerar CSP (`next.config.ts`) e `Cache-Control: no-store` na proposta. Dica: o retrato é imutável, então a página lê só dele (+ whatsapp do perfil via porta, ex.: `PerfilRepository.buscar`).
2. **Link da proposta no cotador e nas listas:** em `negociacoes/[id]` (tabela de cotações geradas) botão "Abrir proposta" e "Copiar link"/"Enviar por WhatsApp" para o cliente (`wa.me/<celular do cliente>?text=<link>`); o link absoluto precisa do domínio (variável `NEXT_PUBLIC_APP_URL` ou montar a partir dos headers).
3. **Funil em colunas** em `/negociacoes` (Novo lead → Cotação → Em negociação → Venda → Perdida): cartões por etapa, mover por botão/select (usar a ação `moverEtapa` já existente, `volta=funil`); "Perdida" pede motivo opcional. Manter a lista como visão alternativa se der tempo. Vendedor vê só as dele, admin todas.
4. **Cotações (histórico)** `/cotacoes`: lista (número, data, cliente via negociação, veículo, plano escolhido, valor, validade, link da proposta); vendedor só as das suas negociações (cotacao.usuario_id ou negociação do vendedor), admin todas. Adicionar `NavLink` "Cotações" no layout.
5. **Início com resumo do dia:** negociações abertas (não venda/perdida), propostas/cotações geradas hoje, vendas (hoje/mês); manter a tabela de tabelas vigentes. Dados reais, sem números fixos.
6. **Testes:** unitários dos casos de uso novos (ex.: `ObterProposta`, resumo do Início, filtro por vendedor), integração SQL se houver query nova, e smoke Playwright `scripts/smoke-fase5.ts` (proposta abre em contexto sem cookies; 375px sem rolagem horizontal; funil move e persiste; vendedor não vê cotação alheia).
7. Ao fim: `npm test`, `typecheck`, `next build`, revisão por agente, corrigir, atualizar PLANO, commit, push.

**FASE 6: o que fazer**
- **Deploy na Vercel:** importar o repo; variáveis: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL` (**Transaction pooler, porta 6543**, host do pooler do Supabase; o `pgClient` decide SSL pelo hostname), `DATABASE_POOL_MAX=1` ou 2 em serverless, `NEXT_PUBLIC_APP_URL`. O usuário cria/conecta a conta Vercel (criar conta/credenciais é dele). No Supabase Auth, ajustar Site URL/redirects para o domínio publicado (`supabase config push` só com OK).
- **README:** o que é, stack, arquitetura (camadas), como rodar (`npm i`, `.env.local`, `npm run db:migrate`, `npm run db:seed`, `npm run dev`), como testar (`npm test`), usuários de teste, decisões e o que ficou de fora.
- **Manual de cotação** (curto, com imagens): gerar prints com Playwright (`tmp-shots/` está ignorado; salvar em `docs/manual/` e referenciar no `docs/MANUAL.md` ou PDF): login → Nova negociação (FIPE ou manual) → cotador (base, planos, cupom, adicionais, adesão) → gerar cotação → proposta/WhatsApp → funil.
- **Observações da entrega:** decisões (valor FIPE à mão permitido; base escolhida no cotador; vendedor só vê as próprias negociações; retrato imutável; sem tela de edição da lista de veículos), pendências menores listadas abaixo.
- **Checklist final (seção 9):** aba anônima, login de teste, repo público (o usuário torna público no GitHub), commits com coautor Claude, nenhum segredo no código (`git grep` por chaves e `DATABASE_URL`), Configuração protegida, tabelas carregadas, P01–P10 ao centavo no app publicado (`npm run db:verify` aponta para o Supabase), cliente→proposta→funil sem travar, todo botão com ação, proposta no celular, README e manual no link enviado. Entregar pela página do teste: link do app, repo, manual, acessos, observações.

**Pendências menores acumuladas (fazer se sobrar tempo)**
- Validar números no cliente (`aria-invalid`) nos editores de plano/tabela; avisos por código em vez de texto na URL; `aria-label` nos botões "Remover"; CSP; `next` do proxy sem query.
- Migration 0005: CHECKs de tamanho (marca, modelo, motivo, e-mail), `fonte` do valor FIPE (fipe/manual), `VALIDATE CONSTRAINT cotacoes_negociacao_fk`; try/catch na prévia da página do cotador.
- Papel de aplicação sem UPDATE/DELETE em produção; lacunas possíveis em `numero`; gravar nome de regional/categoria no retrato; lost-update ao editar a mesma entidade por 2 admins.
- Higiene: `tmp-shots/` e `tsconfig.tsbuildinfo` fora do Git (já no `.gitignore`); aviso de LF/CRLF do Git é inofensivo.
