-- Horário diferente em um dia específico, almoço trancado e pausa automática de 15 minutos.
-- (aplicada no Supabase em 27/12/2026: dias_especiais_e_pausa)

-- 1) Dia com horário diferente: vale no lugar do horário da semana. Dia sem atendimento = dia trancado.
create table if not exists dias_especiais (
  "id" text primary key default gen_random_uuid()::text,
  "userId" text not null references users("id") on delete cascade,
  "date" text not null, -- AAAA-MM-DD, no relógio de Brasília
  "startTime" text not null,
  "endTime" text not null,
  "lunchStart" text,
  "lunchEnd" text,
  unique ("userId", "date")
);
alter table dias_especiais enable row level security;
revoke all on dias_especiais from anon, authenticated;

-- 2) Regra do horário: usa o dia especial se houver e agora também tranca o almoço.
--    Continua passando com "foraDoHorario" = true, que a tela manda depois de ela confirmar.
create or replace function fora_do_horario(u text, ini timestamp, fim timestamp) returns text
language plpgsql stable set search_path = public, pg_temp as $$
declare
  li timestamp := (ini at time zone 'UTC') at time zone 'America/Sao_Paulo';
  lf timestamp := (fim at time zone 'UTC') at time zone 'America/Sao_Paulo';
  e record;
begin
  select "startTime" s, "endTime" f, "lunchStart" ls, "lunchEnd" le into e from dias_especiais
    where "userId" = u and "date" = to_char(li, 'YYYY-MM-DD');
  if not found then
    if not exists (select 1 from availability where "userId" = u and active) then return null; end if;
    select "startTime" s, "endTime" f, "lunchStart" ls, "lunchEnd" le into e from availability
      where "userId" = u and active and "dayOfWeek" = extract(dow from li)::int limit 1;
    if not found then return 'fechado'; end if;
  end if;
  if li < li::date + e.s::time or lf > li::date + e.f::time
    or (e.ls is not null and e.le is not null and li < li::date + e.le::time and lf > li::date + e.ls::time) then
    if e.ls is not null and e.le is not null then
      return e.s || ' às ' || e.ls || ' e das ' || e.le || ' às ' || e.f;
    end if;
    return e.s || ' às ' || e.f;
  end if;
  return null;
end $$;

-- 3) Pausa ligada ao atendimento: nasce junto, anda junto e some junto.
alter table agenda_blocks add column if not exists "appointmentId" text references appointments("id") on delete cascade;
create index if not exists "agenda_blocks_appointmentId_idx" on agenda_blocks ("appointmentId");

create or replace function pausa_automatica() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  pi timestamp := new."endTime" + interval '1 minute';
  pf timestamp := new."endTime" + interval '16 minutes';
begin
  if tg_op = 'UPDATE' then
    if new.status = 'CANCELLED' then
      delete from agenda_blocks where "appointmentId" = new.id;
    elsif new."endTime" <> old."endTime" then
      update agenda_blocks set "startTime" = "startTime" + (new."endTime" - old."endTime"),
        "endTime" = "endTime" + (new."endTime" - old."endTime")
        where "appointmentId" = new.id;
    end if;
    return null;
  end if;

  -- Sem pausa: cancelado, PDF (não é leitura), atendimento que já passou, fim do expediente/almoço
  -- ou quando já tem alguma coisa logo depois.
  if new.status = 'CANCELLED' or new."deliveryFormat" = 'PDF' or new."endTime" < (now() at time zone 'UTC')
    or not exists (select 1 from availability where "userId" = new."userId" and active)
    or fora_do_horario(new."userId", pi, pf) is not null
    or exists (select 1 from agenda_blocks where "userId" = new."userId" and "startTime" < pf and "endTime" > pi)
    or exists (select 1 from appointments where "userId" = new."userId" and id <> new.id
               and status <> 'CANCELLED' and "startTime" < pf and "endTime" > pi) then
    return null;
  end if;
  insert into agenda_blocks (id, "userId", kind, "startTime", "endTime", "appointmentId")
    values (gen_random_uuid()::text, new."userId", 'INTERVALO', pi, pf, new.id);
  return null;
end $$;

drop trigger if exists appointments_pausa_automatica on appointments;
create trigger appointments_pausa_automatica after insert or update of "endTime", status
  on appointments for each row execute function pausa_automatica();

revoke execute on function pausa_automatica() from public, anon, authenticated;
