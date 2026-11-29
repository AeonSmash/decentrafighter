import {detailSprite} from './roster-detail'
import {createThroneDuel,duelHero} from './throne-duel'
import {stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {SELECT_FIGHTERS} from './fighter-select'
import {PlayableArt,playerCell,playerSheet,type PlayableFighter} from './playable-fighter'
import {ChronoLive} from './chrono-live'
import {RiseLive,type RiseSprite} from './ontherise-live'
import {EmpressLive} from './empress-live'
import {spritePlane} from './sprite-plane'
import {duelPosition,duelScale} from './duel-presentation'
import {DEFAULT_BLOCKOUT} from './blockout'
import type {ShowSprite} from './theater-show'

/** Isolated, silent normal-move exhibition. No boss, score, damage or reward. */
export class TheaterAttract {
 private fighter?:PlayableFighter;private d=createThroneDuel();private art=new PlayableArt();private chrono=new ChronoLive();private rise=new RiseLive();private empress=new EmpressLive();private time=0
 sample(fighter:PlayableFighter,dt:number):ShowSprite[]{
  if(fighter!==this.fighter){this.fighter=fighter;this.d=createThroneDuel(true,'run',0,fighter);this.d.phase='fighting';this.art=new PlayableArt();this.chrono=new ChronoLive();this.rise=new RiseLive();this.empress=new EmpressLive();this.time=0;this.d.combat.fighters[0].x=150;this.d.combat.fighters[1].x=340;this.chrono.sample(this.d);this.rise.sample(this.d);this.empress.sample(this.d);this.art.sample(duelHero(this.d),0)}
  this.time+=Math.min(.1,dt)
  while(this.time>=1/60){this.time-=1/60;const t=this.d.combat.frame%360;stepCombat(this.d.combat,{[this.d.combat.fighters[0].id]:{...NO_INPUT,lp:t===80,hk:t===220},[this.d.combat.fighters[1].id]:NO_INPUT});this.chrono.sample(this.d);this.rise.sample(this.d);this.empress.sample(this.d);this.art.sample(duelHero(this.d),this.d.combat.frame,this.d.combat.hitStop>0)}
  const d=this.d,h=duelHero(d),scale=duelScale(DEFAULT_BLOCKOUT),sprites:ShowSprite[]=[]
  const add=(p:RiseSprite,id:number)=>{p=detailSprite(p);const plane=spritePlane(p),c=p.cell,l=(c.x+(p.facing<0?c.w:0))/p.width,r=(c.x+(p.facing>0?c.w:0))/p.width;const pos=duelPosition(DEFAULT_BLOCKOUT,plane.x,plane.y);pos[2]+=p.depth;sprites.push({id,path:'art/'+p.path,uv:[l,1-(c.y+c.h)/p.height,r,1-c.y/p.height],p:pos,s:[plane.w*scale,plane.h*scale,1],q:[0,0,Math.sin(p.angle/2),Math.cos(p.angle/2)],color:[1,1,1,1],box:false,smooth:!!p.pixelScale})}
  const c=this.chrono.sample(d),r=this.rise.sample(d),e=this.empress.sample(d)
  if(e)add(e.hero,0)
  else if(c)add(c.hero,0)
  else if(r){add(r.hero,0);add(r.partner,1)}
  else{const sel=this.art.sample(h,d.combat.frame)!;const f=playerCell(h,sel.clip,sel.frame),path=playerSheet(h,f.sheet);add({path,cell:f,x:h.x+sel.offsetX,y:h.y-sel.offsetY,facing:1,rootY:168,depth:0,angle:0,width:1024,height:1024},0)}
  return sprites
 }
}
