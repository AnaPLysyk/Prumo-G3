export type TipoEmailAutenticacao =
  | 'confirmar-cadastro'
  | 'codigo-login'
  | 'redefinir-senha'
  | 'senha-alterada'
  | 'novo-contato'
  | 'trial-vencendo'
  | 'boas-vindas'
  | 'assinatura-vencida'
  | 'pagamento-informado'
  | 'pagamento-confirmado'
  | 'pagamento-recusado'
  | 'assinatura-vencendo'
  | 'servico-solicitado'
  | 'servico-atualizado'
  | 'edicao-autorizada'
  | 'edicao-revogada'
  | 'edicao-administrativa'

export interface EmailAutenticacao {
  para: string
  tipo: TipoEmailAutenticacao
  codigo?: string
  personalizado?: {assunto:string;titulo:string;texto:string}
  /** Só em 'novo-contato': dados do visitante e da mensagem, já sem HTML. */
  contato?: { nome: string; email: string; mensagem: string; site: string }
  /** Só em 'trial-vencendo': dias que faltam para o fim do período gratuito (7, 3 ou 1). */
  diasRestantes?: number
  /** Só em 'pagamento-informado': quem informou o Pix e o valor, para a administradora conferir no banco. */
  pagamento?: { nome: string; email: string; valorCentavos: number }
  /** Só em 'pagamento-confirmado' e 'assinatura-vencendo': data (ISO) até quando o acesso vale. */
  vencimento?: string
  /** Só em 'pagamento-recusado': o motivo escrito pela administração. */
  motivo?: string
  /** Só em 'servico-solicitado' (aviso à administração) e 'servico-atualizado' (aviso à dona do site). */
  servico?: { nome?: string; email?: string; site: string; tipo: string; descricao?: string; status?: string; resposta?: string }
  /** Só nos avisos de autorização de edição: 'edicao-autorizada'/'edicao-revogada' (à administração) e 'edicao-administrativa' (à dona). */
  autorizacao?: { nome?: string; email?: string; site: string; prazoEm?: string }
}

/** O que o provedor devolveu ao aceitar o envio. Aceito não significa entregue na caixa de entrada. */
export interface ResultadoEnvioEmail {
  identificadorProvedor?: string
}

/** Por que o envio não aconteceu. Cada categoria aponta para uma ação de correção diferente. */
export type CategoriaFalhaEmail =
  | 'configuracao'
  | 'validacao'
  | 'rejeitado'
  | 'rede'
  | 'tempo-esgotado'
  | 'inesperado'

export interface DetalhesFalhaEmail {
  provedor: 'brevo'
  categoria: CategoriaFalhaEmail
  statusHttp?: number
  codigoProvedor?: string
  mensagemSanitizada?: string
}

/** Erro de envio que carrega apenas campos seguros para log e banco. */
export class ErroEnvioEmail extends Error {
  constructor(
    public readonly categoria: CategoriaFalhaEmail,
    public readonly statusHttp?: number,
    public readonly codigoProvedor?: string,
    public readonly mensagemSanitizada?: string,
  ) {
    super(`EMAIL_FALHOU_${categoria.toUpperCase()}`)
  }

  get detalhes(): DetalhesFalhaEmail {
    return {
      provedor: 'brevo',
      categoria: this.categoria,
      statusHttp: this.statusHttp,
      codigoProvedor: this.codigoProvedor,
      mensagemSanitizada: this.mensagemSanitizada,
    }
  }
}

export interface EnviadorEmail {
  estaConfigurado(): boolean
  enviar(email: EmailAutenticacao): Promise<ResultadoEnvioEmail>
}

const EMAIL_SEGURO = /^[A-Z0-9._%+-]+@[A-Z0-9](?:[A-Z0-9.-]*[A-Z0-9])?\.[A-Z]{2,}$/i

