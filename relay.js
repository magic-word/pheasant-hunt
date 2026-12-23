// Backup path for phones that can't link directly: small encrypted messages passed through public relay servers over
// ordinary secure web traffic. The key comes from the hunt code, so the relay sees only scrambled data and stores nothing.
(()=>{
  const te=new TextEncoder(), td=new TextDecoder();
  const len=n=>{ const o=[]; do{ let b=n%128; n=Math.floor(n/128); if (n) b|=128; o.push(b); }while(n); return o; };
  const str=s=>{ const b=te.encode(s); return [b.length>>8,b.length&255,...b]; };
  const packet=(h,...parts)=>{ const n=parts.reduce((a,p)=>a+p.length,0), l=len(n), o=new Uint8Array(1+l.length+n); o[0]=h; o.set(l,1); let i=1+l.length; for (const p of parts){ o.set(p,i); i+=p.length; } return o; };
  async function keys(code){ const base=await crypto.subtle.importKey('raw',te.encode(code),'PBKDF2',false,['deriveBits']), b=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:te.encode('pheasant-hunt relay'),iterations:200000},base,384));
    return {key:await crypto.subtle.importKey('raw',b.slice(0,32),'AES-GCM',false,['encrypt','decrypt']),topic:'phhunt/'+[...b.slice(32)].map(v=>v.toString(16).padStart(2,'0')).join('')}; }
  window.HUNT_RELAYS=window.HUNT_RELAYS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];

  // on(from, message, relayIndex)
  window.makeRelay=(code,label,on,changed=()=>{},list=window.HUNT_RELAYS)=>{
    let dead=false, K=null; const lines=list.map((url,i)=>({url,i,up:false,ws:null,wait:2000,acc:new Uint8Array(0)}));
    function open(L){ if (dead) return; let ws; try{ ws=L.ws=new WebSocket(L.url,'mqtt'); }catch{ return; } ws.binaryType='arraybuffer'; L.acc=new Uint8Array(0);
      const slow=setTimeout(()=>{ if (!L.up) ws.close(); },9000);
      ws.onopen=()=>ws.send(packet(0x10,str('MQTT'),[4,2,0,40],str('ph'+label+Math.random().toString(36).slice(2,8))));
      ws.onmessage=e=>{ if (L.ws===ws) feed(L,new Uint8Array(e.data)); };
      ws.onclose=()=>{ clearTimeout(slow); if (L.ws!==ws) return; clearInterval(L.ping); if (L.up){ L.up=false; changed(); } if (!dead) setTimeout(()=>open(L),L.wait=Math.min(30000,L.wait*1.7)); }; ws.onerror=()=>{}; }
    function feed(L,d){ const a=new Uint8Array(L.acc.length+d.length); a.set(L.acc); a.set(d,L.acc.length); let p=0;
      while (a.length-p>=2){ let n=0,m=1,q=p+1,b; do{ if (q>=a.length){ L.acc=a.slice(p); return; } b=a[q++]; n+=(b&127)*m; m*=128; }while(b&128); if (n>200000){ L.ws.close(); return; } if (a.length-q<n) break; handle(L,a[p],a.slice(q,q+n)); p=q+n; } L.acc=a.slice(p); }
    function handle(L,h,b){ const t=h>>4; if (t===2){ if (b[1]!==0){ L.ws.close(); return; } L.ws.send(packet(0x82,[0,1],str(K.topic+'/+'),[0])); L.ping=setInterval(()=>L.ws.readyState===1&&L.ws.send(new Uint8Array([0xc0,0])),25000); }
      else if (t===9){ L.up=true; L.wait=2000; changed(); } else if (t===3){ const n=b[0]<<8|b[1], from=td.decode(b.slice(2,2+n)).split('/').pop(); if (from!==label&&/^[A-Z0-9]{4,20}$/.test(from)) read(L,from,b.slice(2+n+(h&6?2:0))); } }
    async function read(L,from,d){ if (d.length<29) return; try{ const p=await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12),additionalData:te.encode(from)},K.key,d.slice(12)); if (!dead) on(from,JSON.parse(td.decode(p)),L.i); }catch{} }
    keys(code).then(k=>{ K=k; lines.forEach(open); }).catch(()=>{});
    return { lines, up:()=>lines.some(l=>l.up),
      // which: relay index, or -1 for all that are up
      async send(m,which=-1){ if (!K||dead) return; const iv=crypto.getRandomValues(new Uint8Array(12)), c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:te.encode(label)},K.key,te.encode(JSON.stringify(m)))), pk=packet(0x30,str(K.topic+'/'+label),iv,c); for (const l of lines) if (l.up&&(which<0||l.i===which)&&l.ws.readyState===1&&l.ws.bufferedAmount<60000) l.ws.send(pk); },
      close(){ dead=true; lines.forEach(l=>{ clearInterval(l.ping); try{ l.ws&&l.ws.close(); }catch{} }); } };
  };
})();
