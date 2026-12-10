import { useEffect, useState, type FormEvent } from 'react'
import {
  acordarServidor,
  confirmarCadastro,
  confirmarMfa,
  MfaPendente,
  criarConta,
  entrar,
  entrarComCodigo,
  iniciarLoginGoogle,
  redefinirSenha,
  solicitarCodigoLogin,
  solicitarRedefinicaoSenha,
  trocarTicketGoogle,
} from './sessao'
import MarcaPrumo from '../../compartilhado/visual/MarcaPrumo'

interface Props {
  aoEntrar: () => void
}

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type EtapaAcesso =
  | 'credenciais'
  | 'mfa'
  | 'confirmar-cadastro'
  | 'codigo-login'
  | 'recuperar-senha'
  | 'redefinir-senha'
  | 'definir-senha-google'

export default function TelaInicial({ aoEntrar }: Props) {
  const [tema, setTema] = useState<'claro' | 'escuro'>(() => {
    try {
      const salvo = localStorage.getItem('prumo-tema')
      if (salvo === 'claro' || salvo === 'escuro') return salvo
    } catch {
      // Sem armazenamento, o tema ainda acompanha a preferência do navegador.
    }
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'
  })
  const [modo, setModo] = useState<'entrar' | 'criar'>(() =>
    new URLSearchParams(window.location.search).get('criar') === 'conta' ? 'criar' : 'entrar',
  )
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [emailConfirmado, setEmailConfirmado] = useState('')
  const [senha, setSenha] = useState('')
  const [codigo, setCodigo] = useState('')
  const [desafioMfa, setDesafioMfa] = useState('')
  const [recuperacaoMfa, setRecuperacaoMfa] = useState(false)
  const [senhaNova, setSenhaNova] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [etapa, setEtapa] = useState<EtapaAcesso>('credenciais')
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState(() => {
    const aviso = sessionStorage.getItem('aviso_logout') ?? ''
    sessionStorage.removeItem('aviso_logout')
    return aviso
  })
  const [enviando, setEnviando] = useState(false)

  function tratarMfa(falha: unknown) {
    if (!(falha instanceof MfaPendente)) return false
    setDesafioMfa(falha.desafio)
    setRecuperacaoMfa(false)
    setModo('entrar')
    setEmail(falha.email)
    setSenha('')
    setCodigo('')
    setEtapa('mfa')
    setMensagem('Abra seu aplicativo autenticador e informe o código de seis dígitos.')
    return true
  }

  // A aba inicial é do Prumo; cada site publicado define o próprio título ao carregar.
  useEffect(() => {
    document.title = 'Prumo | G3'
    acordarServidor()
    if (new URLSearchParams(window.location.search).get('criar') === 'conta') {
      document.querySelector('.inicio-acesso')?.scrollIntoView({ block: 'center' })
    }
    const parametros = new URLSearchParams(window.location.search)
    const ticket = parametros.get('google_ticket')
    const senhaGooglePendente = parametros.get('google_password') === 'setup'
    const erroGoogle = parametros.get('google_error')
    if (ticket) {
      window.history.replaceState({}, '', '/')
      setEnviando(true)
      trocarTicketGoogle(ticket)
        .then(async (usuario) => {
          if (!senhaGooglePendente) {
            aoEntrar()
            return
          }
          setModo('entrar')
          setEmail(usuario.email)
          setEtapa('definir-senha-google')
          await solicitarRedefinicaoSenha(usuario.email)
          setMensagem('Enviamos um código ao seu e-mail. Crie uma senha do Prumo para entrar sem usar o Google.')
        })
        .catch((falha) => { if (!tratarMfa(falha)) setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir o login Google.') })
        .finally(() => setEnviando(false))
    } else if (erroGoogle) {
      window.history.replaceState({}, '', '/')
      setErro('Não foi possível concluir o login Google. Tente novamente.')
    }
  }, [])

  const criando = modo === 'criar'
  const dominioDigitado = email.trim().toLowerCase().split('@')[1]
  const dominioSugerido = dominioDigitado === 'gmil.com' || dominioDigitado === 'gmai.com' || dominioDigitado === 'gmal.com' ? 'gmail.com' : null

  async function enviar(evento: FormEvent) {
    if (enviando) { evento.preventDefault(); return }
    evento.preventDefault()
    setErro('')
    setMensagem('')
    if (!email.trim() || !EMAIL_VALIDO.test(email.trim().toLowerCase())) {
      setErro('Digite um e-mail válido.')
      return
    }
    if (dominioSugerido && etapa === 'credenciais' && emailConfirmado !== email.trim().toLowerCase()) {
      setEmailConfirmado(email.trim().toLowerCase())
      setErro('Confira o domínio do e-mail: você quis dizer @' + dominioSugerido + '? Se estiver correto, confirme novamente.')
      return
    }
    if (email.trim().length > 254) {
      setErro('E-mail muito longo (máximo 254 caracteres).')
      return
    }
    if (etapa === 'credenciais') {
      if (criando && nome.trim().length < 2) return setErro('Informe seu nome completo.')
      if (nome.trim().length > 120) return setErro('Nome muito longo (máximo 120 caracteres).')
      if (!senha) return setErro('Informe sua senha.')
      if (criando && senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.')
      if (senha.length > 128) return setErro('Senha muito longa (máximo 128 caracteres).')
    }
    if (etapa === 'mfa' && !(recuperacaoMfa ? /^[a-f0-9]{32}$/i.test(codigo.replace(/-/g, '')) : /^\d{6}$/.test(codigo))) return setErro(recuperacaoMfa ? 'Informe o código de recuperação completo.' : 'Informe os seis dígitos do autenticador.')
    if (etapa === 'confirmar-cadastro' || etapa === 'codigo-login' || etapa === 'redefinir-senha' || etapa === 'definir-senha-google') {
      if (!/^\d{6}$/.test(codigo)) return setErro('Informe o código de seis dígitos recebido por e-mail.')
    }
    if (etapa === 'redefinir-senha' || etapa === 'definir-senha-google') {
      if (senhaNova.length < 8) return setErro('A nova senha precisa ter pelo menos 8 caracteres.')
      if (senhaNova.length > 128) return setErro('Senha muito longa (máximo 128 caracteres).')
    }

    setEnviando(true)
    try {
      if (etapa === 'mfa') {
        await confirmarMfa(desafioMfa, codigo, recuperacaoMfa)
        setDesafioMfa('')
        aoEntrar()
      } else if (etapa === 'credenciais' && criando) {
        await criarConta(nome, email, senha)
        setEtapa('confirmar-cadastro')
        setMensagem('Se o e-mail puder ser cadastrado, enviaremos um código de confirmação.')
      } else if (etapa === 'credenciais') {
        await entrar(email, senha)
        aoEntrar()
      } else if (etapa === 'confirmar-cadastro') {
        await confirmarCadastro(email, codigo)
        aoEntrar()
      } else if (etapa === 'codigo-login') {
        await entrarComCodigo(email, codigo)
        aoEntrar()
      } else if (etapa === 'recuperar-senha') {
        await solicitarRedefinicaoSenha(email)
        setEtapa('redefinir-senha')
        setMensagem('Se houver uma conta com este e-mail, enviaremos um código para redefinir a senha.')
      } else if (etapa === 'definir-senha-google') {
        await redefinirSenha(email, codigo, senhaNova)
        setEtapa('credenciais')
        setModo('entrar')
        setCodigo('')
        setSenha(senhaNova)
        setSenhaNova('')
        setMensagem('Senha criada. Entrando com seu e-mail e senha do Prumo…')
        await entrar(email, senhaNova)
        aoEntrar()
      } else {
        const resultado = await redefinirSenha(email, codigo, senhaNova)
        setEtapa('credenciais')
        setModo('entrar')
        setCodigo('')
        setSenhaNova('')
        setSenha('')
        setMensagem(resultado.message)
      }
    } catch (falha) {
      if (!tratarMfa(falha)) setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir.')
    } finally {
      setEnviando(false)
    }
  }

  function escolherModo(novo: 'entrar' | 'criar') {
    setModo(novo)
    setDesafioMfa('')
    setCodigo('')
    setEtapa('credenciais')
    setErro('')
    setMensagem('')
  }

  async function reenviarCodigo() {
    setErro('')
    setMensagem('')
    setEnviando(true)
    try {
      if (etapa === 'confirmar-cadastro') await criarConta(nome, email, senha)
      else if (etapa === 'codigo-login') await solicitarCodigoLogin(email)
      else await solicitarRedefinicaoSenha(email)
      setMensagem('Se o e-mail puder ser atendido, enviaremos outro código. Aguarde até um minuto para solicitar novamente.')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível reenviar o código.')
    } finally {
      setEnviando(false)
    }
  }

  async function entrarPorCodigo() {
    setErro('')
    setMensagem('')
    if (!email.trim() || !EMAIL_VALIDO.test(email.trim().toLowerCase())) {
      setErro('Digite um e-mail válido.')
      return
    }
    setEnviando(true)
    try {
      await solicitarCodigoLogin(email)
      setEtapa('codigo-login')
      setMensagem('Se houver uma conta com este e-mail, enviaremos um código de acesso.')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível solicitar o código.')
    } finally {
      setEnviando(false)
    }
  }

  async function entrarComGoogle() {
    setErro('')
    setEnviando(true)
    try {
      const url = await iniciarLoginGoogle()
      window.location.assign(url)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível iniciar o login Google.')
      setEnviando(false)
    }
  }

  function alternarTema() {
    const novoTema = tema === 'claro' ? 'escuro' : 'claro'
    setTema(novoTema)
    try {
      localStorage.setItem('prumo-tema', novoTema)
    } catch {
      // O tema continua válido durante esta visita.
    }
  }

  return (
    <main className="inicio" data-tema={tema}>
      <div className="inicio-estrelas" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <header className="inicio-topo">
        <button
          className="inicio-tema"
          type="button"
          onClick={alternarTema}
          aria-label="Alternar entre tema claro e escuro"
          aria-pressed={tema === 'claro'}
          title={tema === 'claro' ? 'Mudar para o tema escuro' : 'Mudar para o tema claro'}
        >
          <svg className="inicio-icone-sol" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
          </svg>
          <svg className="inicio-icone-lua" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
          </svg>
        </button>
      </header>
      <section className="inicio-marca" aria-label="Apresentação do Prumo">
        <div className="inicio-texto">
          <p className="inicio-etiqueta">Plataforma de criação de sites</p>
          <h1>Crie. Personalize. Publique.</h1>
          <p className="inicio-descricao">
            Transforme suas ideias em páginas na internet, sem precisar programar.
          </p>
          <p className="inicio-possibilidades-titulo">Um espaço para apresentar</p>
          <ul className="inicio-possibilidades" aria-label="Possibilidades de criação">
            <li>Portfólios</li>
            <li>Produtos</li>
            <li>Softwares</li>
            <li>Empresas</li>
            <li>Projetos</li>
          </ul>
        </div>

        <div className="inicio-lockup">
          <MarcaPrumo />

          <a className="inicio-logo" href="/" aria-label="Prumo — início">
            <strong>Prumo</strong>
          </a>
        </div>

        <footer className="inicio-credito">Prumo · Desenvolvido pela G3 · <a href="/documentacao">Como funciona</a> · <a href="/planos">Planos</a> · <a href="/termos">Termos</a> · <a href="/privacidade">Privacidade</a></footer>
      </section>

      <section className="inicio-acesso">
        <form
          className="inicio-form"
          onSubmit={enviar}
          noValidate
          role="tabpanel"
          id="painel-acesso"
          aria-labelledby={criando ? 'aba-criar' : 'aba-entrar'}
        >
          <div className="inicio-abas" role="tablist" aria-label="Acesso">
            <button id="aba-entrar" type="button" role="tab" aria-controls="painel-acesso" aria-selected={!criando} onClick={() => escolherModo('entrar')}>
              Entrar
            </button>
            <button id="aba-criar" type="button" role="tab" aria-controls="painel-acesso" aria-selected={criando} onClick={() => escolherModo('criar')}>
              Criar conta
            </button>
          </div>

          <h2>
            {etapa === 'mfa' ? 'Verificação em dois fatores' : etapa === 'confirmar-cadastro'
              ? 'Confirme seu e-mail'
              : etapa === 'codigo-login'
                ? 'Entre com seu código'
                : etapa === 'recuperar-senha'
                  ? 'Recupere sua senha'
                  : etapa === 'redefinir-senha'
                    ? 'Crie uma nova senha'
                    : etapa === 'definir-senha-google'
                      ? 'Defina sua senha do Prumo'
                      : criando
                        ? 'Crie seu espaço no Prumo'
                        : 'Bem-vindo de volta'}
          </h2>

          {criando && etapa === 'credenciais' && (
            <label>
              Nome completo
              <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
            </label>
          )}

          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setEmailConfirmado('') }}
              autoComplete="email"
              placeholder="seu@email.com"
              readOnly={etapa === 'mfa' || etapa === 'confirmar-cadastro' || etapa === 'codigo-login' || etapa === 'redefinir-senha' || etapa === 'definir-senha-google'}
            />
          </label>

          {etapa === 'credenciais' && (
            <label>
              Senha
              <span className="inicio-senha">
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  autoComplete={criando ? 'new-password' : 'current-password'}
                  placeholder={criando ? 'Mínimo de 8 caracteres' : 'Sua senha'}
                />
                <button type="button" onClick={() => setMostrarSenha(!mostrarSenha)} aria-pressed={mostrarSenha}>
                  {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                </button>
              </span>
            </label>
          )}

          {(etapa === 'mfa' || etapa === 'confirmar-cadastro' || etapa === 'codigo-login' || etapa === 'redefinir-senha' || etapa === 'definir-senha-google') && (
            <label>
              {etapa === 'mfa' ? (recuperacaoMfa ? 'Código de recuperação' : 'Código do autenticador') : 'Código recebido por e-mail'}
              <input
                type="text"
                inputMode={etapa === 'mfa' && recuperacaoMfa ? 'text' : 'numeric'}
                autoComplete="one-time-code"
                maxLength={etapa === 'mfa' && recuperacaoMfa ? 39 : 6}
                value={codigo}
                onChange={(e) => setCodigo(etapa === 'mfa' && recuperacaoMfa ? e.target.value.replace(/[^a-f0-9-]/gi, '').slice(0, 39) : e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={etapa === 'mfa' && recuperacaoMfa ? 'Código de uso único' : '000000'}
              />
            </label>
          )}

          {(etapa === 'redefinir-senha' || etapa === 'definir-senha-google') && (
            <label>
              {etapa === 'definir-senha-google' ? 'Senha do Prumo' : 'Nova senha'}
              <input
                type="password"
                value={senhaNova}
                onChange={(e) => setSenhaNova(e.target.value)}
                autoComplete="new-password"
                placeholder="Mínimo de 8 caracteres"
              />
            </label>
          )}

          <p className="inicio-erro" role="alert">
            {erro}
          </p>

          <button className="inicio-enviar" type="submit" disabled={enviando}>
            {enviando
              ? 'Aguarde…'
              : etapa === 'mfa' ? 'Confirmar verificação' : etapa === 'confirmar-cadastro'
                ? 'Confirmar e criar conta'
                : etapa === 'codigo-login'
                  ? 'Confirmar e entrar'
                  : etapa === 'recuperar-senha'
                    ? 'Enviar código de recuperação'
                    : etapa === 'redefinir-senha'
                      ? 'Redefinir senha'
                      : etapa === 'definir-senha-google'
                        ? 'Criar senha e entrar'
                      : criando
                        ? 'Enviar código de confirmação'
                        : 'Entrar'}
          </button>

          {mensagem && <p className="inicio-rodape" role="status">{mensagem}</p>}
          {etapa === 'mfa' && <p className="inicio-rodape">
            <button type="button" className="inicio-link" onClick={() => { setRecuperacaoMfa(v => !v); setCodigo(''); setErro(''); setMensagem('') }} disabled={enviando}>{recuperacaoMfa ? 'Usar autenticador' : 'Usar código de recuperação'}</button>
            {' · '}<button type="button" className="inicio-link" onClick={() => escolherModo('entrar')} disabled={enviando}>Voltar ao login</button>
          </p>}

          {etapa === 'credenciais' && !criando && (
            <>
              <p className="inicio-rodape">
                <button className="inicio-link" type="button" onClick={entrarPorCodigo} disabled={enviando}>
                  Entrar com código por e-mail
                </button>
                {' · '}
                <button
                  className="inicio-link"
                  type="button"
                  onClick={() => {
                    setEtapa('recuperar-senha')
                    setErro('')
                    setMensagem('')
                  }}
                >
                  Esqueci minha senha
                </button>
              </p>
              <button className="inicio-secundario" type="button" onClick={entrarComGoogle} disabled={enviando}>
                Continuar com Google
              </button>
            </>
          )}

          {(etapa === 'confirmar-cadastro' || etapa === 'codigo-login' || etapa === 'redefinir-senha' || etapa === 'definir-senha-google') && (
            <p className="inicio-rodape">
              <button className="inicio-link" type="button" onClick={reenviarCodigo} disabled={enviando}>
                Reenviar código
              </button>
              {etapa !== 'definir-senha-google' && (
                <>
                  {' · '}
                  <button
                    className="inicio-link"
                    type="button"
                    onClick={() => {
                      setEtapa('credenciais')
                      setCodigo('')
                      setErro('')
                      setMensagem('')
                    }}
                  >
                    Voltar
                  </button>
                </>
              )}
            </p>
          )}

          {etapa === 'definir-senha-google' && (
            <p className="inicio-rodape">
              <button className="inicio-link" type="button" onClick={aoEntrar}>
                Continuar com Google por enquanto
              </button>
            </p>
          )}

          {etapa === 'recuperar-senha' && (
            <p className="inicio-rodape">
              <button
                className="inicio-link"
                type="button"
                onClick={() => {
                  setEtapa('credenciais')
                  setErro('')
                  setMensagem('')
                }}
              >
                Voltar ao login
              </button>
            </p>
          )}

          <p className="inicio-rodape">
            <a href="/documentacao">Entender como funciona</a>{' · '}<a href="/exemplos">Ver exemplos de sites</a>
          </p>
        </form>
      </section>
    </main>
  )
}
