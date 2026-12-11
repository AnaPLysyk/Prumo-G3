-- Domínios personalizados: cada cliente conecta seu próprio domínio (ex.: loja.marca.com.br) ao site Prumo G3.
-- O domínio é único globalmente (ninguém além do dono pode usá-lo), passa por verificação de propriedade via DNS
-- e só serve o site do dono após verificação bem-sucedida. O provedor de hospedagem (Render) é chamado pela
-- camada de abstração; esta tabela guarda o estado local do vínculo.
-- A remoção do domínio limpa o vínculo local e o registro no provedor (camada de serviço).

CREATE TABLE IF NOT EXISTS dominios_personalizados (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  -- Nome do domínio em ASCII (Punycode para IDN). Único globalmente: ninguém pode reivindicar o mesmo domínio.
  nome VARCHAR(253) NOT NULL,
  -- 'apex' (domínio raiz: marca.com.br) ou 'subdomain' (www.marca.com.br, loja.marca.com.br).
  tipo_dominio VARCHAR(10) NOT NULL CHECK (tipo_dominio IN ('apex', 'subdomain')),
  -- Código de verificação de propriedade (TXT record _prumo-verify.<domínio>).
  codigo_verificacao VARCHAR(120) NOT NULL,
  -- Situação da verificação de propriedade do domínio.
  status_verificacao VARCHAR(20) NOT NULL DEFAULT 'pendente'
    CHECK (status_verificacao IN ('pendente', 'verificado', 'falhou')),
  -- Situação do certificado SSL/TLS no provedor de hospedagem.
  status_certificado VARCHAR(20) NOT NULL DEFAULT 'pendente'
    CHECK (status_certificado IN ('pendente', 'em_emissao', 'ativo', 'falhou')),
  -- Identificador do domínio no provedor de hospedagem (ex.: cd-abcdef123456 no Render).
  id_provedor VARCHAR(120),
  -- Quando verdadeiro, este é o domínio principal do site (usado em links públicos e canônicos).
  eh_principal BOOLEAN NOT NULL DEFAULT FALSE,
  -- Domínio para o qual este registro redireciona (quando aplicável). NULL = sem redirecionamento.
  redireciona_para VARCHAR(253),
  -- Mensagem da última falha conhecida (DNS incorreto, certificado expirado, etc.).
  ultima_falha VARCHAR(500),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- Domínio único globalmente: impede que duas contas conectem o mesmo domínio.
  CONSTRAINT dominios_personalizados_nome_unico UNIQUE (nome)
);

-- Busca rápida pelo site associado a um domínio (resolução multi-tenant na requisição HTTP).
CREATE UNIQUE INDEX IF NOT EXISTS dominios_personalizados_nome_idx ON dominios_personalizados (LOWER(nome));
-- Lista de domínios do site.
CREATE INDEX IF NOT EXISTS dominios_personalizados_portfolio_idx ON dominios_personalizados (portfolio_id);
-- Lista de domínios do usuário (admin e limites por plano).
CREATE INDEX IF NOT EXISTS dominios_personalizados_usuario_idx ON dominios_personalizados (usuario_id);
-- Domínio principal do site (resolução rápida).
CREATE UNIQUE INDEX IF NOT EXISTS dominios_personalizados_principal_idx
  ON dominios_personalizados (portfolio_id) WHERE eh_principal = TRUE;

-- Permissões de domínio personalizado nos planos. NULL preserva o comportamento dos planos existentes
-- (domínios personalizados não disponíveis).
ALTER TABLE planos ADD COLUMN IF NOT EXISTS dominio_proprio_disponivel BOOLEAN;
ALTER TABLE planos ADD COLUMN IF NOT EXISTS limite_dominios_por_site INTEGER;
ALTER TABLE planos ADD COLUMN IF NOT EXISTS limite_dominios_por_conta INTEGER;

-- Reversão manual:
--   ALTER TABLE planos DROP COLUMN IF EXISTS limite_dominios_por_conta;
--   ALTER TABLE planos DROP COLUMN IF EXISTS limite_dominios_por_site;
--   ALTER TABLE planos DROP COLUMN IF EXISTS dominio_proprio_disponivel;
--   DROP TABLE dominios_personalizados;
