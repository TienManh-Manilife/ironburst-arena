const $=id=>document.getElementById(id);
const canvas=$('arena'),ctx=canvas.getContext('2d');
const W=1200,H=760, walls=[
{x:130,y:120,w:112,h:76},{x:958,y:120,w:112,h:76},{x:130,y:564,w:112,h:76},{x:958,y:564,w:112,h:76},{x:320,y:260,w:82,h:240},{x:798,y:260,w:82,h:240},{x:510,y:70,w:180,h:70},{x:510,y:620,w:180,h:70},{x:550,y:335,w:100,h:90}];
let lastRoster="";
let mode='solo',tankClass='striker',session=null,stream=null,state=null,previous=null,lastSnapshot=0,pending=false,joining=false,pointer={x:900,y:380,fire:false},keys=new Set();
const notice=s=>$('notice').textContent=s;
const setOnline=(on,label)=>{$('signal').className='dot '+(on?'online':'offline');$('serverStatus').textContent=label};
fetch('/health').then(r=>{if(!r.ok)throw Error();setOnline(true,'Server online')}).catch(()=>setOnline(false,'Server offline'));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('selected',x===b))}));
document.querySelectorAll('[data-class]').forEach(b=>b.addEventListener('click',()=>{tankClass=b.dataset.class;document.querySelectorAll('[data-class]').forEach(x=>x.classList.toggle('selected',x===b))}));
const api=async(path,data,token)=>{const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});const out=await r.json();if(!r.ok)throw Error(out.error||'Server error');return out};
async function enter(code){
 if(joining)return;joining=true;$('deploy').disabled=$('join').disabled=true;notice('');
 try { if(session)await leave();session=await api('/api/join',{name:$('name').value,type:tankClass,mode,...(code?{code}:{})});
   state=previous=null;lastRoster='';pointer.fire=false;keys.clear();stream=new EventSource('/api/events?token='+encodeURIComponent(session.token));
   stream.onmessage=e=>{previous=state;state=JSON.parse(e.data);lastSnapshot=performance.now();setOnline(true,'Live connection');};
   stream.onerror=()=>{setOnline(false,'Reconnecting…');notice('Connection interrupted. Retrying…')};
   stream.onopen=()=>notice('');
   $('preview').hidden=true;$('hud').hidden=false;$('roomTag').textContent='ROOM '+session.code+' / '+session.mode.toUpperCase();$('copy').hidden=$('leave').hidden=$('roster').hidden=false;
   canvas.focus();setOnline(true,'Connecting…');
 }catch(e){notice(e.message);setOnline(false,'Check connection')}
 finally{joining=false;$('deploy').disabled=$('join').disabled=false;}
}
async function leave(){const old=session;session=null;stream?.close();stream=null;state=previous=null;keys.clear();pointer.fire=false;if(old)try{await api('/api/leave',{},old.token)}catch{}$('preview').hidden=false;$('hud').hidden=$('death').hidden=$('copy').hidden=$('leave').hidden=$('roster').hidden=$('matchOverlay').hidden=true;$('roomTag').textContent='LOCAL PREVIEW';setOnline(true,'Server online')}
$('deploy').onclick=()=>enter();$('join').onclick=()=>{const code=$('code').value.trim().toUpperCase();if(/^[0-9A-F]{6}$/.test(code))enter(code);else notice('Enter a valid 6-character room code.')};
$('leave').onclick=leave;
$('rematch').onclick=async()=>{if(!session)return;$('rematch').disabled=true;try{await api('/api/rematch',{},session.token);notice('');keys.clear();pointer.fire=false}catch(e){notice(e.message)}finally{$('rematch').disabled=false}};$('copy').onclick=async()=>{if(!session)return;try{await navigator.clipboard.writeText(session.code);notice('Room code copied.')}catch{notice('Room code: '+session.code)}};
window.addEventListener('keydown',e=>{if(e.target.matches('input,textarea')||!session)return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space'].includes(e.code)){e.preventDefault();keys.add(e.code)}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();pointer.fire=false});
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();pointer.x=(e.clientX-r.left)*W/r.width;pointer.y=(e.clientY-r.top)*H/r.height});
canvas.addEventListener('pointerdown',e=>{if(e.button===0)pointer.fire=true});window.addEventListener('pointerup',()=>pointer.fire=false);canvas.addEventListener('pointercancel',()=>pointer.fire=false);
const me=()=>state?.tanks.find(t=>t.id===session?.id);
const pressed=(...names)=>names.some(k=>keys.has(k));
setInterval(async()=>{if(!session||pending)return;const token=session.token,t=me();if(!t)return;pending=true;try{await api('/api/input',{x:Number(pressed('KeyD','ArrowRight'))-Number(pressed('KeyA','ArrowLeft')),y:Number(pressed('KeyS','ArrowDown'))-Number(pressed('KeyW','ArrowUp')),angle:Math.atan2(pointer.y-t.y,pointer.x-t.x),fire:pointer.fire||pressed('Space'),dash:pressed('ShiftLeft','ShiftRight')},token)}catch(e){if(session?.token===token)notice(e.message)}finally{pending=false}},50);
window.addEventListener('pagehide',()=>{if(session)fetch('/api/leave',{method:'POST',headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},body:'{}',keepalive:true}).catch(()=>{})});
function rect(x,y,w,h,r=6){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function line(x,y,a,b,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()}
function terrain(ws){
 ctx.fillStyle='#233e40';ctx.fillRect(0,0,W,H);
 for(let y=0;y<H;y+=40)for(let x=0;x<W;x+=40){let n=((x*17+y*13)>>>0)%7;ctx.fillStyle=n===0?'#253f42':n===3?'#203b3e':'#223c3f';ctx.fillRect(x,y,40,40);ctx.strokeStyle='#31494b';ctx.lineWidth=.6;ctx.strokeRect(x,y,40,40);}
 ctx.fillStyle='#304a4a';ctx.fillRect(0,245,W,270);ctx.fillRect(430,0,340,H);
 ctx.fillStyle='#293f41';ctx.fillRect(490,245,220,270);
 ctx.strokeStyle='#69807b';ctx.lineWidth=2;ctx.setLineDash([14,13]);ctx.strokeRect(34,34,W-68,H-68);ctx.setLineDash([]);
 ctx.strokeStyle='#526e69';ctx.lineWidth=2;ctx.beginPath();ctx.arc(600,380,138,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(600,380,110,0,Math.PI*2);ctx.stroke();
 for(const x of [75,1125]){ctx.strokeStyle=x<600?'#54d9f665':'#fa737f65';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,380,40,0,Math.PI*2);ctx.stroke()}
 for(const w of ws){
   ctx.fillStyle='#10252988';rect(w.x+7,w.y+10,w.w,w.h,6);
   ctx.fillStyle='#192b33';rect(w.x,w.y,w.w,w.h,6);
   ctx.fillStyle='#4a5f65';rect(w.x+4,w.y+4,w.w-8,w.h-10,5);
   ctx.fillStyle='#64767a';rect(w.x+7,w.y+7,w.w-14,9,2);
   ctx.strokeStyle='#30484d';ctx.lineWidth=2;for(let i=25;i<w.h-10;i+=26)line(w.x+8,w.y+i,w.x+w.w-8,w.y+i,'#344b50',2);
   for(const [x,y]of [[w.x+10,w.y+10],[w.x+w.w-10,w.y+10],[w.x+10,w.y+w.h-10],[w.x+w.w-10,w.y+w.h-10]]){ctx.fillStyle='#a5b3ac';ctx.beginPath();ctx.arc(x,y,2.2,0,Math.PI*2);ctx.fill()}
   ctx.fillStyle='#d6aa6888';for(let i=8;i<Math.min(w.w-9,43);i+=10){ctx.save();ctx.translate(w.x+i,w.y+w.h-7);ctx.rotate(-.6);ctx.fillRect(0,-3,5,8);ctx.restore()}
 }
}
function tank(t,own=false){
 if(t.hp<=0)return;
 const r=t.radius||18,c=t.team==='red'?'#e56a76':t.type==='bulwark'?'#d4ae70':t.type==='scout'?'#62d8a9':'#54c6dc',dark=t.team==='red'?'#782c3c':'#285f71';
 ctx.save();ctx.translate(t.x,t.y);
 if(own){ctx.strokeStyle='#d1ff75';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r+10,0,Math.PI*2);ctx.stroke()}
 ctx.rotate(t.body||0);ctx.fillStyle='#0e222855';rect(-r-1,-r+4,2*r+8,2*r+5,8);
 ctx.fillStyle='#172327';for(const y of [-r,r*.43]){rect(-r-4,y,r*2+8,r*.57,4);for(let x=-r;x<r+1;x+=7)line(x,y+2,x,y+r*.57-2,'#6b7778',2)}
 ctx.fillStyle=dark;rect(-r,-r*.6,2*r,r*1.2,5);ctx.fillStyle=c;rect(-r+3,-r*.48,2*r-6,r*.96,4);ctx.fillStyle='#ffffff33';rect(-r+6,-r*.36,2*r-12,4,2);
 ctx.restore();ctx.save();ctx.translate(t.x,t.y);ctx.rotate(t.angle||0);
 ctx.fillStyle='#172a33';rect(0,-5,r+16,10,3);ctx.fillStyle=c;rect(4,-3,r+10,6,2);ctx.fillStyle='#a9bcc1';rect(r+11,-5,6,10,2);
 ctx.fillStyle='#263b46';ctx.beginPath();ctx.arc(0,0,r*.65,0,Math.PI*2);ctx.fill();ctx.fillStyle=c;ctx.beginPath();ctx.arc(-1,-1,r*.47,0,Math.PI*2);ctx.fill();ctx.fillStyle='#eefafa55';ctx.beginPath();ctx.arc(-2,-3,r*.22,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.fillStyle='#101a23cc';rect(t.x-24,t.y-r-13,48,5,2);ctx.fillStyle=t.team==='red'?'#fa737f':'#c9ff6c';rect(t.x-24,t.y-r-13,48*t.hp/t.maxHp,5,2);
 ctx.fillStyle='#edf5f5';ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText(t.name,t.x,t.y+r+18);
}
const previewTanks=[{x:145,y:380,body:0,angle:-.4,name:'STRIKER',team:'blue',type:'striker',hp:100,maxHp:100,radius:22},{x:1055,y:380,body:Math.PI,angle:Math.PI+.4,name:'DRONE',team:'red',type:'scout',hp:100,maxHp:100,radius:22},{x:265,y:510,angle:-.6,body:-.6,team:'blue',type:'bulwark',name:'BULWARK',hp:100,maxHp:100,radius:24},{x:935,y:250,angle:2.6,body:2.6,team:'red',type:'scout',name:'DRONE',hp:100,maxHp:100,radius:19}];
function matchHud(t){
 const phase=state.phase,r=state.rules,time=Math.max(0,Math.ceil(state.remaining));
 $('matchTime').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');
 $('objective').textContent=r.blue===r.red?'FIRST TO '+r.blue:'TARGET '+r.blue+' / '+r.red;
 const overlay=$('matchOverlay');overlay.hidden=phase==='playing';
 const host=state.ownerId===session?.id;
 if(phase==='waiting'){
   $('matchKicker').textContent='ROOM '+state.code;
   $('matchTitle').textContent='Waiting for opponent';
   $('matchDetail').textContent='Share your room code to invite a friend.';
   $('rematch').hidden=true;
 }else if(phase==='finished'){
   $('matchKicker').textContent='ROUND '+state.round+' COMPLETE';
   $('matchTitle').textContent=state.winner==='draw'?'Draw':state.winner===t.team?'Victory':'Defeat';
   $('matchDetail').textContent='BLUE '+state.score.blue+'  —  '+state.score.red+' RED'+(host?'':' · Waiting for host');
   $('rematch').hidden=!host;
 }
 $('death').hidden=t.hp>0||phase!=='playing';
}
function frame(now){
 terrain(state?.world.walls||walls);
 const a=Math.min(1,(now-lastSnapshot)/66.7);
 for(const t of state?.tanks||previewTanks){const old=previous?.tanks.find(o=>o.id===t.id);const render=old&&Math.hypot(t.x-old.x,t.y-old.y)<100?{...t,x:old.x+(t.x-old.x)*a,y:old.y+(t.y-old.y)*a}:t;tank(render,t.id===session?.id)}
 for(const b of state?.bullets||[]){ctx.shadowColor=b.team==='red'?'#ff6d6d':'#baffdf';ctx.shadowBlur=10;ctx.fillStyle=ctx.shadowColor;ctx.beginPath();ctx.arc(b.x,b.y,4,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0}
 for(const e of state?.effects||[]){const life=e.kind==='explosion'?.55:e.kind==='dash'?.25:.18;const p=1-e.life/life;ctx.globalAlpha=1-p;ctx.strokeStyle=e.kind==='dash'?'#55daf0':'#ffc372';ctx.lineWidth=3;ctx.beginPath();ctx.arc(e.x,e.y,4+p*(e.kind==='explosion'?50:20),0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}
 const t=me();if(state&&t){$('blueScore').textContent=state.score.blue;$('redScore').textContent=state.score.red;$('hpText').textContent=t.hp+' / '+t.maxHp+' HP';$('hpFill').style.width=(t.hp/t.maxHp*100)+'%';$('dashText').textContent=t.dashCd>0?'DASH '+t.dashCd.toFixed(1)+'s':'DASH READY';matchHud(t);$('countdown').textContent=Math.ceil(t.respawn)+'s';const roster=state.tanks.map(x=>[x.id,x.name,x.team,x.bot,x.kills,x.deaths]);const signature=JSON.stringify(roster);if(signature!==lastRoster){lastRoster=signature;$('rosterList').replaceChildren(...roster.map(([id,name,team,bot,kills,deaths])=>{const el=document.createElement('span');el.className='player '+team;el.textContent=(bot?'BOT · ':'')+name+(id===session.id?' (You)':'')+'  '+kills+'/'+deaths;return el}))}}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
