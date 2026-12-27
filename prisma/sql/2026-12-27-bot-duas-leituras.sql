-- Aplicada no Supabase em 27/12/2026. Outras leituras que o bot vende e a chave que abre para clientes.
alter table wa_bot_settings add column if not exists "leituras" jsonb not null default '{}'::jsonb;
alter table wa_bot_settings add column if not exists "aoVivo" boolean not null default false;
