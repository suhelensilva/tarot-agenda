-- Link de pagamento do bot (aplicada no Supabase em 27/12/2026 como bot_link_pagamento)
alter table wa_bot_settings add column if not exists "payLink" text, add column if not exists "payLinkPrice" double precision;
