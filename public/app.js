import {WIDTH as W,HEIGHT as H,MODES,TANKS,DIFFICULTIES,ARENAS,arenaFor,tankRange} from './config.js';
import {apiUrl} from './deployment.js';
import {renderFrame,portrait} from './render.js';
import {cameraFor,screenToWorld,interpolateTank} from './camera.js';
import {enableAudio,toggleMute,uiSound,playEffects,roundSound,setVolume,updateEngine,resetAudio} from './audio.js';
const $=id=>document.getElementById(id),canvas=$('arena'),ctx=canvas.getContext('2d');
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node};
let mode='solo',tankClass='striker',difficulty='normal',minorSkill='heal',session=null,stream=null,state=null,previous=null,lastSnapshot=0,pending=false,joining=false,activeTab='mode',rooms=[],page=0,lastRoster='',lastRound='',queued={q:false,e:false,r:false,recall:false,minor:false};
const pointer={x:900,y:380,fire:false},keys=new Set();
let viewWidth=W,viewHeight=H,pixelRatio=1,menuOpen=true,showRanges=true;
let camera=cameraFor(arenaFor(mode),null,true);
const icons={solo:'◎',pve:'◆',pvp:'✦',siege:'⬢'};
const playerNames=['SteelFox','NeonViper','IronNova','ShadowByte','RogueComet','FrostRider','PixelWolf','StormPilot','EchoBlade','TurboHawk','CrimsonBolt','LunarTank','NovaRanger','PhantomGear','BlitzCore'];
const randomPlayerName=()=>playerNames[Math.floor(Math.random()*playerNames.length)]+'-'+String(Math.floor(10+Math.random()*90));
const nameInput=$('name');
try{const saved=localStorage.getItem('ironburst.minorSkill');if(['heal','speed','dash','shield'].includes(saved))minorSkill=saved}catch{}
try{nameInput.value=localStorage.getItem('ironburst.playerName')||randomPlayerName();localStorage.setItem('ironburst.playerName',nameInput.value)}catch{nameInput.value=randomPlayerName()}
nameInput.addEventListener('input',()=>{try{localStorage.setItem('ironburst.playerName',nameInput.value)}catch{}});

