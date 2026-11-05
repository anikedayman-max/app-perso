-- Socle de sécurité, appliqué avant toute table métier (CLAUDE.md §5).

-- 1) Le rôle anon (requêtes sans session) n'obtient plus aucun droit par
--    défaut sur ce qui sera créé dans public. Mono-utilisateur : tout
--    passe par une session authentifiée. Défense en profondeur si une
--    policy est un jour mal écrite.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke all on functions from anon;

-- 2) RLS activée automatiquement sur toute table créée dans public.
--    "RLS partout, sans exception" devient une garantie, plus une discipline.
--    Une table sans policy est alors fermée (deny by default), jamais ouverte.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.enforce_rls()
returns event_trigger
language plpgsql
as $$
declare
  obj record;
begin
  for obj in
    select * from pg_event_trigger_ddl_commands()
    where schema_name = 'public' and object_type = 'table'
  loop
    execute format('alter table %s enable row level security', obj.object_identity);
  end loop;
end;
$$;

drop event trigger if exists enforce_rls_on_create;
create event trigger enforce_rls_on_create
  on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function private.enforce_rls();
