import {WIDTH as W,HEIGHT as H,ARENAS,TANKS,structuresFor} from './config.js';
const TEAM={blue:'#5ce0f4',red:'#ff777a'};
const mix=(a,b,t)=>a+(b-a)*t;
const lerpAngle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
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
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d'),siege=arena==='bastion';
 c.fillStyle=siege?'#303d3d':'#283d40';c.fillRect(0,0,W,H);
 for(let y=0;y<H;y+=40)for(let x=0;x<W;x+=40){
  const r=rnd(x,y);c.fillStyle=siege?(r>.75?'#354444':r<.2?'#2b393b':'#303e40'):(r>.75?'#30484a':r<.2?'#263b40':'#2a4144');c.fillRect(x,y,40,40);
  c.strokeStyle='#0c202544';c.lineWidth=1;c.strokeRect(x+.5,y+.5,40,40);
  for(let j=0;j<3;j++){c.fillStyle=rnd(x+j,y+j)>.5?'#91a6a518':'#071d2829';circle(c,x+5+rnd(j+x,y)*30,y+5+rnd(x,j+y)*30,1+rnd(x+j,y)*2)}
 }
 // Distinct lanes are visual only; collision uses the shared map rectangles.
 c.fillStyle=siege?'#555853':'#3c5050';c.fillRect(0,221,W,96);c.fillRect(0,443,W,96);c.fillRect(530,0,140,H);
 for(const y of [221,317,443,539]){line(c,18,y,W-18,y,'#b6b49b46',2)}
 c.setLineDash([22,18]);for(const y of [269,491])line(c,30,y,W-30,y,'#c6c1a054',2);c.setLineDash([]);
 c.fillStyle='#192d32';c.fillRect(0,0,W,18);c.fillRect(0,H-18,W,18);c.fillRect(0,0,18,H);c.fillRect(W-18,0,18,H);
 c.strokeStyle='#8ba2a269';c.lineWidth=1.5;c.strokeRect(19,19,W-38,H-38);
 for(let x=30;x<W-30;x+=60){line(c,x,8,x+20,8,'#a2bac166',2);line(c,x,H-8,x+20,H-8,'#a2bac166',2)}
 station(c,75,380,38,TEAM.blue);station(c,1125,380,38,TEAM.red);
 if(siege){station(c,112,380,55,TEAM.blue);station(c,1088,380,55,TEAM.red)}
 else{strokeCircle(c,600,380,132,'#85979755',2);strokeCircle(c,600,380,104,'#85979744',2);c.setLineDash([9,10]);strokeCircle(c,600,380,145,'#a7b4a433',2);c.setLineDash([])}
 for(const [i,w]of ARENAS[arena].walls.entries())wall(c,w,i);
 const vignette=c.createRadialGradient(W/2,H/2,250,W/2,H/2,740);vignette.addColorStop(0,'#05121b00');vignette.addColorStop(1,'#06101c65');c.fillStyle=vignette;c.fillRect(0,0,W,H);
 return canvas;
}
export function drawTank(c,t,own=false,portrait=false){
 if(t.hp<=0)return;
 const r=t.radius||TANKS[t.type]?.radius||19,team=TEAM[t.team]||TEAM.blue,body=TANKS[t.type]?.color||'#9eb5b8';
 const base=t.type==='bulwark'?'#405d71':t.type==='scout'?'#205e58':t.type==='warden'?'#524770':'#765338';
 c.save();c.translate(t.x,t.y);
 if(!portrait){
  c.fillStyle='#0008';c.save();c.scale(1,.64);circle(c,3,9,r+8);c.restore();
  if(own){strokeCircle(c,0,0,r+11,'#dbff92',2.4);strokeCircle(c,0,0,r+15,'#dbff9233',1)}
  if(t.shield>0)strokeCircle(c,0,0,r+9,'#61ddffb8',3);
  if(t.boost>0)strokeCircle(c,0,0,r+6,'#ffd377a0',3);
  if(t.slow>0)strokeCircle(c,0,0,r+12,'#75bdff88',2);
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
 if(t.type==='bulwark'){for(const y of [-w,w-5]){c.fillStyle='#d9e5e4';round(c,-len+2,y,2*len-2,5,2)}}
 if(t.type==='scout'){poly(c,[[len+6,0],[len-8,-w],[len-9,w]],body,'#204947')}
 if(t.type==='warden'){c.fillStyle='#c2aaff';round(c,-len+3,-5,9,10,2);line(c,-len+4,0,-len+11,0,'#f3eaff',2)}
 c.fillStyle=team;round(c,-len+3,-w+3,8,3,1);round(c,-len+3,w-6,8,3,1);
 c.restore();c.save();c.translate(t.x,t.y);c.rotate(t.angle||0);
 const barrel=t.type==='bulwark'?7:t.type==='scout'?4:5,reach=r+18;
 c.fillStyle='#11232b';round(c,0,-barrel-1,reach,2*barrel+2,3);
 c.fillStyle=grad(c,0,-barrel,0,barrel,[[0,'#e0eae9'],[.35,body],[1,base]]);round(c,5,-barrel,reach-4,2*barrel,2);
 c.fillStyle='#172b39';round(c,reach-7,-barrel-2,9,2*barrel+4,2);line(c,reach-1,-barrel,reach-1,barrel,team,2);
 c.fillStyle='#142730';circle(c,0,0,r*.66);
 c.fillStyle=grad(c,-r*.5,-r*.5,r*.4,r*.65,[[0,'#f3fcf6'],[.26,body],[1,base]]);circle(c,0,0,r*.54);
 strokeCircle(c,0,0,r*.35,'#152b37',2);c.fillStyle=team;circle(c,0,0,3.2);
 c.restore();
 if(!portrait){c.fillStyle='#08131cda';round(c,t.x-25,t.y-r-17,50,7,3);c.fillStyle=team;round(c,t.x-23,t.y-r-15,46*t.hp/t.maxHp,3,1);c.font='700 12px system-ui';c.textAlign='center';c.fillStyle='#e0eef5';c.shadowColor='#000';c.shadowBlur=3;c.fillText(t.name,t.x,t.y+r+17);c.shadowBlur=0}
}
export function portrait(canvas,type){const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.save();c.translate(canvas.width/2,canvas.height/2);c.scale(1.18,1.18);drawTank(c,{x:0,y:0,type,team:'blue',body:-.65,angle:-.65,hp:1,maxHp:1,radius:TANKS[type].radius},false,true);c.restore()}
function structure(c,s,shielded){
 const r=s.radius,col=TEAM[s.team];if(!s.hp){c.fillStyle='#08131d88';circle(c,s.x,s.y,r+6);for(let i=0;i<6;i++){c.fillStyle='#4f4440';round(c,s.x-r+rnd(i,1)*r*2,s.y-r+rnd(i,2)*r*2,9,7,1)}return}
 c.save();c.translate(s.x,s.y);c.fillStyle='#06121ac0';circle(c,4,7,r+8);station(c,0,0,r+3,col);
 c.fillStyle='#384d5b';circle(c,0,0,r);strokeCircle(c,0,0,r,'#adbdc6',2);
 if(s.kind==='core'){c.fillStyle='#172a36';circle(c,0,0,r*.8);for(let i=0;i<6;i++){c.save();c.rotate(i*Math.PI/3);c.fillStyle=col;round(c,r*.4,-4,r*.4,8,2);c.restore()}c.shadowColor=col;c.shadowBlur=16;c.fillStyle=col;circle(c,0,0,r*.37);c.shadowBlur=0;if(shielded)strokeCircle(c,0,0,r+9,col+'b0',3)}
 else{c.fillStyle='#192b3a';round(c,-r*.45,-r*.45,r*.9,r*.9,3);c.fillStyle=col;circle(c,0,0,r*.27);for(let i=0;i<4;i++){c.save();c.rotate(i*Math.PI/2);line(c,6,0,r-3,0,'#a6bac3',5);c.restore()}}
 c.fillStyle='#071521';round(c,-r, -r-14,2*r,5,2);c.fillStyle=col;round(c,-r,-r-14,2*r*s.hp/s.maxHp,5,2);
 c.restore();
}
const cached=new Map();
export function renderFrame(c,state,previous,alpha,ownId,arena='foundry',type='striker'){
 if(!cached.has(arena))cached.set(arena,background(arena));c.drawImage(cached.get(arena),0,0);
 const structures=state?.structures||structuresFor(arena==='bastion'?'siege':'pvp');for(const s of structures)structure(c,s,s.kind==='core'&&structures.some(o=>o.team===s.team&&o.kind==='tower'&&o.hp>0));
 const tanks=state?.tanks||[{x:190,y:380,team:'blue',type,name:TANKS[type].name,hp:100,maxHp:100,radius:TANKS[type].radius,angle:-.35,body:-.35},{x:1010,y:380,team:'red',type:'bulwark',name:'Bulwark',hp:100,maxHp:100,radius:23,angle:2.9,body:2.9},{x:265,y:500,team:'blue',type:'warden',name:'Warden',hp:100,maxHp:100,radius:19,angle:-.5,body:-.5},{x:935,y:250,team:'red',type:'scout',name:'Scout',hp:100,maxHp:100,radius:16,angle:2.5,body:2.5}];
 for(const m of state?.mines||[]){c.fillStyle=m.team==='blue'?'#4bcbd4':'#f88b74';circle(c,m.x,m.y,8);strokeCircle(c,m.x,m.y,12,m.arm>0?'#fff5':'#ffcc80',2)}
 for(const t of [...tanks].sort((a,b)=>a.y-b.y)){const old=previous?.tanks.find(p=>p.id===t.id),can=old&&old.hp>0&&t.hp>0&&Math.hypot(t.x-old.x,t.y-old.y)<100;drawTank(c,can?{...t,x:mix(old.x,t.x,alpha),y:mix(old.y,t.y,alpha),angle:lerpAngle(old.angle,t.angle,alpha),body:lerpAngle(old.body,t.body,alpha)}:t,t.id===ownId)}
 for(const b of state?.bullets||[]){const col=b.kind==='frost'?'#97dbff':b.kind==='plasma'?'#ffdfa0':TEAM[b.team];const n=Math.hypot(b.vx,b.vy)||1;c.shadowColor=col;c.shadowBlur=14;line(c,b.x-b.vx/n*18,b.y-b.vy/n*18,b.x,b.y,col,3);c.fillStyle='#f2fff6';circle(c,b.x,b.y,b.radius||3);c.shadowBlur=0}
 for(const e of state?.effects||[]){
  const p=1-e.life/e.total,col=TEAM[e.team]||'#ffe19f';c.save();c.globalAlpha=Math.max(0,1-p);
  if(e.kind==='shot'){c.fillStyle='#fff6bf';circle(c,e.x,e.y,3+3*(1-p));c.shadowColor=col;c.shadowBlur=10;circle(c,e.x,e.y,3)}
  else if(e.kind==='explosion'){const size=(e.size||1)*(12+p*46);c.fillStyle='#ffb466';circle(c,e.x,e.y,size*.45);strokeCircle(c,e.x,e.y,size,'#ffd298',4);for(let i=0;i<12;i++){const a=i*Math.PI/6;line(c,e.x+Math.cos(a)*size*.38,e.y+Math.sin(a)*size*.38,e.x+Math.cos(a)*size,e.y+Math.sin(a)*size,'#ffda85',2)}}
  else if(e.kind==='shock'||e.kind==='heal'){strokeCircle(c,e.x,e.y,5+p*(e.size||80),e.kind==='heal'?'#b9ff9a':'#ffbc7b',4);strokeCircle(c,e.x,e.y,4+p*(e.size||80)*.7,col,2)}
  else if(e.kind==='hit'){c.fillStyle='#fff0de';c.font='bold 15px system-ui';c.textAlign='center';if(e.damage>0)c.fillText('-'+Math.round(e.damage),e.x,e.y-22-p*18)}
  else strokeCircle(c,e.x,e.y,5+p*27,e.kind==='shield'?'#8bdefb':col,3);
  c.restore();
 }
}
