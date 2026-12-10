import { useEffect, useState, type ReactNode } from 'react'
import { api } from '../autenticacao/sessao'
import MarcaPrumo from '../../compartilhado/visual/MarcaPrumo'
import { incluiDesign, type AvisoComercial, type VitrinePlano } from '../assinaturas/assinatura'
import '../assinaturas/assinatura.css'
import './institucional.css'

// Páginas que qualquer pessoa vê sem entrar: documentação, planos, Termos de uso e Política de privacidade.
// O texto jurídico é um modelo de partida e deve ser revisado por quem responde juridicamente pelo serviço.

interface PlanoPublico {
  id: string
  nome: string
  descricao: string
  valorCentavos: number
  periodicidade: 'mensal' | 'anual'
  limiteSitesPublicados: number
  valorCriacaoCentavos: number
  designDisponivel?: boolean
  servicosInclusos: string[]
  vitrine?:VitrinePlano
}

const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const incluiCriacaoPersonalizada = incluiDesign

function Moldura({ titulo, children }: { titulo: string; children: ReactNode }) {
  const [tema, setTema] = useState<'claro'|'escuro'>(() => {
    try { const salvo=localStorage.getItem('prumo-tema'); if(salvo==='claro'||salvo==='escuro')return salvo } catch {}
    return window.matchMedia('(prefers-color-scheme: light)').matches?'claro':'escuro'
  })
  const rota=window.location.pathname
  const atual=(href:string)=>rota===href?'page' as const:undefined
  function alternarTema(){
    const novo=tema==='claro'?'escuro':'claro'
    setTema(novo)
    try{localStorage.setItem('prumo-tema',novo)}catch{}
  }
  useEffect(() => {
    document.title = `${titulo} | Prumo`
  }, [titulo])

  return (
    <div className="institucional" tabIndex={0} role="region" aria-label={titulo} data-tema={tema} data-pagina={rota.slice(1)}>
      <header className="institucional__topo">
        <a className="institucional__marca" href="/" aria-label="Prumo G3 — início"><MarcaPrumo compacta/><span>Prumo <small>G3</small></span></a>
        <nav aria-label="Páginas do Prumo">
          <a href="/documentacao" aria-current={atual('/documentacao')}>Como funciona</a>
          <a href="/planos" aria-current={atual('/planos')}>Planos</a>
          <a href="/exemplos">Exemplos de sites</a>
        </nav>
        <div className="institucional__controles"><button type="button" className="institucional__tema" aria-label={tema==='escuro'?'Ativar tema claro':'Ativar tema escuro'} onClick={alternarTema}>{tema==='escuro'?<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></svg>:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z"/></svg>}</button><a className="institucional__entrar" href="/">Entrar</a><a className="institucional__botao" href="/?criar=conta">Criar conta</a></div>
      </header>
      <main className="institucional__conteudo">{children}</main>
      <footer className="institucional__rodape">
        <span>Prumo · Desenvolvido pela G3</span>
        <nav aria-label="Informações legais"><a href="/documentacao" aria-current={atual('/documentacao')}>Documentação</a><a href="/termos" aria-current={atual('/termos')}>Termos de uso</a><a href="/privacidade" aria-current={atual('/privacidade')}>Política de privacidade</a></nav>
      </footer>
    </div>
  )
}

export function PaginaDeDocumentacao() {
  const etapas = [
    ['Crie sua conta', 'Cadastre seu nome e e-mail, confirme o código recebido e entre com segurança.'],
    ['Monte seu site', 'Escolha um ponto de partida, edite textos, imagens, cores, seções e recursos visuais.'],
    ['Confira a prévia', 'Veja como a página se comporta antes de disponibilizá-la para visitantes.'],
    ['Publique', 'Seu site recebe um endereço público próprio no Prumo. Você pode continuar editando e republicar quando quiser.'],
  ]
  const recursos = [
    ['Editor visual', 'Selecione elementos na página ou na árvore de camadas, altere conteúdo, aparência e propriedades e confira a prévia.'],
    ['Biblioteca de componentes', '40 tipos de componentes, incluindo textos, imagens, galerias, formulários, cardápios, movimento contínuo e cenas 3D paramétricas.'],
    ['Modelos de site', 'Comece por um dos dez tipos de site ou por um site em branco; adapte a composição ao seu negócio.'],
    ['Movimento e camadas', 'Configure fundos, partículas, cursor, animações e cascatas. Imagens compostas podem ser substituídas, mas suas partes raster não são objetos independentes.'],
    ['Estúdio 3D', 'Escolha formas, quantidade, cor, material, iluminação, câmera e movimento. Não é um modelador de malhas livre.'],
    ['Organização e revisão', 'Use seleção, agrupamento, bloqueio, busca, desfazer e refazer; confira desktop, tablet e celular antes de publicar.'],
    ['Sites independentes', 'Cada site mantém conteúdo, rascunho, publicação e endereço próprios.'],
    ['Assistente configurável', 'Crie fluxos de perguntas e respostas e publique o assistente junto com o site.'],
    ['Contato e pedidos', 'Recursos para receber contatos e montar experiências adequadas ao objetivo da página.'],
    ['Rascunho protegido', 'Salvar uma edição não altera automaticamente o que já está publicado.'],
    ['Área da conta', 'Acompanhe sites, assinatura, solicitações, segurança e sessões ativas.'],
  ]
  return <Moldura titulo="Como funciona">
    <section className="institucional__hero-doc">
      <p className="institucional__etiqueta">Documentação pública</p>
      <h1>Entenda o Prumo</h1>
      <p className="institucional__sub">Uma plataforma para criar, personalizar e publicar sites, com ferramentas visuais e um assistente configurável.</p>
      <div className="institucional__acoes"><a className="institucional__botao" href="/?criar=conta">Criar minha conta</a><a href="/exemplos">Explorar exemplos</a></div>
    </section>
    <nav className="institucional__sumario" aria-label="Nesta documentação">
      <a href="#objetivo">O que é</a><a href="#primeiros-passos">Primeiros passos</a><a href="#recursos">Recursos</a><a href="#publicacao">Publicação</a><a href="#pagamento">Planos</a><a href="#seguranca">Segurança</a><a href="#duvidas">Dúvidas</a>
    </nav>
    <section id="objetivo" className="institucional__bloco-doc">
      <h2>O que é o Prumo</h2>
      <p>O Prumo ajuda pessoas, profissionais e pequenos negócios a transformar conteúdo em uma página pública. Ele reúne editor, publicação, identidade visual e atendimento em um só lugar, sem exigir conhecimento de programação.</p>
      <div className="institucional__destaque"><strong>O conteúdo continua sendo seu.</strong><span>Você controla o rascunho, decide quando publicar e pode atualizar a página depois.</span></div>
    </section>
    <section id="primeiros-passos" className="institucional__bloco-doc">
      <h2>Do cadastro ao site publicado</h2>
      <div className="institucional__etapas">{etapas.map(([titulo, texto], indice) => <article key={titulo}><span>{indice + 1}</span><div><h3>{titulo}</h3><p>{texto}</p></div></article>)}</div>
    </section>
    <section id="recursos" className="institucional__bloco-doc">
      <h2>O que você encontra na ferramenta</h2>
      <div className="institucional__recursos">{recursos.map(([titulo, texto]) => <article key={titulo}><h3>{titulo}</h3><p>{texto}</p></article>)}</div>
    </section>
    <section id="publicacao" className="institucional__bloco-doc">
      <h2>Rascunho e publicação são separados</h2>
      <p>Você pode experimentar e salvar mudanças sem mexer no site que os visitantes já veem. A versão pública só muda quando você escolhe publicar. Se houver uma edição mais recente, a área da conta indica que existe um novo rascunho.</p>
      <div className="institucional__comparacao"><div><strong>Rascunho</strong><span>Privado, editável e salvo na sua conta.</span></div><div><strong>Publicado</strong><span>Versão disponível no endereço público do site.</span></div></div>
    </section>
    <section id="pagamento" className="institucional__bloco-doc">
      <h2>Período gratuito e planos</h2>
      <p>Você pode criar e salvar rascunhos gratuitamente. O período de teste começa na primeira publicação e dura 30 dias. Depois, um plano ativo mantém o site publicado e libera os serviços descritos na oferta escolhida.</p>
      <p>Consulte os preços e limites vigentes na página de planos. O pagamento é feito por Pix: aceite a assinatura, informe o pagamento e aguarde a conferência pela equipe. Informar o pagamento não equivale à ativação. A administração também pode conceder acesso por cortesia, conforme as regras da plataforma.</p>
      <a href="/planos">Consultar planos e valores atuais</a>
    </section>
    <section id="seguranca" className="institucional__bloco-doc">
      <h2>Conta, privacidade e segurança</h2>
      <ul><li>Dados de contas diferentes ficam separados.</li><li>Operações privadas exigem uma sessão válida.</li><li>Senhas não são exibidas nem enviadas de volta pela plataforma.</li><li>Você pode revisar sessões ativas e encerrar acessos.</li><li>Uma edição pela equipe só acontece quando a dona do site concede autorização explícita e com prazo.</li></ul>
      <p>Para entender quais dados são usados e por quê, consulte a <a href="/privacidade">Política de privacidade</a>.</p>
    </section>
    <section id="duvidas" className="institucional__bloco-doc">
      <h2>Dúvidas frequentes</h2>
      <details><summary>Preciso saber programar?</summary><p>Não. O editor foi criado para trabalhar visualmente com conteúdo, aparência e componentes prontos.</p></details>
      <details><summary>Salvar já publica minhas alterações?</summary><p>Não. Rascunho e versão pública são separados para você revisar antes de publicar.</p></details>
      <details><summary>Posso mudar o endereço do site?</summary><p>Sim. Quando o endereço é alterado, o anterior pode continuar encaminhando visitantes para o endereço atual.</p></details>
      <details><summary>O assistente responde sozinho?</summary><p>Ele responde conforme os fluxos e conteúdos configurados e publicados por você. Revise as respostas antes de disponibilizá-lo.</p></details>
      <details><summary>O que acontece quando o plano vence?</summary><p>Seus rascunhos são preservados. A publicação depende da regularização do acesso conforme as regras do plano.</p></details>
    </section>
  </Moldura>
}

export function PaginaDePlanos() {
  const [planos, setPlanos] = useState<PlanoPublico[] | null>(null)
  const [erro, setErro] = useState(false)
  const [aviso, setAviso] = useState<AvisoComercial | null>(null)
  useEffect(() => { fetch(api('/planos/campanha')).then(r => r.ok ? r.json() : null).then(r => setAviso(r?.campanha ?? null)).catch(() => undefined) }, [])

  useEffect(() => {
    fetch(api('/planos'))
      .then((resposta) => (resposta.ok ? resposta.json() : Promise.reject(new Error('falha'))))
      .then((lista: PlanoPublico[]) => setPlanos(lista))
      .catch(() => setErro(true))
  }, [])

  return (
    <Moldura titulo="Planos">
      <h1>Planos e preços</h1>
      {aviso && <aside aria-label="Campanha comercial" className="aviso-comercial" style={{borderColor:aviso.cor}}><strong>{aviso.titulo}</strong><p>{aviso.mensagem}</p></aside>}
      <p className="institucional__sub">Teste grátis por 30 dias a partir da primeira publicação. Cobrança por Pix.</p>
      {erro && <p className="institucional__aviso">Não conseguimos carregar os planos agora. Tente de novo em instantes.</p>}
      {!erro && !planos && <p className="institucional__aviso">Carregando planos…</p>}
      {planos && planos.length === 0 && <p className="institucional__aviso">Os planos pagos ainda não foram publicados. Crie sua conta e comece o período gratuito.</p>}
      {planos && planos.length > 0 && (
        <div className="institucional__planos">
          {planos.map((plano) => (
            <article key={plano.id} className="institucional__plano" style={plano.vitrine?{borderColor:plano.vitrine.cor}:undefined}>
              {plano.vitrine?.destaque&&<span className="institucional__plano-destaque">{plano.vitrine.destaque}</span>}
              <h2>{plano.nome}</h2>
              <p className="institucional__preco">{reais(plano.valorCentavos)} <small>/ {plano.periodicidade === 'anual' ? 'ano' : 'mês'}</small></p>
              <p>{plano.descricao}</p>
              <ul>
                <li>{plano.limiteSitesPublicados === 1 ? '1 site publicado' : `${plano.limiteSitesPublicados} sites publicados`}</li>
                {plano.servicosInclusos.map((servico) => <li key={servico}>{servico}</li>)}
                {incluiCriacaoPersonalizada(plano) && (
                  <li>{plano.valorCriacaoCentavos > 0 ? `Criação inicial: ${reais(plano.valorCriacaoCentavos)} (cobrada à parte)` : 'Criação inicial: orçamento à parte'}</li>
                )}
              </ul>
              <a className="institucional__botao" href="/?criar=conta">{plano.vitrine?.textoBotao??'Começar grátis'}</a>
            </article>
          ))}
        </div>
      )}
      <section className="institucional__bloco-doc"><h2>Como contratar e acompanhar o pagamento</h2><p>Escolha um plano disponível na área da conta, aceite a assinatura, efetue o Pix conforme as instruções e informe o pagamento. Acompanhe a confirmação na área de assinatura; a liberação depende da conferência pela equipe.</p><p>O período gratuito é destinado a contas elegíveis e começa na primeira publicação bem-sucedida. Confira o limite de sites e os serviços incluídos em cada oferta.</p></section>
      <p className="institucional__sub">Ao criar a conta você concorda com os <a href="/termos">Termos de uso</a> e a <a href="/privacidade">Política de privacidade</a>.</p>
    </Moldura>
  )
}

export function PaginaDeTermos() {
  return (
    <Moldura titulo="Termos de uso">
      <h1>Termos de uso</h1>
      <p className="institucional__sub">Última atualização: dezembro de 2026.</p>
      <h2>1. O serviço</h2>
      <p>O Prumo, desenvolvido pela G3, permite criar, editar e publicar sites e um assistente de atendimento para eles. Cada conta tem seus próprios dados e endereço público.</p>
      <h2>2. Conta</h2>
      <p>Você é responsável pelas informações da conta, pela senha e por tudo que for feito com ela. Informe dados verdadeiros e avise-nos se suspeitar de uso indevido.</p>
      <h2>3. Conteúdo publicado</h2>
      <p>O conteúdo dos sites é de responsabilidade de quem o publica. Você declara ter direito de usar textos, imagens e marcas que publicar. Não é permitido publicar conteúdo ilegal, que viole direitos de terceiros, enganoso, de golpe ou que ataque pessoas. Sites que violem estes termos podem ser suspensos.</p>
      <h2>4. Período gratuito, planos e pagamento</h2>
      <p>Para contas elegíveis, o período gratuito dura 30 dias a partir da primeira publicação bem-sucedida, com limite de um site publicado. O aceite da assinatura e o aviso de pagamento são etapas separadas; a assinatura só é ativada depois da conferência do Pix pela equipe. Os valores, limites e serviços vigentes são apresentados na <a href="/planos">página de planos</a>. A criação personalizada, quando oferecida, pode ter cobrança separada.</p>
      <h2>5. Cancelamento e suspensão</h2>
      <p>Você pode cancelar a assinatura quando quiser; o acesso segue até o fim do período já pago. Contas com pagamento vencido ou que descumpram estes termos podem ter os sites tirados do ar até a regularização.</p>
      <h2>6. Assistente</h2>
      <p>O assistente responde com base nas informações e fluxos cadastrados por quem criou o site. As respostas não substituem orientação profissional e quem publica o site responde pelo que configurou.</p>
      <h2>7. Disponibilidade</h2>
      <p>Trabalhamos para manter o serviço no ar, mas ele pode ficar indisponível por manutenção ou falhas, sem garantia de funcionamento ininterrupto.</p>
      <h2>8. Mudanças e contato</h2>
      <p>Podemos atualizar estes termos; mudanças relevantes serão avisadas pelo Prumo ou por e-mail. Dúvidas e pedidos podem ser enviados pelo canal de suporte indicado na sua conta.</p>
    </Moldura>
  )
}

export function PaginaDePrivacidade() {
  return (
    <Moldura titulo="Política de privacidade">
      <h1>Política de privacidade</h1>
      <p className="institucional__sub">Última atualização: dezembro de 2026. Informações sobre tratamento de dados pessoais e direitos previstos na Lei Geral de Proteção de Dados (LGPD).</p>
      <h2>1. Quais dados coletamos</h2>
      <p>Nome, e-mail e senha (guardada de forma protegida) para criar a conta; o conteúdo dos seus sites; dados de assinatura e pagamento (plano, valores, datas e referência do Pix, sem número de cartão); e registros técnicos de acesso e segurança.</p>
      <h2>2. Para que usamos</h2>
      <p>Para criar e manter sua conta, publicar seus sites, cobrar a assinatura, enviar e-mails do serviço (confirmação de cadastro, códigos de acesso, avisos de pagamento e vencimento) e proteger a plataforma contra abuso.</p>
      <h2>3. Visitantes dos seus sites</h2>
      <p>Perguntas feitas ao assistente de um site são enviadas ao Prumo para gerar a resposta. Quem publica o site é responsável por informar seus visitantes sobre o uso dos dados que coletar por pedidos ou contatos.</p>
      <h2>4. Compartilhamento</h2>
      <p>Não vendemos seus dados. Usamos fornecedores para operar o serviço, incluindo hospedagem (Render), banco de dados (Neon) e e-mails transacionais (Brevo). Se você entrar com Google, recebemos informações de identificação necessárias à autenticação. Ao abrir um pedido no WhatsApp, você passa a utilizar um serviço externo, sujeito às próprias condições e política de privacidade.</p>
      <h2>5. Seus direitos</h2>
      <p>Você pode pedir acesso, correção ou exclusão dos seus dados, e a portabilidade, pelo canal de suporte indicado na sua conta. Alguns dados de cobrança podem ser mantidos pelo prazo exigido em lei.</p>
      <h2>6. Segurança e retenção</h2>
      <p>Usamos conexão segura e controles de acesso. Mantemos os dados enquanto a conta existir e pelo tempo necessário para cumprir obrigações legais.</p>
      <h2>7. Mudanças</h2>
      <p>Podemos atualizar esta política; a data no topo mostra a versão em vigor.</p>
    </Moldura>
  )
}
