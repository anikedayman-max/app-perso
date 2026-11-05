-- Tables de public sans RLS ou sans aucune policy. Doit renvoyer 0 ligne.
-- psql "$SUPABASE_DB_URL" -f supabase/checks/rls-audit.sql  (ou SQL editor)
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       count(p.polname) as policies
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy p on p.polrelid = c.oid
where n.nspname = 'public'
  and c.relkind in ('r', 'p')
group by c.relname, c.relrowsecurity
having not c.relrowsecurity or count(p.polname) = 0;
