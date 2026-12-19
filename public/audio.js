// Original synthesized arcade soundscape. No recordings or remote assets.
let ac,master,musicBus,effectsBus,engine,engineGain,musicTimer,musicStep=0,muted=false;
const volume={master:.7,music:.45,effects:.8},seen=new Set(),maxSeen=1200;
function ctx(){
 if(!ac){
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  ac=new Audio();master=ac.createGain();musicBus=ac.createGain();effectsBus=ac.createGain();
  musicBus.connect(master);effectsBus.connect(master);master.connect(ac.destination);
  engine=ac.createOscillator();engine.type='triangle';engine.frequency.value=42;
  engineGain=ac.createGain();engineGain.gain.value=0;engine.connect(engineGain);engineGain.connect(effectsBus);engine.start();
  applyVolumes();
 }
 if(ac.state==='suspended')ac.resume().catch(()=>{});
 return ac;
}
function applyVolumes(){
 if(!ac)return;
 for(const [node,v]of [[master,muted?0:volume.master*.55],[musicBus,volume.music],[effectsBus,volume.effects]])node.gain.setTargetAtTime(v,ac.currentTime,.02);
}
export function setVolume(channel,value){if(Object.hasOwn(volume,channel)&&Number.isFinite(value)){volume[channel]=Math.max(0,Math.min(1,value));applyVolumes()}}
function route(node,bus,pan){
 if(pan!==0&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=pan;node.connect(p);p.connect(bus)}else node.connect(bus);
}
function tone(freq,end,dur,vol=.1,type='triangle',delay=0,bus=effectsBus,pan=0){
 if(muted||!ac||ac.state!=='running'||vol<=0)return;
 const start=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,start);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),start+dur);
 g.gain.setValueAtTime(.001,start);g.gain.linearRampToValueAtTime(Math.max(.001,vol),start+.008);g.gain.exponentialRampToValueAtTime(.001,start+dur);
 o.connect(g);route(g,bus,pan);o.start(start);o.stop(start+dur+.02);
}
function noise(dur=.15,vol=.08,frequency=1000,pan=0){
 if(muted||!ac||ac.state!=='running'||vol<=0)return;
 const len=Math.ceil(ac.sampleRate*dur),b=ac.createBuffer(1,len,ac.sampleRate),data=b.getChannelData(0);
 for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len);
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=frequency;g.gain.value=vol;s.connect(f);f.connect(g);route(g,effectsBus,pan);s.start();
}
export function enableAudio(){
 try{if(!ctx())return;if(!musicTimer)musicTimer=setInterval(()=>{
  const bass=[98,98,116.54,98,87.3,87.3,130.81,116.54],f=bass[musicStep++%bass.length];
  tone(f,f*.99,.4,.045,'sine',0,musicBus);if(musicStep%2===0)tone(f*2,f*2,.2,.023,'triangle',.14,musicBus);
 },480)}catch{}
}
export function toggleMute(){enableAudio();muted=!muted;applyVolumes();return muted}
export function uiSound(){enableAudio();tone(420,620,.075,.07)}
export function roundSound(won){(won?[392,494,587,784]:[330,261,196]).forEach((f,i)=>tone(f,f,.22,.12,'triangle',i*.13))}
export function updateEngine(player,playing){
 if(!engineGain)return;const speed=playing&&player?.hp>0?Math.min(1,Math.hypot(player.vx||0,player.vy||0)/240):0;
 engineGain.gain.setTargetAtTime(speed*.055,ac.currentTime,.07);engine.frequency.setTargetAtTime(42+speed*44,ac.currentTime,.08);
}
export function resetAudio(){seen.clear();updateEngine(null,false)}
export function playEffects(effects,player){
 for(const e of effects||[]){
  if(seen.has(e.id))continue;seen.add(e.id);if(seen.size>maxSeen)seen.delete(seen.values().next().value);
  if(muted||!player)continue;
  const dx=e.x-player.x,d=Math.hypot(dx,e.y-player.y),v=Math.max(0,1-d/800)**1.5,pan=Math.max(-1,Math.min(1,dx/550));
  if(v<=0)continue;
  const t=(f,end,dur,vol,type='triangle')=>tone(f,end,dur,vol*v,type,0,effectsBus,pan);
  const n=(dur,vol,f)=>noise(dur,vol*v,f,pan);
  switch(e.kind){
   case 'shot':if(e.projectile==='piercing'||e.projectile==='energy'){t(680,150,.25,.16,'sawtooth');n(.1,.06,2200);break}t(e.projectile==='frost'?650:155,e.projectile==='frost'?300:45,.13,.14,'sawtooth');n(.07,.085,1300);break;
   case 'explosion':n(e.size>1?.70:.45,.25,550);t(95,30,.35,.18,'triangle');break;
   case 'impact':n(.08,.07,1600);break;
   case 'heal':t(490,860,.25,.12,'sine');break;
   case 'shock':t(88,44,.32,.17,'sawtooth');break;
   case 'immune':t(730,240,.16,.11,'triangle');break;
   case 'shield':t(250,530,.17,.1,'triangle');break;
   case 'dash':t(280,900,.16,.09,'sine');break;
   case 'boost':t(250,780,.24,.1,'triangle');break;
   case 'salvo':t(430,210,.16,.08,'square');break;
   case 'orbital':t(1100,70,.5,.2,'triangle');n(.35,.12,900);break;
   case 'stun':t(770,380,.17,.09,'square');break;
   case 'cloak':t(400,110,.27,.09,'sine');break;
   case 'mine':t(620,345,.12,.1,'sine');break;
  }
 }
}
