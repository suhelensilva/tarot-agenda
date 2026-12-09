-- Item 3 (CAPI CTWA): idempotência do envio de Purchase por atendimento.
-- Guarda o momento em que a conversão foi aceita pela Meta; só envia se for null.
-- Coluna nullable, não destrutiva. Nome em camelCase (Prisma, sem @map), por isso entre aspas.
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS "capiSentAt" timestamptz;
