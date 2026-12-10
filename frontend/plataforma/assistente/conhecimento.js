const knowledge = {"sobre": "Ana Paula de Lima Lysyk é QA Analyst Pleno, com perfil analítico, curioso e investigativo. Já trabalhou com planejamento, documentação, execução e evidências de teste, além de testes funcionais e exploratórios, API, integrações e banco. Hoje segue desenvolvendo automação e explorando agentes aplicados ao QA. Também participou do Arena TC com uma apresentação sobre corpo negro e computação quântica e integrou a equipe vencedora do TC Awards 2025 com o Testing Courses, projeto posteriormente adquirido pela Testing Company.", "experiencia": "Ana trabalhou na Testing Company de janeiro de 2025 até 5 de outubro de 2026. Entrou com foco em testes manuais e evoluiu para QA Analyst Pleno, passando por projetos de clientes e internos, documentação para usuários, testes funcionais e exploratórios, API, banco, integrações, logs, regressão, evidências e início da automação com Playwright e TypeScript. Antes disso, fez testes manuais freelance na uTest, trabalhou com suporte técnico, implantação, testes e reporte de bugs na A9 Tecnologia e teve progressão de vendedora para subgerente na Sunglass Hut.", "automacao": "Ana usa Playwright e TypeScript em automações e segue aprendendo como estruturar e manter suítes estáveis. Nos projetos pessoais Prumo QA e Prumo QA Lab, investiga a avaliação de testes e agentes de IA com critérios verificáveis.", "api": "Em API e integração, Ana valida contratos REST/JSON, autenticação, payloads, respostas e erros. Quando necessário, cruza o comportamento com banco, logs e outros serviços para localizar a origem da falha.", "banco": "No banco, Ana usa SQL para validar persistência, correlação de dados e pré-condições. A ideia não é substituir o teste funcional, mas confirmar o que realmente aconteceu depois da ação.", "projetos": "Prumo QA é meu aplicativo desktop em desenvolvimento, com publicações no repositório público Prumo-QA-Releases. O Prumo QA Lab é meu laboratório de testes controlados, com código privado. O código do portfólio é público.", "ferramentas": "No fluxo de QA, Ana já trabalhou com Postman, Qase, Jira, Git/GitHub, SQL/MySQL e SonarCloud/SonarQube. Na automação e no desenvolvimento técnico, usa Playwright e TypeScript e estuda Node.js e Docker, além de ter contato com autenticação e integrações usando Keycloak, OAuth2 e JWT. PowerShell é usado como apoio de ambiente e execução, não como competência principal.", "formacao": "Ana cursa Análise e Desenvolvimento de Sistemas, 1º semestre, e a extensão em Inteligência Artificial, ambas pela ETEP EAD. Também realizou treinamentos internos na Testing Company.", "contato": "Você pode falar com a Ana pelo LinkedIn, GitHub, WhatsApp no +55 (51) 99991-7265 ou pelo e-mail lysykana@gmail.com."};
const agentChat = document.getElementById("agentChat");
const agentButton = document.getElementById("agentButton");
const agentStage = document.querySelector(".agent-stage");
const chatClose = document.getElementById("chatClose");
const chatMessages = document.getElementById("chatMessages");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const storageKey = "ana-portfolio-brain-history-v1";

const quantumCanvas = document.getElementById("quantumCanvas");
const quantumField = document.getElementById("quantumField");
let qCtx = null;
let qDpr = 1;
let qW = 0;
let qH = 0;
let qHover = 0;
let qPointerX = 0;
let qPointerY = 0;
let qRingPullX = 0;
let qRingPullY = 0;

const qOrbits = [
  {rx:.41, ry:.17, tilt:-.10, speed:.00026, phase:.15, trackAlpha:.17, alpha:.92, glow:.24, width:1.28, colorA:[116,173,255], colorB:[244,247,255], segments:2, lenA:.28, lenB:.20, dotted:false},
  {rx:.33, ry:.27, tilt:-1.03, speed:-.00018, phase:2.0, trackAlpha:.13, alpha:.70, glow:.18, width:1.02, colorA:[244,247,255], colorB:[255,82,108], segments:2, lenA:.22, lenB:.16, dotted:true},
  {rx:.365, ry:.215, tilt:.82, speed:.00022, phase:4.35, trackAlpha:.14, alpha:.76, glow:.18, width:1.08, colorA:[116,173,255], colorB:[255,82,108], segments:2, lenA:.24, lenB:.16, dotted:false}
];
const qParticles = Array.from({length:30}, (_,i)=>({
  orbit:i%qOrbits.length,
  phase:(i/30)*Math.PI*2 + (i%3)*.37,
  speed:.00009 + (i%6)*.000018,
  size:.62 + (i%4)*.18,
  alpha:.12 + (i%5)*.032
}));

