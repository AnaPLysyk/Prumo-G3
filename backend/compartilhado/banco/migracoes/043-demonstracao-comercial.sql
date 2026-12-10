-- Demonstração comercial: período em que o primeiro cliente usa tudo antes de confirmar a compra.
-- Reaproveita a tabela de cortesias (uma ativa por conta) com um tipo, sem criar tabela nova.
ALTER TABLE cortesias ADD COLUMN IF NOT EXISTS tipo VARCHAR(30) NOT NULL DEFAULT 'cortesia';
ALTER TABLE cortesias DROP CONSTRAINT IF EXISTS cortesias_tipo_valido;
ALTER TABLE cortesias ADD CONSTRAINT cortesias_tipo_valido CHECK (tipo IN ('cortesia', 'demonstracao_comercial'));
COMMENT ON COLUMN public.cortesias.tipo IS 'cortesia (acesso concedido pela administração) ou demonstracao_comercial (cliente testando antes de comprar).';

-- Reversão manual: ALTER TABLE cortesias DROP CONSTRAINT cortesias_tipo_valido; ALTER TABLE cortesias DROP COLUMN tipo;
