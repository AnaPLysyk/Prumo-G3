import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizarPassarela,videoLocalValido,LIMITE_VIDEO_LOCAL,recortarCorVideo,normalizarVideoPassarela,urlVideoPassarela,urlModelo3D,validarGlb,LIMITE_GLB} from '../../../../../../../frontend/compartilhado/recursos-3d/passarela-3d.ts'
import {normalizarCena3D} from '../../../../../../../frontend/compartilhado/recursos-3d/cena-3d.ts'
function glb(json){const s=Buffer.from(JSON.stringify(json));const n=Math.ceil(s.length/4)*4;const b=Buffer.alloc(20+n,32);b.writeUInt32LE(0x46546c67,0);b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(n,12);b.writeUInt32LE(0x4e4f534a,16);s.copy(b,20);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
const base={asset:{version:'2.0'},nodes:[{}],meshes:[{}],accessors:[{count:3}]}
test('passarela preserva configuração de movimento e limita modelos e dimensões',()=>{
 const c=normalizarPassarela({modelos:['https://example.com/look.glb','javascript:alert(1)','/modelo.glb','/extra.glb'],movimento:'rolagem',velocidade:1000,altura:1,fundo:'javascript:'})
 assert.deepEqual(c.modelos,['https://example.com/look.glb','','/modelo.glb'])
 assert.equal(c.movimento,'rolagem');assert.equal(c.velocidade,160);assert.equal(c.altura,320);assert.equal(c.fundo,'#221a19')
 assert.deepEqual(normalizarCena3D({passarela:c}).passarela,c);assert.equal(normalizarCena3D(undefined).passarela,undefined)
})
test('endereços GLB não permitem protocolos perigosos, rede privada explícita ou credenciais',()=>{
 for(const v of ['javascript:x','data:model/gltf-binary;base64,x','//example.com/a.glb','http://example.com/a.glb','https://u:p@example.com/a.glb','https://127.0.0.1/a.glb','https://localhost/a.glb','https://example.com:444/a.glb','https://example.com/a.png','https://a.internal/a.glb','https://example.com/a.glb#x'])assert.equal(urlModelo3D(v),'',v)
 assert.equal(urlModelo3D('https://example.com/a.glb?v=2'),'https://example.com/a.glb?v=2')
})
test('GLB aceita estrutura autocontida e rejeita dados externos, tamanho e complexidade',()=>{
 assert.deepEqual(validarGlb(glb(base)),base)
 for(const v of [{...base,images:[{uri:'https://example.com/t.png'}]},{...base,buffers:[{uri:'external.bin'}]},{...base,accessors:[{count:500001}]},{...base,nodes:Array.from({length:2001},()=>({}))}])assert.throws(()=>validarGlb(glb(v)))
 assert.throws(()=>validarGlb(new ArrayBuffer(19)));assert.throws(()=>validarGlb(new ArrayBuffer(LIMITE_GLB+1)))
 const adulterado=glb(base);new DataView(adulterado).setUint32(8,0,true);assert.throws(()=>validarGlb(adulterado))
})

test('video preserva trecho, recorte, escala e posicao na configuracao compartilhada',()=>{
 const video=normalizarVideoPassarela({url:'https://example.com/look.webm',inicio:5,fim:2,recorte:'verde',escala:300,x:-100,y:20})
 assert.deepEqual(video,{url:'https://example.com/look.webm',inicio:5,fim:5.1,recorte:'verde',escala:200,x:-50,y:20})
 assert.deepEqual(normalizarCena3D({passarela:normalizarPassarela({video})}).passarela.video,video)
})
test('video aceita apenas arquivos HTTPS publicos e limita configuracao',()=>{
 for(const url of ['javascript:x','blob:abc','data:video/mp4,x','https://127.0.0.1/a.mp4','https://a.local/a.webm','https://u:p@example.com/a.mp4','https://example.com/a.html','http://example.com/a.mp4'])assert.equal(urlVideoPassarela(url),'',url)
 assert.equal(urlVideoPassarela('https://example.com/look.mp4?v=1'),'https://example.com/look.mp4?v=1')
 assert.equal(normalizarVideoPassarela({inicio:999,fim:999}).fim,600)
})

test('chroma key verde e azul preserva roupas e elimina fundo dominante',()=>{
 for(const [cor,fundo] of [['verde',[0,128,0,255]],['azul',[0,0,180,255]]]){
  const pixels=new Uint8ClampedArray([...fundo,180,10,10,255,80,80,80,128])
  recortarCorVideo(pixels,cor)
  assert.equal(pixels[3],0);assert.deepEqual([...pixels.slice(4)],[180,10,10,255,80,80,80,128])
 }
})
test('controles de refinamento sao limitados e preservados',()=>{
 const v=normalizarVideoPassarela({intensidade:120,suavidade:-5,fundoTransparente:true})
 assert.equal(v.intensidade,100);assert.equal(v.suavidade,0);assert.equal(v.fundoTransparente,true)
})

test('importacao local limita tamanho e verifica assinatura do recipiente',()=>{
 const webm='data:video/webm;base64,'+Buffer.from([0x1a,0x45,0xdf,0xa3,1,2,3,4]).toString('base64')
 const mp4='data:video/mp4;base64,'+Buffer.from([0,0,0,24,102,116,121,112,105,115,111,109]).toString('base64')
 for(const url of [webm,mp4]){
  assert.equal(videoLocalValido(url),true)
  assert.equal(normalizarVideoPassarela({url}).url,url)
 }
 assert.equal(videoLocalValido(webm.replace('webm','mp4')),false)
 assert.equal(videoLocalValido('data:video/webm;base64,AAAA'),false)
 assert.equal(videoLocalValido('data:text/html;base64,AAAA'),false)
 const grande=Buffer.alloc(LIMITE_VIDEO_LOCAL+1);grande.set([0x1a,0x45,0xdf,0xa3])
 assert.equal(videoLocalValido('data:video/webm;base64,'+grande.toString('base64')),false)
})

test('profundidade e limitada e preservada ao normalizar',()=>{
 assert.equal(normalizarVideoPassarela({profundidade:150}).profundidade,100)
 assert.equal(normalizarVideoPassarela({profundidade:-15}).profundidade,0)
})

test('composicao preserva camadas de texto e limita sombra',()=>{
 for(const textoCamada of ['frente','atras'])assert.equal(normalizarVideoPassarela({textoCamada}).textoCamada,textoCamada)
 assert.equal(normalizarVideoPassarela({textoCamada:'invalido'}).textoCamada,undefined)
 assert.equal(normalizarVideoPassarela({sombra:160}).sombra,100)
 assert.equal(normalizarVideoPassarela({sombra:-10}).sombra,0)
})

test('modo IA preserva recorte e parametros sem alterar modos existentes',()=>{
 const ia=normalizarVideoPassarela({recorte:'ia',intensidade:70,suavidade:30})
 assert.equal(ia.recorte,'ia')
 assert.equal(ia.intensidade,70)
 assert.equal(ia.suavidade,30)
 assert.equal(normalizarPassarela({video:ia}).video.recorte,'ia')
 assert.equal(normalizarVideoPassarela({recorte:'invalido'}).recorte,'nenhum')
})

test('dupla editorial mantem videos independentes e pontos seguros',()=>{
 const c=normalizarPassarela({video:{url:'https://example.com/a.webm',pontos:[{titulo:'Jaqueta',link:'https://example.com/jaqueta',x:-1,y:120},{titulo:'Invalido',link:'javascript:alert(1)',x:50,y:50}]},videoSecundario:{url:'https://example.com/b.webm',x:25}})
 assert.equal(c.video.url,'https://example.com/a.webm')
 assert.equal(c.videoSecundario.url,'https://example.com/b.webm')
 assert.equal(c.videoSecundario.x,25)
 assert.deepEqual(c.video.pontos[0],{titulo:'Jaqueta',link:'https://example.com/jaqueta',x:5,y:95})
 assert.equal(c.video.pontos[1].link,'')
 assert.equal(normalizarVideoPassarela({pontos:Array(8).fill({titulo:'Produto',x:50,y:50})}).pontos.length,6)
})

test('qualidade, enquadramento e tela cheia preservam somente valores suportados',()=>{
 assert.equal(normalizarVideoPassarela({qualidade:'alta',ajuste:'cover'}).qualidade,'alta')
 assert.equal(normalizarVideoPassarela({ajuste:'cover'}).ajuste,'cover')
 assert.equal(normalizarVideoPassarela({qualidade:'invalida'}).qualidade,undefined)
 assert.equal(normalizarPassarela({telaCheia:true}).telaCheia,true)
 assert.equal(normalizarPassarela({telaCheia:false}).telaCheia,undefined)
})

test('intro cinematografica preserva somente flags booleanas e a revelacao depende da entrada unica',()=>{
 const c=normalizarVideoPassarela({inicio:0,fim:3.4,reproduzirUmaVez:true,revelarMarcaNoFim:true})
 assert.equal(c.reproduzirUmaVez,true)
 assert.equal(c.revelarMarcaNoFim,true)
 assert.equal(normalizarPassarela({video:c}).video.revelarMarcaNoFim,true)
 assert.equal(normalizarVideoPassarela({revelarMarcaNoFim:true}).revelarMarcaNoFim,undefined)
 assert.equal(normalizarVideoPassarela({reproduzirUmaVez:'true'}).reproduzirUmaVez,undefined)
})

test('composição lateral é optativa e preservada na configuração',()=>{
 assert.equal(normalizarPassarela({video:{composicaoCinematografica:true}}).video.composicaoCinematografica,true)
 assert.equal(normalizarVideoPassarela({composicaoCinematografica:false}).composicaoCinematografica,undefined)
 assert.equal(normalizarVideoPassarela({composicaoCinematografica:'true'}).composicaoCinematografica,undefined)
})
