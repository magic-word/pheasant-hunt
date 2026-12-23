// Lobby problems that depend on timing, made to happen every time. No internet needed.
//   node tests/lobby.mjs
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'), types={'.html':'text/html','.js':'text/javascript'};
// stands in for the relay: feed(m) delivers a message from a pretend player
const RELAY=`window.makeRelay=(code,label,on)=>{ window.feed=m=>on('FAKEPEER',m,0); return {lines:[{i:0,up:true}],up:()=>true,send:async()=>{},close(){}}; };`;
const server=http.createServer((q,r)=>{ let u=q.url.split('?')[0]; if (u==='/') u='/index.html'; if (u==='/relay.js'){ r.writeHead(200,{'content-type':'text/javascript'}); r.end(RELAY); return; } fs.readFile(path.join(root,path.normalize(u)),(e,d)=>{ r.writeHead(e?404:200,{'content-type':types[path.extname(u)]||'text/plain'}); r.end(d); }); });
await new Promise(f=>server.listen(0,'127.0.0.1',f));
const browser=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
async function open(init){ const c=await browser.newContext({viewport:{width:390,height:700}}); await c.grantPermissions(['microphone']); if (init) await c.addInitScript(init); const p=await c.newPage(); await p.goto(`http://localhost:${server.address().port}/?lite=1&direct=off#LOBBYTST`); await p.waitForSelector('#start',{state:'visible',timeout:120000}); await p.fill('#name','Player One'); return p; }
const player=()=>{ let q=0; const lob=Date.now(); window.state=o=>({r:'',q:++q,p:{v:1,id:'fakefake1',name:'Player Two',play:false,lob,go:0,j:0,seat:1,p:[0,0,0,0,0,0],...o}}); };
const note=p=>p.innerText('#lnote');
// counts the page's own timer, so a slow machine gets the time it needs
const ticks=(p,n=8)=>p.evaluate(n=>new Promise(f=>{ const t=setInterval(()=>{ if (!--n){ clearInterval(t); f(); } },200); }),n);
const tests={
  async 'a late, out-of-date message does not cancel the start'(){ const p=await open(); await p.click('#go',{timeout:60000}); await p.evaluate(player);
    await p.evaluate(()=>{ feed(state({})); window.old=state({}); feed(state({go:1})); }); await p.waitForFunction(()=>document.querySelector('#lnote').textContent==='Get ready!',null,{timeout:10000});
    await p.evaluate(()=>feed(old)); await ticks(p); const t=await note(p); if (t!=='Get ready!') throw new Error(t); },
  async 'a player who really stops does cancel the start'(){ const p=await open(); await p.click('#go',{timeout:60000}); await p.evaluate(player);
    await p.evaluate(()=>{ feed(state({})); feed(state({go:1})); }); await p.waitForFunction(()=>document.querySelector('#lnote').textContent==='Get ready!',null,{timeout:10000});
    await p.evaluate(()=>feed(state({go:0}))); await p.waitForFunction(()=>document.querySelector('#lnote').textContent.includes('interrupted'),null,{timeout:10000}); },
  async 'joining before the microphone question is answered keeps the mic on'(){ const p=await open(()=>{ const m=navigator.mediaDevices, g=m.getUserMedia.bind(m); m.getUserMedia=async o=>{ await new Promise(f=>{ window.answer=f; }); return g(o); }; });
    await p.click('#vsw',{timeout:60000}); await p.waitForFunction(()=>window.answer); await p.click('#go',{timeout:60000}); await p.evaluate(()=>answer()); await ticks(p,10); if (!await p.evaluate(()=>game.voice.on)) throw new Error('mic is off'); },
  async 'the mic does not stay on outside the lobby'(){ const p=await open(); await p.click('#vsw',{timeout:60000}); await p.waitForFunction(()=>document.querySelector('#vnote').textContent.includes('will be on'),null,{timeout:20000}); if (await p.evaluate(()=>game.voice.on)) throw new Error('mic is on'); },
};
let bad=0; // one at a time: several pages at once can freeze each other for seconds
for (const [n,f] of Object.entries(tests)){ try{ await f(); console.log('  ok  '+n); }catch(e){ bad++; console.log(`  FAILED  ${n}: ${e.message.split('\n')[0]}`); } for (const c of browser.contexts()) await c.close(); }
await browser.close(); server.close(); console.log(bad?'FAILED':'PASSED'); process.exit(bad?1:0);
