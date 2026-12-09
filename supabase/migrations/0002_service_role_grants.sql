-- Newer Supabase projects do not auto-grant table privileges to service_role
-- for tables created in the SQL editor. The app's server uses service_role for
-- every read/write, so grant it explicitly. anon/authenticated stay revoked.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;      -- includes the score views
grant all on all sequences in schema public to service_role;   -- audit_log id
grant execute on function public.is_admin() to service_role;

-- Future tables/sequences created by migrations get the same grants.
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
