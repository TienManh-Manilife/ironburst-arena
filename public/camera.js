import {WIDTH,HEIGHT,ARENAS} from './config.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function cameraFor(arena,player,preview=false){
 const {width,height}=ARENAS[arena];
 if(preview||!player){
   const scale=Math.min(WIDTH/width,HEIGHT/height);
   return {x:0,y:0,scale,offsetX:(WIDTH-width*scale)/2,offsetY:(HEIGHT-height*scale)/2,width,height};
 }
 return {x:clamp(player.x-WIDTH/2,0,width-WIDTH),y:clamp(player.y-HEIGHT/2,0,height-HEIGHT),scale:1,offsetX:0,offsetY:0,width:WIDTH,height:HEIGHT};
}
export function screenToWorld(camera,x,y){
 return {x:camera.x+(x-camera.offsetX)/camera.scale,y:camera.y+(y-camera.offsetY)/camera.scale};
}
export function worldToScreen(camera,x,y){
 return {x:(x-camera.x)*camera.scale+camera.offsetX,y:(y-camera.y)*camera.scale+camera.offsetY};
}
export function interpolateTank(t,old,alpha){
 if(!old||old.hp<=0||t.hp<=0||Math.hypot(t.x-old.x,t.y-old.y)>150)return t;
 const mix=(a,b)=>a+(b-a)*alpha,angle=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*alpha;
 return {...t,x:mix(old.x,t.x),y:mix(old.y,t.y),angle:angle(old.angle,t.angle),body:angle(old.body,t.body)};
}
