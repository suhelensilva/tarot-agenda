-- Agenda trancada fora do expediente (aplicada no Supabase em 27/12/2026: agenda_fora_do_horario
-- e agenda_fora_do_horario_trava). Só entra com "foraDoHorario" = true, que a tela manda depois de
-- ela confirmar. O almoço fica de fora da trava de propósito: ela às vezes atende nele.
alter table appointments add column if not exists "foraDoHorario" boolean not null default false;

create or replace function fora_do_horario(u text, ini timestamp, fim timestamp) returns text
language plpgsql stable set search_path = public, pg_temp as $$
declare
  li timestamp := (ini at time zone 'UTC') at time zone 'America/Sao_Paulo';
  lf timestamp := (fim at time zone 'UTC') at time zone 'America/Sao_Paulo';
  e record;
begin
  if not exists (select 1 from availability where "userId" = u and active) then return null; end if;
  select "startTime" s, "endTime" f into e from availability
    where "userId" = u and active and "dayOfWeek" = extract(dow from li)::int limit 1;
  if not found then return 'fechado'; end if;
  if li < li::date + e.s::time or lf > li::date + e.f::time then return e.s || ' às ' || e.f; end if;
  return null;
end $$;

create or replace function trava_fora_do_horario() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new."foraDoHorario" or new.status = 'CANCELLED' then return new; end if;
  if tg_op = 'UPDATE' and new."startTime" = old."startTime" and new."endTime" = old."endTime" then return new; end if;
  if fora_do_horario(new."userId", new."startTime", new."endTime") is not null then
    raise exception 'FORA_DO_HORARIO: esse horário passa do expediente';
  end if;
  return new;
end $$;

drop trigger if exists appointments_fora_do_horario on appointments;
create trigger appointments_fora_do_horario before insert or update of "startTime", "endTime", "foraDoHorario"
  on appointments for each row execute function trava_fora_do_horario();

revoke execute on function fora_do_horario(text, timestamp, timestamp), trava_fora_do_horario() from public, anon, authenticated;
