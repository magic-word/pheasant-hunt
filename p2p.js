// Website version only. Phones connect straight to each other (WebRTC, through PeerJS), so nobody needs an account.
// Everyone whose link ends in the same hunt code meets in the same place. This offers the same "room" calls that
// net.js and voice.js use, so the rest of the game is identical.
(()=>{
  const NODIRECT=/[?&]direct=off\b/.test(location.search); // for testing the relay path
  const LET='ABCDEFGHJKMNPQRSTUVWXYZ23456789', SLOTS=6, clean=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
  const make=(n=6)=>[...crypto.getRandomValues(new Uint8Array(n))].map(v=>LET[v%LET.length]).join('');
  const keep=c=>{ try{ localStorage.setItem('pheasant.code',c); }catch{} }, old=()=>{ try{ return localStorage.getItem('pheasant.code'); }catch{ return ''; } };
  let code=clean(location.hash.slice(1))||clean(old())||make(8), peer=null, slot=0, gen=0, up=false, timer=0;
  const label=make()+make(), links=new Map(), rooms=new Map(), conSubs=[]; // links: peer id -> {conn,label,at}
  const idFor=n=>`pheasant-hunt-${code.toLowerCase()}-${n}`; let match=false, relay=null; const far=new Map(), out=new Map(), tries=new Map(); // far: label -> last heard on each relay
  const setUp=v=>{ match=v; refresh(); }, refresh=()=>{ const v=match||!!relay&&relay.up(); if (v!==up){ up=v; conSubs.forEach(f=>f(v)); } };
  const direct=l=>[...links.values()].some(k=>k.label===l&&k.conn.open);
  const mark=()=>{ keep(code); history.replaceState(null,'','#'+code); };

  function send(link,msg){ try{ if (link.conn.open&&!(link.conn.dataChannel&&link.conn.dataChannel.bufferedAmount>150000)) link.conn.send(msg); }catch{} }
  const all=msg=>{ links.forEach(l=>send(l,msg)); if (msg.p) queue(msg); };
  // --- relay side: only used while someone here has no direct link
  const lost=()=>[...far.keys()].filter(l=>!direct(l));
  function best(){ const now=Date.now(), L=lost(); for (const l of relay.lines) if (l.up&&L.every(x=>now-(far.get(x)[l.i]||0)<7000)) return l.i; return -1; }
  function queue(msg){ if (!relay||!far.size||!lost().length) return; const q=out.get(msg.r)||{}; out.set(msg.r,q); q.msg=msg; if (q.on) return; q.on=true; const gap=msg.r?235:180, go=()=>{ const m=q.msg; q.msg=null; if (!m||!lost().length){ q.on=false; return; } relay.send(m,best()).finally(()=>setTimeout(go,gap)); }; go(); }
  function fromRelay(l,m,i){ const now=Date.now(), was=far.get(l); if (!was&&far.size>8) return; const a=was||{}; a[i]=now; a.at=now; far.set(l,a); if (!was){ hello(); for (const r of rooms.values()) if (Object.keys(r.mine).length) queue({r:r.n,p:r.mine,q:r.seq}); }
    if (!m.hi&&!direct(l)) got({label:l,relay:i},m); if (m.bye){ far.delete(l); gone(l); } }
  const hello=()=>relay&&relay.send({hi:1});
  const gone=l=>{ if (l&&!direct(l)&&!far.has(l)) for (const r of rooms.values()) if (r.peers.delete(l)) tell(r); };
  function relayStart(){ if (relay) relay.close(); far.clear(); out.clear(); relay=window.makeRelay?makeRelay(code,label,fromRelay,()=>{ refresh(); hello(); }):null; }
  setInterval(()=>{ hello(); const now=Date.now(); for (const [l,a] of [...far]) if (now-a.at>11000){ far.delete(l); gone(l); } },2500);
  const getRoom=n=>{ let r=rooms.get(n); if (!r) rooms.set(n,r={n,seq:0,mine:{},peers:new Map(),subs:[],on:[]}); return r; };
  const entry=(l,p)=>({peer:l,by:null,isMe:l===label,sameTab:l===label,kind:'viewer',guest:false,presence:p,updatedAt:Date.now()});
  const tell=r=>{ const peers=[...r.peers.values()]; r.subs.forEach(f=>f({peers,joined:[],left:[],updated:[]})); };
  function got(link,m){ link.at=Date.now(); if (!m||typeof m!=='object'||typeof m.r!=='string'||m.r.length>40||!link.label) return; const r=getRoom(m.r);
    // the routes differ in speed, so an old state can arrive after a newer one: skip it
    if (m.p&&typeof m.p==='object'){ const q=+m.q||0, was=r.peers.get(link.label); if (was&&q<was.q) return; r.peers.set(link.label,{...entry(link.label,m.p),q}); tell(r); }
    else if (m.t==='echo'&&!m.back){ if (link.relay===undefined) send(link,{...m,back:1}); else if (m.to===label) relay.send({...m,back:1,to:link.label},link.relay); } // bounce a microphone test straight back
    else if (typeof m.t==='string'&&(!m.to||m.to===label)) r.on.forEach(([t,f])=>t===m.t&&f({...entry(link.label,{}),sameTab:!!m.back,isMe:!!m.back,topic:t,data:m.d})); }
  function drop(id,conn){ const l=links.get(id); if (!l||conn&&l.conn!==conn) return; links.delete(id); try{ l.conn.close(); }catch{} gone(l.label); }
  function wire(conn){ const id=conn.peer, was=links.get(id); if (was) drop(id); const link={conn,at:Date.now(),label:''}; links.set(id,link);
    conn.on('open',()=>{ link.at=Date.now(); send(link,{hi:label}); for (const r of rooms.values()) if (Object.keys(r.mine).length) send(link,{r:r.n,p:r.mine,q:r.seq}); });
    conn.on('data',m=>{ if (m&&typeof m.hi==='string'){ link.label=m.hi.slice(0,20); link.at=Date.now(); tries.delete(id); } else got(link,m); }); conn.on('close',()=>drop(id,conn)); conn.on('error',()=>drop(id,conn)); }
  function start(n=0){ const g=++gen; if (peer) try{ peer.destroy(); }catch{} setUp(false); if (n>=SLOTS){ setTimeout(()=>g===gen&&start(0),5000); return; }
    slot=n; const p=peer=new Peer(idFor(n),window.PEER_OPTS||{}), mine=()=>g===gen;
    p.on('open',()=>{ if (mine()){ setUp(true); tick(); } }); p.on('connection',c=>{ if (mine()&&!NODIRECT&&c.peer.startsWith(idFor(''))) wire(c); else c.close(); });
    p.on('disconnected',()=>{ if (mine()&&!p.destroyed) setTimeout(()=>{ if (mine()&&p.disconnected&&!p.destroyed) try{ p.reconnect(); }catch{} },1500); });
    p.on('error',e=>{ if (!mine()) return; if (e.type==='unavailable-id'){ if (!up) start(n+1); return; } if (e.type==='peer-unavailable'){ const id=(e.message.match(/pheasant-hunt-[a-z0-9]+-\d/)||[])[0]; if (id) drop(id); return; } if (p.destroyed) setTimeout(()=>mine()&&start(0),3000); }); }
  // the later arrival calls the earlier ones, and calls again if a link goes quiet
  function tick(){ if (!peer||peer.destroyed) return; const now=Date.now(); for (const [id,l] of [...links]) if (now-l.at>12000) drop(id); if (peer.open&&!NODIRECT) for (let n=0;n<slot;n++) { const id=idFor(n), t=tries.get(id)||{n:0,at:0}; if (links.has(id)||now<t.at) continue; t.n++; t.at=now+Math.min(60000,2500*2**t.n); tries.set(id,t); wire(peer.connect(idFor(n),{reliable:false,serialization:'json'})); } }
  timer=setInterval(tick,2500);

  const api=n=>({ name:n, peers:()=>[...getRoom(n).peers.values()],
    presence:async patch=>{ const r=getRoom(n), m={...r.mine,...patch}; for (const k in m) if (m[k]===null) delete m[k]; r.mine=m; r.peers.set(label,entry(label,m)); all({r:n,p:m,q:++r.seq}); },
    emit:async(t,d)=>{ if (t==='echo'){ const l=[...links.values()].find(l=>l.conn.open&&l.label); if (l) send(l,{r:n,t,d}); else { const f=[...far.keys()][0]; if (!f) throw {code:'upstream_error'}; relay.send({r:n,t,d,to:f},best()); } } else all({r:n,t,d}); },
    on:(t,f)=>{ const r=getRoom(n), e=[t,f]; r.on.push(e); return ()=>{ r.on=r.on.filter(x=>x!==e); }; },
    onPeers:f=>{ const r=getRoom(n); r.subs.push(f); queueMicrotask(()=>tell(r)); return ()=>{ r.subs=r.subs.filter(x=>x!==f); }; },
    connected:()=>up, onConnection:f=>{ conSubs.push(f); queueMicrotask(()=>f(up)); return ()=>{}; }, join:async m=>api(m), leave:async()=>{} });
  window.claude={use:async n=>n==='room'?api(''):null};
  window.HUNT={ get code(){ return code; }, get links(){ return new Set([...[...links.values()].filter(l=>l.conn.open&&l.label).map(l=>l.label),...far.keys()]).size; }, get how(){ return {direct:[...links.values()].filter(l=>l.conn.open&&l.label).length,relayed:lost().length,relays:relay?relay.lines.map(l=>l.up):[]}; }, link:()=>location.origin+location.pathname+'#'+code,
    use(c){ c=clean(c); if (!c||c===code){ mark(); return; } code=c; mark(); [...links.keys()].forEach(k=>drop(k)); for (const r of rooms.values()) r.peers.clear(); tries.clear(); relayStart(); start(0); } };
  addEventListener('hashchange',()=>{ const c=clean(location.hash.slice(1)); if (c&&c!==code) HUNT.use(c); });
  addEventListener('pagehide',()=>{ try{ relay&&relay.send({bye:1}); }catch{} try{ peer.destroy(); }catch{} }); addEventListener('pageshow',e=>{ if (e.persisted){ start(0); relayStart(); } });
  mark(); start(0); relayStart();
})();
