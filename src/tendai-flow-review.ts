import {FighterArt} from './art'
import {createCombat,moveFor,NO_INPUT,stepCombat,type MoveId} from '../vendor/ruwa/src/combat/runtime'
import {createThroneDuel} from './throne-duel'
import type {SpriteSelection} from '../vendor/ruwa/src/pilot/sprite-timing'
export type FlowMove=MoveId|'walk-cycle'|'low-block'|'knockdown-cycle'|'landing-cycle'
type FlowFrame={selection:SpriteSelection;phase:string;x:number;y?:number;active:boolean}

/** Actual combat-state playback for receiving a low strike and landing recovery. */
export function tendaiReactionFlow(mode:FlowMove,facing:1|-1):FlowFrame[]{
 const d=createThroneDuel(true),s=d.combat,[hero,enemy]=s.fighters
 s.width=2400;hero.x=1200;enemy.x=hero.x+44*facing;hero.facing=facing;enemy.facing=-facing as 1|-1
 enemy.character='tendai';enemy.artProfile='adult-tendai-v1';enemy.artRevision='unified-v1';hero.stationaryGuard=true
 const art=new FighterArt(),frames:FlowFrame[]=[]
 for(let i=0;i<180;i++){
  const block=mode==='low-block'
  stepCombat(s,{[hero.id]:{...NO_INPUT,down:block,x:block?-facing:0,jump:mode==='landing-cycle'&&i===16},
   [enemy.id]:{...NO_INPUT,down:mode!=='landing-cycle',lp:block&&i===16,hk:mode==='knockdown-cycle'&&i===16}})
  const pose=art.sample(hero,s.frame,s.hitStop>0)!
  frames.push({selection:pose,phase:pose.clip+(s.hitStop?' · impact pause':''),x:hero.x-1200,y:hero.y,active:s.hitStop>0})
 }
 return frames
}

/** Extended travel at the combat speed, so review includes complete strides. */
export function tendaiWalkFlow(facing:1|-1){
 const f=createCombat([{id:0,character:'tendai',x:400}]).fighters[0]
 f.artProfile='adult-tendai-v1';f.artRevision='unified-v1';f.facing=facing
 const art=new FighterArt(),frames:FlowFrame[]=[]
 let tick=0
 for(const [direction,duration] of [[0,12],[1,72],[0,12],[-1,72],[1,36],[-1,36],[0,24]]){
  f.vx=direction*facing*190
  for(let n=0;n<duration;n++){
   f.x+=f.vx/60
   frames.push({selection:art.sample(f,tick++)!,phase:direction===1?'Advance':direction===-1?'Retreat':'Plant → guard',x:f.x-400,active:false})
  }
 }
 return frames
}

/** Scripted pose rehearsal only; actual hit/block/miss tests use the combat core. */
export function tendaiFlow(move:MoveId,facing:1|-1,direction:1|-1=1){
 const f=createCombat([{id:0,character:'tendai',x:400}]).fighters[0]
 f.artProfile='adult-tendai-v1';f.artRevision='unified-v1';f.facing=facing
 const art=new FighterArt(),m=moveFor(f,move),frames:FlowFrame[]=[]
 let tick=0
 const sample=(phase:string,frozen=false)=>frames.push({selection:art.sample(f,tick++,frozen)!,phase,x:f.x-400,active:!!f.attack&&f.attack.frame>=m.startup&&f.attack.frame<m.startup+m.active})
 for(let i=0;i<12;i++)sample('Ready')
 f.vx=facing*direction*120;for(let i=0;i<18;i++){f.x+=f.vx/60;sample(direction===1?'Advance':'Retreat')}
 f.vx=0;for(let i=0;i<10;i++)sample('Plant → guard')
 f.vx=facing*direction*120;for(let i=0;i<10;i++){f.x+=f.vx/60;sample('Step into attack')}
 if(move.startsWith('low-')){f.vx=0;f.crouching=true;for(let i=0;i<18;i++)sample('Settle into crouch')}
 f.vx=0;f.attack={move,frame:0,connected:false,confirmed:false,facing,missed:false}
 for(let i=0;i<m.startup+m.active+m.recovery;i++){
  f.attack.frame=i;sample(i<m.startup?'Pivot / chamber':i<m.startup+m.active?'Snap / contact':'Rechamber / recovery')
 }
 f.attack=null;f.guarding=true;for(let i=0;i<18;i++)sample('Return to guard')
 if(f.crouching){f.crouching=false;for(let i=0;i<14;i++)sample('Rise to guard')}
 f.guarding=false;f.vx=-facing*120;for(let i=0;i<28;i++){f.x+=f.vx/60;sample('Retreat')}
 f.vx=0;for(let i=0;i<22;i++)sample('Settle')
 return frames
}
