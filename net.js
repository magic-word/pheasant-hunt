// Playing together. Everyone who has the page open shares one "room". Each phone keeps its own
// hunter's state in the room; the lead phone also keeps the hunt (birds, dogs, guide). If the lead
// drops out, the next phone picks the hunt up from its last copy.
const FRESH=4000, less=(a,b)=>a.j-b.j||(a.peer<b.peer?-1:1);
// Two routes carry the same state. The room is fast and also carries voice. If a phone is not let into
// the room (some invited guests), the page's shared storage carries the state instead, a few times a second.
const uid=()=>Math.random().toString(36).slice(2,12), code=e=>String(e&&(e.code||e.name)||'error').slice(0,30);
export class Net{
  constructor(){ this.room=null; this.db=null; this.me=uid(); this.playing=false; this.j=0; this.seat=0; this.e=0; this.hosting=true; this.sent=0; this.n=0; this.solo=false; this.lob=0; this.go=0; this.born=Date.now(); this.up=false; this.roomErr=''; this.dbErr=''; this.denied=false; this.docs=new Map(); this.ids=new Map(); this.gap=250; this.dbAt=0; }
  async connect(){ const c=window.claude; if (!c||!c.use){ this.roomErr=this.dbErr='none'; return; }
    c.use('room').then(r=>{ if (!r){ this.roomErr='null'; return; } const bad=e=>{ this.roomErr=code(e); this.up=false; this.room=null; }; this.room=r; r.onPeers(()=>{},bad); if (r.onConnection) r.onConnection(v=>{ this.up=v; },bad); else this.up=true; }).catch(e=>{ this.roomErr=code(e); });
    c.use('db').then(d=>{ if (!d){ this.dbErr='null'; return; } this.db=d; d.collection('live').onSnapshot(q=>this.heard(q),e=>{ this.dbErr=code(e); this.db=null; }); }).catch(e=>{ this.dbErr=code(e); }); }
  heard(q){ const now=Date.now(), seen=new Set(); for (const d of q.docs){ const v=d.data(); if (!v||d.id===this.me) continue; seen.add(d.id); const o=this.docs.get(d.id); if (o&&o.presence===v) continue; if (o||Math.abs(now-(+v.at||0))<40000) this.docs.set(d.id,{peer:d.id,presence:v,updatedAt:now,via:'db'}); else if (now-(+v.at||0)>36e5) this.db&&this.db.doc('live/'+d.id).delete().catch(()=>{}); } for (const k of this.docs.keys()) if (!seen.has(k)) this.docs.delete(k); this.dbUp=true; }
  // what to tell the player about the connection
  get state(){ if (this.up||this.dbUp&&!this.denied) return 'on'; if (this.dbUp&&this.denied&&this.roomErr) return 'denied'; if (this.roomErr&&(this.dbErr||this.denied)||Date.now()-this.born>20000) return 'alone'; return 'looking'; }
  idOf(label){ return this.ids.get(label); }
  read(p){ const q=p.presence||{}, a=Array.isArray(q.p)&&q.p.length===6&&q.p.every(v=>typeof v==='number'&&isFinite(v))?q.p:null; if (q.v!==1||!a) return null;
    const id=typeof q.id==='string'&&/^[a-z0-9]{6,12}$/.test(q.id)?q.id:p.peer; if (!p.via) this.ids.set(p.peer,id); return {peer:id,via:p.via||'room',name:String(q.name||'Hunter').slice(0,12),play:!!q.play,lob:+q.lob||0,go:+q.go||0,j:+q.j||0,seat:[0,1,2].includes(q.seat)?q.seat:0,p:a,s:+q.s||0,k:Array.isArray(q.k)?q.k.slice(0,8):[],w:q.w,again:+q.again||0,c:Array.isArray(q.c)&&Number.isInteger(q.c[0])?[q.c[0],String(q.c[1]||'').slice(0,60)]:null,at:p.updatedAt}; }
  others(){ const now=Date.now(), m=new Map(); let ps=[]; if (this.room) try{ ps=this.room.peers().filter(p=>!p.sameTab&&p.kind==='viewer'); }catch{}
    for (const p of [...this.docs.values(),...ps]){ const r=this.read(p); if (!r||r.peer===this.me||now-r.at>9000) continue; const o=m.get(r.peer); if (!o||r.via==='room'&&now-r.at<3000||r.at>o.at+3000) m.set(r.peer,r); } return [...m.values()]; }
  party(){ return this.solo?[]:this.others().filter(p=>p.play).sort(less).slice(0,this.playing?2:3); }
  // the lobby: everyone waiting, first come first, three at most. I am the entry marked me.
  waiting(){ return this.others().filter(p=>p.lob&&!p.play).concat(this.lob?[{peer:this.me,lob:this.lob,go:this.go,me:true}]:[]).sort((a,b)=>a.lob-b.lob||(a.peer<b.peer?-1:1)); }
  joinLobby(){ this.playing=false; this.solo=false; this.go=0; this.lob=0; this.lob=Math.max(Date.now(),...this.waiting().map(p=>p.lob+1)); }
  mates(){ return this.playing?this.party():this.lob?this.waiting().slice(0,3).filter(p=>!p.me):[]; }
  enter(want=0,solo=false){ this.lob=this.go=0; const o=this.others().filter(p=>p.play).sort(less); this.solo=solo||o.length>=3; this.playing=true; this.j=Math.max(Date.now(),...o.map(p=>p.j+1)); const used=o.map(p=>p.seat); this.seat=used.includes(want)?[0,1,2].find(s=>!used.includes(s))||0:want; }
  // decides who leads; returns the hunt to show, or null when this phone leads
  lead(have){ const now=Date.now(), o=this.party(), me={peer:this.me,j:this.j};
    const clash=o.find(p=>p.seat===this.seat&&less(p,me)<0); if (clash) this.seat=[0,1,2].find(s=>!o.some(p=>p.seat===s))??this.seat;
    const live=o.filter(p=>p.w&&now-p.at<FRESH).sort((a,b)=>(+b.w.e||0)-(+a.w.e||0)||less(a,b)), top=live[0];
    if (this.hosting){ if (top&&((+top.w.e||0)>this.e||(+top.w.e||0)===this.e&&less(top,me)<0)){ this.hosting=false; this.e=+top.w.e||0; return top; } return null; }
    if (top){ this.e=Math.max(this.e,+top.w.e||0); return top; }
    const next=o.filter(p=>now-p.at<FRESH).concat(me).sort(less)[0]; if (next===me||!have){ this.hosting=true; this.e++; return null; } return {wait:true}; }
  send(s){ const now=performance.now(); if (now-this.sent>=90){ this.sent=now; const x={v:1,id:this.me,n:++this.n%1e6,play:this.playing&&!this.solo,lob:this.lob,go:this.go,j:this.j,seat:this.seat,...s}; this.last=x; if (this.room) this.room.presence(x).then(()=>{ this.sendErr=''; },e=>{ this.sendErr=code(e); }); }
    if (!this.db||this.denied||this.busy) return; const active=(this.playing||this.lob)&&!this.solo; if (!active){ if (this.wrote){ this.wrote=false; this.db.doc('live/'+this.me).delete().catch(()=>{}); } return; }
    const need=!this.up||this.mates().some(p=>p.via==='db'), wait=need?this.gap:2500; if (now-this.dbAt<wait) return; this.dbAt=now; this.busy=true;
    this.db.doc('live/'+this.me).set({...this.last,at:Date.now(),diag:{up:this.up,room:this.roomErr,send:this.sendErr||'',here:this.others().length}}).then(()=>{ this.wrote=true; this.gap=Math.max(250,this.gap*.9); },e=>{ if (code(e)==='invalid_argument') this.denied=true; else this.gap=Math.min(2000,this.gap*2); this.dbErr=code(e); }).finally(()=>{ this.busy=false; }); }
}
