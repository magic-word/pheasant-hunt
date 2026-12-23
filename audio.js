// Every sound is made on the spot; nothing is downloaded.
let ac, out, nb, voices=[];
export const snd={on:true,voice:true,talk:false};
export const ctx=()=>ac;
export const duck=v=>{ if (snd.g&&snd.on) snd.g.gain.setTargetAtTime(v?.35:.9,ac.currentTime,.08); }; // quiet the field while a partner talks
export function wake(){
  if (!ac) try{ ac=new (window.AudioContext||window.webkitAudioContext)(); out=ac.createDynamicsCompressor(); const g=ac.createGain(); g.gain.value=.9; out.connect(g); g.connect(ac.destination); snd.g=g;
    nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate); const d=nb.getChannelData(0); for (let i=0;i<d.length;i++) d[i]=Math.random()*2-1; wind(); }catch{ ac=null; }
  ac&&ac.state!=='running'&&ac.resume().catch(()=>{});
}
export function setSound(v){ snd.on=v; if (snd.g){ snd.g.gain.cancelScheduledValues(0); snd.g.gain.setValueAtTime(v?.9:0,ac.currentTime); } if (!v) hush(); }
const env=(g,t,a,p,d)=>{ g.gain.setValueAtTime(.0001,t); g.gain.linearRampToValueAtTime(p,t+a); g.gain.exponentialRampToValueAtTime(.0001,t+a+d); };
function hiss(t,type,f,q,a,p,d,pan=0,f2){ const s=ac.createBufferSource(); s.buffer=nb; s.loop=true; const b=ac.createBiquadFilter(); b.type=type; b.frequency.setValueAtTime(f,t); if (f2) b.frequency.exponentialRampToValueAtTime(f2,t+a+d); b.Q.value=q; const g=ac.createGain(); env(g,t,a,p,d); const n=ac.createStereoPanner?ac.createStereoPanner():ac.createGain(); if (n.pan) n.pan.value=Math.max(-1,Math.min(1,pan)); s.connect(b);b.connect(g);g.connect(n);n.connect(out); s.start(t,Math.random()); s.stop(t+a+d+.05); return g; }
function tone(t,type,f,f2,a,p,d,lp){ const o=ac.createOscillator(); o.type=type; o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(f2,t+a+d); const g=ac.createGain(); env(g,t,a,p,d); if (lp){ const b=ac.createBiquadFilter(); b.type='bandpass'; b.frequency.value=lp; b.Q.value=2; o.connect(b); b.connect(g);} else o.connect(g); g.connect(out); o.start(t); o.stop(t+a+d+.05); }
const ok=()=>ac&&snd.on&&ac.state==='running';
function wind(){ const s=ac.createBufferSource(); s.buffer=nb; s.loop=true; const b=ac.createBiquadFilter(); b.type='lowpass'; b.frequency.value=420; const g=ac.createGain(); g.gain.value=.035; const l=ac.createOscillator(), lg=ac.createGain(); l.frequency.value=.13; lg.gain.value=.018; l.connect(lg); lg.connect(g.gain); s.connect(b); b.connect(g); g.connect(out); s.start(); l.start(); }
export function shot(vol=1,pan=0){ if (!ok()) return; const t=ac.currentTime; hiss(t,'lowpass',7000,.4,.001,1.1*vol,.16,pan,500); hiss(t,'lowpass',900,.6,.002,.9*vol,.5,pan,110); tone(t,'sine',130,38,.002,1*vol,.22); hiss(t+.09,'bandpass',700,.7,.03,.16*vol,1.5,-pan,220); hiss(t+.32,'lowpass',520,.5,.05,.09*vol,1.9,pan*.5,140); }
export function reload(){ if (!ok()) return; const t=ac.currentTime; for (const [d,f] of [[0,2600],[.32,1700],[.52,1900],[.85,3000]]) hiss(t+d,'bandpass',f,5,.001,.35,.05); }
export function click(){ if (ok()) hiss(ac.currentTime,'bandpass',3200,6,.001,.3,.03); }
export function wings(pan=0,vol=1){ if (!ok()) return; const t=ac.currentTime; for (let i=0;i<26;i++) hiss(t+i*.048,'bandpass',620+Math.random()*260,1.1,.006,.42*vol*Math.pow(1-i/28,1.3),.035,pan); }
export function cackle(pan=0,vol=1){ if (!ok()) return; const t=ac.currentTime+.12; for (let i=0;i<7;i++){ const k=t+i*.135+(i?.12:0), f=i?760:900; tone(k,'sawtooth',f*1.12,f*.72,.008,.34*vol*(1-i*.1),i?.06:.17,1500); tone(k,'square',f*.56,f*.4,.008,.1*vol*(1-i*.1),i?.05:.14,1100); hiss(k,'bandpass',2100,3,.005,.1*vol,.06,pan); } }
export function whistle(){ if (!ok()) return; const t=ac.currentTime; tone(t,'sine',2300,2900,.02,.09,.14); tone(t+.22,'sine',2300,3100,.02,.1,.26); }
export function thud(vol=1){ if (ok()) hiss(ac.currentTime,'lowpass',380,.6,.004,.5*vol,.14); }
export function step(){ if (ok()) hiss(ac.currentTime,'highpass',2400+Math.random()*1200,.5,.03,.028,.13,Math.random()*.4-.2); }
export function bell(pan,vol){ if (!ok()) return; const t=ac.currentTime; tone(t,'sine',2100,2080,.002,.035*vol,.12); tone(t,'triangle',3370,3350,.002,.016*vol,.08); }
export function bark(){ if (!ok()) return; const t=ac.currentTime; for (const d of [0,.24]){ tone(t+d,'sawtooth',420,170,.01,.4,.11,650); hiss(t+d,'bandpass',900,1.4,.008,.22,.09); } }
export function good(){ if (!ok()) return; const t=ac.currentTime; tone(t,'triangle',523,523,.01,.09,.18); tone(t+.1,'triangle',784,784,.01,.09,.3); }

// The guide talks with the phone's own voice.
const sy=window.speechSynthesis;
export const hush=()=>{ try{ sy&&sy.cancel(); }catch{} };
export function say(text,urgent,pitch=.82){ if (!sy||!snd.voice||!snd.on||snd.talk) return; try{
  if (urgent) sy.cancel(); else if (sy.speaking&&sy.pending) return;
  voices=voices.length?voices:sy.getVoices().filter(v=>/^en/i.test(v.lang)); const v=['Aaron','Evan','Tom','Google US English','Alex','Daniel','Fred'].map(n=>voices.find(v=>v.name.includes(n))).find(Boolean)||voices.find(v=>/US/.test(v.lang));
  const u=new SpeechSynthesisUtterance(text); if (v) u.voice=v; u.lang='en-US'; u.rate=urgent?1.18:1.02; u.pitch=pitch; sy.speak(u); }catch{} }
