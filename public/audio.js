// Original synthesized arcade soundscape. No recorded game music or external assets.
let ac,master,musicTimer,musicStep=0,muted=false;
const seen=new Set(),maxSeen=1200;
function ctx(){if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.32;master.connect(ac.destination)}if(ac.state==='suspended')ac.resume().catch(()=>{});return ac}
function tone(freq,end,dur,vol=.1,type='triangle',delay=0){
 if(muted||!ac||ac.state!=='running')return;const start=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,start);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),start+dur);
 g.gain.setValueAtTime(.001,start);g.gain.linearRampToValueAtTime(vol,start+.008);g.gain.exponentialRampToValueAtTime(.001,start+dur);
 o.connect(g);g.connect(master);o.start(start);o.stop(start+dur+.02);
}
function noise(dur=.15,vol=.08,frequency=1000){
 if(muted||!ac||ac.state!=='running')return;
 const len=Math.ceil(ac.sampleRate*dur),b=ac.createBuffer(1,len,ac.sampleRate),data=b.getChannelData(0);
 for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len);
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=frequency;g.gain.value=vol;s.connect(f);f.connect(g);g.connect(master);s.start();
}
export function enableAudio(){try{ctx();if(!musicTimer)musicTimer=setInterval(()=>{const bass=[98,98,116.54,98,87.3,87.3,130.81,116.54];const f=bass[musicStep++%bass.length];tone(f,f*.99,.4,.035,'sine');if(musicStep%2===0)tone(f*2,f*2,.2,.015,'triangle',.14)},480)}catch{}}
export function toggleMute(){enableAudio();muted=!muted;if(master)master.gain.value=muted?0:.32;return muted}
export function uiSound(){enableAudio();tone(420,620,.075,.07)}
export function roundSound(won){if(won){[392,494,587,784].forEach((f,i)=>tone(f,f,.17,.12,'triangle',i*.11))}else{[330,261,196].forEach((f,i)=>tone(f,f,.2,.09,'sine',i*.13))}}
export function playEffects(effects,player){
 for(const e of effects||[]){if(seen.has(e.id))continue;seen.add(e.id);if(seen.size>maxSeen)seen.delete(seen.values().next().value);
  if(muted||!player||Math.hypot(e.x-player.x,e.y-player.y)>500)continue;
  switch(e.kind){
   case 'shot':tone(e.projectile==='frost'?650:155,e.projectile==='frost'?300:45,.11,.075,'sawtooth');noise(.06,.045,1300);break;
   case 'explosion':noise(.45,.19,550);tone(95,30,.35,.13,'triangle');break;
   case 'impact':noise(.08,.035,1600);break;
   case 'heal':tone(490,860,.25,.1,'sine');break;
   case 'shock':tone(88,44,.32,.14,'sawtooth');break;
   case 'shield':tone(250,530,.17,.075,'triangle');break;
   case 'dash':tone(280,900,.16,.07,'sine');break;
   case 'boost':tone(250,780,.24,.1,'triangle');break;
  }
 }
}
