import {drawDetail,preloadDetailImages} from './detail-canvas'
import {art,FighterArt} from './art'
import {fightView} from './fight-view'
import {actor,HERO,BOSS,PUPPET,type Encounter} from './encounter'
import {attackBox,hurtBox,MOVES,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'

export const W=960,H=540,GROUND=426
const sheets=new Map<string,HTMLImageElement>()
export async function loadArt(){
  await Promise.all([...new Set(Object.values(art.animations).flatMap(c=>c.frames.map(f=>f.sheet)))].map(async name=>{
    const im=new Image();im.src='/art/scene/'+name;await im.decode();sheets.set(name,im)
  }))
  await preloadDetailImages([...sheets.keys()])
}
export function drawFrame(ctx:CanvasRenderingContext2D,clip:string,index:number,x:number,y:number,facing=1,scale=1){
 const c=art.animations[clip as keyof typeof art.animations],f=c.frames[index],im=sheets.get(f.sheet)
 if(!im)return false
 const source=art.sources[clip as keyof typeof art.sources]
 ctx.save();ctx.translate(x,y);ctx.scale(facing*scale,scale);ctx.imageSmoothingEnabled=false
 drawDetail(ctx,im,f.x,f.y,f.w,f.h,-source.origin.x,-source.origin.y,192,192);ctx.restore();return true
}
function line(c:CanvasRenderingContext2D,x:number,y:number,xx:number,yy:number,color:string,w:number){c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()}
function ellipse(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
function poly(c:CanvasRenderingContext2D,points:number[][],color:string){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()}
function stage(c:CanvasRenderingContext2D,frame:number){
 const bg=c.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#10121f');bg.addColorStop(.75,'#342036');bg.addColorStop(1,'#25151f');c.fillStyle=bg;c.fillRect(0,0,W,H)
 for(const x of [190,480,770]){const g=c.createRadialGradient(x,290,5,x,320,250);g.addColorStop(0,'#b4895722');g.addColorStop(1,'#b4895700');c.fillStyle=g;c.fillRect(x-250,60,500,440)}
 // An original theater blockout: readable floor, raised velvet curtains, gold frame.
 for(let i=0;i<18;i++){const x=i*56;poly(c,[[x,385],[x+56,385],[x+95,540],[x-20,540]],i%2?'#483640':'#5a4550')}
 for(let y=407;y<H;y+=30)line(c,0,y,W,y,'#ae8e6540',1)
 c.fillStyle='#160f1d';c.fillRect(90,140,780,180)
 c.strokeStyle='#8f7048';c.lineWidth=2;c.strokeRect(102,137,756,202)
 for(const x of [115,845]){c.fillStyle='#ac8150';c.fillRect(x,110,8,275)}
 c.fillStyle='#231723';c.fillRect(250,167,460,147)
 c.font='italic 28px Georgia';c.textAlign='center';c.fillStyle='#bfa179';c.fillText('The Midnight Theatre',480,215)
 c.font='11px system-ui';c.fillStyle='#927d92';c.fillText('ONE MASTER. ONE PUPPET. YOUR LAST STAND.',480,245)
 for(const side of [0,1])for(let i=0;i<7;i++){const x=side?W-i*12-12:i*12;const g=c.createLinearGradient(x,0,x+12,0);g.addColorStop(0,'#421729');g.addColorStop(.5,'#8a2c44');g.addColorStop(1,'#4b1a30');c.fillStyle=g;c.fillRect(x,100,12,335-i*18)}
 poly(c,[[0,100],[960,100],[960,125],[760,152],[600,126],[480,151],[330,124],[170,151],[0,125]],'#79253d')
 line(c,0,101,W,101,'#c49b5b',5);line(c,0,440,W,440,'#d3a56a',3)
 for(let x=115;x<900;x+=100){ellipse(c,x,452,8,4,'#ddad6a');ellipse(c,x,452,15,8,'#f6b55a12')}
 c.fillStyle='#100e16';c.fillRect(0,482,W,58)
}
/** Code-authored blocking puppet. The wearable's pose is reference, not a finished boss animation. */
function marionette(c:CanvasRenderingContext2D,e:Encounter,f:PilotFighter){
 const boss=f.id===BOSS,d=boss?e.boss:e.puppet,scale=boss?1.18:.84,dy=f.y
 const a=f.attack,m=a?MOVES[a.move]:null,active=!!a&&!!m&&a.frame>=m.startup&&a.frame<m.startup+m.active
 const tells=d.stage==='tell',broken=boss&&d.stage==='stagger',down=f.hp<=0||f.knockdown>0
 const lift=down?0:Math.sin(e.combat.frame*.045+f.id)*2
 const face=a?.facing??f.facing,x=f.x,y=GROUND-dy+lift
 if(f.guarding){c.strokeStyle='#95d9e4';c.lineWidth=2;c.beginPath();c.arc(x+face*18,y-(f.crouching?30:69),18,-Math.PI/2,Math.PI/2,face<0);c.stroke();c.font='9px system-ui';c.textAlign='center';c.fillStyle='#95d9e4';c.fillText(f.crouching?'LOW GUARD':'HIGH GUARD',x,y-146)}
 if(!e.launch||boss){c.globalAlpha=f.hp<=0?.3:.45;for(const ox of [-28,26])line(c,x+ox,y-75*scale,x+ox*.6,112,'#e8c77b',1);c.globalAlpha=1}
 c.save();c.translate(x,y);c.scale(face*scale,scale)
 if(down){c.translate(0,-16);c.rotate(-1.15)}
 if(broken)c.rotate(.15)
 const reach=active?(a!.move==='hk'?66:48):tells?-20:16
 line(c,-8,-42,-15,-12,'#856243',9);line(c,-15,-12,-22,0,'#d0ac6f',7)
 line(c,8,-42,active&&a!.move==='hk'?reach:-1,-18,'#856243',9)
 line(c,active&&a!.move==='hk'?reach:-1,-18,active&&a!.move==='hk'?reach+8:13,0,'#d0ac6f',7)
 poly(c,[[-18,-83],[16,-83],[21,-42],[29,-23],[5,-31],[0,-44],[-7,-31],[-27,-23],[-18,-52]],boss?'#883446':'#6c4e38')
 line(c,-14,-76,-26,-59,'#9b4350',9);line(c,-26,-59,-23,-44,'#b48c5d',6)
 line(c,13,-76,tells?-10:28,-62,'#ae4b57',9);line(c,tells?-10:28,-62,reach+20,active?-69:-47,'#d1a667',6)
 for(let i=0;i<3;i++)line(c,reach+19,-47+i*3,reach+28,-48+i*4,'#e4cba0',2)
 line(c,-12,-78,0,-55,'#d9b36f',2);line(c,12,-78,0,-55,'#d9b36f',2)
 ellipse(c,0,-91,18,24,'#e3d8ba');poly(c,[[-16,-105],[0,-112],[16,-104],[14,-89],[9,-105],[0,-108],[-10,-100]],'#f9edcc')
 ellipse(c,-7,-95,5,6,'#201923');ellipse(c,7,-95,5,6,'#201923')
 ellipse(c,-6,-94,1.6,2,tells?'#ff7159':'#dba858');ellipse(c,8,-94,1.6,2,tells?'#ff7159':'#dba858')
 poly(c,[[-9,-83],[0,-80],[10,-85],[5,-74],[-3,-74]],'#2c1820')
 for(let i=0;i<4;i++)c.fillStyle='#efe4cc',c.fillRect(-6+i*3,-81,2,5)
 line(c,-2,-112,2,-102,'#816e62',1);line(c,2,-102,-1,-100,'#816e62',1)
 poly(c,[[-17,-110],[-19,-125],[-9,-119],[-1,-130],[5,-119],[18,-125],[16,-110]],'#bf985c')
 ellipse(c,0,-117,3,4,'#9d334a');c.restore()
 if(tells){c.font='bold 13px system-ui';c.textAlign='center';c.fillStyle='#ffd08a';c.fillText(boss?'WATCH THE HAND':'PUPPET STRIKE',x,y-155)}
 if(broken){c.font='bold 15px system-ui';c.fillStyle='#83ded0';c.fillText('OPEN!',x,y-155)}
}
export function render(c:CanvasRenderingContext2D,e:Encounter,selector:FighterArt,boxes=false){
 stage(c,e.combat.frame)
 const view=fightView(e)
 c.save();c.beginPath();c.rect(0,100,W,382);c.clip()
 c.translate(W/2,GROUND);c.scale(view.zoom,view.zoom);c.translate(-view.center,-GROUND)
 for(const f of e.combat.fighters){
  if(f.id===PUPPET&&e.puppetReturn)continue
  ellipse(c,f.x,GROUND+3,24,5,'#08070b88')
  if(f.id===HERO){
   const selected=selector.sample(f,e.combat.frame,e.combat.hitStop>0)
   if(selected){const facing=f.attack?.facing??f.reaction?.facing??f.blockReaction?.facing??f.facing;drawFrame(c,selected.clip,selected.frame,Math.round(f.x+facing*selected.offsetX),Math.round(GROUND-f.y+selected.offsetY),facing)}
  }else marionette(c,e,f)
  if(boxes&&!f.inactive){for(const [b,color]of [[hurtBox(f),'#39bce8'],[attackBox(f),'#ff5069']] as const)if(b){c.strokeStyle=color;c.lineWidth=1;c.strokeRect(b.x,GROUND-b.y-b.height,b.width,b.height)}}
 }
 for(const p of e.combat.projectiles){const g=c.createRadialGradient(p.x,GROUND-p.y,1,p.x,GROUND-p.y,25);g.addColorStop(0,'#fff6ad');g.addColorStop(.4,'#fa9e44');g.addColorStop(1,'#ff6a2600');c.fillStyle=g;c.fillRect(p.x-25,GROUND-p.y-25,50,50)}
 for(const hit of e.combat.events){const age=e.combat.frame-hit.frame;if(age>12||!['hit','block','slam'].includes(hit.kind))continue;const r=8+age*1.8;c.globalAlpha=1-age/13;for(let j=0;j<8;j++){const a=j*Math.PI/4;line(c,hit.x+Math.cos(a)*r*.4,GROUND-hit.y+Math.sin(a)*r*.4,hit.x+Math.cos(a)*r,GROUND-hit.y+Math.sin(a)*r,hit.kind==='block'?'#95d9e4':'#ffce84',3)}c.globalAlpha=1}
 c.restore()
 c.fillStyle='#100d16ee';c.fillRect(0,0,W,96)
 for(const [id,x,w]of [[HERO,26,350],[BOSS,584,350]]){const f=actor(e,id);c.fillStyle='#3c2634';c.fillRect(x,39,w,14);c.fillStyle=id===HERO?'#69c0ae':'#ca657b';c.fillRect(x,39,w*f.hp/f.maxHp,14);c.fillStyle='#eee2cb';c.font='bold 16px system-ui';c.textAlign=id===HERO?'left':'right';c.fillText(id===HERO?'TENDAI':'MIDNIGHT MARIONETTE',id===HERO?x:x+w,29)}
 c.textAlign='center';c.font='bold 27px Georgia';c.fillStyle='#e5bf81';c.fillText('ACT I',480,34);c.font='12px system-ui';c.fillStyle='#a998ad';c.fillText((e.elapsed/60).toFixed(1)+'s',480,58)
 c.textAlign='left';c.fillText('BEST '+e.bestCombo+' HIT · PUNISHES '+e.punishes+' · BREAKS '+e.counterHits,26,76)
 const move=actor(e,HERO).attack;c.textAlign='right';c.fillText(move?MOVES[move.move].label:'MOVE · READ · COUNTER',934,76)
 c.textAlign='center';c.font='14px system-ui';c.fillStyle=e.messageTicks?'#f1dba2':'#baadbf';c.fillText(e.messageTicks?e.message:'Heavy kick the puppet toward the Marionette. Hold away to guard.',480,506)
 c.font='11px system-ui';c.fillStyle='#8f8099';c.fillText('1 / 2 punches     E / F kicks     A D move     S crouch     W jump',480,528)
}
