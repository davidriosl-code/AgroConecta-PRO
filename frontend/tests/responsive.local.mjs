// Read-only local browser smoke test, using Chrome/Edge DevTools (Node >=22).
// Usage: node tests/responsive.local.mjs http://127.0.0.1:5174 http://127.0.0.1:8001/api/
import {existsSync,mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
const front=new URL(process.argv[2]||'http://127.0.0.1:5174');
const api=new URL(process.argv[3]||'http://127.0.0.1:8001/api/');
for(const u of [front,api]) if(!['localhost','127.0.0.1'].includes(u.hostname)||u.protocol!=='http:') throw Error('Solo servidores locales de prueba.');
const browser=[process.env.AGRO_QA_BROWSER,...[process.env['ProgramFiles(x86)'],process.env.ProgramFiles,process.env.LOCALAPPDATA].filter(Boolean).flatMap(p=>[join(p,'Microsoft','Edge','Application','msedge.exe'),join(p,'Google','Chrome','Application','chrome.exe')]),'/usr/bin/chromium','/usr/bin/google-chrome'].filter(Boolean).find(existsSync);
if(!browser)throw Error('No se encontro Edge/Chrome. Define AGRO_QA_BROWSER con la ruta del ejecutable.');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const profile=mkdtempSync(join(tmpdir(),'agro-responsive-'));
const output=join(process.cwd(),'QA_RESPONSIVE_'+new Date().toISOString().replace(/[:.]/g,'-')); mkdirSync(output);
const args=['--headless=new','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'];
if(process.platform==='linux'&&process.env.AGRO_QA_NO_SANDBOX==='1')args.unshift('--no-sandbox');
const proc=spawn(browser,args,{stdio:'ignore',windowsHide:true}); let ws,seq=0; const pending=new Map(); let pageErrors=[],badHttp=[]; const results=[];
function send(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error(`CDP timeout: ${method}`))},20000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;}
async function until(fn,desc,ms=20000){const end=Date.now()+ms;while(Date.now()<end){try{if(await fn())return;}catch{}await sleep(150);}throw Error('Tiempo agotado: '+desc);}
const roles=[
 {role:'administrador',username:process.env.AGRO_QA_ADMIN_USER||'admin',password:process.env.AGRO_QA_ADMIN_PASSWORD||'admin12345',tabs:['resumen','usuarios','verificaciones','productos','pedidos','resenas','reportes','auditoria','notificaciones','accesos','grupos','tokens']},
 {role:'productor',username:process.env.AGRO_QA_AGRI_USER||'finca_elsol',password:process.env.AGRO_QA_AGRI_PASSWORD||'productor123',tabs:['resumen','productos','pedidos','agenda','clientes','ventas','resenas','cotizaciones','notificaciones','perfil']},
 {role:'restaurante',username:process.env.AGRO_QA_REST_USER||'resto_buenamesa',password:process.env.AGRO_QA_REST_PASSWORD||'resto12345',tabs:['resumen','marketplace','proveedores','carrito','pedidos','entregas','favoritos','cotizaciones','recurrentes','reportes','notificaciones','perfil']}
];
try{
 await until(()=>existsSync(join(profile,'DevToolsActivePort')),'inicio del navegador',15000);
 const port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0];
 const tabs=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const target=tabs.find(t=>t.type==='page'); if(!target)throw Error('No hay pestaña de pruebas');
 ws=new WebSocket(target.webSocketDebuggerUrl); await new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true});});
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown'){pageErrors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);}else if(m.method==='Network.responseReceived'&&m.params.response.url.startsWith(api.href)&&m.params.response.status>=400){badHttp.push(`${m.params.response.status} ${m.params.response.url}`);}});
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 const height=900;
 for(const user of roles){
   const login=await fetch(new URL('login/',api),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:user.username,password:user.password})});
   if(!login.ok)throw Error(`Login demo ${user.role}: HTTP ${login.status}; comprueba credenciales.`);
   const {token}=await login.json();
   const injected=await send('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin===${JSON.stringify(front.origin)}) localStorage.setItem('token',${JSON.stringify(token)});`});
   for(const width of [1440,1024,768,390]){
     await send('Emulation.setDeviceMetricsOverride',{width,height:width===390?844:height,deviceScaleFactor:1,mobile:false});
     const routes=width===1440||width===390?user.tabs:['resumen',user.role==='restaurante'?'proveedores':user.role==='productor'?'agenda':'usuarios'];
     for(const tab of routes){
       pageErrors=[];badHttp=[];
       const route=`/${user.role}/${tab}`;
       await send('Page.navigate',{url:new URL(route,front).href});
       const shell=user.role==='administrador'?'.ac-admin':'.pro-shell';
       await until(()=>evaluate(`location.pathname===${JSON.stringify(route)} && !!document.querySelector('${shell}') && !!document.querySelector('${shell} h1') && !document.querySelector('.agro-loading,.agro-progress-label')`),route);
       await sleep(350);
       const info=await evaluate(`(()=>{const e=document.querySelector('${shell}');return {width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,shell:Math.round(e.getBoundingClientRect().width),height:document.documentElement.clientHeight,title:e.querySelector('h1')?.innerText,error:!!document.querySelector('.agro-error,.agro-toast.error')||document.body.innerText.includes('<!DOCTYPE html>')};})()`);
       const issues=[];if(info.scroll>info.width+2)issues.push('desborde horizontal');if(info.shell<info.width-8)issues.push('panel no ocupa ancho');if(info.error)issues.push('error visible');if(pageErrors.length)issues.push('excepciones JS: '+pageErrors.join(' | '));if(badHttp.length)issues.push('API: '+badHttp.join(' | '));
       if(tab==='resumen'&&width===390){const mobile=user.role==='administrador'?'.ac-mobile':'.pro-mobile';const sidebar=user.role==='administrador'?'.ac-sidebar':'.pro-sidebar';const ok=await evaluate(`(()=>{const b=document.querySelector('${mobile}');if(!b||!b.getClientRects().length)return false;b.click();return true;})()`);if(!ok)issues.push('menú móvil ausente');else{await sleep(150);if(!await evaluate(`!!document.querySelector('${sidebar}')?.getClientRects().length`))issues.push('menú móvil no abre');await evaluate(`document.querySelector('${mobile}')?.click()`);}}
       if(user.role==='productor'&&tab==='resumen'&&(width===390||width===1440)){
         const opened=await evaluate(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>/Completar formulario|Editar formulario/.test(b.innerText));if(!b)return false;b.click();return true;})()`);
         if(!opened)issues.push('botón formulario logístico ausente');else{await sleep(250);const ok=await evaluate(`(()=>{const d=document.querySelector('.lgm-dialog[open]');if(!d)return false;const r=d.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1&&!!d.querySelector('.lgm-footer');})()`);if(!ok)issues.push('ventana logística fuera de pantalla');const img=await send('Page.captureScreenshot',{format:'png'});writeFileSync(join(output,`agricultor-formulario-${width}.png`),Buffer.from(img.data,'base64'));await evaluate(`document.querySelector('.lgm-close')?.click()`);}
       }
       const result={rol:user.role,modulo:tab,resolucion:width,ok:!issues.length,issues,...info};results.push(result);console.log(`${result.ok?'OK':'ERROR'} ${width}px ${route} ${issues.join('; ')}`);
       if(tab==='resumen'||issues.length||tab==='proveedores'&&width===390){const img=await send('Page.captureScreenshot',{format:'png'});writeFileSync(join(output,`${user.role}-${tab}-${width}.png`),Buffer.from(img.data,'base64'));}
     }
   }
   await send('Page.removeScriptToEvaluateOnNewDocument',{identifier:injected.identifier});
 }
}catch(e){results.push({ok:false,issues:[e.message]});console.error(e.message);}finally{
 writeFileSync(join(output,'resultados.json'),JSON.stringify(results,null,2));
 if(ws){try{await send('Browser.close')}catch{}ws.close();}proc.kill();await sleep(300);try{rmSync(profile,{recursive:true,force:true,maxRetries:2})}catch{}
 console.log(`QA responsive: ${results.filter(r=>r.ok).length}/${results.length}. Evidencias: ${output}`);if(results.some(r=>!r.ok)||!results.length)process.exitCode=1;
}
