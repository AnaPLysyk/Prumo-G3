// A ponte usa as chaves lógicas antigas no documento do servidor, mas cada
// instância do protótipo possui seu próprio namespace no armazenamento local.
(function(){
  const parametros=new URLSearchParams(window.location.search)
  const endereco=parametros.get('portfolio')||window.location.pathname.match(/^\/p\/([^/]+)/)?.[1]||'ana'
  const modo=parametros.get('modo')==='ia'?'editor':'publico'
  const prefixo='prumo-projeto:'+modo+':'+encodeURIComponent(endereco)+':'
  const pertence=chave=>chave.startsWith('ana_portfolio_')||chave.startsWith('ana-portfolio:')
  const fisica=chave=>pertence(chave)?prefixo+chave:chave
  const nativo=()=>window.localStorage
  function chaves(){
    const s=nativo(),resultado=[]
    for(let i=0;i<s.length;i++){
      const chave=s.key(i)
      if(chave?.startsWith(prefixo))resultado.push(chave.slice(prefixo.length))
    }
    return resultado
  }
  window.__portfolioStorage=Object.freeze({
    getItem(chave){return nativo().getItem(fisica(String(chave)))},
    setItem(chave,valor){nativo().setItem(fisica(String(chave)),String(valor))},
    removeItem(chave){nativo().removeItem(fisica(String(chave)))},
    get length(){return chaves().length},
    key(i){return chaves()[i]??null}
  })
})()
