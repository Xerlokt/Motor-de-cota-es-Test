-- Perfil do usuário: papel (admin ou vendedor), WhatsApp que aparece na proposta e se está ativo.
-- O login em si (e-mail e senha) fica no Supabase Auth (auth.users).
-- RLS ligado e sem política: só o servidor lê e escreve; o navegador nunca consulta esta tabela.

create table perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null,
  email text not null,
  papel text not null check (papel in ('admin', 'vendedor')),
  whatsapp text check (whatsapp is null or whatsapp ~ '^[0-9]{10,15}$'),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index perfis_papel_idx on perfis (papel) where ativo;

alter table perfis enable row level security;
