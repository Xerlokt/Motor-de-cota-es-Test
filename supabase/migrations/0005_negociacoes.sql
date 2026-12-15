-- Negociação = cliente + veículo + etapa do funil. As cotações apontam para ela (cotacoes.negociacao_id).
-- RLS ligado e sem política, e sem privilégio para anon/authenticated: só o servidor acessa.

create table negociacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  criada_em timestamptz not null,
  atualizada_em timestamptz not null,
  vendedor_id uuid not null references perfis(id) on delete restrict,
  vendedor_nome text not null,
  etapa text not null default 'novo_lead' check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  motivo_perda text,
  cliente_nome text not null check (length(cliente_nome) between 1 and 200),
  cliente_celular text not null check (cliente_celular ~ '^[0-9]{10,13}$'),
  cliente_email text,
  placa text,
  tipo text not null check (tipo in ('carro', 'moto', 'caminhao')),
  marca text not null,
  modelo text not null,
  ano_modelo integer not null check (ano_modelo between 1900 and 2100),
  valor_fipe_centavos bigint not null check (valor_fipe_centavos > 0),
  uf text not null check (uf ~ '^[A-Z]{2}$')
);
create index negociacoes_vendedor_idx on negociacoes (vendedor_id, atualizada_em desc);
create index negociacoes_etapa_idx on negociacoes (etapa);

-- Só vale para cotações novas (as antigas, se houver, não são tocadas: o retrato é imutável).
alter table cotacoes add constraint cotacoes_negociacao_fk
  foreign key (negociacao_id) references negociacoes(id) on delete restrict not valid;

alter table negociacoes enable row level security;
do $$
declare papel text;
begin
  foreach papel in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = papel) then
      execute format('revoke all on negociacoes from %I', papel);
    end if;
  end loop;
end $$;