function resizeQuantum(){
  if(!quantumCanvas || !quantumField) return;
  const rect = quantumField.getBoundingClientRect();
  qDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  qW = Math.max(1, rect.width);
  qH = Math.max(1, rect.height);
  quantumCanvas.width = Math.round(qW*qDpr);
  quantumCanvas.height = Math.round(qH*qDpr);
  qCtx = quantumCanvas.getContext("2d");
  qCtx.setTransform(qDpr,0,0,qDpr,0,0);
}

function ellipsePoint(cx,cy,rx,ry,angle,tilt){
  const x = Math.cos(angle)*rx;
  const y = Math.sin(angle)*ry;
  const c = Math.cos(tilt), s = Math.sin(tilt);
  return {x:cx + x*c - y*s, y:cy + x*s + y*c};
}

function quantumThemeColorV101(color, isLight){
  if(!isLight) return color;
  const [r,g,b] = color;
  if(r > 235 && g > 230 && b > 230) return [112,128,156];
  if(r > 210 && r > g + 35) return [181,70,96];
  return [43,98,184];
}

function orbitFlexPoint(cx,cy,rx,ry,angle,tilt,orbitIndex,time){
  const waveA = Math.sin(angle*2.15 + time*0.00155 + orbitIndex*1.24);
  const waveB = Math.cos(angle*3.1 - time*0.00105 + orbitIndex*0.82);
  const waveC = Math.sin(angle*1.05 + time*0.00082 + orbitIndex*2.15);
  const flex = waveA*0.040 + waveB*0.020 + waveC*0.012;
  const localRx = rx * (1 + flex);
  const localRy = ry * (1 - flex*0.74);
  const localTilt = tilt + waveB*0.028 + waveC*0.018;
  return ellipsePoint(cx,cy,localRx,localRy,angle,localTilt);
}

function drawOrbitPath(ctx,cx,cy,rx,ry,tilt,orbitIndex,time){
  let first = true;
  for(let j=0;j<=140;j++){
    const a=(j/140)*Math.PI*2;
    const p=orbitFlexPoint(cx,cy,rx,ry,a,tilt,orbitIndex,time);
    if(first){ctx.moveTo(p.x,p.y); first=false;} else {ctx.lineTo(p.x,p.y);}
  }
}

function drawOrbitArc(ctx,cx,cy,rx,ry,tilt,start,len,orbitIndex,time){
  let first = true;
  for(let j=0;j<=60;j++){
    const a=start + len*(j/60);
    const p=orbitFlexPoint(cx,cy,rx,ry,a,tilt,orbitIndex,time);
    if(first){ctx.moveTo(p.x,p.y); first=false;} else {ctx.lineTo(p.x,p.y);}
  }
}

