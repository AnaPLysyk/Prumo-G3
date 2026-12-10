// Gera metadados estáticos, não código-fonte nem valores de configuração.
// Executado no build; não consulta banco, provedores ou arquivos .env.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import ts from 'typescript'
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..')
const saida='backend/compartilhado/documentos/documentacao-inventario.json'
const saidaCompilada='build/backend/compartilhado/documentos/documentacao-inventario.json'
const arquivos=[]
function percorrer(p){
 const abs=path.join(raiz,p)
 for(const e of fs.readdirSync(abs,{withFileTypes:true})){
  const rel=p+'/'+e.name
  if(e.isDirectory())percorrer(rel)
  else if(e.isFile()&&/\.(?:tsx?|mts|mjs|js|css|html|sql|json|yml|yaml)$/.test(e.name)&&rel!==saida)arquivos.push(rel)
 }
}
for(const pasta of ['frontend','backend','tests','.github/workflows'])percorrer(pasta)
for(const p of ['package.json','package-lock.json','tsconfig.json','tsconfig.server.json','vite.config.ts','playwright.config.ts','render.yaml','qa.project.json'])if(fs.existsSync(path.join(raiz,p)))arquivos.push(p)
const nome=(n)=>n?.name&&(ts.isIdentifier(n.name)||ts.isStringLiteral(n.name))?n.name.text:undefined
const lista=xs=>[...new Set(xs)].sort()
const seguro=s=>typeof s==='string'&&/^[\w./:@$ -]{1,180}$/.test(s)
function grupo(p){
 if(p.startsWith('backend/compartilhado/banco/'))return 'Banco e migrations'
 if(p.startsWith('backend/compartilhado/'))return 'Backend / compartilhado'
 if(p.startsWith('backend/'))return 'Backend / '+p.split('/')[1]+' / '+p.split('/')[2]
 if(p.startsWith('frontend/plataforma/')||p.startsWith('frontend/sites-gerados/'))return 'Frontend / '+p.split('/')[1]+' / '+p.split('/')[2]
 if(p.startsWith('frontend/compartilhado/'))return 'Frontend / compartilhado'
 if(p.startsWith('frontend/'))return 'Frontend / entrada'
 if(p.startsWith('tests/'))return 'Testes / '+p.split('/')[1]
 return 'Build e infraestrutura'
}
function ler(p){
 const fonte=fs.readFileSync(path.join(raiz,p),'utf8')
 const linhas=fonte.split(/\r?\n/).length
 const ext=path.extname(p)
 const item={caminho:p,grupo:grupo(p),linhas,tipo:ext.slice(1),simbolos:[],dependencias:[],rotas:[],tabelas:[],operacoes:[],casos:[],regras:0}
 if(/three-.*\.min\.js$/.test(p)){item.tipo='biblioteca';return item}
 if(ext==='.sql'){
  item.tabelas=lista([...fonte.matchAll(/\b(?:CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?|ALTER\s+TABLE\s+|INSERT\s+INTO\s+|UPDATE\s+|REFERENCES\s+)([a-z_][\w.]*)/gi)].map(m=>m[1]).filter(seguro))
  item.operacoes=lista([...fonte.matchAll(/\b(CREATE\s+(?:TABLE|INDEX|UNIQUE INDEX)|ALTER\s+TABLE|ADD\s+COLUMN|INSERT\s+INTO|UPDATE|DELETE\s+FROM|DROP\s+(?:TABLE|COLUMN|CONSTRAINT))\b/gi)].map(m=>m[1].toUpperCase()))
 }else if(ext==='.css'){
  // Conta regras sem copiar seletores/URLs/conteúdo de CSS.
  item.regras=(fonte.match(/\{/g)||[]).length
 }else if(/\.(tsx?|mts|mjs|js)$/.test(p)){
  const sf=ts.createSourceFile(p,fonte,ts.ScriptTarget.Latest,true)
  const dependencias=[],rotas=[],simbolos=[],casos=[]
  function registrar(n,identificador,classe,pai,declaracao=n){
   if(!identificador||!seguro(identificador))return
   const ini=sf.getLineAndCharacterOfPosition(declaracao.getStart(sf)).line+1
   const fim=sf.getLineAndCharacterOfPosition(n.end).line+1
   const parametros=(n.parameters??[]).map(x=>ts.isIdentifier(x.name)?x.name.text:'objeto').filter(seguro)
   const membros=(ts.isInterfaceDeclaration(n)?n.members:[]).map(nome).filter(seguro)
   const chamadas=[]
   // Apenas nomes de funções chamados diretamente neste bloco, sem argumentos, strings ou conteúdo.
   function chamadasDe(no){
    if(ts.isCallExpression(no)){
     const e=no.expression
     const alvo=ts.isIdentifier(e)?e.text:ts.isPropertyAccessExpression(e)?e.name.text:undefined
     if(seguro(alvo)&&!['map','filter','find','push','join','trim','includes','slice','toString','then','catch','forEach','reduce','get','set'].includes(alvo))chamadas.push(alvo)
    }
    ts.forEachChild(no,chamadasDe)
   }
   if(n.body)chamadasDe(n.body)
   simbolos.push({nome:identificador,pai:pai??'',classe,linha:ini,fim,parametros,membros,chamadas:lista(chamadas).slice(0,30),exportado:!!(declaracao.modifiers??n.modifiers)?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)})
  }
  function visitar(n){
   if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier)&&seguro(n.moduleSpecifier.text))dependencias.push(n.moduleSpecifier.text)
   if(ts.isCallExpression(n)){
    const e=n.expression,a=n.arguments[0]
    if(ts.isPropertyAccessExpression(e)&&['get','post','put','patch','delete','head','options'].includes(e.name.text)&&a&&ts.isStringLiteral(a)&&/^\/(?:api\/v1|p\/|docs|health)(?:[\w/:.-]*)$/.test(a.text))rotas.push(e.name.text.toUpperCase()+' '+a.text)
    if(p.startsWith('tests/')&&ts.isIdentifier(e)&&['test','it','describe'].includes(e.text)&&a&&(ts.isStringLiteral(a)||ts.isNoSubstitutionTemplateLiteral(a))) {
     // Só referência da declaração, nunca o texto do teste (pode conter dados de exemplo).
     casos.push(sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1)
    }
   }
   if(ts.isFunctionDeclaration(n))registrar(n,nome(n),'função')
   else if(ts.isClassDeclaration(n)){
    registrar(n,nome(n),'classe')
    for(const m of n.members)if(ts.isMethodDeclaration(m)||ts.isConstructorDeclaration(m))registrar(m,ts.isConstructorDeclaration(m)?'constructor':nome(m),'método',nome(n))
   }else if(ts.isInterfaceDeclaration(n))registrar(n,nome(n),'interface')
   else if(ts.isTypeAliasDeclaration(n))registrar(n,nome(n),'tipo')
   else if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&ts.isVariableStatement(n.parent?.parent)){
    const v=n.initializer
    if(v&&(ts.isArrowFunction(v)||ts.isFunctionExpression(v)))registrar(v,n.name.text,'função',undefined,n.parent.parent)
    else if(n.parent.parent.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))registrar(n,n.name.text,'constante')
   }
   ts.forEachChild(n,visitar)
  }
  visitar(sf)
  item.simbolos=simbolos.sort((a,b)=>a.linha-b.linha)
  item.dependencias=lista(dependencias)
  item.rotas=lista(rotas)
  item.casos=casos
 }
 return item
}
const dados=arquivos.sort().map(ler)
const json=JSON.stringify(dados,null,0)+'\n'
const destino=path.join(raiz,saida)
if(process.argv.includes('--check')){
 if(!fs.existsSync(destino)||fs.readFileSync(destino,'utf8').replace(/\r\n/g,'\n')!==json){console.error('Documentação desatualizada. Execute npm run docs:codigo.');process.exitCode=1}
}else{for(const p of [destino,path.join(raiz,saidaCompilada)]){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,json,'utf8')}}
console.log('Documentação:',dados.length,'arquivos,',dados.reduce((n,x)=>n+x.simbolos.length,0),'declarações.')
