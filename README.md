# Motor de Cotações · RotaSegura (proteção veicular)

Sistema para o vendedor cotar planos de proteção veicular, gerar uma proposta com link público para o cliente e acompanhar as negociações num funil. Teste prático Full Stack Júnior.

- **App publicado:** https://motor-de-cota-es-test.vercel.app
- **Manual de como cotar:** [docs/MANUAL.md](docs/MANUAL.md)

## O que faz

- **Motor de cálculo** com as regras R1 a R26 do playbook: regional por UF, tabela vigente, categoria do veículo, faixa de FIPE, planos, adesão, participação, rastreador, adicionais, cupom e adesão combinada. Os 10 casos de conferência (P01 a P10) batem ao centavo.
- **Negociação e cotador:** cadastro do cliente e do veículo (FIPE pela API pública, com digitação manual como alternativa), planos lado a lado e ajustes em tempo real.
- **Cotação imutável (R26):** cada cotação grava um retrato que não muda se a tabela mudar depois. Veículo fora da tabela também é gravado, com o motivo.
- **Proposta pública** em `/p/[token]`: abre sem login, funciona no celular, mostra a validade e leva ao WhatsApp do vendedor.
- **Funil** (Novo lead, Cotação, Em negociação, Venda, Perdida), histórico de cotações e resumo do dia.
- **Configuração (só admin):** regionais, bases, serviços, adicionais, planos, tabelas de preço e usuários.

## Stack e arquitetura

Next.js 16 (App Router) · TypeScript estrito · Supabase (Postgres + Auth) · Vitest · Playwright.

Clean Architecture, com as dependências apontando para dentro:

```
src/
  domain/          regras puras (sem framework, banco nem rede): motor de cálculo, dinheiro em centavos
  application/     casos de uso e portas (interfaces dos repositórios, do relógio e da FIPE)
  infrastructure/  implementações: Postgres (SQL), Supabase Auth, FIPE, memória (testes), container
  presentation/    helpers e componentes de tela
  app/             rotas do Next.js e Server Actions
supabase/migrations/   esquema do banco (0001 a 0005)
tests/             unit, conformance (P01-P10), integration (Postgres real via PGlite)
scripts/           migrate, seed, criação de usuários e testes de navegador
```

SOLID na prática: cada regra é um módulo com uma responsabilidade; os serviços dependem de interfaces, e relógio e repositórios são injetados. Categorias e planos vêm dos dados, nunca fixos no código. O desenvolvimento foi feito com TDD.

## Como rodar

Requisitos: Node 20+ e um projeto Supabase.

```bash
npm install
cp .env.example .env.local      # preencha os valores (veja abaixo); o arquivo fica fora do Git
npm run db:migrate              # cria as tabelas
npm run db:seed                 # carrega o catálogo do dados.json
npm run user:criar -- admin@exemplo.com "Nome" admin     # primeiro administrador
npm run dev                     # http://localhost:3000
```

Variáveis (`.env.local`; só os nomes estão no `.env.example`):

| Variável | Onde usa | Segredo? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | navegador e servidor | não |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | navegador e servidor | não |
| `DATABASE_URL` | só servidor (Postgres) | **sim** |
| `SUPABASE_SECRET_KEY` | só servidor (criar logins) | **sim** |
| `NEXT_PUBLIC_APP_URL` | links das propostas, em produção | não |
| `DATABASE_POOL_MAX` | conexões por instância (1 ou 2 na Vercel) | não |

A chave de serviço nunca vai para o navegador. Na Vercel, use a connection string do **Transaction pooler** (porta 6543).

Comandos úteis: `npm run user:criar -- email "Nome" admin|vendedor [whatsapp]`, `npm run user:senha -- email` (troca senha; a senha vem de `USER_PASSWORD`), `npm run db:verify` (confere P01 a P10 lendo do banco).

## Testes

```bash
npm test             # unitários, conformidade (P01-P10) e integração em Postgres real (PGlite)
npm run typecheck
```

Os testes de navegador (`scripts/smoke-fase5.ts`, `scripts/smoke-fase4.ts`, `scripts/smoke-ui.ts`) rodam com Playwright contra um app em execução e usam contas de teste.

## Acessos de teste

| Perfil | E-mail | Senha |
|---|---|---|
| Administrador (vê a Configuração) | `admin@teste.com` | informada na página de entrega |
| Vendedor | `vendedor@teste.com` | informada na página de entrega |
| Vendedor 2 (para conferir que um vendedor não vê as negociações do outro) | `vendedor2@teste.com` | informada na página de entrega |

As senhas não ficam no repositório público. Para criar ou trocar contas: `npm run user:criar` e `npm run user:senha`.

Só o administrador vê a Configuração; sem login, ninguém acessa nada além da proposta pública.

## Decisões e o que ficou de fora

Decisões que o playbook não fixa:
- **Valor FIPE:** pode ser digitado à mão (a API pública às vezes não responde).
- **Base:** escolhida no cotador, pois o perfil do vendedor não guarda base.
- **Visibilidade:** o vendedor vê só as próprias negociações e cotações; o administrador vê todas.
- **Retrato imutável:** trigger no banco recusa UPDATE e DELETE nas cotações.
- **Ordem dos erros:** validação da entrada, depois base/UF/regional, depois tabela vigente.
- **Adicionais conflitantes (R21):** derrubam a cotação mesmo num plano que não é o escolhido.
- **Datas:** sempre no dia de São Paulo (validade, "hoje" e "vencida").
- **Proposta pública:** mostra só o primeiro nome do cliente; celular, e-mail e placa não saem.

Ficou de fora, por tempo:
- Tela para editar as listas de veículos por categoria (vêm do seed).
- Data de fechamento da venda (o resumo usa a data da última movimentação).
- Consultas paginadas no histórico de cotações (hoje carrega todas, aceitável no volume do teste).
- Papel de banco sem UPDATE/DELETE para o app em produção; o trigger protege o retrato, mas não contra o dono do schema.
- Testes automatizados de interface em CI (existem os testes de navegador manuais em `scripts/`).
