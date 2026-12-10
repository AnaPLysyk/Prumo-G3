import { useState, useRef, type FormEvent } from 'react'

export function FormularioSuporteQa({ edicao }: { edicao:boolean }) {
  const [tipo,setTipo]=useState('bug')
  const [enviando,setEnviando]=useState(false)
  const [aviso,setAviso]=useState('')
  const [resultado,setResultado]=useState<{numero:number;chave:string}|null>(null)
  const bloqueio=useRef(false)
  async function enviar(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(edicao||bloqueio.current)return
    const form=e.currentTarget,dados=new FormData(form)
    const campo=(nome:string)=>String(dados.get(nome)||'').trim()
    const titulo=campo('titulo'),descricao=campo('descricao'),nome=campo('nome'),email=campo('email')
    if(titulo.length<5||descricao.length<10||nome.length<2||!email||!dados.has('acordo')){setAviso('Confira os campos obrigatórios e a autorização de envio.');return}
    bloqueio.current=true;setEnviando(true);setAviso('Enviando…')
    try{
      const r=await fetch('https://prumo-qa-servico.onrender.com/v1/chamados',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({categoria:tipo,titulo,descricao,contato:{nome,email},...(tipo==='bug'&&campo('passos')?{passos:campo('passos')}:{ }),...(campo('esperado')?{esperado:campo('esperado')}:{ })}),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)})
      const d=await r.json().catch(()=>null)
      if(r.ok&&Number.isInteger(d?.numero)&&typeof d?.chave==='string'&&d.chave.trim()){setResultado({numero:d.numero,chave:d.chave});form.reset();setTipo('bug');setAviso('');return}
      setAviso(r.status===429?'Limite de chamados atingido. Tente novamente mais tarde.':'Não foi possível registrar o chamado. O serviço de suporte está indisponível ou recusou o envio.')
    }catch{setAviso('Não foi possível conectar ao serviço de suporte. Seu relato não foi confirmado.')}
    finally{bloqueio.current=false;setEnviando(false)}
  }
  return <div className="docs-suporte-formulario">
    {resultado ? <div className="docs-suporte-resultado" role="status"><h3>Chamado #{resultado.numero} aberto</h3><p>Guarde esta chave agora. Ela é exibida uma única vez.</p><code>{resultado.chave}</code><button type="button" onClick={async e=>{try{await e.currentTarget.ownerDocument.defaultView!.navigator.clipboard.writeText(resultado.chave);setAviso('Chave copiada.')}catch{setAviso('Selecione e copie a chave manualmente.')}}}>Copiar a chave</button><button type="button" onClick={()=>{setResultado(null);setAviso('')}}>Novo chamado</button></div>:
    <form onSubmit={enviar}>
      <fieldset disabled={edicao||enviando}>
        <div className="docs-suporte-linha"><label>Seu nome<input name="nome" autoComplete="name" required minLength={2} maxLength={80} placeholder="como a equipe chama você"/></label><label>Seu e-mail<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="para onde a equipe responde"/></label></div>
        <div className="docs-suporte-linha"><label>Tipo<select aria-label="Tipo" name="categoria" value={tipo} onChange={e=>setTipo(e.target.value)}><option value="bug">Bug</option><option value="melhoria">Melhoria</option><option value="sugestao">Sugestão</option></select></label><label>Resumo do problema ou da ideia<input name="titulo" required minLength={5} maxLength={120} placeholder="5 a 120 caracteres"/></label></div>
        <label>O que aconteceu?<textarea name="descricao" required rows={5} minLength={10} maxLength={4000} placeholder="Em qual tela? O que saiu e o que você esperava?"/></label>
        {tipo==='bug'&&<label>Passos para reproduzir<textarea name="passos" rows={4} maxLength={2000} placeholder="1. Abrir... 2. Clicar em..."/></label>}
        <label>Resultado ou benefício esperado<textarea name="esperado" rows={3} maxLength={2000} placeholder="O que resolveu, ou o que bastaria"/></label>
        <label className="docs-suporte-acordo"><input name="acordo" type="checkbox" required/>Entendo que o relato, meu nome e meu e-mail vão para a equipe do Prumo QA</label>
        <button className="docs-suporte-enviar" type="submit">{enviando?'Enviando…':'Enviar chamado'}</button>
      </fieldset>
    </form>}
    {aviso&&<p role="status" className="docs-suporte-status">{aviso}</p>}
  </div>
}
