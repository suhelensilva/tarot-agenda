-- Pausa de tamanho diferente em um dia específico (dias_especiais.pausaMin; vazio = 15 minutos).
-- (aplicada no Supabase em 28/12/2026: pausa_por_dia)
alter table dias_especiais add column if not exists "pausaMin" integer check ("pausaMin" between 0 and 180);

create or replace function pausa_do_dia(uid text, quando timestamp) returns integer
 language sql stable set search_path to 'public', 'pg_temp'
as $$ select coalesce((select "pausaMin" from dias_especiais where "userId" = uid and "date" = to_char(quando - interval '3 hours', 'YYYY-MM-DD')), 15) $$;
revoke execute on function pausa_do_dia(text, timestamp) from public, anon, authenticated;

create or replace function pausa_automatica() returns trigger
 language plpgsql set search_path to 'public', 'pg_temp'
as $function$
declare
  minutos integer := pausa_do_dia(new."userId", new."endTime");
  pi timestamp := new."endTime" + interval '1 minute';
  -- 15 min continua indo até o minuto 16; pausa de tamanho próprio termina em hora cheia (10:30 -> 11:00)
  pf timestamp := new."endTime" + make_interval(mins => case when minutos = 15 then 16 else minutos end);
begin
  if tg_op = 'UPDATE' then
    if new.status = 'CANCELLED' then
      delete from agenda_blocks where "appointmentId" = new.id;
    elsif new."endTime" <> old."endTime" then
      if minutos <> pausa_do_dia(old."userId", old."endTime") and pf > pi then
        -- mudou para um dia com outra pausa
        update agenda_blocks set "startTime" = pi, "endTime" = pf where "appointmentId" = new.id;
      else
        update agenda_blocks set "startTime" = "startTime" + (new."endTime" - old."endTime"),
          "endTime" = "endTime" + (new."endTime" - old."endTime")
          where "appointmentId" = new.id;
      end if;
    end if;
    return null;
  end if;

  if new.status = 'CANCELLED' or new."deliveryFormat" = 'PDF' or new."endTime" < (now() at time zone 'UTC')
    or pf <= pi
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
end $function$;
