import TrilhoVisual from './TrilhoVisual'
import { useEffect, useRef, useState } from 'react'
import type { ComponenteDoSite } from '../../../sites-gerados/documento-do-site/modelo-site'
import { configDoFluxoPadrao, fluxoNormalizado, medirContornoDoLiquido, type ConfigDoFluxo } from '../../../sites-gerados/componentes/efeitos-visuais/movimento-continuo-do-site'
import {
  cardapioVazio,
  chaveDoModelo, precoAtual,
  centavosParaCampo,
  configDoWhatsappPadrao,
  idDoCardapio,
  novoProduto,
  reaisParaCentavos,
  validarNumeroWhatsapp,
  type ComplementoDoCardapio,
  type ConfigDoCardapio,
  type ConfigDoWhatsapp,
  type ProdutoDoCardapio,
} from '../../../sites-gerados/componentes/cardapio-e-pedido/regras-do-cardapio-e-pedido'
import { CampoDeImagem } from './PainelDeConteudo'
import MiniaturaDeComponente from '../biblioteca/MiniaturaDeComponente'
import EditorDeBairros from '../componentes-do-site/cardapio-e-pedido/EditorDeBairros'
import type { Edicao } from '../EditorDeSite'

// Painéis dos recursos comerciais: cardápio com pedido, WhatsApp e movimento contínuo.
// Tudo o que o proprietário muda aqui fica no documento do site (e é salvo no servidor), nunca no navegador do visitante.

interface PropsDoPainel {
  edicao: Edicao
  componente: ComponenteDoSite
  aoErrar: (mensagem: string) => void
}

function mover<T>(lista: T[], de: number, para: number) {
  if (para < 0 || para >= lista.length) return lista
  const copia = [...lista]
  const [item] = copia.splice(de, 1)
  copia.splice(para, 0, item)
  return copia
}

// ---------- WhatsApp ----------

// Etapa obrigatória antes de criar o componente: sem número válido o botão "Adicionar" não funciona.
export function FormularioNovoWhatsapp({ aoAdicionar, aoCancelar }: { aoAdicionar: (config: ConfigDoWhatsapp) => void; aoCancelar: () => void }) {
  const [numero, definirNumero] = useState('')
  const [texto, definirTexto] = useState('Abrir WhatsApp')
  const validacao = validarNumeroWhatsapp(numero)
  return (
    <form
      className="biblioteca recurso-whatsapp"
      aria-label="Configurar WhatsApp"
      onSubmit={(evento) => {
        evento.preventDefault()
        if (validacao.valido) aoAdicionar({ ...configDoWhatsappPadrao(validacao.numero), textoDoBotao: texto.trim() || 'Abrir WhatsApp' })
      }}
    >
      <strong>Adicionar WhatsApp</strong>
      <p className="dica">Informe o número comercial da loja. É para ele que os pedidos serão enviados.</p>
      <label className="campo">Número comercial (código do país e DDD)
        <input type="tel" inputMode="tel" required placeholder="+55 11 99999-8888" value={numero} onChange={(e) => definirNumero(e.target.value)} aria-invalid={numero !== '' && !validacao.valido} aria-describedby="wa-numero-ajuda" />
      </label>
      <p id="wa-numero-ajuda" className={validacao.valido ? 'dica' : 'dica dica--exemplo'} role="status">
        {validacao.valido ? `Número válido: +${validacao.numero}` : validacao.motivo}
      </p>
      <label className="campo">Texto do botão
        <input maxLength={60} value={texto} onChange={(e) => definirTexto(e.target.value)} />
      </label>
      <div className="biblioteca__categorias">
        <button type="submit" disabled={!validacao.valido}>Adicionar componente</button>
        <button type="button" onClick={aoCancelar}>Cancelar</button>
      </div>
    </form>
  )
}

function EditorDoWhatsapp({ edicao, componente }: PropsDoPainel) {
  const config = componente.whatsapp ?? configDoWhatsappPadrao()
  const [rascunho, definirRascunho] = useState(config.numero)
  const validacao = validarNumeroWhatsapp(rascunho)
  const mudar = (parcial: Partial<ConfigDoWhatsapp>) =>
    edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, exemplo: false, whatsapp: { ...configDoWhatsappPadrao(), ...atual.whatsapp, ...parcial } }))
  // O número só entra no documento quando é válido: não existe componente ativo apontando para lugar nenhum.
  function digitarNumero(valor: string) {
    definirRascunho(valor)
    const resultado = validarNumeroWhatsapp(valor)
    if (resultado.valido) mudar({ numero: resultado.numero })
  }
  const caixa = (chave: keyof ConfigDoWhatsapp, rotulo: string) => (
    <label className="marcar"><input type="checkbox" checked={Boolean(config[chave])} onChange={(e) => mudar({ [chave]: e.target.checked })} /> {rotulo}</label>
  )
  return (
    <>
      <label className="campo">Número comercial (código do país e DDD)
        <input type="tel" inputMode="tel" value={rascunho} onChange={(e) => digitarNumero(e.target.value)} aria-invalid={!validacao.valido} aria-describedby="wa-edicao-ajuda" />
      </label>
      <p id="wa-edicao-ajuda" className={validacao.valido ? 'dica' : 'dica dica--exemplo'} role="status">
        {validacao.valido ? `Salvo no site: +${validacao.numero}` : `${validacao.motivo} O número anterior continua valendo até este ficar correto.`}
      </p>
      <label className="campo">Texto do botão
        <input maxLength={60} value={config.textoDoBotao} onChange={(e) => mudar({ textoDoBotao: e.target.value })} />
      </label>
      <label className="campo">Mensagem inicial
        <textarea rows={3} maxLength={500} value={config.mensagemInicial} onChange={(e) => mudar({ mensagemInicial: e.target.value })} />
      </label>
      <label className="campo">Posição do botão
        <select value={config.posicao} onChange={(e) => mudar({ posicao: e.target.value as ConfigDoWhatsapp['posicao'] })}>
          <option value="resumo">Dentro do resumo do pedido</option>
          <option value="secao">No lugar onde o componente está</option>
        </select>
      </label>
      <fieldset className="formatos">
        <legend>O que entra na mensagem</legend>
        {caixa('incluirPedido', 'Informações do pedido')}
        {caixa('incluirQuantidades', 'Quantidades')}
        {caixa('incluirComplementos', 'Complementos')}
        {caixa('incluirObservacoes', 'Observações')}
        {caixa('incluirSubtotais', 'Subtotais')}
        {caixa('incluirTotal', 'Valor total')}
        {caixa('solicitarEndereco', 'Solicitar endereço de entrega')}
        {caixa('perguntarEntrega', 'Perguntar entrega ou retirada')}
      </fieldset>
      {config.perguntarEntrega && <fieldset className="formatos"><legend>Taxas de entrega</legend><CampoDePreco rotulo="Taxa fixa (R$)" valor={config.taxaEntregaCentavos??0} aoMudar={v=>mudar({taxaEntregaCentavos:Math.min(1000000,v)})}/><CampoDePreco rotulo="Entrega grátis a partir de (R$)" valor={config.entregaGratisAPartirCentavos??0} aoMudar={v=>mudar({entregaGratisAPartirCentavos:Math.min(100000000,v)})}/><small>Zero na taxa = entrega grátis. Zero no mínimo = sem promoção por valor. Retirada nunca tem taxa.</small></fieldset>}
      {config.perguntarEntrega && <EditorDeBairros config={config} aoMudar={mudar}/>}
      <label className="marcar"><input type="checkbox" checked={config.ativo && validacao.valido} disabled={!validacao.valido} onChange={(e) => mudar({ ativo: e.target.checked })} /> Visível no site publicado</label>
    </>
  )
}

