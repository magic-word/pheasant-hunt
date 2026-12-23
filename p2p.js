// Website version only. Phones connect straight to each other (WebRTC, through PeerJS), so nobody needs an account.
// Everyone whose link ends in the same hunt code meets in the same place. This offers the same "room" calls that
// net.js and voice.js use, so the rest of the game is identical.
(()=>{
  const LET='ABCDEFGHJKMNPQRSTUVWXYZ23456789', SLOTS=6, clean=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
  const make=()=>[...crypto.getRandomValues(new Uint8Array(6))].map(v=>LET[v%LET.length]).join('');
  const keep=c=>{ try{ localStorage.setItem('pheasant.code',c); }catch{} }, old=()=>{ try{ return localStorage.getItem('pheasant.code'); }catch{ return ''; } };
  let code=clean(location.hash.slice(1))||clean(old())||make(), peer=null, slot=0, gen=0, up=false, timer=0;
  const label=make()+make(), links=new Map(), rooms=new Map(), conSubs=[]; // links: peer id -> {conn,label,at}
  const idFor=n=>`pheasant-hunt-${code.toLowerCase()}-${n}`, setUp=v=>{ if (v!==up){ up=v; conSubs.forEach(f=>f(v)); } };
  const mark=()=>{ keep(code); history.replaceState(null,'','#'+code); };

  function send(link,msg){ try{ if (link.conn.open&&!(link.conn.dataChannel&&link.conn.dataChannel.bufferedAmount>150000)) link.conn.send(msg); }catch{} }
  const all=msg=>links.forEach(l=>send(l,msg));
  const getRoom=n=>{ let r=rooms.get(n); if (!r) rooms.set(n,r={n,mine:{},peers:new Map(),subs:[],on:[]}); return r; };
  const entry=(l,p)=>({peer:l,by:null,isMe:l===label,sameTab:l===label,kind:'viewer',guest:false,presence:p,updatedAt:Date.now()});
  const tell=r=>{ const peers=[...r.peers.values()]; r.subs.forEach(f=>f({peers,joined:[],left:[],updated:[]})); };
  function got(link,m){ link.at=Date.now(); if (!m||typeof m!=='object'||typeof m.r!=='string'||m.r.length>40||!link.label) return; const r=getRoom(m.r);
    if (m.p&&typeof m.p==='object'){ r.peers.set(link.label,entry(link.label,m.p)); tell(r); }
    else if (m.t==='echo'&&!m.back) send(link,{...m,back:1}); // bounce a microphone test straight back
    else if (typeof m.t==='string') r.on.forEach(([t,f])=>t===m.t&&f({...entry(link.label,{}),sameTab:!!m.back,isMe:!!m.back,topic:t,data:m.d})); }
  function drop(id,conn){ const l=links.get(id); if (!l||conn&&l.conn!==conn) return; links.delete(id); try{ l.conn.close(); }catch{} for (const r of rooms.values()) if (l.label&&r.peers.delete(l.label)) tell(r); }
  function wire(conn){ const id=conn.peer, was=links.get(id); if (was) drop(id); const link={conn,at:Date.now(),label:''}; links.set(id,link);
    conn.on('open',()=>{ link.at=Date.now(); send(link,{hi:label}); for (const r of rooms.values()) if (Object.keys(r.mine).length) send(link,{r:r.n,p:r.mine}); });
    conn.on('data',m=>{ if (m&&typeof m.hi==='string'){ link.label=m.hi.slice(0,20); link.at=Date.now(); } else got(link,m); }); conn.on('close',()=>drop(id,conn)); conn.on('error',()=>drop(id,conn)); }
  function start(n=0){ const g=++gen; if (peer) try{ peer.destroy(); }catch{} setUp(false); if (n>=SLOTS){ setTimeout(()=>g===gen&&start(0),5000); return; }
    slot=n; const p=peer=new Peer(idFor(n),window.PEER_OPTS||{}), mine=()=>g===gen;
    p.on('open',()=>{ if (mine()){ setUp(true); tick(); } }); p.on('connection',c=>{ if (mine()&&c.peer.startsWith(idFor(''))) wire(c); else c.close(); });
    p.on('disconnected',()=>{ if (mine()&&!p.destroyed) setTimeout(()=>{ if (mine()&&p.disconnected&&!p.destroyed) try{ p.reconnect(); }catch{} },1500); });
    p.on('error',e=>{ if (!mine()) return; if (e.type==='unavailable-id'){ if (!up) start(n+1); return; } if (e.type==='peer-unavailable'){ const id=(e.message.match(/pheasant-hunt-[a-z0-9]+-\d/)||[])[0]; if (id) drop(id); return; } if (p.destroyed) setTimeout(()=>mine()&&start(0),3000); }); }
  // the later arrival calls the earlier ones, and calls again if a link goes quiet
  function tick(){ if (!peer||peer.destroyed) return; const now=Date.now(); for (const [id,l] of [...links]) if (now-l.at>12000) drop(id); if (peer.open&&!document.hidden) for (let n=0;n<slot;n++) if (!links.has(idFor(n))) wire(peer.connect(idFor(n),{reliable:false,serialization:'json'})); }
  timer=setInterval(tick,2500);

  const api=n=>({ name:n, peers:()=>[...getRoom(n).peers.values()],
    presence:async patch=>{ const r=getRoom(n), m={...r.mine,...patch}; for (const k in m) if (m[k]===null) delete m[k]; r.mine=m; r.peers.set(label,entry(label,m)); all({r:n,p:m}); },
    emit:async(t,d)=>{ if (t==='echo'){ const l=[...links.values()].find(l=>l.conn.open&&l.label); if (!l) throw {code:'upstream_error'}; send(l,{r:n,t,d}); } else all({r:n,t,d}); },
    on:(t,f)=>{ const r=getRoom(n), e=[t,f]; r.on.push(e); return ()=>{ r.on=r.on.filter(x=>x!==e); }; },
    onPeers:f=>{ const r=getRoom(n); r.subs.push(f); queueMicrotask(()=>tell(r)); return ()=>{ r.subs=r.subs.filter(x=>x!==f); }; },
    connected:()=>up, onConnection:f=>{ conSubs.push(f); queueMicrotask(()=>f(up)); return ()=>{}; }, join:async m=>api(m), leave:async()=>{} });
  window.claude={use:async n=>n==='room'?api(''):null};
  window.HUNT={ get code(){ return code; }, get links(){ return [...links.values()].filter(l=>l.label).length; }, link:()=>location.origin+location.pathname+'#'+code,
    use(c){ c=clean(c); if (!c||c===code){ mark(); return; } code=c; mark(); [...links.keys()].forEach(k=>drop(k)); for (const r of rooms.values()) r.peers.clear(); start(0); } };
  addEventListener('hashchange',()=>{ const c=clean(location.hash.slice(1)); if (c&&c!==code) HUNT.use(c); });
  addEventListener('pagehide',()=>{ try{ peer.destroy(); }catch{} }); addEventListener('pageshow',e=>{ if (e.persisted) start(0); });
  mark(); start(0);
})();
