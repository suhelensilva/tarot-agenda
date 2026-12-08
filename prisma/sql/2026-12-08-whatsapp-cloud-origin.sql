-- WhatsApp Cloud API (oficial) — recebimento + captura de origem do anúncio.
-- Rodar no SQL Editor do Supabase ANTES de o webhook entrar no ar.
-- Colunas em camelCase (como o Prisma cria), por isso entre aspas.

-- 1) Liga o phone_number_id da Meta à usuária (coexistência). É assim que o
--    webhook descobre de quem é a mensagem recebida.
ALTER TABLE whatsapp_configs
  ADD COLUMN IF NOT EXISTS "cloudPhoneNumberId" TEXT;

-- Índice único (ignora nulos; dá erro só se dois configs apontarem para o mesmo número)
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_configs_cloudphonenumberid_key
  ON whatsapp_configs ("cloudPhoneNumberId");

-- Semeia o número da Suhelen (+55 51 9564-3566 → phone_number_id 795619713632051).
-- Só preenche se ainda estiver vazio; não mexe em nada se já tiver valor.
UPDATE whatsapp_configs
  SET "cloudPhoneNumberId" = '795619713632051'
  WHERE "cloudPhoneNumberId" IS NULL
    AND connected = true;

-- 2) Origem do lead: primeiro toque por telefone, com os dados do anúncio.
CREATE TABLE IF NOT EXISTS wa_lead_sources (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  phone TEXT NOT NULL,
  "cloudPhoneNumberId" TEXT,
  "profileName" TEXT,
  "ctwaClid" TEXT,
  "sourceId" TEXT,
  "sourceType" TEXT,
  "sourceUrl" TEXT,
  headline TEXT,
  body TEXT,
  "mediaType" TEXT,
  raw JSONB,
  "firstMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 1 origem por telefone por usuária: mantém o primeiro toque (não sobrescreve)
CREATE UNIQUE INDEX IF NOT EXISTS wa_lead_sources_user_phone
  ON wa_lead_sources ("userId", phone);

CREATE INDEX IF NOT EXISTS wa_lead_sources_user_ctwaclid
  ON wa_lead_sources ("userId", "ctwaClid");

-- Fecha a tabela para a API pública do Supabase (o sistema acessa como dono e continua funcionando)
ALTER TABLE wa_lead_sources ENABLE ROW LEVEL SECURITY;