const notice=text=>{if(session){$('liveNotice').textContent=text;$('menuNotice').textContent=text}else $('notice').textContent=text};
const setOnline=(on,label)=>{$('signal').className=on?'online':'offline';$('serverStatus').lastChild.textContent=' '+label};
function resize(){
 const v=$('viewport');if(!v.clientWidth||!v.clientHeight)return;
 const scale=H/v.clientHeight;viewWidth=v.clientWidth*scale;viewHeight=H;
 pixelRatio=Math.min(2,window.devicePixelRatio||1)*v.clientHeight/H;
 canvas.width=Math.round(viewWidth*pixelRatio);canvas.height=Math.round(viewHeight*pixelRatio);
 pointer.x=viewWidth/2;pointer.y=viewHeight/2;
}
new ResizeObserver(resize).observe($('viewport'));resize();
fetch(apiUrl('/health')).then(r=>{if(!r.ok)throw Error();setOnline(true,'LAN online')}).catch(()=>setOnline(false,'Offline'));
function showHome(){ $('homeScreen').hidden=false;$('setup').hidden=true;$('settings').hidden=true }
function showSetup(tab='mode'){ $('homeScreen').hidden=true;$('setup').hidden=false;$('settings').hidden=true;selectTab(tab) }
function showSettings(){ $('homeScreen').hidden=true;$('setup').hidden=true;$('settings').hidden=false }
function setMenu(open){menuOpen=open;clearInput();$('menuOverlay').hidden=!open;$('menu').setAttribute('aria-expanded',String(open));if(open){if(session)showSettings();else showHome();if(activeTab==='lan'&&!session)refreshRooms()}}
$('menu').onclick=()=>{uiSound();setMenu(!menuOpen)};
$('homePlay').onclick=()=>{uiSound();showSetup('mode')};
$('homeTank').onclick=()=>{uiSound();showSetup('tank')};
$('homeLan').onclick=()=>{uiSound();showSetup('lan')};
$('homeSettings').onclick=()=>{uiSound();showSettings()};
$('backHome').onclick=()=>{uiSound();showHome()};
$('closeMenu').onclick=()=>{uiSound();if(session)setMenu(false);else showHome()};
window.addEventListener('keydown',e=>{if(e.code==='Escape'){e.preventDefault();setMenu(!menuOpen)}});
try{showRanges=localStorage.getItem('ironburst.ranges')!=='false'}catch{}
$('showRanges').checked=showRanges;$('showRanges').onchange=e=>{showRanges=e.target.checked;try{localStorage.setItem('ironburst.ranges',String(showRanges))}catch{}};
for(const [id,channel] of [['masterVolume','master'],['musicVolume','music'],['effectsVolume','effects']]){
 const input=$(id);try{const saved=localStorage.getItem('ironburst.'+channel);if(saved!==null)input.value=saved}catch{}
 setVolume(channel,Number(input.value)/100);
 input.oninput=()=>{enableAudio();setVolume(channel,Number(input.value)/100);try{localStorage.setItem('ironburst.'+channel,input.value)}catch{}};
}
$('mute').onclick=()=>{const muted=toggleMute();$('mute').classList.toggle('off',muted);$('mute').textContent=muted?'♪×':'♫';$('mute').setAttribute('aria-pressed',String(muted))};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{notice('Trình duyệt không hỗ trợ toàn màn hình.')}};
function selectTab(tab){activeTab=tab;document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));for(const name of ['mode','tank','lan'])$('tab-'+name).hidden=name!==tab;if(tab==='lan')refreshRooms()}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{uiSound();selectTab(b.dataset.tab)});
function updateSelection(){
 $('botCount').min=['solo','pve'].includes(mode)?1:0;
 if(Number($('botCount').value)<Number($('botCount').min))$('botCount').value=$('botCount').min;
 $('botValue').textContent=$('botCount').value;
 $('selectedSummary').textContent=MODES[mode].name+' · '+TANKS[tankClass].name+' · '+$('minorSkill').selectedOptions[0].textContent+' · '+$('botCount').value+' bot · '+DIFFICULTIES[difficulty].name;
 $('arenaName').textContent=ARENAS[arenaFor(mode)].name;
}
for(const [id,m]of Object.entries(MODES)){
 const b=el('button','mode-card'+(id===mode?' active':''));b.dataset.mode=id;b.append(el('strong','',icons[id]),el('b','',m.name),el('small','',m.desc));
 b.onclick=()=>{uiSound();mode=id;$('botCount').value=m.defaultBots;document.querySelectorAll('[data-mode]').forEach(c=>c.classList.toggle('active',c===b));updateSelection()};
 $('modeGrid').append(b);
}
$('botCount').oninput=updateSelection;
document.querySelectorAll('[data-difficulty]').forEach(b=>b.onclick=()=>{uiSound();difficulty=b.dataset.difficulty;document.querySelectorAll('[data-difficulty]').forEach(c=>c.classList.toggle('active',c===b));updateSelection()});
function tankDetails(){
 const t=TANKS[tankClass],stats=el('div','tank-stat');stats.append(el('span','','HP '+t.hp),el('span','','SPD '+t.speed),el('span','','DMG '+t.damage),el('span','','RNG '+Math.round(tankRange(tankClass))));const container=$('tankDetail');container.replaceChildren(stats);
 for(const [i,s]of t.skills.entries()){const line=el('div','skill-line'),info=el('div');info.append(el('strong','',(['Q','E','RMB'][i])+'  '+s.name+' · '+s.cd+'s'),el('span','',s.desc));line.append(el('i','',s.icon),info);container.append(line)}
}
for(const [id,t]of Object.entries(TANKS)){
 const b=el('button','tank-card'+(id===tankClass?' active':'')),c=el('canvas');c.width=96;c.height=74;portrait(c,id);b.dataset.class=id;b.append(c,el('b','',t.name),el('small','',t.role));
 b.onclick=()=>{uiSound();tankClass=id;document.querySelectorAll('[data-class]').forEach(c=>c.classList.toggle('active',c===b));tankDetails();updateSelection()};$('tankGrid').append(b);
}
$('minorSkill').value=minorSkill;$('minorSkill').onchange=()=>{minorSkill=$('minorSkill').value;try{localStorage.setItem('ironburst.minorSkill',minorSkill)}catch{}updateSelection()};
tankDetails();updateSelection();
$('hostAddress').textContent=location.host;
const api=async(path,data,token)=>{const r=await fetch(apiUrl(path),{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});let result;try{result=await r.json()}catch{throw Error('Server không phản hồi')}if(!r.ok){const e=Error(result.error||'Server error');e.status=r.status;throw e}return result};
function drawRooms(){
 const size=3,max=Math.max(1,Math.ceil(rooms.length/size));page=Math.min(page,max-1);const container=$('rooms');container.replaceChildren();
 for(const r of rooms.slice(page*size,(page+1)*size)){const row=el('div','room-row'),info=el('div');info.append(el('b','',r.code+' · '+MODES[r.mode].name),el('br'),el('span','',r.humans+'/'+r.maxPlayers+' người · '+r.botCount+' bot'));const button=el('button','compact','Vào');button.onclick=()=>enter(r.code);row.append(info,button);container.append(row)}
 if(!rooms.length)container.append(el('p','notice','Chưa có phòng LAN. Tạo trận mới để mời bạn bè.'));
 $('pageLabel').textContent=(page+1)+'/'+max;$('prevPage').disabled=page===0;$('nextPage').disabled=page>=max-1;
}
async function refreshRooms(){try{const r=await fetch(apiUrl('/api/rooms'),{cache:'no-store'});if(!r.ok)throw Error();rooms=(await r.json()).rooms;drawRooms()}catch{$('rooms').replaceChildren(el('p','notice','Không kết nối được server.'))}}
$('refreshRooms').onclick=refreshRooms;$('prevPage').onclick=()=>{page--;drawRooms()};$('nextPage').onclick=()=>{page++;drawRooms()};setInterval(()=>{if(activeTab==='lan'&&!session)refreshRooms()},3000);
function clearInput(){keys.clear();pointer.fire=false;queued={q:false,e:false,r:false,recall:false,minor:false}}
function clearSession(){resetAudio();session=null;stream?.close();stream=null;state=previous=null;clearInput();lastRoster=lastRound='';$('setup').hidden=true;$('settings').hidden=true;$('matchDetails').hidden=true;$('livePanel').hidden=true;$('goldHud').hidden=true;showHome();setMenu(true);$('preview').hidden=false;$('roundOverlay').hidden=$('matchHud').hidden=$('death').hidden=true;$('roomTag').textContent='PREVIEW';$('arenaMode').textContent='COMBAT ARENA';updateSelection()}
async function leave(){const old=session;clearSession();if(old)try{await api('/api/leave',{},old.token)}catch{}notice('');if(activeTab==='lan')refreshRooms()}
function buildLiveSkills(type,selectedMinor){
 const t=TANKS[type],node=$('liveSkills');node.replaceChildren();
 const add=(id,icon,label,activate)=>{
  const b=el('button','skill-button',icon);b.id=id;b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=activate;node.append(b);
 };
 for(const [i,s]of t.skills.entries())add('skill'+i,s.icon,['Q','E','RMB'][i]+' · '+s.name,()=>{queued[['q','e','r'][i]]=true});
 add('skillDash','➜','Shift · Dash',()=>{keys.add('ShiftLeft');setTimeout(()=>keys.delete('ShiftLeft'),120)});
 add('skillRecall','⌂','F · Biến về căn cứ',()=>{queued.recall=true});
 add('skillShop','🛒','Cửa hàng trang bị',()=>{$('shopPanel').hidden=!$('shopPanel').hidden});
 add('skillMinor','✚','R · '+({heal:'Hồi 30 HP',speed:'Tăng tốc 20%',dash:'Lướt 100',shield:'Khiên 30 HP'}[selectedMinor]||'Kỹ năng phụ'),()=>{queued.minor=true});
}
async function enter(code){
 if(joining)return;joining=true;enableAudio();uiSound();$('deploy').disabled=$('join').disabled=true;notice('');
 try{
  if(session)await leave();
  const s=await api('/api/join',{name:$('name').value,type:tankClass,minorSkill,mode,botCount:Number($('botCount').value),difficulty,...(code?{code}:{})});
  session=s;resetAudio();previous=state=null;lastRoster=lastRound='';clearInput();const localStream=new EventSource(apiUrl('/api/events?token='+encodeURIComponent(s.token)));stream=localStream;
  localStream.onmessage=e=>{if(session!==s)return;const next=JSON.parse(e.data);previous=state?.round===next.round?state:null;state=next;lastSnapshot=performance.now();setOnline(true,'Live · LAN');playEffects(next.effects,me());if(next.phase==='finished'){const key=next.code+':'+next.round;if(key!==lastRound){lastRound=key;roundSound(next.winner===me()?.team)}}};
  localStream.onerror=()=>{if(session===s){setOnline(false,'Reconnect…');notice('Mất kết nối, đang thử lại…')}};
  localStream.onopen=()=>{if(session===s)notice('')};
  $('setup').hidden=true;$('settings').hidden=true;$('homeScreen').hidden=true;$('matchDetails').hidden=false;$('livePanel').hidden=false;$('goldHud').hidden=false;setMenu(false);$('preview').hidden=true;$('matchHud').hidden=false;$('roomTag').textContent=s.code;$('liveRoom').textContent=s.code;
  $('arenaMode').textContent=MODES[s.mode].name.toUpperCase();$('arenaName').textContent=ARENAS[arenaFor(s.mode)].name;buildLiveSkills(tankClass,minorSkill);$('structureInfo').hidden=s.mode!=='siege';
 }catch(e){notice(e.message)}finally{joining=false;$('deploy').disabled=$('join').disabled=false}
}
$('deploy').onclick=()=>enter();$('join').onclick=()=>{const code=$('code').value.trim().toUpperCase();if(/^[A-F0-9]{6}$/.test(code))enter(code);else notice('Mã phòng phải có 6 ký tự.')};
$('rematch').onclick=async()=>{if(!session)return;try{await api('/api/rematch',{},session.token);clearInput();notice('')}catch(e){notice(e.message)}};
$('menuLeave').onclick=leave;
 const shopCatalog=[['edge','Plasma Edge',100,'+2% sát thương mỗi cấp'],['plating','Aegis Plating',100,'Giảm 2% sát thương nhận vào mỗi cấp'],['boots','Vector Boots',80,'+2% tốc độ di chuyển mỗi cấp'],['reactor','Core Reactor',120,'+10 HP tối đa và hiện tại mỗi cấp']];
 let shopSignature='';
 function refreshShop(t){
  const levels=t.itemLevels||{},signature=JSON.stringify([t.gold,levels,t.hp>0,state?.phase]);if(signature===shopSignature)return;shopSignature=signature;
  $('shopGold').textContent=String(t.gold||0);
  $('shopItems').textContent=shopCatalog.map(([id,name])=>{const n=levels[id]||0;return n?name+' '+n+'/15':''}).filter(Boolean).join(' · ')||'Chưa có trang bị';
  $('shopList').replaceChildren(...shopCatalog.map(([id,name,cost,desc])=>{const level=levels[id]||0,maxed=level>=15,row=el('div','shop-item'+(level?' purchased':'')+(maxed?' maxed':''));const info=el('div');info.append(el('strong','',name),el('small','',desc+' · '+cost+' vàng · '+level+'/15'));const buy=el('button','compact',maxed?'TỐI ĐA':'MUA');buy.disabled=maxed||(t.gold||0)<cost||t.hp<=0||state?.phase!=='playing';buy.onclick=async()=>{buy.disabled=true;try{await api('/api/shop/buy',{itemId:id},session?.token);notice('Đã nâng cấp '+name+' lên cấp '+(level+1)+'.')}catch(e){notice(e.message);buy.disabled=false}};row.append(info,buy);return row}));
 }
 $('shopClose').onclick=()=>{$('shopPanel').hidden=true};
