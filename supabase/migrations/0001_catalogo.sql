-- Catálogo comercial: regionais, bases, serviços, adicionais, planos, tabelas de preço e veículos.
-- `posicao` guarda a ordem em que a lista aparece (listas são ordenadas).
-- RLS ligado e sem política: só o servidor (conexão direta ou service role) lê e escreve.
-- As políticas de leitura/escrita por perfil entram junto com o login (Fase 3).

create table regionais (
  id text primary key,
  nome text not null,
  ufs jsonb not null default '[]',
  posicao integer not null default 0
);

create table bases (
  id text primary key,
  nome text not null,
  publico text,
  posicao integer not null default 0
);
create table base_regionais (
  base_id text not null references bases(id) on delete cascade,
  regional_id text not null references regionais(id) on delete cascade,
  posicao integer not null default 0,
  primary key (base_id, regional_id)
);

create table categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  desempate integer not null,
  posicao integer not null default 0
);

create table servicos (
  id text primary key,
  nome text not null,
  tipo text,
  descricao text,
  posicao integer not null default 0
);

create table adicionais (
  id text primary key,
  nome text not null,
  preco_centavos bigint not null check (preco_centavos >= 0),
  posicao integer not null default 0
);
create table adicional_conflitos (
  adicional_id text not null references adicionais(id) on delete cascade,
  conflita_com_id text not null references adicionais(id) on delete cascade,
  posicao integer not null default 0,
  primary key (adicional_id, conflita_com_id)
);

create table planos (
  id text primary key,
  nome text not null,
  descricao text not null default '',
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  ordem integer not null,
  posicao integer not null default 0
);
create table plano_regionais (
  plano_id text not null references planos(id) on delete cascade,
  regional_id text not null references regionais(id) on delete cascade,
  posicao integer not null default 0,
  primary key (plano_id, regional_id)
);
-- Composição do plano numa regional (R18, R19).
create table plano_composicoes (
  plano_id text not null references planos(id) on delete cascade,
  regional_id text not null references regionais(id) on delete cascade,
  primary key (plano_id, regional_id)
);
create table plano_servicos (
  plano_id text not null,
  regional_id text not null,
  posicao integer not null,
  servico_id text not null references servicos(id),
  detalhe text,
  primary key (plano_id, regional_id, posicao),
  foreign key (plano_id, regional_id) references plano_composicoes(plano_id, regional_id) on delete cascade
);
create table plano_adicionais (
  plano_id text not null,
  regional_id text not null,
  posicao integer not null,
  adicional_id text not null references adicionais(id),
  preco_centavos bigint not null check (preco_centavos >= 0),
  primary key (plano_id, regional_id, posicao),
  foreign key (plano_id, regional_id) references plano_composicoes(plano_id, regional_id) on delete cascade
);

-- Cada tabela de preços aponta para a sua lista de veículos (R6).
create table listas_de_veiculos (
  id text primary key
);
create table lista_marcas (
  id bigint generated always as identity primary key,
  lista_id text not null references listas_de_veiculos(id) on delete cascade,
  categoria_id text not null references categorias(id),
  marca text not null,
  ano_minimo integer,
  familias jsonb not null default '[]',
  versoes jsonb not null default '[]'
);
create index lista_marcas_lista_idx on lista_marcas (lista_id);

create table tabelas (
  id text primary key,
  regional_id text not null references regionais(id),
  nome text not null,
  vigente_de date not null,
  vigente_ate date,
  adesao_padrao_centavos bigint not null check (adesao_padrao_centavos >= 0),
  lista_id text not null references listas_de_veiculos(id),
  posicao integer not null default 0
);
create index tabelas_regional_idx on tabelas (regional_id, vigente_de);

create table faixas (
  id bigint generated always as identity primary key,
  tabela_id text not null references tabelas(id) on delete cascade,
  categoria_id text not null references categorias(id),
  fipe_de_centavos bigint not null,
  fipe_ate_centavos bigint not null,
  adesao_centavos bigint check (adesao_centavos is null or adesao_centavos >= 0),
  participacao_tipo text not null check (participacao_tipo in ('fixa', 'percentual')),
  participacao_centavos bigint,
  participacao_bps integer,
  cobra_rastreador boolean not null default false,
  check (fipe_de_centavos <= fipe_ate_centavos),
  check ((participacao_tipo = 'fixa' and participacao_centavos is not null)
      or (participacao_tipo = 'percentual' and participacao_bps is not null))
);
create index faixas_tabela_idx on faixas (tabela_id, categoria_id);

create table faixa_mensalidades (
  faixa_id bigint not null references faixas(id) on delete cascade,
  plano_id text not null references planos(id),
  centavos bigint not null check (centavos >= 0),
  primary key (faixa_id, plano_id)
);

alter table regionais enable row level security;
alter table bases enable row level security;
alter table base_regionais enable row level security;
alter table categorias enable row level security;
alter table servicos enable row level security;
alter table adicionais enable row level security;
alter table adicional_conflitos enable row level security;
alter table planos enable row level security;
alter table plano_regionais enable row level security;
alter table plano_composicoes enable row level security;
alter table plano_servicos enable row level security;
alter table plano_adicionais enable row level security;
alter table listas_de_veiculos enable row level security;
alter table lista_marcas enable row level security;
alter table tabelas enable row level security;
alter table faixas enable row level security;
alter table faixa_mensalidades enable row level security;
