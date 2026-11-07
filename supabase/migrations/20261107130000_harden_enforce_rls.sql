-- Lint Supabase 0011 (function_search_path_mutable) : fige le search_path de
-- l'event trigger de la baseline. Sans risque pour son corps : il n'appelle
-- que pg_catalog (pg_event_trigger_ddl_commands, format) et object_identity
-- est déjà qualifié par le schéma.
alter function private.enforce_rls() set search_path = '';
