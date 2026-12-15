-- Cotação = retrato imutável (R26). O retrato completo fica em `retrato` (jsonb);
-- as colunas soltas existem só para listar e filtrar.

create table cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  token uuid not null unique default gen_random_uuid(),
  criada_em timestamptz not null,
  usuario_id uuid not null,
  usuario_nome text not null,
  negociacao_id uuid,
  data_cotacao date not null,
  status text not null check (status in ('ok', 'fora_da_tabela')),
  motivo text,
  regional_id text not null,
  tabela_id text not null,
  categoria_id text,
  placa text,
  marca text not null,
  modelo text not null,
  ano_modelo integer,
  uf text,
  valor_fipe_centavos bigint not null,
  valida_ate date not null,
  retrato jsonb not null
);
create index cotacoes_criada_idx on cotacoes (criada_em desc);
create index cotacoes_negociacao_idx on cotacoes (negociacao_id);

-- Ninguém altera nem apaga um retrato, nem o servidor (R26).
create function cotacoes_imutavel() returns trigger language plpgsql as $$
begin
  raise exception 'cotacao e imutavel: gere uma nova cotacao (R26)';
end;
$$;
create trigger cotacoes_sem_update before update on cotacoes
  for each row execute function cotacoes_imutavel();
create trigger cotacoes_sem_delete before delete on cotacoes
  for each row execute function cotacoes_imutavel();
create trigger cotacoes_sem_truncate before truncate on cotacoes
  for each statement execute function cotacoes_imutavel();

alter table cotacoes enable row level security;
