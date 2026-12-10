// Aceita celular brasileiro com ou sem +55; não inventa nono dígito.
export function normalizarCelular(valor:string):string|undefined {
 if(typeof valor!=='string'||!/^[+\d\s().-]+$/.test(valor))return undefined
 const d=valor.replace(/\D/g,'')
 const n=d.length===11?'55'+d:d
 return /^55[1-9]\d9\d{8}$/.test(n)?n:undefined
}
