-- Ligação com os anúncios da Meta (Planejamento de vendas): token criptografado + contas escolhidas
CREATE TABLE IF NOT EXISTS meta_ads_connections (
  id TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "accessToken" TEXT NOT NULL,
  "adAccountIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Fecha a tabela para a API pública do Supabase (o sistema acessa como dono e continua funcionando)
ALTER TABLE meta_ads_connections ENABLE ROW LEVEL SECURITY;
