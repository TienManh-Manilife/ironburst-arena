import {WIDTH as W,HEIGHT as H,ARENAS,TANKS,structuresFor,JUNGLE_CAMPS,coreProtected,attackRange,TOWER_REVEAL_MARGIN,SHOT_RANGE_FLASH} from './config.js';
import {cameraFor,interpolateTank} from './camera.js';
const TEAM={blue:'#5ce0f4',red:'#ff777a'};
const rnd=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
const round=(c,x,y,w,h,r=5)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
const circle=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
const strokeCircle=(c,x,y,r,color,width=2)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()};
const line=(c,x,y,a,b,color,w=1)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()};
function poly(c,pts,fill,stroke){c.beginPath();for(const [i,p]of pts.entries())i?c.lineTo(...p):c.moveTo(...p);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke()}}
function grad(c,x,y,x2,y2,stops){const g=c.createLinearGradient(x,y,x2,y2);stops.forEach(([p,col])=>g.addColorStop(p,col));return g}
function station(c,x,y,r,col){
 c.save();c.translate(x,y);c.strokeStyle=col+'55';c.lineWidth=2;for(const a of [r,r+10]){c.beginPath();c.arc(0,0,a,0,Math.PI*2);c.stroke()}
 c.setLineDash([7,5]);strokeCircle(c,0,0,r+18,col+'55',2);c.setLineDash([]);for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.fillStyle=col+'60';round(c,r-5,-3,13,6,2)}
 c.restore();
}
function wall(c,w,index){
 const {x,y,w:ww,h}=w;
 c.fillStyle='#01090d90';round(c,x+9,y+13,ww+3,h+4,8);c.fillStyle='#111f2b';round(c,x,y,ww,h,7);
 c.fillStyle=grad(c,x,y,x,y+h,[[0,'#839197'],[.08,'#5c7177'],[.75,'#40545e'],[1,'#263943']]);round(c,x+3,y+3,ww-6,h-9,6);
 c.fillStyle='#182b36';round(c,x+8,y+11,ww-16,h-23,4);
 const cols=Math.max(1,Math.floor((ww-20)/45)),rows=Math.max(1,Math.floor((h-24)/32));
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const px=x+10+col*(ww-20)/cols,py=y+13+row*(h-24)/rows,a=(ww-20)/cols-3,b=(h-24)/rows-3;
  c.fillStyle=grad(c,px,py,px,py+b,[[0,'#4e626c'],[1,'#2e4653']]);round(c,px,py,a,b,3);
  line(c,px+3,py+2,px+a-3,py+2,'#879ba0',1);
  if((row+col+index)%3===0){c.fillStyle='#162a36';round(c,px+a*.25,py+b*.25,a*.5,b*.5,2);for(let j=0;j<3;j++)line(c,px+a*.29,py+b*(.33+j*.15),px+a*.71,py+b*(.33+j*.15),'#576d75',1)}
 }
 for(const [px,py]of [[x+7,y+7],[x+ww-7,y+7],[x+7,y+h-10],[x+ww-7,y+h-10]]){c.fillStyle='#b0c5cb';circle(c,px,py,2.7);c.fillStyle='#203340';circle(c,px,py,1)}
 c.save();c.beginPath();c.roundRect(x+12,y+h-10,Math.min(ww-24,56),6,1);c.clip();c.fillStyle='#ccaa62';c.fillRect(x+12,y+h-10,ww,6);for(let i=0;i<ww;i+=10){c.strokeStyle='#233242';c.lineWidth=4;c.beginPath();c.moveTo(x+i,y+h-12);c.lineTo(x+i+10,y+h);c.stroke()}c.restore();
}
function background(arena){
 const map=ARENAS[arena],w=map.width,h=map.height,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const c=canvas.getContext('2d'),siege=arena==='bastion';
 c.fillStyle=siege?'#263b35':'#283d40';c.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=48)for(let x=0;x<w;x+=48){
  const r=rnd(x,y);c.fillStyle=siege?(r>.75?'#354b3d':r<.2?'#23372e':'#2e4237'):(r>.75?'#30484a':r<.2?'#263b40':'#2a4144');c.fillRect(x,y,48,48);
  c.strokeStyle='#0c202526';c.lineWidth=1;c.strokeRect(x+.5,y+.5,48,48);
  for(let j=0;j<3;j++){c.fillStyle=rnd(x+j,y+j)>.5?'#91a6a518':'#071d2829';circle(c,x+5+rnd(j+x,y)*38,y+5+rnd(x,j+y)*38,1+rnd(x+j,y)*2)}
 }
 if(siege){
  // Original three-lane battlefield: stone roads, a diagonal river and jungle camps.
  c.lineJoin='round';c.lineCap='round';
  const road=(points,width,color)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()};
  road([[360,0],[900,450],[1600,1200],[2300,1950],[2840,2400]],230,'#24474b');
  road([[360,0],[900,450],[1600,1200],[2300,1950],[2840,2400]],178,'#365e60');
  for(const points of Object.values(map.lanes)){road(points,178,'#536458');road(points,158,'#687368');road(points,142,'#777b68');c.setLineDash([16,26]);road(points,2,'#c5c3a067');c.setLineDash([])}
  for(const [i,[x,y]]of JUNGLE_CAMPS.entries()){
   c.fillStyle='#1d3027';circle(c,x,y,54);strokeCircle(c,x,y,53,'#8b8c5288',3);
   for(let j=0;j<10;j++){const a=j*Math.PI/5;const px=x+Math.cos(a)*55,py=y+Math.sin(a)*55;c.fillStyle='#456146';circle(c,px,py,7+rnd(i,j)*7)}
  }
  // Repeated foliage only in the jungle, alongside existing barriers, not across roads.
  for(const [i,b]of map.walls.entries()){
   wall(c,b,i);
   for(let x=b.x+20;x<b.x+b.w-10;x+=44){for(let y=b.y+22;y<b.y+b.h-10;y+=45){
     const r=14+rnd(x,y)*8;c.fillStyle='#122d24aa';circle(c,x+5,y+7,r+4);c.fillStyle='#395b3b';circle(c,x,y,r);c.fillStyle='#52744c';circle(c,x-4,y-5,r*.7);c.fillStyle='#648755';circle(c,x-6,y-7,r*.35)
   }}
  }
 }else{
   c.fillStyle='#425552';c.fillRect(0,h*.31,w,h*.14);c.fillRect(0,h*.57,w,h*.14);c.fillRect(w*.445,0,w*.11,h);
   c.setLineDash([30,24]);for(const y of [h*.38,h*.64])line(c,30,y,w-30,y,'#c6c1a054',2);c.setLineDash([]);
   strokeCircle(c,w/2,h/2,230,'#85979755',3);strokeCircle(c,w/2,h/2,170,'#85979744',2);
   for(const [i,b]of map.walls.entries())wall(c,b,i)
 }
 c.fillStyle='#192d32';c.fillRect(0,0,w,18);c.fillRect(0,h-18,w,18);c.fillRect(0,0,18,h);c.fillRect(w-18,0,18,h);
 c.strokeStyle='#8ba2a269';c.lineWidth=2;c.strokeRect(19,19,w-38,h-38);
 for(const [team,[x,y]]of Object.entries(map.bases)){c.fillStyle=team==='blue'?'#406c7870':'#794b4b70';circle(c,x,y,siege?155:85);station(c,x,y,siege?105:50,TEAM[team])}
 return canvas;
}
export function drawTank(c,t,own=false,portrait=false){
 if(t.hp<=0)return;
 const r=t.radius||TANKS[t.type]?.radius||19,team=TEAM[t.team]||TEAM.blue,body=TANKS[t.type]?.color||'#9eb5b8';
 const base=t.type==='bulwark'?'#405d71':t.type==='scout'?'#205e58':t.type==='warden'?'#524770':t.type==='transformer'?'#204c6a':t.type==='sniper'?'#714b55':t.type==='summoner'?'#4e4d83':t.type==='trickster'?'#583d78':t.type==='sentinel'?'#315c66':t.type==='berserker'?'#75402e':t.type==='mortar'?'#705a35':'#765338';
 c.save();c.translate(t.x,t.y);
 if(!portrait){
  c.fillStyle='#0008';c.save();c.scale(1,.64);circle(c,3,9,r+8);c.restore();
  if(own){strokeCircle(c,0,0,r+11,'#dbff92',2.4);strokeCircle(c,0,0,r+15,'#dbff9233',1)}
  if(t.shield>0)strokeCircle(c,0,0,r+9,'#61ddffb8',3);
  if(t.recall>0){const progress=1-t.recall/(t.recallTotal||5);c.save();c.globalAlpha=.42+.22*Math.sin(performance.now()/110);const beam=grad(c,-r*1.8,-520,r*1.8,0,[[0,'#9beaff00'],[.5,'#b9f4ffbb'],[1,'#9beaff00']]);c.fillStyle=beam;c.beginPath();c.moveTo(-r*1.8,-520);c.lineTo(r*1.8,-520);c.lineTo(r*.7,0);c.lineTo(-r*.7,0);c.closePath();c.fill();c.globalAlpha=1;strokeCircle(c,0,0,r+17,'#b8f4ff',2+progress*2);c.restore()}
   if(t.guard>0)strokeCircle(c,0,0,r+13,'#72e7f5',3);
  if(t.stun>0){c.fillStyle='#ffd768';for(let i=0;i<3;i++)circle(c,(i-1)*9,-r-8,2.5)}
  if(t.armor>0)strokeCircle(c,0,0,r+7,'#e9b36d',3);
  if(t.cloak>0){
   if(t.type==='trickster'){c.save();c.globalAlpha=.72;c.shadowColor='#c18cf2';c.shadowBlur=24;strokeCircle(c,0,0,r+8,'#d9a6ff',3.5);c.shadowBlur=0;strokeCircle(c,0,0,r+15,'#b66dff88',2);c.restore()}
   else strokeCircle(c,0,0,r+3,'#d1e9f088',2);
  }
  if(t.boost>0||t.rage>0)strokeCircle(c,0,0,r+6,t.rage>0?'#ff986ca0':'#ffd377a0',3);
  if(t.slow>0||t.pulseSlow>0)strokeCircle(c,0,0,r+12,'#75bdff88',2);
 }
 c.rotate(t.body||0);
 const len=t.type==='scout'?r*1.22:r*1.04,w=t.type==='bulwark'?r*.7:r*.63;
 // Tracks with steel links and separate armored body.
 for(const sy of [-1,1]){
  const ty=sy<0?-r:r-w*.72;c.fillStyle='#131e28';round(c,-len-4,ty,2*len+8,w*.75,4);
  c.fillStyle=grad(c,-len,ty,-len,ty+w*.75,[[0,'#64747a'],[.3,'#263743'],[1,'#14232d']]);round(c,-len-2,ty+1,2*len+4,w*.63,3);
  for(let x=-len+1;x<len;x+=6)line(c,x,ty+1,x,ty+w*.56,'#839696',1.2);
 }
 c.fillStyle=base;round(c,-len,-w,2*len,2*w,5);
 poly(c,[[-len+3,-w+2],[len-6,-w+2],[len+3,-w*.47],[len+3,w*.47],[len-6,w-2],[-len+3,w-2]],grad(c,0,-w,0,w,[[0,'#d3e2dc'],[.12,body],[.82,base],[1,'#233339']]),'#132734');
 // Class-specific armor silhouette.
 if(t.type==='sniper'){line(c,-len*.45,-w*.65,len*.8,-w*.65,'#f2b4b4',3);line(c,-len*.45,w*.65,len*.8,w*.65,'#f2b4b4',3);poly(c,[[0,-w*.5],[r*.55,0],[0,w*.5],[-r*.3,0]],'#a85f6b','#f6d2d2')}
 if(t.type==='summoner'){for(const y of [-w-3,w-3]){c.fillStyle='#b8aaff';round(c,-len*.55,y,len*.9,6,3);circle(c,len*.25,y+3,3)}}
 if(t.type==='trickster'){poly(c,[[-len*.5,-w],[len*.75,-w*.55],[len*.5,0],[len*.75,w*.55],[-len*.5,w]],'#714a9b','#e4c4ff');strokeCircle(c,0,0,r*.78,'#d6aaff',2)}
 if(t.type==='transformer'){for(const y of [-w,w-6]){c.fillStyle='#84d8ef';round(c,-len+2,y,len*1.2,6,2)}poly(c,[[-r*.7,-w*.4],[0,-w*.8],[r*.7,0],[0,w*.8],[-r*.7,w*.4]],'#284660','#c3f2ff')}
 if(t.type==='bulwark'){for(const y of [-w,w-5]){c.fillStyle='#d9e5e4';round(c,-len+2,y,2*len-2,5,2)}}
 if(t.type==='scout'){poly(c,[[len+6,0],[len-8,-w],[len-9,w]],body,'#204947')}
 if(t.type==='warden'){c.fillStyle='#c2aaff';round(c,-len+3,-5,9,10,2);line(c,-len+4,0,-len+11,0,'#f3eaff',2)}
 if(t.type==='berserker'){poly(c,[[len*.25,-w*.8],[len+7,-w*.58],[len+4,-w*.18],[len*.25,-w*.25]],'#f19a62','#ffe0c4');poly(c,[[len*.25,w*.8],[len+7,w*.58],[len+4,w*.18],[len*.25,w*.25]],'#f19a62','#ffe0c4');strokeCircle(c,0,0,r*.72,'#f4a078',2)}
 if(t.type==='mortar'){poly(c,[[-len*.55,-w*.85],[len*.5,-w*.85],[len*.85,-w*.4],[len*.85,w*.4],[len*.5,w*.85],[-len*.55,w*.85]],'#8c7043','#e7c27c');strokeCircle(c,-len*.2,0,r*.46,'#e4c17b',3)}
 c.fillStyle=team;round(c,-len+3,-w+3,8,3,1);round(c,-len+3,w-6,8,3,1);
 c.restore();c.save();c.translate(t.x,t.y);c.rotate(t.angle||0);
 const barrel=t.type==='mortar'?9:t.type==='bulwark'?7:t.type==='scout'?4:t.type==='sniper'?3:5,reach=r+(t.type==='sniper'?31:t.type==='mortar'?10:18);
 c.fillStyle='#11232b';round(c,0,-barrel-1,reach,2*barrel+2,3);
 c.fillStyle=grad(c,0,-barrel,0,barrel,[[0,'#e0eae9'],[.35,body],[1,base]]);round(c,5,-barrel,reach-4,2*barrel,2);
 c.fillStyle='#172b39';round(c,reach-7,-barrel-2,9,2*barrel+4,2);line(c,reach-1,-barrel,reach-1,barrel,team,2);
 c.fillStyle='#142730';circle(c,0,0,r*.66);
 c.fillStyle=grad(c,-r*.5,-r*.5,r*.4,r*.65,[[0,'#f3fcf6'],[.26,body],[1,base]]);circle(c,0,0,r*.54);
 strokeCircle(c,0,0,r*.35,'#152b37',2);c.fillStyle=team;circle(c,0,0,3.2);
 c.restore();
 if(!portrait){
  c.fillStyle='#e0eef5';c.font='700 10px system-ui';c.textAlign='center';c.textBaseline='bottom';c.shadowColor='#000';c.shadowBlur=4;c.fillText('Lv '+(t.level||0),t.x,t.y-r-21);c.shadowBlur=0;
  c.fillStyle='#08131cda';round(c,t.x-25,t.y-r-18,50,6,3);c.fillStyle=team;round(c,t.x-23,t.y-r-16,46*Math.max(0,t.hp/t.maxHp),2,1);
  c.font='700 12px system-ui';c.textBaseline='alphabetic';c.fillStyle='#e0eef5';c.shadowColor='#000';c.shadowBlur=3;c.fillText(t.name,t.x,t.y+r+17);c.shadowBlur=0
 }
}
export function portrait(canvas,type){const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.save();c.translate(canvas.width/2,canvas.height/2);c.scale(1.18,1.18);drawTank(c,{x:0,y:0,type,team:'blue',body:-.65,angle:-.65,hp:1,maxHp:1,radius:TANKS[type].radius},false,true);c.restore()}
function structure(c,s,shielded){
 const r=s.radius,col=TEAM[s.team];if(!s.hp){c.fillStyle='#08131d88';circle(c,s.x,s.y,r+6);for(let i=0;i<6;i++){c.fillStyle='#4f4440';round(c,s.x-r+rnd(i,1)*r*2,s.y-r+rnd(i,2)*r*2,9,7,1)}return}
 c.save();c.translate(s.x,s.y);c.fillStyle='#06121ac0';circle(c,4,7,r+8);station(c,0,0,r+3,col);
 c.fillStyle='#384d5b';circle(c,0,0,r);strokeCircle(c,0,0,r,'#adbdc6',2);
 if(s.kind==='core'){c.fillStyle='#172a36';circle(c,0,0,r*.8);for(let i=0;i<6;i++){c.save();c.rotate(i*Math.PI/3);c.fillStyle=col;round(c,r*.4,-4,r*.4,8,2);c.restore()}c.shadowColor=col;c.shadowBlur=16;c.fillStyle=col;circle(c,0,0,r*.37);c.shadowBlur=0;if(shielded)strokeCircle(c,0,0,r+9,col+'b0',3)}
 else{c.fillStyle='#192b3a';round(c,-r*.45,-r*.45,r*.9,r*.9,3);c.fillStyle=col;circle(c,0,0,r*.27);for(let i=0;i<4;i++){c.save();c.rotate(i*Math.PI/2);line(c,6,0,r-3,0,'#a6bac3',5);c.restore()}if(shielded)strokeCircle(c,0,0,r+9,col+'b0',3)}
 c.fillStyle='#071521';round(c,-r, -r-14,2*r,5,2);c.fillStyle=col;round(c,-r,-r-14,2*r*s.hp/s.maxHp,5,2);
 c.restore();
}
function unit(c,m){
 if(m.hp<=0)return;
 const neutral=m.kind==='neutral',col=neutral?'#eac66e':TEAM[m.team],r=m.radius;
 c.save();c.translate(m.x,m.y);c.fillStyle='#07181699';circle(c,3,5,r+4);c.rotate(m.angle||0);
 if(neutral){poly(c,[[-r,0],[-r*.6,-r*.8],[r*.5,-r],[r,0],[r*.5,r],[-r*.6,r*.8]],'#7c613b','#d6b169');c.fillStyle='#f5d37a';circle(c,r*.35,0,5);c.fillStyle='#352e29';circle(c,-r*.3,0,r*.45)}
 else{c.fillStyle='#172830';round(c,-r,-r,r*2,r*2,3);c.fillStyle=m.type==='heavy'?'#65747b':'#849297';round(c,-r+2,-r+3,r*2-4,r*2-6,2);c.fillStyle=col;circle(c,0,0,r*.57);c.fillStyle='#cad8da';round(c,1,-3,r+5,6,2)}
 c.restore();c.fillStyle='#0c1720';round(c,m.x-r,m.y-r-9,r*2,4,2);c.fillStyle=col;round(c,m.x-r,m.y-r-9,r*2*m.hp/m.maxHp,4,2)
}
const cached=new Map();
function minimap(c,arena,state,camera,ownId,ownTeam,W,H){
 const map=ARENAS[arena],scale=Math.min(208/map.width,132/map.height),mw=map.width*scale,mh=map.height*scale,x=W-mw-18,y=H-mh-32;
 c.fillStyle='#08131de8';round(c,x-7,y-7,mw+14,mh+14,6);c.strokeStyle='#8da7a8';c.lineWidth=1;c.strokeRect(x-7,y-7,mw+14,mh+14);
 c.drawImage(cached.get(arena),x,y,mw,mh);
 const dot=(o,r,col)=>{c.fillStyle=col;circle(c,x+o.x*scale,y+o.y*scale,r)};
 for(const o of state.structures)if(o.hp>0)dot(o,o.kind==='core'?4:2.8,TEAM[o.team]);
 for(const o of state.neutrals||[])if(o.hp>0)dot(o,2,'#e5bd70');
 for(const o of state.minions||[])if(o.hp>0)dot(o,1.25,TEAM[o.team]);
 for(const o of state.tanks)if(o.hp>0&&(!o.cloak||o.team===ownTeam))dot(o,o.id===ownId?4:2.5,o.id===ownId?'#e7ff89':TEAM[o.team]);
 c.strokeStyle='#ffffffb0';c.lineWidth=1.4;c.strokeRect(x+camera.x*scale,y+camera.y*scale,camera.width*scale,camera.height*scale);
}
export function renderFrame(c,state,previous,alpha,ownId,arena='foundry',type='striker',showRanges=true,viewWidth=W,viewHeight=H){
 const map=ARENAS[arena];
 if(!cached.has(arena))cached.set(arena,background(arena));
 const player=state?.tanks.find(t=>t.id===ownId),oldPlayer=previous?.tanks.find(t=>t.id===ownId);
 const camera=cameraFor(arena,player&&interpolateTank(player,oldPlayer,alpha),!state,viewWidth,viewHeight);
 c.fillStyle='#0a151c';c.fillRect(0,0,viewWidth,viewHeight);c.save();
 c.translate(camera.offsetX,camera.offsetY);c.scale(camera.scale,camera.scale);c.translate(-camera.x,-camera.y);
 // Use a source crop in-game to avoid painting the full large world every frame.
 if(state)c.drawImage(cached.get(arena),camera.x,camera.y,camera.width,camera.height,camera.x,camera.y,camera.width,camera.height);
 else c.drawImage(cached.get(arena),0,0);
 if(state?.healingZones)for(const z of state.healingZones){c.save();c.fillStyle=(z.team==='blue'?'#5ce0f4':'#ff777a')+'18';c.strokeStyle=(z.team==='blue'?'#5ce0f4':'#ff777a')+'aa';c.lineWidth=5;c.beginPath();c.arc(z.x,z.y,z.radius,0,Math.PI*2);c.fill();c.setLineDash([12,8]);c.stroke();c.setLineDash([]);c.restore()}
 const inView=(o,pad=110)=>!state||o.x>=camera.x-pad&&o.x<=camera.x+camera.width+pad&&o.y>=camera.y-pad&&o.y<=camera.y+camera.height+pad;
 const structures=state?.structures||structuresFor(arena==='bastion'?'siege':'pvp');
 const drawStructures=()=>{for(const s of structures)if(inView(s))structure(c,s,(s.kind==='core'&&coreProtected(structures,s.team))||(s.tier==='inner'&&structures.some(o=>o.team===s.team&&o.lane===s.lane&&o.tier==='outer'&&o.hp>0)));};
 const previewTank=(team,offset,type)=>({x:map.bases[team][0]+offset,y:map.bases[team][1],team,type,name:TANKS[type].name,hp:100,maxHp:100,radius:TANKS[type].radius,angle:team==='blue'?-.35:2.9,body:team==='blue'?-.35:2.9});
 const tanks=state?.tanks||[previewTank('blue',180,type),previewTank('red',-180,'bulwark')];
 const oldTanks=new Map((previous?.tanks||[]).map(t=>[t.id,t]));
 const visualTanks=tanks.map(t=>interpolateTank(t,oldTanks.get(t.id),alpha));
 const own=visualTanks.find(t=>t.id===ownId);
 if(showRanges&&own?.hp>0&&state?.phase==='playing'){
   c.save();c.setLineDash([10,6]);
   for(const tower of structures){
     if(tower.kind!=='tower'||tower.hp<=0)continue;
     const r=attackRange(tower),d=Math.hypot(tower.x-own.x,tower.y-own.y);
     if(d>=r+TOWER_REVEAL_MARGIN||!inView(tower,r+4))continue;
     c.globalAlpha=.68*Math.min(1,(r+TOWER_REVEAL_MARGIN-d)/TOWER_REVEAL_MARGIN);
     strokeCircle(c,tower.x,tower.y,r,TEAM[tower.team],2);
   }
   if(own.rangeFlash>0){c.setLineDash([7,5]);c.globalAlpha=.9*Math.min(1,own.rangeFlash/(SHOT_RANGE_FLASH*.4));strokeCircle(c,own.x,own.y,attackRange(own),'#d9ff86',2.5)}
   c.restore();
 }
 drawStructures();
 for(const m of state?.mines||[])if(inView(m)){c.fillStyle=m.team==='blue'?'#4bcbd4':'#f88b74';circle(c,m.x,m.y,8);strokeCircle(c,m.x,m.y,12,m.arm>0?'#fff5':'#ffcc80',2)}
 for(const d of state?.drones||[])if(inView(d)){c.save();c.translate(d.x,d.y);c.rotate((state.tick||0)*.04);c.fillStyle=d.mode==='repair'?'#a7ffbb':'#a8a0ff';c.shadowColor=c.fillStyle;c.shadowBlur=10;poly(c,[[0,-9],[8,0],[0,9],[-8,0]],c.fillStyle,'#f0f6ff');line(c,-12,0,12,0,'#e6eaff',2);c.restore()}
 for(const d of state?.decoys||[])if(inView(d)){c.save();c.globalAlpha=.48;drawTank(c,{...d,type:'trickster',name:'DECOY',body:d.angle,angle:d.angle},false);c.restore()}
 for(const m of state?.minions||[])if(inView(m))unit(c,m);
 for(const n of state?.neutrals||[])if(inView(n))unit(c,n);
 for(const t of visualTanks.sort((a,b)=>a.y-b.y))if(inView(t)&&(!t.cloak||t.team===player?.team))drawTank(c,t,t.id===ownId);
 for(const s of state?.shells||[])if(inView(s,150)){const sx=s.x,sy=s.y-(s.height||0),col=s.kind==='heavy'?'#ffc36d':'#f2e18a';c.save();c.globalAlpha=.48; c.fillStyle=s.team===player?.team?'#72d8ff22':'#ff656533';c.beginPath();c.arc(s.targetX,s.targetY,s.radius||90,0,Math.PI*2);c.fill();c.globalAlpha=.9;c.setLineDash([10,7]);c.strokeStyle=s.team===player?.team?'#7cddff':'#ff7474';c.lineWidth=3;c.beginPath();c.arc(s.targetX,s.targetY,s.radius||90,0,Math.PI*2);c.stroke();c.setLineDash([]);c.shadowColor=col;c.shadowBlur=15;line(c,sx-(s.targetX-s.x)*.045,sy-(s.targetY-s.y)*.045,sx,sy,col,4);c.fillStyle='#fff4d6';circle(c,sx,sy,s.kind==='heavy'?6:4);c.restore()}
 for(const b of state?.bullets||[])if(inView(b)){const col=b.kind==='piercing'?'#64dcf6':b.kind==='energy'?'#d6fffb':b.kind==='missile'?'#ffb05b':b.kind==='frost'?'#97dbff':b.kind==='plasma'?'#ffdfa0':TEAM[b.team]||'#eac66e';const n=Math.hypot(b.vx,b.vy)||1;c.shadowColor=col;c.shadowBlur=12;line(c,b.x-b.vx/n*18,b.y-b.vy/n*18,b.x,b.y,col,b.kind==='piercing'?6:b.kind==='energy'?5:b.kind==='minion'?2:3);c.fillStyle='#f2fff6';circle(c,b.x,b.y,b.radius||3);c.shadowBlur=0}
 for(const e of state?.effects||[]){
  if(!inView(e,180))continue;
  const p=1-e.life/e.total,col=TEAM[e.team]||'#ffe19f';c.save();c.globalAlpha=Math.max(0,1-p);
  if(e.kind==='shot'){c.fillStyle='#fff6bf';circle(c,e.x,e.y,3+3*(1-p));c.shadowColor=col;c.shadowBlur=10;circle(c,e.x,e.y,3)}
  else if(e.kind==='orbital'){c.fillStyle='#68ddff44';circle(c,e.x,e.y,e.size);strokeCircle(c,e.x,e.y,e.size,'#9cf6ff',3);c.shadowColor='#65dcff';c.shadowBlur=18;line(c,e.x,e.y-180,e.x,e.y,'#8feaff',14*(1-p)+3);c.shadowBlur=0;circle(c,e.x,e.y,10+20*p)}
  else if(e.kind==='explosion'){const size=(e.size||1)*(12+p*46);c.fillStyle='#ffb466';circle(c,e.x,e.y,size*.45);strokeCircle(c,e.x,e.y,size,'#ffd298',4);for(let i=0;i<12;i++){const a=i*Math.PI/6;line(c,e.x+Math.cos(a)*size*.38,e.y+Math.sin(a)*size*.38,e.x+Math.cos(a)*size,e.y+Math.sin(a)*size,'#ffda85',2)}}
  else if(e.kind==='shock'||e.kind==='heal'){strokeCircle(c,e.x,e.y,5+p*(e.size||80),e.kind==='heal'?'#b9ff9a':'#ffbc7b',4);strokeCircle(c,e.x,e.y,4+p*(e.size||80)*.7,col,2)}
  else if(e.kind==='immune'){c.font='bold 15px system-ui';c.textAlign='center';c.fillStyle='#d8faff';c.fillText('MIỄN NHIỄM',e.x,e.y-45-p*20);strokeCircle(c,e.x,e.y,45+p*12,'#8bdefb',3)}
  else if(e.kind==='phase'||e.kind==='blink'||e.kind==='scope'||e.kind==='decoy'||e.kind==='overload'||e.kind==='stealth'||e.kind==='guardian'){const color=e.kind==='phase'?'#d6b2ff':e.kind==='scope'?'#ffb5b5':e.kind==='overload'?'#a9a0ff':e.kind==='stealth'?'#c18cf2':e.kind==='guardian'?'#72e7f5':'#c9b0ff';strokeCircle(c,e.x,e.y,12+p*42,color,3);if(e.kind==='scope'||e.kind==='overload'||e.kind==='stealth'||e.kind==='guardian'){c.shadowColor=color;c.shadowBlur=14;circle(c,e.x,e.y,5+p*5,color);c.shadowBlur=0}}
  else if(e.kind==='hit'){c.fillStyle='#fff0de';c.font='bold 15px system-ui';c.textAlign='center';if(e.damage>0)c.fillText('-'+Number(e.damage.toFixed(1)),e.x,e.y-22-p*18)}
  else strokeCircle(c,e.x,e.y,5+p*27,e.kind==='shield'?'#8bdefb':col,3);
  c.restore();
 }
 c.restore();if(state)minimap(c,arena,state,camera,ownId,player?.team,viewWidth,viewHeight);return camera;
}
