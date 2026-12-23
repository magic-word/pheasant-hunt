// Two separate players, in two separate browsers, meet in the lobby and start a hunt together.
//   node tests/two-players.mjs            normal: direct link if possible, relay if not
//   node tests/two-players.mjs relay      direct links switched off, relay only
// BASE=https://... tests a live site instead of this folder. A=/B= pick browsers (chromium, webkit, firefox).
import * as pw from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const relay=process.argv[2]==='relay', root=path.resolve(import.meta.dirname,'..'), types={'.html':'text/html','.js':'text/javascript'};
const server=http.createServer((q,r)=>{ let u=q.url.split('?')[0]; if (u==='/') u='/index.html'; fs.readFile(path.join(root,path.normalize(u)),(e,d)=>{ r.writeHead(e?404:200,{'content-type':types[path.extname(u)]||'text/plain'}); r.end(d); }); });
await new Promise(f=>server.listen(0,'127.0.0.1',f));
const BASE=process.env.BASE||`http://localhost:${server.address().port}/`, code='T'+Math.random().toString(36).slice(2,9).toUpperCase().replace(/[^A-Z0-9]/g,'X');
const url=BASE+'?lite=1'+(relay?'&direct=off':'')+'#'+code, setup=process.env.INIT||'', shots=process.env.SHOTS||'test-shots'; fs.mkdirSync(shots,{recursive:true});
const names=[process.env.A||'chromium',process.env.B||'webkit'], opt={chromium:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--ignore-gpu-blocklist','--enable-unsafe-swiftshader',...(process.env.CHROME_ARGS||'').split(' ').filter(Boolean)],executablePath:process.env.CHROME||undefined}};
let step='open', failed=null; const P=[], browsers=[], ok=m=>console.log('  ok  '+m);
async function until(what,fn,ms=60000){ step=what; const end=Date.now()+ms; for (;;){ let v; try{ v=await fn(); }catch{} if (v){ ok(what); return v; } if (Date.now()>end) throw new Error('timed out: '+what); await new Promise(r=>setTimeout(r,300)); } }
const tap=(p,sel)=>p.click(sel,{timeout:60000,noWaitAfter:true});
const spots=p=>p.locator('#spots li').allInnerTexts(), state=p=>p.evaluate(()=>({playing:game.net.playing,round:game.W.r,time:game.W.T,party:game.net.party().map(x=>x.name),heard:game.voice.heard||0,how:HUNT.how,up:game.net.up}));
console.log(`Two players: ${names.join(' + ')}, ${relay?'relay only':'normal'}, ${BASE}`);
try{
  for (const [i,n] of names.entries()){ const b=await pw[n].launch(opt[n]||{}); browsers.push(b); const c=await b.newContext({viewport:{width:390,height:700}}); if (n==='chromium') await c.grantPermissions(['microphone']); if (setup) await c.addInitScript(setup); const p=await c.newPage(); p.on('pageerror',e=>console.log(`  [${n}] page error: ${e.message}`)); P.push(p);
    await p.goto(url); await until(`player ${i+1} loads the game in ${n}`,()=>p.isVisible('#start'),120000); await p.fill('#name',i?'Player Two':'Player One'); }
  const [a,b]=P; if (names[0]==='chromium'){ await tap(a,'#vsw'); await a.waitForTimeout(1500); }
  await tap(a,'#go'); await tap(b,'#go');
  await until('player 1 sees player 2 in the lobby',async()=>(await spots(a)).includes('Player Two')); await until('player 2 sees player 1 in the lobby',async()=>(await spots(b)).includes('Player One'));
  console.log('      link:',JSON.stringify((await state(a)).how)); if (relay&&(await state(a)).how.direct) throw new Error('expected no direct link');
  if (names[0]==='chromium') await until('player 2 hears player 1 in the lobby',async()=>(await state(b)).heard>15);
  await tap(b,'#begin'); await until('both leave the lobby and start hunting',async()=>(await a.isVisible('#hud'))&&(await b.isVisible('#hud')),20000);
  await until('each has the other in their hunt',async()=>(await state(a)).party[0]==='Player Two'&&(await state(b)).party[0]==='Player One');
  await until('it is the same hunt (same clock, within 1.5 s)',async()=>{ const [x,y]=await Promise.all([state(a),state(b)]); return x.playing&&y.playing&&x.round===y.round&&x.time>3&&Math.abs(x.time-y.time)<1.5; });
  if (names[0]==='chromium'){ const h=(await state(b)).heard; await until('player 2 still hears player 1 in the hunt',async()=>(await state(b)).heard>h+15); }
  await tap(b,'#talk'); await tap(b,'#calls button'); await until('player 1 gets a message from player 2',async()=>(await a.innerText('#chat')).includes('Nice shot!'),20000);
  await a.waitForTimeout(3000); const [x,y]=await Promise.all([state(a),state(b)]); if (!(x.party.length===1&&y.party.length===1)) throw new Error('a player dropped out'); ok('both are still hunting together');
}catch(e){ failed=e; }
for (const [i,p] of P.entries()){ await p.screenshot({path:`${shots}/${relay?'relay':'normal'}-player${i+1}.png`,timeout:15000}).catch(()=>{}); if (failed) console.log(`  player ${i+1}:`,JSON.stringify(await state(p).catch(e=>e.message)),JSON.stringify(await p.innerText('#lnote').catch(()=>''))); }
for (const b of browsers) await b.close(); server.close();
if (failed){ console.log(`FAILED at "${step}": ${failed.message}`); process.exit(1); } console.log('PASSED');