$('menuCopy').onclick=async()=>{if(!session)return;try{await navigator.clipboard.writeText(session.code);notice('Đã sao chép mã phòng.')}catch{notice('Mã phòng: '+session.code)}};
window.addEventListener('keydown',e=>{if(!session||menuOpen||e.target.matches('input,textarea'))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space','KeyQ','KeyE','KeyF','KeyR'].includes(e.code)){e.preventDefault();if(!e.repeat){if(e.code==='KeyQ'||e.code==='KeyE')queued[e.code==='KeyQ'?'q':'e']=true;if(e.code==='KeyF')queued.recall=true;if(e.code==='KeyR')queued.minor=true}keys.add(e.code)}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',clearInput);
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();pointer.x=(e.clientX-r.left)*viewWidth/r.width;pointer.y=(e.clientY-r.top)*viewHeight/r.height});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{if((e.button===0||e.button===2)&&!menuOpen){e.preventDefault();enableAudio();if(e.button===0)pointer.fire=true;else queued.r=true;const r=canvas.getBoundingClientRect();pointer.x=(e.clientX-r.left)*viewWidth/r.width;pointer.y=(e.clientY-r.top)*viewHeight/r.height}});window.addEventListener('pointerup',e=>{if(e.button===0)pointer.fire=false});canvas.addEventListener('pointercancel',()=>pointer.fire=false);
const me=()=>state?.tanks.find(t=>t.id===session?.id),pressed=(...names)=>names.some(k=>keys.has(k));
setInterval(async()=>{if(!session||pending)return;const s=session,t=me();if(!t)return;pending=true;const abilities=menuOpen?{q:false,e:false,r:false,recall:false,minor:false}:queued,aim=screenToWorld(camera,pointer.x,pointer.y),visual=interpolateTank(t,previous?.tanks.find(p=>p.id===t.id),Math.min(1,Math.max(0,(performance.now()-lastSnapshot)/66.7)));queued={q:false,e:false,r:false,recall:false,minor:false};try{
 await api('/api/input',{x:Number(pressed('KeyD','ArrowRight'))-Number(pressed('KeyA','ArrowLeft')),y:Number(pressed('KeyS','ArrowDown'))-Number(pressed('KeyW','ArrowUp')),angle:Math.atan2(aim.y-visual.y,aim.x-visual.x),aimX:aim.x,aimY:aim.y,fire:!menuOpen&&(pointer.fire||pressed('Space')),dash:!menuOpen&&pressed('ShiftLeft','ShiftRight'),...abilities},s.token);
 }catch(e){if(session===s){if(e.status===401){clearSession();notice('Phiên chơi đã hết hạn. Vui lòng vào lại.')}else notice(e.message)}}finally{pending=false}},50);
