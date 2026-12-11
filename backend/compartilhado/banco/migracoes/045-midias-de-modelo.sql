-- Coleção de mídia de modelo: a fonte canônica das fotos e vídeos de cada modelo de site (ex.: gunzel)
-- passa a ficar no banco, não em arquivos versionados no repositório. Nada pessoal de cliente fica no Git.
-- O seed do cliente copia esta coleção para a biblioteca da conta (midias_do_site), com a mesma deduplicação
-- por SHA-256 de sempre. Migração não destrutiva: só cria tabela e índice novos; nada existente é alterado.
CREATE TABLE IF NOT EXISTS midias_de_modelo (
  modelo VARCHAR(40) NOT NULL,
  ordem INTEGER NOT NULL,
  arquivo VARCHAR(120) NOT NULL,
  grupo VARCHAR(40) NOT NULL,
  nome VARCHAR(160) NOT NULL,
  descricao VARCHAR(300) NOT NULL DEFAULT '',
  fonte VARCHAR(300) NOT NULL DEFAULT '',
  formato VARCHAR(40) NOT NULL,
  categoria VARCHAR(10) NOT NULL,
  bytes INTEGER NOT NULL,
  largura INTEGER,
  altura INTEGER,
  duracao_ms INTEGER,
  sha256 CHAR(64) NOT NULL,
  conteudo BYTEA NOT NULL,
  PRIMARY KEY (modelo, sha256),
  CONSTRAINT midias_de_modelo_categoria_valida CHECK (categoria IN ('foto', 'video')),
  CONSTRAINT midias_de_modelo_bytes_validos CHECK (bytes > 0 AND bytes = octet_length(conteudo))
);

-- O seed lê a coleção na ordem do catálogo original.
CREATE INDEX IF NOT EXISTS midias_de_modelo_ordem_idx ON midias_de_modelo (modelo, ordem);

COMMENT ON TABLE public.midias_de_modelo IS 'Sites e conteúdo | Mídia de modelo — Fonte canônica das fotos e vídeos dos modelos de site, copiada para a biblioteca da conta no seed.';
COMMENT ON COLUMN public.midias_de_modelo.modelo IS 'Modelo de site dono da mídia (ex.: gunzel).';
COMMENT ON COLUMN public.midias_de_modelo.ordem IS 'Posição no catálogo original; o seed copia nesta ordem.';
COMMENT ON COLUMN public.midias_de_modelo.arquivo IS 'Nome do arquivo de fonte, só como referência histórica.';
COMMENT ON COLUMN public.midias_de_modelo.grupo IS 'Grupo do catálogo (feed, cortes, equipe, perfil, destaques, capas, reels).';
COMMENT ON COLUMN public.midias_de_modelo.nome IS 'Nome da mídia mostrado no painel de edição.';
COMMENT ON COLUMN public.midias_de_modelo.descricao IS 'Texto alternativo/legenda curta da mídia.';
COMMENT ON COLUMN public.midias_de_modelo.fonte IS 'De onde a mídia veio (ex.: endereço público do reel no Instagram).';
COMMENT ON COLUMN public.midias_de_modelo.formato IS 'Tipo MIME verificado pelo conteúdo do arquivo.';
COMMENT ON COLUMN public.midias_de_modelo.categoria IS 'foto ou video.';
COMMENT ON COLUMN public.midias_de_modelo.bytes IS 'Tamanho do arquivo em bytes; confere com o conteúdo guardado.';
COMMENT ON COLUMN public.midias_de_modelo.largura IS 'Largura em pixels, quando conhecida.';
COMMENT ON COLUMN public.midias_de_modelo.altura IS 'Altura em pixels, quando conhecida.';
COMMENT ON COLUMN public.midias_de_modelo.duracao_ms IS 'Duração do vídeo em milissegundos, quando conhecida.';
COMMENT ON COLUMN public.midias_de_modelo.sha256 IS 'SHA-256 do conteúdo; junto com o modelo, identifica a mídia para importação idempotente.';
COMMENT ON COLUMN public.midias_de_modelo.conteudo IS 'Arquivo original da foto ou do vídeo.';

-- Reversão manual: DROP TABLE midias_de_modelo;