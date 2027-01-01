import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
const HERE = fileURLToPath(new URL('.', import.meta.url)), CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const [,, script='', w='1206', h='668'] = process.argv;
const b=await chromium.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=swiftshader','--use-webgpu-adapter=swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:+(process.env.DSF||1)});if(process.env.CHIP)await ctx.addInitScript((c)=>{window.__chip=c;},JSON.parse(process.env.CHIP));
const p=await ctx.newPage();
let nErr=0;p.on('console',m=>{const t=m.text(); if(m.type()==='error'&&!t.includes('404')&&!t.includes('favicon')&&!(process.env.BLOCK&&/ERR_FAILED|Failed to load resource/.test(t)))nErr++; if(m.type()==='error'||m.type()==='warning'||t.startsWith('T:')) console.log('['+m.type()+']',t.slice(0,600))});
p.on('pageerror',e=>nErr++);p.on('pageerror',e=>console.log('[pageerror]',String(e).slice(0,300),String(e.stack||'').split('\n').slice(1,3).join(' | ').slice(0,300)));
if(process.env.LAND){const {cardFor}=await import('./card.mjs');const card=cardFor(+process.env.LAND);console.log('far valley:',card.name,card.relief,card.season,card.keeper.name);await p.addInitScript((c)=>{if(!localStorage.getItem('kawabe-lands')){localStorage.setItem('kawabe-lands',JSON.stringify({[c.id]:c}));localStorage.setItem('kawabe-land',c.id);}},card);}
if(process.env.VARIANT){const fs=await import('fs');const V=JSON.parse(fs.readFileSync(HERE+'variants.json','utf8'))[process.env.VARIANT];await p.route('**/js/*.js*',async r=>{const u=r.request().url().split('/').pop().split('?')[0];const L=V.filter(v=>v[0]===u);if(!L.length)return r.continue();const q=await r.fetch();let t=await q.text();for(const [,a,b] of L){if(!t.includes(a))console.log('variant text missing',a.slice(0,60));t=t.replace(a,b);}r.fulfill({response:q,body:t});});}
if(process.env.BLOCK)await p.route('**/'+process.env.BLOCK,r=>r.abort());
if(process.env.INIT)await p.addInitScript(process.env.INIT);await p.addInitScript((L)=>{try{if(!localStorage.getItem('kawabe-gfx'))localStorage.setItem('kawabe-gfx',L)}catch{}},process.env.LEVEL||'0');await p.addInitScript(()=>{window.__hold=true;window.__grass=+(new URLSearchParams(location.search).get('g')||0)||undefined});await p.goto('http://localhost:'+(process.env.PORT||'8765')+'/index.html?g='+(process.env.G||'40000'));
await p.waitForFunction(()=>window.__k,{timeout:60000}).catch(e=>console.log('no __k', String(e).slice(0,100)));
const shot=async(n)=>{await p.waitForTimeout(150);await p.evaluate(()=>new Promise(res=>{window.__snap=(u)=>{let im=document.querySelector('#snapimg');if(!im){im=document.createElement('img');im.id='snapimg';im.style.cssText='position:fixed;inset:0;width:100%;height:100%';document.body.insertBefore(im,document.querySelector('#foebars')||document.querySelector('#hud'));}im.onload=()=>res();im.src=u;}}));await p.screenshot({path:HERE+'out/'+n+'.png'});console.log('shot',n)};
if(process.env.LAND&&!process.env.KEEPDLG){await p.waitForTimeout(2800);await p.evaluate(async()=>{const q=window.__q;for(let i=0;i<10&&q&&q.U.dlg;i++){document.querySelector('#dlg').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));await new Promise(r=>setTimeout(r,150));}document.querySelector('#card').classList.remove('on');});}
if(script){const m=await import('./'+script);await m.default(p,shot);} else await shot('s0');
console.log(nErr?'*** PAGE ERRORS: '+nErr+' ***':'page errors: 0', '| trouble:', await p.evaluate(()=>window.__trouble||'none').catch(()=>'?'));
await b.close();
