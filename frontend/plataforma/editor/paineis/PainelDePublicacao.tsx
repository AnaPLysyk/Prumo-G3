// Área de Publicação: domínios personalizados, compartilhamento, SEO e disponibilidade.
// Reúne em um único painel tudo que o usuário precisa para publicar e configurar
// a presença pública do site.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { MeuPortfolio } from '../../autenticacao/sessao'

// --- Tipos ---

interface DominioPersonalizado {
  id: string
  portfolioId: string
  nome: string
  tipoDominio: 'apex' | 'subdomain'
  statusVerificacao: 'pendente' | 'verificado' | 'falhou'
  statusCertificado: 'pendente' | 'em_emissao' | 'ativo' | 'falhou'
  ehPrincipal: boolean
  redirecionaPara: string | null
  ultimaFalha: string | null
  criadoEm: string
  atualizadoEm: string
}

interface Compartilhamento {
  titulo?: string
  descricao?: string
  imagem?: string
  imagemAlt?: string
  urlCanonica?: string
  indexacao?: 'index' | 'noindex'
}

interface Props {
  portfolio: MeuPortfolio
  salvarRascunho: () => Promise<MeuPortfolio | null>
  aoAlterado: (portfolio: MeuPortfolio) => void
}

type AbaPublicacao = 'dominios' | 'compartilhamento' | 'seo' | 'disponibilidade'

// --- API helpers ---

function apiEndpoint(path: string) {
  return (window as any).__portfolioApiEndpoint(path)
}

function authHeaders() {
  return (window as any).__portfolioAuthHeaders()
}

async function apiFetch(path: string, options: RequestInit = {}) {
  const response = await fetch(apiEndpoint(path), {
    ...options,
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...options.headers },
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || data.message || `Erro ${response.status}`)
  }
  return response.json().catch(() => ({}))
}

// --- Componente principal ---

export default function PainelDePublicacao({ portfolio, salvarRascunho, aoAlterado }: Props) {
  const [aba, setAba] = useState<AbaPublicacao>('dominios')

  return (
    <section className="painel-publicacao" aria-label="Publicação">
      <nav className="painel-publicacao-abas" role="tablist">
        {([
          ['dominios', 'Endereços e domínios'],
          ['compartilhamento', 'Compartilhamento'],
          ['seo', 'SEO'],
          ['disponibilidade', 'Disponibilidade'],
        ] as const).map(([chave, rotulo]) => (
          <button
            key={chave}
            role="tab"
            aria-selected={aba === chave}
            className={`painel-publicacao-aba ${aba === chave ? 'ativa' : ''}`}
            onClick={() => setAba(chave)}
          >
            {rotulo}
          </button>
        ))}
      </nav>

      <div className="painel-publicacao-conteudo" role="tabpanel">
        {aba === 'dominios' && (
          <SecaoDominios portfolio={portfolio} />
        )}
        {aba === 'compartilhamento' && (
          <SecaoCompartilhamento portfolio={portfolio} aoAlterado={aoAlterado} />
        )}
        {aba === 'seo' && (
          <SecaoSeo portfolio={portfolio} aoAlterado={aoAlterado} />
        )}
        {aba === 'disponibilidade' && (
          <SecaoDisponibilidade portfolio={portfolio} salvarRascunho={salvarRascunho} aoAlterado={aoAlterado} />
        )}
      </div>
    </section>
  )
}

// --- Seção: Endereços e domínios ---