// A mensagem de erro do provedor pode ecoar o endereço, a chave ou o código enviado.
// Nada disso pode chegar ao log ou ao banco: o texto é mascarado antes de qualquer registro.
export const sanitizarMensagemProvedor = (texto: string) =>
  texto
    .replace(/xkeysib-[A-Za-z0-9-]+/gi, '[chave-oculta]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email-oculto]')
    .replace(/\b[A-Fa-f0-9]{32,}\b/g, '[hash-oculto]')
    .replace(/\b\d{4,}\b/g, '[numero-oculto]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)

const lerErroProvedor = async (resposta: Response) => {
  const texto = (await resposta.text().catch(() => '')).slice(0, 2_000)
  let codigoProvedor: string | undefined
  let mensagem = texto
  try {
    const corpo = JSON.parse(texto) as { code?: unknown; message?: unknown }
    if (typeof corpo.code === 'string') codigoProvedor = corpo.code.slice(0, 80)
    if (typeof corpo.message === 'string') mensagem = corpo.message
  } catch {
    // Resposta fora do JSON esperado: o texto bruto, já sanitizado, ainda serve de evidência.
  }
  return { codigoProvedor, mensagemSanitizada: sanitizarMensagemProvedor(mensagem) }
}

const categoriaDaFalhaDeTransporte = (erro: unknown): CategoriaFalhaEmail => {
  const nome = erro instanceof Error ? erro.name : ''
  return nome === 'TimeoutError' || nome === 'AbortError' ? 'tempo-esgotado' : 'rede'
}

const conteudoEmail = (email: EmailAutenticacao) => {
  if (email.personalizado && ['boas-vindas','trial-vencendo','assinatura-vencendo','assinatura-vencida','pagamento-confirmado'].includes(email.tipo)) return email.personalizado
  if(email.tipo==='boas-vindas') return {assunto:'Bem-vindo ao Prumo G3',titulo:'Bem-vindo ao Prumo G3',texto:'Crie seu primeiro site e explore os modelos disponíveis.'}
  if(email.tipo==='assinatura-vencida') return {assunto:'Regularize seu acesso ao Prumo',titulo:'Seu acesso venceu',texto:'Consulte Minha assinatura para regularizar o acesso. Seus rascunhos continuam guardados.'}
  if (email.tipo === 'trial-vencendo') {
    const dias = Math.max(1, Math.round(email.diasRestantes ?? 1))
    const plural = dias === 1 ? 'dia' : 'dias'
    return {
      assunto: `Seu período gratuito no Prumo termina em ${dias} ${plural}`,
      titulo: 'Seu período gratuito está terminando',
      texto: `Faltam ${dias} ${plural} para o fim do seu período gratuito. Depois disso, seus sites ficam indisponíveis para visitantes até a contratação de um plano. Nada é apagado: conteúdo, endereço e rascunhos ficam guardados, e você pode voltar a publicar quando quiser. Para manter os sites no ar, contrate um plano em "Minha assinatura".`,
    }
  }
  if (email.tipo === 'novo-contato') {
    return {
      assunto: 'Nova mensagem pelo formulário do seu site',
      titulo: 'Você recebeu uma mensagem',
      texto: 'Alguém escreveu pelo formulário de contato do seu site. Para responder, use o e-mail de resposta desta mensagem.',
    }
  }
  if (email.tipo === 'senha-alterada') {
    return {
      assunto: 'Sua senha do Prumo foi alterada',
      titulo: 'Senha alterada',
      texto: 'A senha da sua conta Prumo foi alterada. Se você não fez essa alteração, redefina sua senha imediatamente.',
    }
  }
  if (email.tipo === 'pagamento-informado') {
    const valor = ((email.pagamento?.valorCentavos ?? 0) / 100).toFixed(2).replace('.', ',')
    return {
      assunto: 'Pix informado para conferência',
      titulo: 'Pagamento Pix aguardando conferência',
      texto: `${email.pagamento?.nome ?? 'Uma conta'} (${email.pagamento?.email ?? 'sem e-mail'}) informou um Pix de R$ ${valor}. Confira o recebimento no banco e, se estiver tudo certo, registre a referência bancária e confirme na área Comercial. Informar o pagamento não ativa a assinatura sozinho.`,
    }
  }
  if (email.tipo === 'pagamento-recusado') {
    return {
      assunto: 'Não conseguimos confirmar o seu Pix',
      titulo: 'Seu pagamento não foi confirmado',
      texto: `A administração não conseguiu confirmar o Pix informado. Motivo: ${email.motivo ?? 'não informado'}. Você pode gerar uma nova cobrança em Minha assinatura e pagar de novo; se acha que houve engano, responda a administração.`,
    }
  }
  if (email.tipo === 'assinatura-vencendo') {
    const dias = Math.max(1, Math.round(email.diasRestantes ?? 1))
    const plural = dias === 1 ? 'dia' : 'dias'
    const ate = email.vencimento ? new Date(email.vencimento).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : ''
    return {
      assunto: `Sua assinatura do Prumo vence em ${dias} ${plural}`,
      titulo: 'Sua assinatura está perto de vencer',
      texto: `Faltam ${dias} ${plural}${ate ? ` (até ${ate})` : ''} para o fim do período pago. Para continuar com o site no ar, abra Minha assinatura, gere o Pix do próximo período e avise que pagou. Se vencer, os sites ficam indisponíveis para visitantes até a renovação; nada é apagado.`,
    }
  }
  if (email.tipo === 'pagamento-confirmado') {
    const ate = email.vencimento ? new Date(email.vencimento).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : ''
    return {
      assunto: 'Seu pagamento no Prumo foi confirmado',
      titulo: 'Pagamento confirmado',
      texto: `A administradora conferiu seu Pix e confirmou o pagamento. Seu acesso está ativo${ate ? ` até ${ate}` : ''} e seus sites voltam ao ar no mesmo endereço, se estavam indisponíveis.`,
    }
  }
  if (email.tipo === 'servico-solicitado' || email.tipo === 'servico-atualizado') {
    // Texto livre da dona do site vai escapado: o e-mail não pode virar veículo de HTML injetado.
    const servico = email.servico
    const nomeDoTipo = servico?.tipo === 'design' ? 'criação/design' : 'manutenção'
    const site = escaparHtml(servico?.site ?? '')
    if (email.tipo === 'servico-solicitado') {
      const quem = `${escaparHtml(servico?.nome ?? 'Uma conta')} (${escaparHtml(servico?.email ?? 'sem e-mail')})`
      return {
        assunto: 'Nova solicitação de serviço no Prumo',
        titulo: 'Nova solicitação de serviço',
        texto: `${quem} solicitou ${nomeDoTipo} para o site ${site}. Descrição: ${escaparHtml(servico?.descricao ?? '')}. Confira e responda na área Comercial, aba Serviços.`,
      }
    }
    const rotulos: Record<string, string> = { solicitado: 'solicitado', em_andamento: 'em andamento', concluido: 'concluído', cancelado: 'cancelado' }
    const situacao = rotulos[servico?.status ?? ''] ?? servico?.status ?? 'atualizado'
    const resposta = servico?.resposta ? ` Resposta da administração: ${escaparHtml(servico.resposta)}` : ''
    return {
      assunto: 'Sua solicitação de serviço foi atualizada',
      titulo: 'Solicitação de serviço atualizada',
      texto: `A administração atualizou sua solicitação de ${nomeDoTipo} do site ${site}: status "${situacao}".${resposta} Acompanhe em Minha conta, em Solicitações de serviço.`,
    }
  }
  if (email.tipo === 'edicao-autorizada' || email.tipo === 'edicao-revogada' || email.tipo === 'edicao-administrativa') {
    const autorizacao = email.autorizacao
    const site = escaparHtml(autorizacao?.site ?? '')
    const quem = `${escaparHtml(autorizacao?.nome ?? 'Uma conta')} (${escaparHtml(autorizacao?.email ?? 'sem e-mail')})`
    if (email.tipo === 'edicao-autorizada') {
      const prazo = autorizacao?.prazoEm ? new Date(autorizacao.prazoEm).toLocaleDateString('pt-BR') : ''
      return {
        assunto: 'Autorização de edição concedida no Prumo',
        titulo: 'Autorização de edição concedida',
        texto: `${quem} autorizou a administração a editar o site ${site}${prazo ? ` até ${prazo}` : ''}. A edição vale só para este site e só dentro do prazo; acompanhe na área Comercial, aba Autorizações.`,
      }
    }
    if (email.tipo === 'edicao-revogada') {
      return {
        assunto: 'Autorização de edição revogada no Prumo',
        titulo: 'Autorização de edição revogada',
        texto: `${quem} revogou a autorização de edição do site ${site}. A administração não pode mais editar este site.`,
      }
    }
    return {
      assunto: 'Seu site foi editado pela administração do Prumo',
      titulo: 'Edição administrativa no seu site',
      texto: `A administração editou o site ${site} usando a autorização que você concedeu. Confira o resultado no editor; você pode revogar a autorização a qualquer momento em Minha conta.`,
    }
  }

  const conteudos = {
    'confirmar-cadastro': {
      assunto: 'Confirme seu cadastro no Prumo',
      titulo: 'Confirme seu e-mail',
      texto: 'Use o código abaixo para confirmar seu cadastro no Prumo.',
    },
    'codigo-login': {
      assunto: 'Seu código de acesso ao Prumo',
      titulo: 'Acesse sua conta',
      texto: 'Use o código abaixo para entrar no Prumo.',
    },
    'redefinir-senha': {
      assunto: 'Redefina sua senha do Prumo',
      titulo: 'Redefina sua senha',
      texto: 'Use o código abaixo para criar uma nova senha.',
    },
  }
  return conteudos[email.tipo]
}

const escaparHtml = (valor: string) =>
  valor.replace(/[&<>"']/g, (caractere) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[caractere]!)

const montarEmailDeContato = (email: EmailAutenticacao) => {
  const conteudo = conteudoEmail(email)
  const contato = email.contato!
  const campo = (rotulo: string, valor: string) =>
    `<p style="margin:12px 0 0;color:#9aa8c2;font-size:13px">${rotulo}</p><p style="margin:4px 0 0;color:#f3f6fc;font-size:16px;line-height:1.6;white-space:pre-wrap">${escaparHtml(valor)}</p>`
  return {
    assunto: conteudo.assunto,
    texto: `${conteudo.titulo}

Site: ${contato.site}
Nome: ${contato.nome}
E-mail para resposta: ${contato.email}

Mensagem:
${contato.mensagem}`,
    html: [
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"></head>',
      '<body style="margin:0;padding:32px 16px;background:#040712;color:#f3f6fc;font-family:Arial,sans-serif">',
      '<main style="max-width:520px;margin:0 auto;padding:32px;border:1px solid #1c2742;border-radius:20px;background:#0a1122">',
      '<p style="margin:0 0 24px;color:#6ea8ff;font-size:14px;font-weight:700;letter-spacing:3px">PRUMO · G3</p>',
      `<h1 style="margin:0 0 16px;font-size:24px">${conteudo.titulo}</h1>`,
      `<p style="color:#c3cee0;font-size:16px;line-height:1.6">${conteudo.texto}</p>`,
      campo('Site', contato.site),
      campo('Nome', contato.nome),
      campo('E-mail para resposta', contato.email),
      campo('Mensagem', contato.mensagem),
      '</main></body></html>',
    ].join(''),
  }
}

export const montarEmailAutenticacao = (email: EmailAutenticacao) => {
  if (email.tipo === 'novo-contato') return montarEmailDeContato(email)
  const conteudo = conteudoEmail(email)
  const codigo = email.codigo ? `<p style="margin:24px 0;padding:16px;border:1px solid #263957;border-radius:12px;background:#070d1d;color:#f3f6fc;font-size:30px;font-weight:700;letter-spacing:8px;text-align:center">${escaparHtml(email.codigo)}</p>` : ''
  const orientacao = email.tipo==='boas-vindas'?'':email.tipo === 'pagamento-recusado' || email.tipo === 'assinatura-vencendo' || email.tipo==='assinatura-vencida'
    ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">Seu conteúdo, endereço e rascunhos continuam guardados.</p>'
    : email.tipo === 'trial-vencendo'
    ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">Você continua podendo editar e salvar rascunhos gratuitamente; só a exibição pública dos sites depende de um plano ativo.</p>'
    : email.tipo === 'pagamento-informado'
      ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">A mesma referência bancária não pode confirmar dois pagamentos. Gere o QR com valor e txid para conciliar com segurança.</p>'
      : email.tipo === 'pagamento-confirmado'
        ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">Nada foi apagado: conteúdo, endereço e rascunhos continuam os mesmos.</p>'
        : email.tipo === 'servico-solicitado'
          ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">A solicitação não altera o site sozinha: qualquer edição depende de autorização explícita da dona do site.</p>'
          : email.tipo === 'servico-atualizado'
            ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">Nada é alterado no seu site sem uma solicitação sua e a autorização correspondente.</p>'
            : email.tipo === 'edicao-autorizada' || email.tipo === 'edicao-revogada'
              ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">A autorização vale só para o site indicado e só dentro do prazo; não há compartilhamento de senhas nem acesso irrestrito.</p>'
              : email.tipo === 'edicao-administrativa'
                ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">Sem uma autorização sua, vigente e não revogada, a administração não consegue editar seu site.</p>'
                : email.codigo
                  ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">O código expira em 10 minutos e só pode ser usado uma vez. Se você não pediu este código, ignore esta mensagem.</p>'
                  : '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">Se você não fez esta alteração, redefina sua senha e entre em contato com a equipe do Prumo.</p>'

  return {
    assunto: conteudo.assunto,
    texto: `${conteudo.titulo}\n\n${conteudo.texto}${email.codigo ? `\n\nCódigo: ${email.codigo}\n\nO código expira em 10 minutos e só pode ser usado uma vez.` : ''}`,
    html: [
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"></head>',
      '<body style="margin:0;padding:32px 16px;background:#040712;color:#f3f6fc;font-family:Arial,sans-serif">',
      '<main style="max-width:520px;margin:0 auto;padding:32px;border:1px solid #1c2742;border-radius:20px;background:#0a1122">',
      '<p style="margin:0 0 24px;color:#6ea8ff;font-size:14px;font-weight:700;letter-spacing:3px">PRUMO · G3</p>',
      `<h1 style="margin:0 0 16px;font-size:24px">${escaparHtml(conteudo.titulo)}</h1>`,
      `<p style="color:#c3cee0;font-size:16px;line-height:1.6">${escaparHtml(conteudo.texto).replace(/\n/g,'<br>')}</p>`,
      codigo,
      orientacao,
      '</main></body></html>',
    ].join(''),
  }
}

export class BrevoEmailSender implements EnviadorEmail {
  constructor(
    private readonly apiKey = process.env.BREVO_API_KEY,
    private readonly senderEmail = process.env.EMAIL_FROM,
    private readonly senderName = process.env.EMAIL_FROM_NAME ?? 'Prumo | G3',
    private readonly enviarRequisicao: typeof fetch = fetch,
  ) {}

  estaConfigurado() {
    const remetente = this.senderEmail?.trim() ?? ''
    return Boolean(this.apiKey?.trim() && EMAIL_SEGURO.test(remetente))
  }

  async enviar(email: EmailAutenticacao): Promise<ResultadoEnvioEmail> {
    if (!this.estaConfigurado()) throw new ErroEnvioEmail('configuracao')

    // Validação antes de chamar o provedor: pedido inválido não gasta cota nem gera erro externo.
    const destinatario = String(email.para ?? '').trim()
    if (!EMAIL_SEGURO.test(destinatario) || destinatario.length > 254) throw new ErroEnvioEmail('validacao')
    const conteudo = montarEmailAutenticacao(email)
    if (!conteudo.assunto || conteudo.assunto.length > 200 || /[\r\n]/.test(conteudo.assunto)) {
      throw new ErroEnvioEmail('validacao')
    }
    if (!conteudo.texto || !conteudo.html || conteudo.texto.length > 150_000 || conteudo.html.length > 150_000) {
      throw new ErroEnvioEmail('validacao')
    }

    let resposta: Response
    try {
      resposta = await this.enviarRequisicao('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        // Um redirecionamento levaria a chave da API para outro destino; melhor falhar.
        redirect: 'error',
        headers: {
          'api-key': this.apiKey!.trim(),
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: { email: this.senderEmail!.trim(), name: this.senderName },
          to: [{ email: destinatario }],
          // Responder o aviso responde ao visitante, não ao remetente do Prumo.
          ...(email.contato ? { replyTo: { email: email.contato.email, name: email.contato.nome } } : {}),
          subject: conteudo.assunto,
          textContent: conteudo.texto,
          htmlContent: conteudo.html,
        }),
        signal: AbortSignal.timeout(15_000),
      })
    } catch (erro) {
      throw new ErroEnvioEmail(
        categoriaDaFalhaDeTransporte(erro),
        undefined,
        undefined,
        sanitizarMensagemProvedor(erro instanceof Error ? erro.message : 'falha de transporte'),
      )
    }

    if (!resposta.ok) {
      const { codigoProvedor, mensagemSanitizada } = await lerErroProvedor(resposta)
      throw new ErroEnvioEmail('rejeitado', resposta.status, codigoProvedor, mensagemSanitizada)
    }

    const corpo = await resposta.json().catch(() => ({})) as { messageId?: unknown }
    return {
      identificadorProvedor: typeof corpo.messageId === 'string' ? corpo.messageId.slice(0, 120) : undefined,
    }
  }
}
