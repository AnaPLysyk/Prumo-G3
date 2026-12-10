-- Biblioteca de mídia da conta: fotos e vídeos dos sites passam a ficar no banco (BYTEA), e não mais
-- como texto base64 dentro do documento do site. O site referencia a mídia por /api/v1/midias/{id};
-- trocar o arquivo mantém o id, então todo lugar que usa a mídia passa a mostrar a nova.
-- Migração não destrutiva: só cria tabela e índices novos; nada existente é alterado.
CREATE TABLE IF NOT EXISTS midias_do_site (
  id UUID PRIMARY KEY,
  usuario_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nome VARCHAR(160) NOT NULL,
  formato VARCHAR(40) NOT NULL,
  categoria VARCHAR(10) NOT NULL,
  bytes INTEGER NOT NULL,
  largura INTEGER,
  altura INTEGER,
  duracao_ms INTEGER,
  sha256 CHAR(64) NOT NULL,
  procedencia VARCHAR(20) NOT NULL DEFAULT 'enviada',
  descricao VARCHAR(300) NOT NULL DEFAULT '',
  conteudo BYTEA NOT NULL,
  criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT midias_do_site_categoria_valida CHECK (categoria IN ('foto', 'video')),
  CONSTRAINT midias_do_site_procedencia_valida CHECK (procedencia IN ('enviada', 'prototipo')),
  CONSTRAINT midias_do_site_bytes_validos CHECK (bytes > 0 AND bytes = octet_length(conteudo))
);

-- A conta lista as mídias mais recentes e o envio confere se o mesmo arquivo já existe.
CREATE INDEX IF NOT EXISTS midias_do_site_usuario_idx ON midias_do_site (usuario_id, criada_em DESC);
CREATE INDEX IF NOT EXISTS midias_do_site_hash_idx ON midias_do_site (usuario_id, sha256);

COMMENT ON TABLE public.midias_do_site IS 'Sites e conteúdo | Biblioteca de mídia — Fotos e vídeos da conta guardados no banco e servidos em /api/v1/midias/{id}.';
COMMENT ON COLUMN public.midias_do_site.id IS 'Identificador da mídia, usado no endereço público /api/v1/midias/{id}.';
COMMENT ON COLUMN public.midias_do_site.usuario_id IS 'Conta dona da mídia, referência à tabela usuarios. Apagar a conta apaga as mídias.';
COMMENT ON COLUMN public.midias_do_site.nome IS 'Nome da mídia mostrado no painel de edição.';
COMMENT ON COLUMN public.midias_do_site.formato IS 'Tipo MIME verificado pelo conteúdo do arquivo (image/jpeg, image/png, image/webp, image/gif, video/mp4 ou video/webm).';
COMMENT ON COLUMN public.midias_do_site.categoria IS 'foto ou video.';
COMMENT ON COLUMN public.midias_do_site.bytes IS 'Tamanho do arquivo em bytes; confere com o conteúdo guardado.';
COMMENT ON COLUMN public.midias_do_site.largura IS 'Largura em pixels, quando conhecida.';
COMMENT ON COLUMN public.midias_do_site.altura IS 'Altura em pixels, quando conhecida.';
COMMENT ON COLUMN public.midias_do_site.duracao_ms IS 'Duração do vídeo em milissegundos, quando conhecida.';
COMMENT ON COLUMN public.midias_do_site.sha256 IS 'SHA-256 do conteúdo; evita guardar o mesmo arquivo duas vezes na mesma conta.';
COMMENT ON COLUMN public.midias_do_site.procedencia IS 'enviada (pela pessoa no painel) ou prototipo (importada do protótipo do site).';
COMMENT ON COLUMN public.midias_do_site.descricao IS 'Texto alternativo/legenda curta da mídia, editável no painel.';
COMMENT ON COLUMN public.midias_do_site.conteudo IS 'Arquivo original da foto ou do vídeo.';
COMMENT ON COLUMN public.midias_do_site.criada_em IS 'Quando a mídia entrou na biblioteca.';
COMMENT ON COLUMN public.midias_do_site.atualizada_em IS 'Última troca do arquivo ou edição dos dados.';

-- Reversão manual: DROP TABLE midias_do_site;