function SecaoDominios({ portfolio }: { portfolio: MeuPortfolio }) {
  const [dominios, setDominios] = useState<DominioPersonalizado[]>([])
  const [carregando, setCarregando] = useState(true)
  const [novoDominio, setNovoDominio] = useState('')
  const [adicionando, setAdicionando] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  const carregar = useCallback(async () => {
    try {
      const data = await apiFetch(`/me/dominios?portfolioId=${portfolio.id}`)
      setDominios(data)
    } catch {
      // Se a API não existe ainda (backend não atualizado), mostra lista vazia
      setDominios([])
    } finally {
      setCarregando(false)
    }
  }, [portfolio.id])

  useEffect(() => { void carregar() }, [carregar])

  async function adicionar() {
    if (!novoDominio.trim()) return
    setAdicionando(true)
    setErro('')
    setMensagem('')
    try {
      await apiFetch('/me/dominios', {
        method: 'POST',
        body: JSON.stringify({ portfolioId: portfolio.id, nome: novoDominio.trim() }),
      })
      setNovoDominio('')
      setMensagem('Domínio adicionado. Configure o DNS e verifique a propriedade.')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao adicionar domínio.')
    } finally {
      setAdicionando(false)
    }
  }

  async function verificar(dominioId: string) {
    setMensagem('')
    setErro('')
    try {
      const resultado = await apiFetch(`/me/dominios/${dominioId}/verificar`, { method: 'POST' })
      if (resultado.verificado) {
        setMensagem('Domínio verificado com sucesso!')
      } else {
        setErro(resultado.motivo || 'Verificação falhou. Confira os registros DNS.')
      }
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao verificar.')
    }
  }

  async function definirPrincipal(dominioId: string) {
    try {
      await apiFetch(`/me/dominios/${dominioId}/principal`, { method: 'PUT' })
      setMensagem('Domínio principal atualizado.')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao definir domínio principal.')
    }
  }

  async function remover(dominioId: string) {
    if (!confirm('Remover este domínio? O site deixará de ser acessível por ele.')) return
    try {
      await apiFetch(`/me/dominios/${dominioId}`, { method: 'DELETE' })
      setMensagem('Domínio removido.')
      await carregar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao remover domínio.')
    }
  }

  const enderecoPublico = window.location.origin + (portfolio.endereco ? `/${portfolio.endereco}` : '')

  return (
    <div className="publicacao-secao">
      {/* Endereço público padrão */}
      <div className="publicacao-campo">
        <label>Endereço público no Prumo G3</label>
        <div className="publicacao-endereco-padrao">
          <code>{enderecoPublico}</code>
          <button
            type="button"
            className="botao-secundario"
            onClick={() => navigator.clipboard.writeText(enderecoPublico)}
            title="Copiar endereço"
          >
            Copiar
          </button>
        </div>
      </div>

      {/* Domínios personalizados */}
      <div className="publicacao-campo">
        <label>Domínios personalizados</label>
        <p className="publicacao-descricao">
          Conecte seu próprio domínio (ex.: loja.marca.com.br) ao site.
          Configure os registros DNS conforme as instruções e verifique a propriedade.
        </p>

        {carregando ? (
          <p>Carregando domínios...</p>
        ) : (
          <>
            {dominios.length > 0 && (
              <ul className="publicacao-dominios-lista">
                {dominios.map((d) => (
                  <li key={d.id} className={`publicacao-dominio-item ${d.ehPrincipal ? 'principal' : ''}`}>
                    <div className="publicacao-dominio-info">
                      <strong>{d.nome}</strong>
                      {d.ehPrincipal && <span className="badge-principal">Principal</span>}
                      <span className={`badge-status badge-${d.statusVerificacao}`}>
                        {d.statusVerificacao === 'verificado' ? 'Verificado' : d.statusVerificacao === 'falhou' ? 'Falhou' : 'Pendente'}
                      </span>
                      <span className={`badge-cert badge-${d.statusCertificado}`}>
                        SSL: {d.statusCertificado === 'ativo' ? 'Ativo' : d.statusCertificado === 'em_emissao' ? 'Emitindo' : d.statusCertificado === 'falhou' ? 'Falhou' : 'Pendente'}
                      </span>
                    </div>
                    {d.ultimaFalha && <p className="publicacao-dominio-erro">{d.ultimaFalha}</p>}
                    <div className="publicacao-dominio-acoes">
                      {d.statusVerificacao !== 'verificado' && (
                        <button type="button" className="botao-secundario" onClick={() => verificar(d.id)}>
                          Verificar
                        </button>
                      )}
                      {!d.ehPrincipal && d.statusVerificacao === 'verificado' && (
                        <button type="button" className="botao-secundario" onClick={() => definirPrincipal(d.id)}>
                          Definir como principal
                        </button>
                      )}
                      <button type="button" className="botao-secundario botao-perigo" onClick={() => remover(d.id)}>
                        Remover
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {dominios.length === 0 && (
              <p className="publicacao-vazio">Nenhum domínio personalizado conectado.</p>
            )}
          </>
        )}

        {/* Formulário para adicionar novo domínio */}
        <div className="publicacao-adicionar-dominio">
          <input
            type="text"
            value={novoDominio}
            onChange={(e) => setNovoDominio(e.target.value)}
            placeholder="marca.com.br ou www.marca.com.br"
            aria-label="Novo domínio"
          />
          <button
            type="button"
            onClick={adicionar}
            disabled={adicionando || !novoDominio.trim()}
          >
            {adicionando ? 'Adicionando...' : 'Conectar domínio'}
          </button>
        </div>

        {erro && <p className="publicacao-erro" role="alert">{erro}</p>}
        {mensagem && <p className="publicacao-sucesso">{mensagem}</p>}
      </div>

      {/* Instruções de DNS */}
      <div className="publicacao-campo">
        <label>Configuração DNS</label>
        <details className="publicacao-dns-instrucoes">
          <summary>Como configurar o DNS do meu domínio</summary>
          <div>
            <p>Após adicionar um domínio, configure os registros DNS no seu registrador:</p>
            <h4>Para domínios raiz (marca.com.br):</h4>
            <ul>
              <li><strong>TXT</strong> em <code>_prumo-verify</code> → código de verificação (prova de propriedade)</li>
              <li><strong>ALIAS/ANAME</strong> ou <strong>A</strong> em <code>@</code> → apontar para o servidor do Prumo G3</li>
            </ul>
            <h4>Para subdomínios (www.marca.com.br):</h4>
            <ul>
              <li><strong>TXT</strong> em <code>_prumo-verify.www</code> → código de verificação</li>
              <li><strong>CNAME</strong> em <code>www</code> → apontar para o servidor do Prumo G3</li>
            </ul>
            <p>A propagação DNS pode levar até 48 horas. Após configurar, clique em "Verificar".</p>
            <p><a href="https://render.com/docs/custom-domains" target="_blank" rel="noopener">Documentação completa</a></p>
          </div>
        </details>
      </div>
    </div>
  )
}

// --- Seção: Compartilhamento ---

function SecaoCompartilhamento({ portfolio, aoAlterado }: { portfolio: MeuPortfolio; aoAlterado: (p: MeuPortfolio) => void }) {
  const compartilhamento = portfolio.conteudo?.compartilhamento ?? {}
  const [form, setForm] = useState<Compartilhamento>(compartilhamento)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    setForm(portfolio.conteudo?.compartilhamento ?? {})
  }, [portfolio.conteudo?.compartilhamento])

  async function salvar() {
    setSalvando(true)
    try {
      // O compartilhamento é salvo como parte do rascunho do site
      const conteudoAtualizado = {
        ...portfolio.conteudo,
        compartilhamento: { ...form },
      }
      // Dispara o salvamento via callback do editor
      aoAlterado({ ...portfolio, conteudo: conteudoAtualizado } as MeuPortfolio)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="publicacao-secao">
      <p className="publicacao-descricao">
        Configure como seu site aparece quando compartilhado no LinkedIn, WhatsApp, Facebook e outros.
      </p>

      <div className="publicacao-campo">
        <label htmlFor="comp-titulo">Título de compartilhamento</label>
        <input
          id="comp-titulo"
          type="text"
          value={form.titulo ?? ''}
          onChange={(e) => setForm({ ...form, titulo: e.target.value.slice(0, 70) })}
          placeholder="Título que aparece no card de compartilhamento"
          maxLength={70}
        />
        <small>{(form.titulo ?? '').length}/70 caracteres</small>
      </div>

      <div className="publicacao-campo">
        <label htmlFor="comp-descricao">Descrição</label>
        <textarea
          id="comp-descricao"
          value={form.descricao ?? ''}
          onChange={(e) => setForm({ ...form, descricao: e.target.value.slice(0, 160) })}
          placeholder="Descrição que aparece abaixo do título no card de compartilhamento"
          maxLength={160}
          rows={3}
        />
        <small>{(form.descricao ?? '').length}/160 caracteres</small>
      </div>

      <div className="publicacao-campo">
        <label htmlFor="comp-imagem">URL da imagem de capa</label>
        <input
          id="comp-imagem"
          type="url"
          value={form.imagem ?? ''}
          onChange={(e) => setForm({ ...form, imagem: e.target.value })}
          placeholder="https://exemplo.com/imagem-compartilhamento.png (1200×630 recomendado)"
        />
        <small>Dimensão recomendada: 1200×630 pixels. PNG ou JPG.</small>
      </div>

      <div className="publicacao-campo">
        <label htmlFor="comp-imagem-alt">Texto alternativo da imagem</label>
        <input
          id="comp-imagem-alt"
          type="text"
          value={form.imagemAlt ?? ''}
          onChange={(e) => setForm({ ...form, imagemAlt: e.target.value })}
          placeholder="Descrição da imagem para acessibilidade"
        />
      </div>

      {/* Pré-visualizações */}
      <div className="publicacao-campo">
        <label>Pré-visualização</label>
        <div className="publicacao-previews">
          <PreviaLinkedIn titulo={form.titulo} descricao={form.descricao} imagem={form.imagem} />
          <PreviaWhatsApp titulo={form.titulo} descricao={form.descricao} imagem={form.imagem} />
          <PreviaFacebook titulo={form.titulo} descricao={form.descricao} imagem={form.imagem} />
        </div>
      </div>

      <button type="button" onClick={salvar} disabled={salvando} className="botao-primario">
        {salvando ? 'Salvando...' : 'Salvar compartilhamento'}
      </button>
    </div>
  )
}

function PreviaLinkedIn({ titulo, descricao, imagem }: Compartilhamento) {
  return (
    <div className="previa previa-linkedin">
      <strong>LinkedIn</strong>
      <div className="previa-card">
        {imagem && <div className="previa-imagem" style={{ backgroundImage: `url(${imagem})` }} />}
        <div className="previa-texto">
          <p className="previa-titulo">{titulo || 'Título do site'}</p>
          <p className="previa-desc">{descricao || 'Descrição do site...'}</p>
          <p className="previa-dominio">prumog3.onrender.com</p>
        </div>
      </div>
    </div>
  )
}

function PreviaWhatsApp({ titulo, descricao, imagem }: Compartilhamento) {
  return (
    <div className="previa previa-whatsapp">
      <strong>WhatsApp</strong>
      <div className="previa-card">
        {imagem && <div className="previa-imagem" style={{ backgroundImage: `url(${imagem})` }} />}
        <div className="previa-texto">
          <p className="previa-titulo">{titulo || 'Título do site'}</p>
          <p className="previa-desc">{descricao || 'Descrição do site...'}</p>
        </div>
      </div>
    </div>
  )
}

function PreviaFacebook({ titulo, descricao, imagem }: Compartilhamento) {
  return (
    <div className="previa previa-facebook">
      <strong>Facebook</strong>
      <div className="previa-card">
        {imagem && <div className="previa-imagem" style={{ backgroundImage: `url(${imagem})` }} />}
        <div className="previa-texto">
          <p className="previa-titulo">{titulo || 'Título do site'}</p>
          <p className="previa-desc">{descricao || 'Descrição do site...'}</p>
          <p className="previa-dominio">prumog3.onrender.com</p>
        </div>
      </div>
    </div>
  )
}

// --- Seção: SEO ---

function SecaoSeo({ portfolio, aoAlterado }: { portfolio: MeuPortfolio; aoAlterado: (p: MeuPortfolio) => void }) {
  const compartilhamento = portfolio.conteudo?.compartilhamento ?? {}
  const [form, setForm] = useState<Compartilhamento>(compartilhamento)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    setForm(portfolio.conteudo?.compartilhamento ?? {})
  }, [portfolio.conteudo?.compartilhamento])

  async function salvar() {
    setSalvando(true)
    try {
      const conteudoAtualizado = {
        ...portfolio.conteudo,
        compartilhamento: { ...form },
      }
      aoAlterado({ ...portfolio, conteudo: conteudoAtualizado } as MeuPortfolio)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="publicacao-secao">
      <p className="publicacao-descricao">
        Configure como os mecanismos de busca (Google, Bing) veem seu site.
      </p>

      <div className="publicacao-campo">
        <label htmlFor="seo-titulo">Título para buscadores</label>
        <input
          id="seo-titulo"
          type="text"
          value={form.titulo ?? ''}
          onChange={(e) => setForm({ ...form, titulo: e.target.value.slice(0, 60) })}
          placeholder="Título que aparece nos resultados de busca"
          maxLength={60}
        />
        <small>{(form.titulo ?? '').length}/60 caracteres recomendados</small>
      </div>

      <div className="publicacao-campo">
        <label htmlFor="seo-descricao">Descrição para buscadores</label>
        <textarea
          id="seo-descricao"
          value={form.descricao ?? ''}
          onChange={(e) => setForm({ ...form, descricao: e.target.value.slice(0, 160) })}
          placeholder="Descrição que aparece nos resultados de busca"
          maxLength={160}
          rows={3}
        />
        <small>{(form.descricao ?? '').length}/160 caracteres recomendados</small>
      </div>

      <div className="publicacao-campo">
        <label htmlFor="seo-canonica">URL canônica personalizada</label>
        <input
          id="seo-canonica"
          type="url"
          value={form.urlCanonica ?? ''}
          onChange={(e) => setForm({ ...form, urlCanonica: e.target.value })}
          placeholder="https://marca.com.br/ (deixe vazio para usar o endereço padrão)"
        />
        <small>Use quando o domínio personalizado deve ser a URL oficial nos buscadores.</small>
      </div>

      <div className="publicacao-campo">
        <label>
          <input
            type="checkbox"
            checked={form.indexacao !== 'noindex'}
            onChange={(e) => setForm({ ...form, indexacao: e.target.checked ? 'index' : 'noindex' })}
          />
          Permitir indexação por buscadores
        </label>
        <small>Desmarque para ocultar o site dos resultados de busca (útil para sites em construção).</small>
      </div>

      {/* Pré-visualização no Google */}
      <div className="publicacao-campo">
        <label>Pré-visualização no Google</label>
        <div className="previa-google">
          <p className="previa-google-url">{form.urlCanonica || `prumog3.onrender.com/${portfolio.endereco}`}</p>
          <p className="previa-google-titulo">{form.titulo || 'Nome do Site'}</p>
          <p className="previa-google-desc">{form.descricao || 'Descrição do site aparecerá aqui...'}</p>
        </div>
      </div>

      {/* Sitemap e robots.txt */}
      <div className="publicacao-campo">
        <label>Arquivos de buscador</label>
        <ul className="publicacao-links-seo">
          <li>
            <a href={`/sitemap-${portfolio.endereco}.xml`} target="_blank" rel="noopener">
              Sitemap individual
            </a>
          </li>
          <li>
            <a href="/robots.txt" target="_blank" rel="noopener">
              robots.txt
            </a>
          </li>
        </ul>
        <small>
          O sitemap e o robots.txt são gerados automaticamente. Para o Google Search Console,
          use a URL canônica do seu site.
        </small>
      </div>

      <button type="button" onClick={salvar} disabled={salvando} className="botao-primario">
        {salvando ? 'Salvando...' : 'Salvar SEO'}
      </button>
    </div>
  )
}

// --- Seção: Disponibilidade ---

function SecaoDisponibilidade({ portfolio, salvarRascunho, aoAlterado }: Props) {
  const [publicando, setPublicando] = useState(false)
  const [despublicando, setDespublicando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')

  async function publicar() {
    setPublicando(true)
    setMensagem('')
    setErro('')
    try {
      const resultado = await salvarRascunho()
      if (resultado) {
        setMensagem('Site publicado com sucesso!')
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao publicar.')
    } finally {
      setPublicando(false)
    }
  }

  async function despublicar() {
    if (!confirm('Despublicar o site? Ele deixará de ser acessível por visitantes.')) return
    setDespublicando(true)
    setMensagem('')
    setErro('')
    try {
      await apiFetch('/me/sites/despublicar', { method: 'POST' })
      setMensagem('Site despublicado.')
      aoAlterado({ ...portfolio, publicado: false } as MeuPortfolio)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao despublicar.')
    } finally {
      setDespublicando(false)
    }
  }

  return (
    <div className="publicacao-secao">
      <div className="publicacao-campo">
        <label>Status do site</label>
        <div className="publicacao-status">
          <span className={`badge-status ${portfolio.publicado ? 'badge-verificado' : 'badge-pendente'}`}>
            {portfolio.publicado ? 'No ar' : 'Fora do ar'}
          </span>
          <p>
            {portfolio.publicado
              ? 'Seu site está publicado e acessível por visitantes.'
              : 'Seu site está em rascunho. Publique para torná-lo acessível.'}
          </p>
        </div>
      </div>

      <div className="publicacao-campo">
        <div className="publicacao-acoes-disponibilidade">
          {!portfolio.publicado ? (
            <button type="button" onClick={publicar} disabled={publicando} className="botao-primario">
              {publicando ? 'Publicando...' : 'Publicar site'}
            </button>
          ) : (
            <button type="button" onClick={despublicar} disabled={despublicando} className="botao-secundario botao-perigo">
              {despublicando ? 'Despublicando...' : 'Despublicar site'}
            </button>
          )}
        </div>
      </div>

      {erro && <p className="publicacao-erro" role="alert">{erro}</p>}
      {mensagem && <p className="publicacao-sucesso">{mensagem}</p>}

      {/* Diagnóstico */}
      <div className="publicacao-campo">
        <label>Diagnóstico da disponibilidade</label>
        <details className="publicacao-diagnostico">
          <summary>Verificar se o site está acessível</summary>
          <div>
            <p>O site deve estar acessível nos seguintes endereços:</p>
            <ul>
              <li><code>window.location.origin/{portfolio.endereco}</code></li>
              {portfolio.publicado && <li>Domínios personalizados conectados (se verificados)</li>}
            </ul>
            <p>Se o site não estiver acessível, verifique:</p>
            <ul>
              <li>Se a assinatura está ativa</li>
              <li>Se o site não foi suspenso pela administração</li>
              <li>Se os domínios personalizados estão verificados</li>
            </ul>
          </div>
        </details>
      </div>
    </div>
  )
}