function drawQuantum(t){
  if(!qCtx || !quantumCanvas){ requestAnimationFrame(drawQuantum); return; }
  qCtx.clearRect(0,0,qW,qH);
  const active = !agentStage?.classList.contains("chat-active");
  const targetHover = active && quantumField?.matches(":hover") ? 1 : 0;
  qHover += (targetHover-qHover)*.045;
  const cx=qW/2 + qPointerX*5;
  const cy=qH/2 + qPointerY*3;
  const ringInfluence=qHover;
  const isLightThemeV101=document.body.classList.contains("portfolio-theme-light");

  qCtx.save();
  qCtx.globalCompositeOperation=isLightThemeV101?"source-over":"lighter";

  qOrbits.forEach((o,oi)=>{
    const rx=qW*o.rx;
    const ry=qH*o.ry;
    const tilt=o.tilt;
    const spin=t*o.speed + o.phase;
    const cA = quantumThemeColorV101(o.colorA,isLightThemeV101);
    const cB = quantumThemeColorV101(o.colorB,isLightThemeV101);

    // Full orbit track to make the atomic structure readable
    qCtx.beginPath();
    drawOrbitPath(qCtx,cx,cy,rx,ry,tilt,oi,t);
    qCtx.setLineDash(o.dotted ? (isLightThemeV101 ? [3,4] : [4,5]) : []);
    qCtx.strokeStyle = isLightThemeV101
      ? `rgba(36,58,93,${o.trackAlpha*1.55})`
      : `rgba(${cA[0]},${cA[1]},${cA[2]},${o.trackAlpha})`;
    qCtx.lineWidth = o.width + (isLightThemeV101 ? .18 : 0);
    qCtx.lineCap = 'round';
    qCtx.shadowBlur = 0;
    qCtx.stroke();

    // subtle shadow base on light theme so the ring doesn't disappear
    if(isLightThemeV101){
      qCtx.beginPath();
      drawOrbitPath(qCtx,cx,cy,rx,ry,tilt,oi,t);
      qCtx.setLineDash(o.dotted ? [3,4] : []);
      qCtx.strokeStyle = `rgba(17,31,56,${Math.min(.16, o.trackAlpha*.9)})`;
      qCtx.lineWidth = o.width + 1.25;
      qCtx.stroke();
    }

    // moving highlight arc A
    qCtx.beginPath();
    drawOrbitArc(qCtx,cx,cy,rx,ry,tilt,spin,o.lenA*Math.PI*2,oi,t);
    qCtx.setLineDash([]);
    qCtx.strokeStyle = `rgba(${cA[0]},${cA[1]},${cA[2]},${Math.min(1,o.alpha*(isLightThemeV101?1.2:1)*(1 + ringInfluence*.08))})`;
    qCtx.lineWidth = o.width + (isLightThemeV101 ? .85 : .55);
    qCtx.lineCap = 'round';
    qCtx.shadowColor = `rgba(${cA[0]},${cA[1]},${cA[2]},${isLightThemeV101?.30:.42})`;
    qCtx.shadowBlur = isLightThemeV101 ? 10 : 12;
    qCtx.stroke();

    // moving highlight arc B (opposite side)
    qCtx.beginPath();
    drawOrbitArc(qCtx,cx,cy,rx,ry,tilt,spin+Math.PI,o.lenB*Math.PI*2,oi,t);
    qCtx.strokeStyle = `rgba(${cB[0]},${cB[1]},${cB[2]},${Math.min(1,(o.alpha*.78)*(isLightThemeV101?1.15:1)*(1 + ringInfluence*.06))})`;
    qCtx.lineWidth = o.width + (isLightThemeV101 ? .38 : .2);
    qCtx.lineCap = 'round';
    qCtx.shadowColor = `rgba(${cB[0]},${cB[1]},${cB[2]},${isLightThemeV101?.20:.30})`;
    qCtx.shadowBlur = isLightThemeV101 ? 7 : 9;
    qCtx.stroke();

    // front accent micro arc to make motion easier to perceive
    qCtx.beginPath();
    drawOrbitArc(qCtx,cx,cy,rx,ry,tilt,spin+(oi*.85),.07*Math.PI*2,oi,t);
    qCtx.strokeStyle = `rgba(${cA[0]},${cA[1]},${cA[2]},${isLightThemeV101?.95:.88})`;
    qCtx.lineWidth = o.width + (isLightThemeV101 ? 1.15 : .85);
    qCtx.lineCap = 'round';
    qCtx.shadowColor = `rgba(${cA[0]},${cA[1]},${cA[2]},${isLightThemeV101?.24:.38})`;
    qCtx.shadowBlur = isLightThemeV101 ? 8 : 11;
    qCtx.stroke();
  });

  qParticles.forEach((p,idx)=>{
    const o=qOrbits[p.orbit];
    const a=t*(o.speed+p.speed)+p.phase;
    const pt=orbitFlexPoint(cx,cy,qW*o.rx,qH*o.ry,a,o.tilt,p.orbit,t);
    const pulse=.55+.45*Math.sin(t*.0024+idx);
    const alpha=p.alpha*(.76+qHover*.34)*(.72+pulse*.3);
    const col=idx%3===0?[255,82,108]:(idx%3===1?[116,173,255]:[244,247,255]);
    const drawCol=quantumThemeColorV101(col,isLightThemeV101);
    qCtx.beginPath();
    qCtx.arc(pt.x,pt.y,p.size*(1+qHover*.18),0,Math.PI*2);
    qCtx.shadowColor=`rgba(${drawCol[0]},${drawCol[1]},${drawCol[2]},${alpha*(isLightThemeV101?.22:.52)})`;
    qCtx.shadowBlur=isLightThemeV101?4:5;
    qCtx.fillStyle=`rgba(${drawCol[0]},${drawCol[1]},${drawCol[2]},${Math.min(1,alpha*(isLightThemeV101?1.08:1))})`;
    qCtx.fill();
    qCtx.shadowBlur=0;
  });

  qCtx.restore();
  requestAnimationFrame(drawQuantum);
}

resizeQuantum();
window.addEventListener("resize", resizeQuantum, {passive:true});
agentStage?.addEventListener("pointermove", e=>{
  const r=agentStage.getBoundingClientRect();
  qPointerX=((e.clientX-r.left)/r.width-.5)*2;
  qPointerY=((e.clientY-r.top)/r.height-.5)*2;
});
agentStage?.addEventListener("pointerleave", ()=>{qPointerX=0;qPointerY=0;});
requestAnimationFrame(drawQuantum);

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add("visible");
  });
}, {threshold:.08});
document.querySelectorAll(".reveal").forEach(el => observer.observe(el));
