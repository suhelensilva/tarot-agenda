-- Imagem do dia: uma imagem por dia, enviada num grupo do WhatsApp num horário fixo (padrão 9h30).

create table if not exists daily_image_settings (
  "id"             text primary key,
  "userId"         text not null unique references users("id") on delete cascade,
  "enabled"        boolean not null default false,
  "groupJid"       text,
  "groupName"      text,
  "sendTime"       text not null default '09:30', -- HH:MM, horário de Brasília
  "lateLimit"      text not null default '12:00', -- se não saiu até aqui (VPS fora), pula o dia
  "defaultCaption" text not null default '',
  "testMode"       boolean not null default true,
  "testPhone"      text,
  "createdAt"      timestamptz not null default now(),
  "updatedAt"      timestamptz not null default now()
);

create table if not exists daily_images (
  "id"        text primary key,
  "userId"    text not null references users("id") on delete cascade,
  "date"      text not null, -- YYYY-MM-DD (dia em Brasília)
  "imageUrl"  text not null,
  "caption"   text not null default '',
  "status"    text not null default 'scheduled', -- scheduled | queued | sent | failed | skipped
  "queueId"   text,
  "sentAt"    timestamptz,
  "error"     text,
  "createdAt" timestamptz not null default now(),
  unique ("userId", "date")
);

create index if not exists daily_images_queue on daily_images ("queueId");
