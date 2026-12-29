-- Segundo bot, que só escuta: guarda por 7 dias as mensagens de quem já é cliente,
-- para arrumar as perguntas quando a Suhelen pedir. Não responde ninguém.
create table if not exists wa_escuta (
  id text primary key,
  "userId" text not null,
  "clientId" text not null references clients(id) on delete cascade,
  "fromMe" boolean not null,
  tipo text not null,
  texto text not null default '',
  em timestamp(3) not null
);
create index if not exists wa_escuta_client_em on wa_escuta ("clientId", em);
create index if not exists wa_escuta_em on wa_escuta (em);
alter table wa_escuta enable row level security;
-- O que a cliente escreveu, antes de arrumar
alter table fichas add column if not exists "perguntasOriginais" text;
