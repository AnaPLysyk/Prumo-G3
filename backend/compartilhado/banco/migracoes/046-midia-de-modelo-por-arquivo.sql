-- O arquivo é a identidade estável de uma posição no catálogo. Quando seu conteúdo muda (por exemplo,
-- um reel é substituído por outro), a importação deve atualizar a linha em vez de conservar as duas versões.
-- Bancos que receberam as duas versões ficam só com a maior antes da troca da chave; o próximo seed importa
-- novamente a coleção canônica e atualiza todos os seus dados.
WITH repetidas AS (
  SELECT ctid,
         ROW_NUMBER() OVER (PARTITION BY modelo, arquivo ORDER BY bytes DESC, sha256 DESC) AS ocorrencia
    FROM midias_de_modelo
)
DELETE FROM midias_de_modelo
 WHERE ctid IN (SELECT ctid FROM repetidas WHERE ocorrencia > 1);

ALTER TABLE midias_de_modelo DROP CONSTRAINT midias_de_modelo_pkey;
ALTER TABLE midias_de_modelo ADD CONSTRAINT midias_de_modelo_pkey PRIMARY KEY (modelo, arquivo);
ALTER TABLE midias_de_modelo ADD CONSTRAINT midias_de_modelo_conteudo_unico UNIQUE (modelo, sha256);

COMMENT ON COLUMN public.midias_de_modelo.arquivo IS 'Nome estável do arquivo no catálogo; junto com o modelo, identifica a mídia e permite substituir seu conteúdo sem duplicar.';
COMMENT ON COLUMN public.midias_de_modelo.sha256 IS 'SHA-256 do conteúdo; impede que o mesmo arquivo físico apareça duas vezes no mesmo modelo.';

-- Reversão manual: remover a restrição de conteúdo, restaurar a chave primária (modelo, sha256) e o comentário anterior.
