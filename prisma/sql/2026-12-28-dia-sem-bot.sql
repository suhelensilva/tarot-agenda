-- Dia especial em que só ela marca: o bot pula. Os outros continuam como estavam.
alter table dias_especiais add column if not exists "bot" boolean not null default true;
