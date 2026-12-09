-- Link de presente (mimo) por etiqueta (lista do CRM): enviado no 1o atendimento da cliente.
-- A coluna guarda o link que vai pra cliente dessa etiqueta; null = não envia.
alter table crm_lists add column if not exists "giftLinkUrl" text;

-- Mapeamento da Suhelen (misticagenda):
update crm_lists set "giftLinkUrl" = 'https://presente.suelensilva.com.br'          where id = 'cmw76oafx000007jtvx6sqnmg'; -- Paga Pouco
update crm_lists set "giftLinkUrl" = 'https://presente-especial.suelensilva.com.br' where id = 'cmw76atjj000008jpg9jhkcw1'; -- Compradoras (premium)