// ---------- Cardápio ----------

function CampoDePreco({ valor, rotulo, aoMudar }: { valor: number; rotulo: string; aoMudar: (centavos: number) => void }) {
  // Edita como texto ("12,50") e só converte para centavos ao sair do campo.
  return (
    <label className="campo">{rotulo}
      <input key={valor} inputMode="decimal" defaultValue={centavosParaCampo(valor)} onBlur={(e) => aoMudar(reaisParaCentavos(e.target.value))} />
    </label>
  )
}

function EditorDoCardapio({ edicao, componente, aoErrar }: PropsDoPainel) {
  const cardapio: ConfigDoCardapio = componente.cardapio ?? cardapioVazio()
  const [categoriaId, definirCategoria] = useState(cardapio.categorias[0]?.id ?? '')
  const [busca, setBusca] = useState('')
  const [novosTamanhos,setNovosTamanhos]=useState('35, 36, 37, 38, 39, 40')

  const painel = useRef<HTMLDivElement>(null)
  const produtoSelecionado = cardapio.produtos.find(p => p.id === edicao.produtoId)
  const categoriaAtual = cardapio.categorias.find((c) => c.id === (produtoSelecionado?.categoriaId ?? categoriaId)) ?? cardapio.categorias[0]
  const produtos = cardapio.produtos.filter((p) => p.categoriaId === categoriaAtual?.id)
  const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const encontrados = produtos.filter(p => normalizar([p.nome,p.tamanho,p.descricao].join(' ')).includes(normalizar(busca.trim())) || p.id === edicao.produtoId)
  const selecionar = (id: string) => { if (edicao.secao) edicao.selecionarProduto?.(edicao.secao.id, componente.id, id) }
  useEffect(() => {
    if (!edicao.produtoId) return
    const detalhe = painel.current?.querySelector<HTMLDetailsElement>('[data-produto-editor="' + CSS.escape(edicao.produtoId) + '"]')
    if (detalhe) detalhe.open = true
  }, [edicao.produtoId, categoriaAtual?.id])

  const mudar = (alterar: (atual: ConfigDoCardapio) => ConfigDoCardapio, extra: Partial<ComponenteDoSite> = {}) =>
    edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, ...extra, exemplo: false, cardapio: alterar(atual.cardapio ?? cardapioVazio()) }))
  const mudarProduto = (id: string, parcial: Partial<ProdutoDoCardapio>) =>
    mudar((c) => ({ ...c, produtos: c.produtos.map((p) => (p.id === id ? { ...p, ...parcial } : p)) }))
  const mudarComplemento = (id: string, parcial: Partial<ComplementoDoCardapio>) =>
    mudar((c) => ({ ...c, complementos: c.complementos.map((x) => (x.id === id ? { ...x, ...parcial } : x)) }))

  const modelo=produtoSelecionado??produtos[0]
  const grade=modelo?produtos.filter(p=>chaveDoModelo(p)===chaveDoModelo(modelo)):[]
  const mudarGrade=(parcial:Partial<ProdutoDoCardapio>)=>{if(modelo)mudar(c=>({...c,produtos:c.produtos.map(p=>chaveDoModelo(p)===chaveDoModelo(modelo)?{...p,...parcial}:p)}))}
  function criarGrade(){
    if(!modelo)return
    const tamanhos=[...new Set(novosTamanhos.split(',').map(s=>s.trim()).filter(s=>s.length>0&&s.length<=40))]
    const faltam=tamanhos.filter(t=>!grade.some(p=>p.tamanho===t))
    if(cardapio.produtos.length+faltam.length>200){aoErrar('Limite de 200 variantes por catálogo.');return}
    const modeloId=modelo.modeloId||idDoCardapio('modelo'), chave=chaveDoModelo(modelo)
    mudar(c=>({...c,produtos:[...c.produtos.map(p=>chaveDoModelo(p)===chave?{...p,modeloId}:p),...faltam.map(tamanho=>({...modelo,id:idDoCardapio('prod'),modeloId,tamanho,estoque:0,disponivel:true}))]}))
  }

  function adicionarProduto(){
    if(!categoriaAtual||cardapio.produtos.length>=200)return
    const novo=novoProduto(categoriaAtual.id)
    mudar(c=>({...c,produtos:[...c.produtos,novo]}))
    selecionar(novo.id)
  }

  function duplicarProduto(idOriginal:string){
    if(cardapio.produtos.length>=200)return
    const id=idDoCardapio('prod')
    mudar(c=>{
      const posicao=c.produtos.findIndex(p=>p.id===idOriginal)
      if(posicao<0||c.produtos.length>=200)return c
      const original=c.produtos[posicao]
      const copia={...original,id,modeloId:undefined,nome:original.nome.slice(0,110)+' (cópia)',coposDoCombo:original.coposDoCombo?.slice()}
      return {...c,produtos:[...c.produtos.slice(0,posicao+1),copia,...c.produtos.slice(posicao+1)]}
    })
    selecionar(id)
  }

  function moverProduto(id: string, passo: number) {
    mudar((c) => {
      // Reordena só entre os produtos da mesma categoria.
      const daCategoria = c.produtos.filter((p) => p.categoriaId === categoriaAtual?.id)
      const posicao = daCategoria.findIndex((p) => p.id === id)
      const vizinho = daCategoria[posicao + passo]
      if (!vizinho) return c
      const de = c.produtos.findIndex((p) => p.id === id)
      const para = c.produtos.findIndex((p) => p.id === vizinho.id)
      return { ...c, produtos: mover(c.produtos, de, para) }
    })
  }

  return (
    <>
      <section className="editor-vitrine-produtos" aria-label="Vitrine de produtos">
        <header><div><strong>Produtos do cardápio</strong><small>{produtos.length} nesta categoria</small></div><button className="editor-vitrine-novo" type="button" disabled={!categoriaAtual||cardapio.produtos.length>=200} onClick={adicionarProduto}>Criar produto +</button></header>
        <TrilhoVisual rotulo="Categorias da vitrine" classe="editor-vitrine-categorias">
          {cardapio.categorias.map(c=><button key={c.id} type="button" aria-pressed={c.id===categoriaAtual?.id} onClick={()=>{definirCategoria(c.id);selecionar(cardapio.produtos.find(p=>p.categoriaId===c.id)?.id??'');setBusca('')}}>{c.nome} <small>{cardapio.produtos.filter(p=>p.categoriaId===c.id).length}</small></button>)}
        </TrilhoVisual>
        <label className="campo">Buscar produtos desta categoria<input id="buscar-produtos-cardapio" type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome, tamanho ou descrição" /></label>
        <TrilhoVisual grade rotulo="Galeria visual de produtos" classe="editor-galeria-produtos">
          {encontrados.map(produto=>{
            const indice=produtos.findIndex(p=>p.id===produto.id)
            return <div className="editor-galeria-produto" key={produto.id} data-produto-miniatura={produto.id} data-selecionado={edicao.produtoId===produto.id}>
              <button type="button" className="editor-galeria-produto__selecionar" aria-label={'Editar na galeria: '+produto.nome+' '+produto.tamanho} onClick={()=>{selecionar(produto.id);const detalhe=painel.current?.querySelector<HTMLDetailsElement>('[data-produto-editor="'+CSS.escape(produto.id)+'"]');if(detalhe){detalhe.open=true;detalhe.scrollIntoView({block:'nearest'})}}}>
                <MiniaturaDeComponente c={{...componente,tipo:'produto',titulo:produto.tamanho||produto.nome,midia:produto.imagem,preco:'R$ '+centavosParaCampo(produto.precoCentavos)}}/>
                <strong>{produto.nome} {produto.tamanho}</strong><small>R$ {centavosParaCampo(produto.precoCentavos)} · {produto.visivel?(produto.disponivel?'Disponível':'Indisponível'):'Oculto'}</small>
              </button>
              <div className="editor-galeria-produto__acoes">
                <button type="button" aria-label={'Duplicar na galeria: '+produto.nome+' '+produto.tamanho} disabled={cardapio.produtos.length>=200} onClick={()=>duplicarProduto(produto.id)}>Duplicar</button>
                <button type="button" aria-label={'Mover antes na galeria: '+produto.nome+' '+produto.tamanho} disabled={indice===0} onClick={()=>moverProduto(produto.id,-1)}>↑</button>
                <button type="button" aria-label={'Mover depois na galeria: '+produto.nome+' '+produto.tamanho} disabled={indice===produtos.length-1} onClick={()=>moverProduto(produto.id,1)}>↓</button>
              </div>
            </div>
          })}
        </TrilhoVisual>
        {!encontrados.length&&<p className="dica">Nenhum produto encontrado nesta categoria.</p>}
      </section>
      <label className="campo">Texto de apoio do cardápio (opcional)
        <input maxLength={300} value={componente.subtitulo ?? ''} placeholder="Ex.: Escolha seu tamanho e personalize seu copo." onChange={(e) => edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, subtitulo: e.target.value, exemplo: false, cardapio: atual.cardapio ?? cardapioVazio() }))} />
      </label>
      <label className="campo">Aviso no cardápio (opcional)
        <input maxLength={200} value={componente.texto} placeholder="Ex.: Escolha seus complementos no pedido, logo abaixo." onChange={(e) => edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, texto: e.target.value, exemplo: false, cardapio: atual.cardapio ?? cardapioVazio() }))} />
      </label>

      <details className="detalhes">
        <summary>Textos do pedido e finalização</summary>
        {cardapio.compraDemonstrativa&&<fieldset className="formatos"><legend>Cupom de demonstração</legend><label className="marcar"><input type="checkbox" checked={Boolean(cardapio.cupomDemonstrativo)} onChange={e=>mudar(c=>({...c,cupomDemonstrativo:e.target.checked?{codigo:'VESTA10',descontoPercentual:10}:undefined}))}/> Habilitar cupom simulado</label>{cardapio.cupomDemonstrativo&&<><label className="campo">Código<input value={cardapio.cupomDemonstrativo.codigo} maxLength={32} onChange={e=>mudar(c=>({...c,cupomDemonstrativo:{...c.cupomDemonstrativo!,codigo:e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g,'')}}))}/></label><label className="campo">Desconto adicional (%)<input type="number" min={1} max={100} value={cardapio.cupomDemonstrativo.descontoPercentual} onChange={e=>mudar(c=>({...c,cupomDemonstrativo:{...c.cupomDemonstrativo!,descontoPercentual:Math.max(1,Math.min(100,Math.round(Number(e.target.value)||1)))}}))}/></label><label className="campo">Válido até<input type="date" value={cardapio.cupomDemonstrativo.terminaEm??''} onChange={e=>mudar(c=>({...c,cupomDemonstrativo:{...c.cupomDemonstrativo!,terminaEm:e.target.value||undefined}}))}/></label><small>Somente na compra demonstrativa; não gera cobrança.</small></>}</fieldset>}
        <label className="marcar"><input type="checkbox" checked={cardapio.vitrineLoja===true} onChange={e=>mudar(c=>({...c,vitrineLoja:e.target.checked}))}/> Vitrine de loja (grade por modelo)</label>
        <label className="marcar"><input type="checkbox" checked={cardapio.compraDemonstrativa===true} onChange={e=>mudar(c=>({...c,compraDemonstrativa:e.target.checked}))}/> Compra demonstrativa (sem enviar pedidos)</label>
        <label className="campo">Título do pedido
          <input maxLength={80} value={cardapio.tituloDoPedido ?? 'Meu pedido.'} onChange={e=>mudar(c=>({...c,tituloDoPedido:e.target.value}))}/>
        </label>
        {(cardapio.etapasDoPedido?.length===4?cardapio.etapasDoPedido:['Escolher','Personalizar','Receber','Enviar']).map((etapa,indice)=><label className="campo" key={indice}>Etapa {indice+1}
          <input maxLength={30} value={etapa} onChange={e=>mudar(c=>{const etapas=c.etapasDoPedido?.length===4?[...c.etapasDoPedido]:['Escolher','Personalizar','Receber','Enviar'];etapas[indice]=e.target.value;return {...c,etapasDoPedido:etapas}})}/>
        </label>)}
        <label className="campo">Mensagem antes de escolher um produto
          <input maxLength={160} value={cardapio.textoDoPedidoVazio ?? 'Escolha um produto para começar seu pedido.'} onChange={e=>mudar(c=>({...c,textoDoPedidoVazio:e.target.value}))}/>
        </label>
      </details>

      <details className="detalhes" open>
        <summary>Categorias</summary>
        {cardapio.categorias.map((categoria, indice) => (
          <div key={categoria.id} className="numericos" data-categoria={categoria.id}>
            <input aria-label={`Nome da categoria ${indice + 1}`} maxLength={80} value={categoria.nome} onChange={(e) => mudar((c) => ({ ...c, categorias: c.categorias.map((x) => (x.id === categoria.id ? { ...x, nome: e.target.value } : x)) }))} />
            <span>
              <button type="button" aria-label={`Subir categoria ${categoria.nome}`} disabled={indice === 0} onClick={() => mudar((c) => ({ ...c, categorias: mover(c.categorias, indice, indice - 1) }))}>↑</button>
              <button type="button" aria-label={`Descer categoria ${categoria.nome}`} disabled={indice === cardapio.categorias.length - 1} onClick={() => mudar((c) => ({ ...c, categorias: mover(c.categorias, indice, indice + 1) }))}>↓</button>
              <button type="button" aria-label={`Duplicar categoria ${categoria.nome}`} disabled={cardapio.categorias.length>=20 || cardapio.produtos.length+cardapio.produtos.filter(p=>p.categoriaId===categoria.id).length>200} onClick={()=>{
                const id=idDoCardapio('cat');const mapa=new Map(cardapio.produtos.filter(p=>p.categoriaId===categoria.id).map(p=>[p.id,idDoCardapio('prod')]))
                mudar(c=>({...c,categorias:[...c.categorias,{id,nome:categoria.nome.slice(0,70)+' (cópia)'}],produtos:[...c.produtos,...c.produtos.filter(p=>mapa.has(p.id)).map(p=>({...p,id:mapa.get(p.id)!,categoriaId:id,coposDoCombo:p.coposDoCombo?.map(x=>mapa.get(x)??x)}))]}));definirCategoria(id);selecionar('')
              }}>Duplicar</button>
              <button type="button" aria-label={`Excluir categoria ${categoria.nome}`} onClick={() => {
                const total = cardapio.produtos.filter((p) => p.categoriaId === categoria.id).length
                if (total && !window.confirm(`Excluir "${categoria.nome}" e os ${total} produtos dela?`)) return
                mudar((c) => ({ ...c, categorias: c.categorias.filter((x) => x.id !== categoria.id), produtos: c.produtos.filter((p) => p.categoriaId !== categoria.id) }))
              }}>✕</button>
            </span>
          </div>
        ))}
        <button type="button" className="botao-arquivo" onClick={() => { const id = idDoCardapio('cat'); mudar((c) => ({ ...c, categorias: [...c.categorias, { id, nome: `Categoria ${c.categorias.length + 1}` }] })); definirCategoria(id) }}>+ Categoria</button>
      </details>

      {(cardapio.vitrineLoja||cardapio.compraDemonstrativa)&&modelo&&<details className="detalhes" open><summary>Grade e estoque · {modelo.nome}</summary>
        <small>Selecione um produto na galeria para editar a grade daquele modelo. Estoque vazio = não informado.</small>
        <div className="loja-editor-grade">{grade.map(p=><div key={p.id} className="numericos"><strong>{p.tamanho||'Único'}</strong><label className="campo">Estoque<input type="number" min={0} max={99999} value={p.estoque??''} onChange={e=>mudarProduto(p.id,{estoque:e.target.value===''?undefined:Math.max(0,Math.min(99999,Math.floor(Number(e.target.value)||0)))})}/></label><label className="marcar"><input type="checkbox" checked={p.disponivel} onChange={e=>mudarProduto(p.id,{disponivel:e.target.checked})}/> Disponível</label></div>)}</div>
        <label className="campo">Novos tamanhos separados por vírgula<input value={novosTamanhos} onChange={e=>setNovosTamanhos(e.target.value)} maxLength={400}/></label><button type="button" onClick={criarGrade}>Adicionar tamanhos à grade</button>
        <fieldset className="formatos"><legend>Campanha do modelo inteiro</legend>
          <div className="numericos">{['Promoção','Black Friday','Liquidação','Lançamento','Últimas unidades'].map(etiqueta=><button type="button" key={etiqueta} onClick={()=>mudarGrade({promocao:{...modelo.promocao,etiqueta,descontoPercentual:modelo.promocao?.descontoPercentual??0}})}>{etiqueta}</button>)}</div>
          <label className="campo">Etiqueta<input maxLength={60} value={modelo.promocao?.etiqueta??''} onChange={e=>mudarGrade({promocao:{...modelo.promocao,etiqueta:e.target.value,descontoPercentual:modelo.promocao?.descontoPercentual??0}})}/></label>
          <label className="campo">Desconto (%)<input type="number" min={0} max={100} value={modelo.promocao?.descontoPercentual??0} onChange={e=>mudarGrade({promocao:{...modelo.promocao,etiqueta:modelo.promocao?.etiqueta??'Promoção',descontoPercentual:Math.max(0,Math.min(100,Math.round(Number(e.target.value)||0)))}})}/></label>
          <label className="campo">Válida até (horário de Brasília)<input type="date" value={modelo.promocao?.terminaEm??''} onChange={e=>mudarGrade({promocao:{...modelo.promocao,etiqueta:modelo.promocao?.etiqueta??'Promoção',descontoPercentual:modelo.promocao?.descontoPercentual??0,terminaEm:e.target.value||undefined}})}/></label>
          <label className="campo">Cor da etiqueta<input type="color" value={modelo.promocao?.cor??'#b91c1c'} onChange={e=>mudarGrade({promocao:{...modelo.promocao,etiqueta:modelo.promocao?.etiqueta??'Promoção',descontoPercentual:modelo.promocao?.descontoPercentual??0,cor:e.target.value}})}/></label>
          <small>Preço atual: R$ {centavosParaCampo(precoAtual(modelo))}. Ao expirar, o preço normal volta automaticamente.</small><button type="button" onClick={()=>mudarGrade({promocao:undefined})}>Remover campanha do modelo</button>
        </fieldset>
      </details>}
      <details className="detalhes" open>
        <summary>Produtos{categoriaAtual ? ` de ${categoriaAtual.nome}` : ''}</summary>
        {cardapio.categorias.length > 1 && (
          <label className="campo">Categoria
            <select value={categoriaAtual?.id ?? ''} onChange={(e) => { definirCategoria(e.target.value); selecionar('') }}>
              {cardapio.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
        )}
        <div ref={painel}>
        {encontrados.map((produto) => {
          const indice = produtos.findIndex(p => p.id === produto.id)
          return (
          <details key={produto.id} className="detalhes" data-produto-editor={produto.id}>
            <summary>{produto.nome || 'Produto'} {produto.tamanho} — R$ {centavosParaCampo(produto.precoCentavos)}{produto.visivel ? '' : ' (oculto)'}</summary>
            <button type="button" onClick={() => selecionar(produto.id)}>Selecionar na página</button>
            <label className="campo">Nome
              <input maxLength={120} value={produto.nome} onChange={(e) => mudarProduto(produto.id, { nome: e.target.value })} />
            </label>
            <div className="numericos">
              <label className="campo">Tamanho
                <input maxLength={40} value={produto.tamanho} placeholder="500 ml" onChange={(e) => mudarProduto(produto.id, { tamanho: e.target.value })} />
              </label>
              <CampoDePreco valor={produto.precoCentavos} rotulo="Preço (R$)" aoMudar={(centavos) => mudarProduto(produto.id, { precoCentavos: centavos })} />
              <label className="campo">Quantidade máxima
                <input type="number" min={1} max={99} value={produto.quantidadeMaxima} onChange={(e) => mudarProduto(produto.id, { quantidadeMaxima: Math.max(1, Math.min(99, Math.round(Number(e.target.value)) || 1)) })} />
              </label>
            </div>
            <div className="numericos">
              <CampoDePreco valor={produto.precoOriginalCentavos ?? 0} rotulo="Preço antigo (R$, opcional)" aoMudar={(centavos) => mudarProduto(produto.id, { precoOriginalCentavos: centavos || undefined })} />
              <label className="campo">Complementos inclusos
                <input type="number" min={0} max={50} placeholder="sem limite" value={produto.complementosInclusos ?? ''} disabled={produto.semComplementos} onChange={(e) => mudarProduto(produto.id, { complementosInclusos: e.target.value === '' ? undefined : Math.max(0, Math.min(50, Math.round(Number(e.target.value)) || 0)) })} />
              </label>
            </div>
            <div className="campo">Copos do combo (opcional)
              {(produto.coposDoCombo ?? []).map((copoId, posicao) => (
                <div key={posicao} className="numericos">
                  <select aria-label={`Copo ${posicao + 1} do combo`} value={copoId} onChange={(e) => mudarProduto(produto.id, { coposDoCombo: (produto.coposDoCombo ?? []).map((id, i) => (i === posicao ? e.target.value : id)), semComplementos: undefined })}>
                    {cardapio.produtos.filter((p) => p.id !== produto.id).map((p) => <option key={p.id} value={p.id}>{p.nome} {p.tamanho}</option>)}
                  </select>
                  <button type="button" onClick={() => { const restantes = (produto.coposDoCombo ?? []).filter((_, i) => i !== posicao); mudarProduto(produto.id, { coposDoCombo: restantes.length ? restantes : undefined }) }}>Remover copo</button>
                </div>
              ))}
              <button type="button" onClick={() => { const primeiro = cardapio.produtos.find((p) => p.id !== produto.id); if (primeiro) mudarProduto(produto.id, { coposDoCombo: [...(produto.coposDoCombo ?? []), primeiro.id], semComplementos: undefined }) }}>+ Copo do combo</button>
              <small>Cada copo mostra o tamanho e a lista de complementos para o cliente escolher.</small>
            </div>
            <label className="marcar"><input type="checkbox" checked={Boolean(produto.semComplementos)} onChange={(e) => mudarProduto(produto.id, { semComplementos: e.target.checked || undefined })} /> Combo fechado (sem escolha de complementos)</label>
            <label className="campo">Descrição (opcional)
              <textarea rows={2} maxLength={500} value={produto.descricao} onChange={(e) => mudarProduto(produto.id, { descricao: e.target.value })} />
            </label>
            <CampoDeImagem rotulo="Foto" valor={produto.imagem} aoMudar={(imagem) => mudarProduto(produto.id, { imagem })} aoErrar={aoErrar} />
            <label className="marcar"><input type="checkbox" checked={produto.disponivel} onChange={(e) => mudarProduto(produto.id, { disponivel: e.target.checked })} /> Disponível para pedido</label>
            <label className="marcar"><input type="checkbox" checked={produto.visivel} onChange={(e) => mudarProduto(produto.id, { visivel: e.target.checked })} /> Visível no site</label>
            <div className="numericos">
              <button type="button" disabled={indice === 0} onClick={() => moverProduto(produto.id, -1)}>↑ Subir</button>
              <button type="button" disabled={indice === produtos.length - 1} onClick={() => moverProduto(produto.id, 1)}>↓ Descer</button>
              <button type="button" disabled={cardapio.produtos.length >= 200} onClick={()=>duplicarProduto(produto.id)}>Duplicar</button>
              <button type="button" onClick={() => { if (cardapio.produtos.some(p => p.coposDoCombo?.includes(produto.id))) { aoErrar('Este produto faz parte de um combo. Remova-o do combo antes de excluir.'); return } mudar((c) => ({ ...c, produtos: c.produtos.filter((p) => p.id !== produto.id) })); if(edicao.produtoId === produto.id) selecionar('') }}>Excluir</button>
            </div>
          </details>
        )})}
        </div>
        {categoriaAtual && <button type="button" className="botao-arquivo" data-novo-produto disabled={cardapio.produtos.length >= 200} onClick={adicionarProduto}>+ Produto</button>}
        {!categoriaAtual && <p className="dica">Crie uma categoria para começar.</p>}
      </details>

      <details className="detalhes">
        <summary>Complementos ({cardapio.complementos.length})</summary>
        {cardapio.complementos.map((complemento, indice) => (
          <div key={complemento.id} className="numericos" data-complemento={complemento.id}>
            <input aria-label={`Nome do complemento ${indice + 1}`} maxLength={80} value={complemento.nome} onChange={(e) => mudarComplemento(complemento.id, { nome: e.target.value })} />
            <CampoDePreco valor={complemento.precoCentavos} rotulo="Preço (R$)" aoMudar={(centavos) => mudarComplemento(complemento.id, { precoCentavos: centavos })} />
            <label className="campo">Grupo
              <input aria-label={`Grupo do complemento ${indice + 1}`} maxLength={40} placeholder="Ex.: Frutas" value={complemento.grupo ?? ''} onChange={(e) => mudarComplemento(complemento.id, { grupo: e.target.value || undefined })} />
            </label>
            <label className="marcar"><input type="checkbox" checked={complemento.disponivel} onChange={(e) => mudarComplemento(complemento.id, { disponivel: e.target.checked })} /> Disponível</label>
            <span>
              <button type="button" aria-label={`Subir complemento ${complemento.nome}`} disabled={indice === 0} onClick={() => mudar((c) => ({ ...c, complementos: mover(c.complementos, indice, indice - 1) }))}>↑</button>
              <button type="button" aria-label={`Descer complemento ${complemento.nome}`} disabled={indice === cardapio.complementos.length - 1} onClick={() => mudar((c) => ({ ...c, complementos: mover(c.complementos, indice, indice + 1) }))}>↓</button>
              <button type="button" aria-label={`Duplicar complemento ${complemento.nome}`} disabled={cardapio.complementos.length>=100} onClick={()=>mudar(c=>({...c,complementos:[...c.complementos.slice(0,indice+1),{...complemento,id:idDoCardapio('comp'),nome:complemento.nome.slice(0,70)+' (cópia)'},...c.complementos.slice(indice+1)]}))}>Duplicar</button>
              <button type="button" aria-label={`Excluir complemento ${complemento.nome}`} onClick={() => mudar((c) => ({ ...c, complementos: c.complementos.filter((x) => x.id !== complemento.id) }))}>✕</button>
            </span>
          </div>
        ))}
        <button type="button" className="botao-arquivo" onClick={() => mudar((c) => ({ ...c, complementos: [...c.complementos, { id: idDoCardapio('comp'), nome: 'Novo complemento', precoCentavos: 0, disponivel: true }] }))}>+ Complemento</button>
      </details>
    </>
  )
}

