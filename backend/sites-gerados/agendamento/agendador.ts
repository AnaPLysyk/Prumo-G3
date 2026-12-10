// Um ciclo por vez. A fila transacional impede que instâncias diferentes
// reservem o mesmo aviso. Nenhuma integração é ativada sem injeção explícita.
export class AgendadorAgenda{
 private timer?:ReturnType<typeof setTimeout>
 private rodando?:Promise<void>
 private ativo=false
 constructor(private ciclo:()=>Promise<void>,private intervalo=15000,private aoFalhar:()=>void=()=>{}){}
 iniciar(){
  if(this.ativo)return
  this.ativo=true
  const executar=()=>{
   if(!this.ativo)return
   this.rodando=Promise.resolve().then(this.ciclo).catch(()=>{this.aoFalhar()}).finally(()=>{
    this.rodando=undefined
    if(this.ativo)this.timer=setTimeout(executar,this.intervalo)
   })
  }
  executar()
 }
 async parar(){
  this.ativo=false
  if(this.timer)clearTimeout(this.timer)
  await this.rodando
 }
}
