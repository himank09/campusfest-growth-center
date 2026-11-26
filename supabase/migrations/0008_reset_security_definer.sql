-- 0008_reset_security_definer.sql
-- "Reset to original data" truncates tables with RESTART IDENTITY, which requires owning
-- their sequences. Run it with the owner's rights. It stays callable ONLY by the server
-- (service_role); anon/authenticated have no execute right.
alter function fn_reset_working_data(boolean, text) security definer;
alter function fn_reset_working_data(boolean, text) set search_path = public;
revoke execute on function fn_reset_working_data(boolean, text) from public, anon, authenticated;
grant execute on function fn_reset_working_data(boolean, text) to service_role;
