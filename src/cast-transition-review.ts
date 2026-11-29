import {CurtainSpriteSelector,sampleCastSprite} from './cast-sprites'
import {curtainMotion} from './cast-motion'
import {createThroneDuel,duelRigger} from './throne-duel'

/** Scripted visual rehearsal only. Live combat still owns all action windows. */
export function buildTransitionReview(){
 const d=createThroneDuel();d.phase='fighting';const f=duelRigger(d),selector=new CurtainSpriteSelector()
 const samples=[]
 for(const move of ['jab','sweep','lunge'] as const){
  const tell={jab:22,sweep:36,lunge:48}[move],attack={jab:18,sweep:46,lunge:48}[move]
  for(const [phase,length] of [['walk',36],['guard',24],['tell',tell],['attack',attack],['recover',24],['guard',24]] as const){
   for(let t=0;t<length;t++){
    d.combat.frame++;d.ticks++;d.director.move=move;d.director.stage=phase==='walk'?'approach':phase
    d.director.ticks=phase==='tell'?tell-t:0;f.guarding=phase==='guard';f.crouching=false;f.vx=phase==='walk'?1:0;f.facing=1
    f.attack=phase==='attack'?{move:move==='jab'?'lp':move==='sweep'?'low-hk':'palm-hp',frame:t,connected:false,confirmed:false,facing:1,missed:false}:null
    const motion=curtainMotion(d),selected=selector.sample(d)
    samples.push({phase:move+' / '+phase,raw:sampleCastSprite('curtain-rigger',motion.clip,motion.frame),frame:selected.frame,transitioning:selected.transitioning})
   }
  }
 }
 return samples
}
export const transitionReview=buildTransitionReview()
