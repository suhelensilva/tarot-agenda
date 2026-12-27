-- Bot do início do atendimento (WhatsApp via Evolution). Só acrescenta tabelas.
create table if not exists wa_bot_settings (
  "id"         text primary key,
  "userId"     text not null unique references users("id") on delete cascade,
  "enabled"    boolean not null default false,
  "testPhones" text[] not null default '{}',
  "serviceId"  text,
  "pixKey"     text,
  "createdAt"  timestamp(3) not null default now(),
  "updatedAt"  timestamp(3) not null default now()
);
create table if not exists wa_bot_chats (
  "id"            text primary key,
  "userId"        text not null references users("id") on delete cascade,
  "phone"         text not null,
  "state"         jsonb not null default '{}',
  "inbox"         jsonb not null default '[]',
  "seenIds"       text[] not null default '{}',
  "outbox"        text[] not null default '{}',
  "lastInboundAt" timestamp(3),
  "lockedUntil"   timestamp(3),
  "remindAt"      timestamp(3),
  "createdAt"     timestamp(3) not null default now(),
  "updatedAt"     timestamp(3) not null default now()
);
create unique index if not exists wa_bot_chats_user_phone on wa_bot_chats ("userId", "phone");
alter table wa_bot_settings enable row level security;
alter table wa_bot_chats enable row level security;
