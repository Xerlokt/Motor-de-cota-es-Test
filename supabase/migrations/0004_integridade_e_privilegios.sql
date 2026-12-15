-- 1) Apagar uma regional que ainda tem vínculos passa a ser recusado pelo banco (antes apagava os vínculos em cascata).
alter table base_regionais drop constraint base_regionais_regional_id_fkey,
  add constraint base_regionais_regional_id_fkey foreign key (regional_id) references regionais(id) on delete restrict;
alter table plano_regionais drop constraint plano_regionais_regional_id_fkey,
  add constraint plano_regionais_regional_id_fkey foreign key (regional_id) references regionais(id) on delete restrict;
alter table plano_composicoes drop constraint plano_composicoes_regional_id_fkey,
  add constraint plano_composicoes_regional_id_fkey foreign key (regional_id) references regionais(id) on delete restrict;

-- 2) Defesa em profundidade: o navegador (papéis anon e authenticated do Supabase) não tem privilégio nenhum
--    nas tabelas, nem nas futuras. Todo acesso passa pelo servidor, que checa o papel do usuário.
do $$
declare papel text;
begin
  foreach papel in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = papel) then
      execute format('revoke all on all tables in schema public from %I', papel);
      execute format('revoke all on all sequences in schema public from %I', papel);
      execute format('alter default privileges in schema public revoke all on tables from %I', papel);
      execute format('alter default privileges in schema public revoke all on sequences from %I', papel);
    end if;
  end loop;
end $$;