// ---------- Movimento contínuo ----------

function EditorDoFluxo({ edicao, componente, aoErrar }: PropsDoPainel) {
  const config = fluxoNormalizado(componente.fluxo)
  const mudar = (parcial: Partial<ConfigDoFluxo>) =>
    edicao.atualizarComponente(componente.id, (atual) => ({ ...atual, exemplo: false, fluxo: { ...configDoFluxoPadrao(), ...atual.fluxo, ...parcial } }))
  const numero = (chave: keyof ConfigDoFluxo, rotulo: string, minimo: number, maximo: number) => (
    <label className="campo">{rotulo}: {Number(config[chave])}
      <input type="range" min={minimo} max={maximo} value={Number(config[chave])} onChange={(e) => mudar({ [chave]: Number(e.target.value) })} />
    </label>
  )
  // Lê a foto do elemento e mede onde o líquido começa e termina em cada linha, abaixo da linha de corte.
  async function medirContorno() {
    try {
      const imagem = new Image()
      imagem.src = componente.midia
      await imagem.decode()
      const tela = document.createElement('canvas')
      tela.width = imagem.naturalWidth
      tela.height = imagem.naturalHeight
      const g = tela.getContext('2d', { willReadFrequently: true })
      if (!g) throw new Error('sem canvas')
      g.drawImage(imagem, 0, 0)
      const contorno = medirContornoDoLiquido(g.getImageData(0, 0, tela.width, tela.height).data, tela.width, tela.height, config.corte)
      if (!contorno) {
        aoErrar('Não encontrei líquido abaixo da linha de corte. Baixe a linha de corte ou use uma foto em que o líquido continue para baixo.')
        return
      }
      mudar({ limitesInicio: contorno.limitesInicio, limites: contorno.limites })
    } catch {
      aoErrar('Não consegui ler a foto. Importe a imagem do seu computador (fotos de outros sites não podem ser lidas).')
    }
  }
  // A conversão só usa o recorte conhecido do recurso original do modelo.
  // Não tenta adivinhar contornos de fotografias arbitrárias nem reconstruir regiões ocultas.
  async function separarOrigem() {
    try {
      const { ACAI_MAO_E_COPO }=await import('../../../sites-gerados/modelos/modelo-acai-imagens')
      if(componente.midia!==ACAI_MAO_E_COPO){aoErrar('A separação automática está disponível apenas para a fotografia original do modelo de açaí.');return}
      const foto=new Image();foto.src=componente.midia;await foto.decode()
      const criarTela=()=>{const c=document.createElement('canvas');c.width=foto.naturalWidth;c.height=foto.naturalHeight;return c}
      const base=criarTela(),mao=criarTela(),mascara=criarTela()
      const gb=base.getContext('2d')!,gm=mao.getContext('2d')!,g=mascara.getContext('2d')!
      gb.drawImage(foto,0,0)
      const original=gb.getImageData(0,0,base.width,base.height)
      const recorte=gm.createImageData(base.width,base.height)
      g.scale(base.width/941,base.height/801)
      const pontos=[[0,0],[0,89],[90,106],[190,106],[210,115],[252,143],[281,175],[305,198],[314,213],[280,203],[250,192],[220,187],[190,185],[165,189],[142,202],[127,229],[131,240],[147,264],[165,288],[180,318],[184,340],[173,358],[157,361],[141,349],[122,323],[105,298],[85,278],[70,272],[0,272]]
      g.beginPath();pontos.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()
      const pixels=g.getImageData(0,0,base.width,base.height).data
      for(let i=0;i<original.data.length;i+=4){
        if(pixels[i+3]<128)continue
        recorte.data.set(original.data.subarray(i,i+4),i)
        original.data[i+3]=0
      }
      gb.putImageData(original,0,0);gm.putImageData(recorte,0,0)
      const exportar=(c:HTMLCanvasElement)=>{
        const png=c.toDataURL('image/png')
        const valor=png.length<=700000?png:c.toDataURL('image/webp',0.98)
        if(valor.length>700000)throw new Error('Imagem excede o limite do editor.')
        return valor
      }
      const midia=exportar(base),imagemMao=exportar(mao)
      edicao.atualizarComponente(componente.id,atual=>atual.midia===ACAI_MAO_E_COPO?{...atual,midia,fluxo:{...fluxoNormalizado(atual.fluxo),imagemMao}}:atual)
      aoErrar('')
    }catch(e){aoErrar(e instanceof Error?e.message:'Não foi possível separar a fotografia.')}
  }
  const linhasDoContorno = Math.floor(config.limites.length / 2)
  const painel = useRef<HTMLDivElement>(null)
  useEffect(()=>{if(edicao.parteFluxo){const alvo=painel.current?.querySelector<HTMLElement>('[data-parte-fluxo="'+edicao.parteFluxo+'"]');painel.current?.querySelector('.composicao-cabecalho')?.scrollIntoView({block:'start',inline:'nearest'});alvo?.focus({preventScroll:true})}},[edicao.parteFluxo])
  const opcoes=[{id:'origem',nome:'Origem',icone:'▧',imagem:componente.midia,apoio:'Foto ou mídia'},...(config.modo==='cascata'?[...(config.imagemMao!==undefined?[{id:'mao',nome:'Mão',icone:'✋',imagem:config.imagemMao,apoio:'Camada separada'}]:[]),{id:'textura',nome:'Textura',icone:'≋',imagem:config.texturaLiquido,apoio:'Material do líquido'},{id:'contorno',nome:'Contorno',icone:'◇',apoio:'Forma da queda'},{id:'interno',nome:'Movimento',icone:'↝',apoio:'Dentro da foto'},{id:'gotas',nome:'Gotas',icone:'♧',apoio:'Respingos'}]:[{id:'midia',nome:'Posição',icone:'⌖',apoio:'Aparência e rolagem'}]),{id:'velocidade',nome:'Velocidade',icone:'◷',apoio:'Ritmo da animação'}]
  const ativa=opcoes.some(o=>o.id===edicao.parteFluxo)?edicao.parteFluxo:'origem'
  const parte=(id:string)=>({'data-parte-fluxo':id,tabIndex:-1,hidden:ativa!==id,'aria-current':ativa===id?'true' as const:undefined})
  return (
    <div ref={painel} className="editor-composicao editor-composicao--fluxo">
      <header className="composicao-cabecalho"><span className="composicao-marca" aria-hidden="true">≋</span><div><h4>Movimento contínuo</h4><p>Escolha uma camada para ajustar sua composição.</p></div><span className="composicao-estado" data-ativo={config.ativo}>{config.ativo?'Ativo':'Inativo'}</span></header>
      <label className="campo">Tipo de movimento
        <select value={config.modo} onChange={(e) => mudar({ modo: e.target.value as ConfigDoFluxo['modo'] })}>
          <option value="midia">Mídia animada (GIF, imagem ou vídeo)</option>
          <option value="cascata">Cascata contínua (foto + líquido)</option>
        </select>
      </label>
      <label className="marcar"><input type="checkbox" checked={config.ativo} onChange={(e) => mudar({ ativo: e.target.checked })} /> Ativo no site</label>
      <TrilhoVisual grade classe="composicao-opcoes" rotulo="Partes do movimento contínuo">{opcoes.map(o=><button type="button" key={o.id} aria-label={'Editar '+o.nome} aria-pressed={ativa===o.id} onClick={()=>edicao.selecionarParteFluxo?.(edicao.secao?.id??'',componente.id,o.id)}><span className="composicao-miniatura" aria-hidden="true">{'imagem' in o&&o.imagem&&/^(data:image\/|https?:\/\/|\/[^/])/.test(o.imagem)?<img src={o.imagem} alt=""/>:o.icone}</span><strong>{o.nome}</strong><small>{o.apoio}</small></button>)}</TrilhoVisual>
      <fieldset {...parte('origem')}><legend>Origem visual</legend><CampoDeImagem rotulo={config.modo==='cascata'?(config.imagemMao===undefined?'Imagem de origem (mão e copo)':'Copo e líquido de origem'):'Mídia de origem'} valor={componente.midia} aoMudar={(midia) => edicao.atualizarComponente(componente.id, atual => ({ ...atual, midia, exemplo: false }))} aoErrar={aoErrar} />
      {config.modo==='cascata'&&config.imagemMao===undefined&&<><button className="composicao-acao" type="button" onClick={()=>mudar({imagemMao:''})}>Adicionar camada sobreposta</button><button className="composicao-acao" type="button" onClick={()=>void separarOrigem()}>Separar mão e copo (foto do modelo)</button><small className="dica">Recorta os pixels visíveis da foto original, sem reconstruir regiões encobertas.</small></>}
      </fieldset>
      {config.modo==='cascata'&&config.imagemMao!==undefined&&<fieldset {...parte('mao')}><legend>Mão independente</legend><CampoDeImagem rotulo="Imagem da mão" valor={config.imagemMao} aoMudar={imagemMao=>mudar({imagemMao})} aoErrar={aoErrar}/><p className="dica">Use uma imagem transparente alinhada ao mesmo quadro da foto de origem.</p></fieldset>}
      <fieldset {...parte('velocidade')}><legend>Velocidade da animação</legend>{numero('velocidade', 'Velocidade (%)', 0, 300)}</fieldset>
      {config.modo === 'cascata' ? (
        <>
          <fieldset {...parte('textura')}><legend>Material da cascata</legend><CampoDeImagem rotulo="Textura do líquido" valor={config.texturaLiquido} aoMudar={(texturaLiquido) => mudar({ texturaLiquido })} aoErrar={aoErrar} /></fieldset>
          <fieldset {...parte('contorno')}><legend>Geometria do líquido</legend>{numero('corte', 'Linha em que a foto vira cascata', 100, 1000)}
          <div className="campo">Contorno do líquido que cai
            <button type="button" className="secundario" disabled={!componente.midia} onClick={() => void medirContorno()}>Medir o contorno pela foto</button>
            <p className="dica">{linhasDoContorno >= 2 ? `Contorno medido em ${linhasDoContorno} linhas.` : 'Sem contorno: a cascata usa uma largura padrão.'} Meça de novo se mudar a foto ou a linha de corte.</p>
            {linhasDoContorno >= 2 && <button type="button" className="secundario" onClick={() => mudar({ limites: [] })}>Limpar contorno</button>}
          </div>
          </fieldset>
          <fieldset {...parte('interno')}><legend>Movimento interno</legend><label className="marcar"><input type="checkbox" checked={config.movimentoInterno} onChange={(e) => mudar({ movimentoInterno: e.target.checked })} /> Líquido da foto escorrendo desde o copo</label>
          {config.movimentoInterno && <>{numero('movimentoDesdeColuna', 'Começa na coluna', 0, 600)}{numero('movimentoDesdeLinha', 'Começa na linha', 0, 600)}</>}
          </fieldset>
          <fieldset {...parte('gotas')}><legend>Gotas e respingos</legend><label className="marcar"><input type="checkbox" checked={config.gotas} onChange={(e) => mudar({ gotas: e.target.checked })} /> Gotas discretas</label></fieldset>
          <p className="dica">A cascata acompanha a rolagem até passar do fim da tela e respeita “reduzir movimento”. É imagem + canvas 2D, sem simulação 3D.</p>
        </>
      ) : (
        <fieldset {...parte('midia')}><legend>Posição e aparência</legend>
          {numero('posicaoHorizontal', 'Posição horizontal (%)', 0, 100)}
          {numero('largura', 'Largura (% da tela)', 5, 100)}
          {numero('opacidade', 'Opacidade (%)', 0, 100)}
          <label className="campo">Camada
            <select value={config.camada} onChange={(e) => mudar({ camada: e.target.value as ConfigDoFluxo['camada'] })}>
              <option value="fundo">Atrás do conteúdo</option>
              <option value="frente">Na frente do conteúdo</option>
            </select>
          </label>
          <label className="campo">Comportamento na rolagem
            <select value={config.comportamento} onChange={(e) => mudar({ comportamento: e.target.value as ConfigDoFluxo['comportamento'] })}>
              <option value="acompanha">Acompanha a página inteira (estica até o fim)</option>
              <option value="fixa">Fica fixa na tela</option>
            </select>
          </label>
          {numero('movimentoPorRolagem', 'Movimento por rolagem', 0, 100)}
          {numero('movimentoPorCursor', 'Movimento por cursor', 0, 100)}
          <CampoDeImagem rotulo="Alternativa estática (movimento reduzido ou pausa)" valor={config.imagemEstatica} aoMudar={(imagemEstatica) => mudar({ imagemEstatica })} aoErrar={aoErrar} />
        </fieldset>
      )}
    </div>
  )
}

export function PainelDeRecursos(props: PropsDoPainel) {
  if (props.componente.tipo === 'cardapio') return <EditorDoCardapio {...props} />
  if (props.componente.tipo === 'whatsapp') return <EditorDoWhatsapp {...props} />
  if (props.componente.tipo === 'fluxo') return <EditorDoFluxo {...props} />
  if(props.componente.tipo==='missoes')return <div className="bv">
    <strong>Estúdio de gamificação</strong><small>Adicione missões livres ou desafios com pergunta e resposta. O XP é simbólico e o progresso fica no navegador do visitante.</small>
    <button type="button" disabled={props.componente.itens.length>=100} onClick={()=>props.edicao.atualizarComponente(props.componente.id,c=>({...c,itens:[...c.itens,'Novo desafio | 100 | Escreva a pergunta | Resposta correta | Alternativa 1 | Alternativa 2']}))}>Adicionar desafio com pergunta</button>
    <button type="button" disabled={props.componente.itens.length>=100} onClick={()=>props.edicao.atualizarComponente(props.componente.id,c=>({...c,itens:[...c.itens,'Nova missão | 100']}))}>Adicionar missão livre</button>
  </div>
  return null
}