window.addEventListener('pagehide',()=>{if(session)fetch(apiUrl('/api/leave'),{method:'POST',headers:{Authorization:'Bearer '+session.token,'Content-Type':'application/json'},body:'{}',keepalive:true}).catch(()=>{})});
function updateSkill(node,cd){
 const cooling=cd>0;node.classList.toggle('cooldown',cooling);node.classList.toggle('ready',!cooling);node.disabled=cooling;
 node.title=node.getAttribute('aria-label')+(cooling?' · '+cd.toFixed(1)+'s':' · Sẵn sàng');
}
function updateLive(t){
 const time=Math.max(0,Math.ceil(state.remaining));$('time').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');$('objective').textContent=state.mode==='siege'?'PHÁ CĂN CỨ':state.rules.blue===state.rules.red?'MỤC TIÊU '+state.rules.blue:'MỤC TIÊU '+state.rules.blue+'/'+state.rules.red;
 $('blueScore').textContent=state.score.blue;$('redScore').textContent=state.score.red;$('goldText').textContent=String(t.gold||0);refreshShop(t);
 updateSkill($('skill0'),t.skillCd[0]);updateSkill($('skill1'),t.skillCd[1]);updateSkill($('skill2'),t.skillCd[2]);updateSkill($('skillDash'),t.dashCd);updateSkill($('skillRecall'),t.recall);updateSkill($('skillMinor'),t.minorCd);

 $('skillRecall').title='F · Biến về căn cứ'+(t.recall>0?' · '+t.recall.toFixed(1)+'s':' · Sẵn sàng');
 $('death').hidden=t.hp>0||state.phase!=='playing';$('countdown').textContent=Math.ceil(t.respawn)+'s';
 $('roundOverlay').hidden=state.phase==='playing';
 if(state.phase==='waiting'){$('roundKicker').textContent='ROOM '+state.code;$('roundTitle').textContent='Chờ đối thủ';$('roundDetail').textContent='Chia sẻ mã phòng cho bạn bè cùng LAN.';$('rematch').hidden=true}
 else if(state.phase==='finished'){$('roundKicker').textContent='ROUND '+state.round;$('roundTitle').textContent=state.winner==='draw'?'Hòa':state.winner===t.team?'Chiến thắng!':'Thất bại';$('roundDetail').textContent='BLUE '+state.score.blue+' — '+state.score.red+' RED'+(state.ownerId===t.id?'':' · Chờ chủ phòng');$('rematch').hidden=state.ownerId!==t.id}
 const roster=state.tanks.filter(x=>!x.bot).map(x=>[x.id,x.name,x.team,x.kills,x.deaths]);const signature=JSON.stringify(roster);
 if(signature!==lastRoster){lastRoster=signature;$('roster').replaceChildren(...roster.map(([id,name,team,k,d])=>{const row=el('div','player '+team);row.append(el('span','',name+(id===t.id?' ★':'')),el('b','',k+'/'+d));return row}))}
 if(state.mode==='siege'){
   const rows=[['core','Căn cứ'],['top','Đường trên'],['mid','Đường giữa'],['bot','Đường dưới']];
   $('structures').replaceChildren(...rows.map(([key,label])=>{const row=el('div','structure-row');for(const team of ['blue','red']){const units=state.structures.filter(s=>s.team===team&&(key==='core'?s.kind==='core':s.lane===key));const cell=el('span',team);cell.append(el('span','',label),el('b','',key==='core'?String(Math.ceil(units[0]?.hp||0)):units.filter(s=>s.hp>0).length+'/2'));row.append(cell)}return row}),el('small','notice','Đợt lính '+state.wave+' · đợt tiếp theo '+Math.max(0,Math.ceil(state.waveTimer))+'s'));
 }

}
let lastHud=0;
function frame(now){
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
 camera=renderFrame(ctx,state,previous,Math.min(1,Math.max(0,(now-lastSnapshot)/66.7)),session?.id,state?.arena||arenaFor(mode),tankClass,showRanges,viewWidth,viewHeight);
 const t=me();if(now-lastHud>80){if(t)updateLive(t);updateEngine(t,state?.phase==='playing'&&!menuOpen);lastHud=now}requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
