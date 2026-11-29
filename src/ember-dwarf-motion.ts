import art from './art/ember-dwarf.json'
import {DWARF_BURN,type DwarfBurn} from './dwarf-target-pose'
import {DwarfDefenseMotion,DWARF_DEFENSE_TIMING,type DwarfDefensiveClip,type DwarfGuard} from './dwarf-defense-motion'
import {DwarfGrappleMotion,DWARF_GRAPPLE_TIMING,type DwarfGrappleClip} from './dwarf-grapple-motion'

export type DwarfClip = keyof typeof art.animations
export type DwarfAttack = 'jab' | 'hook' | 'light-kick' | 'heavy-kick' | 'smoke' | 'molotov'
export type DwarfDefense = 'hit' | 'block' | 'duck' | 'miss'
export const DWARF_TIMING: Record<DwarfClip, number[]> = {
 'front-slam':[4,4,4,4,4,4,4,4,6,6],
 'skybreaker':[4,4,4,4,4,4,5,5,5,5], 'air-punch':[3,3,3,3,3,3,3,3,3,3], 'ground-finish':[4,4,4,4,5,5,8,8,8,8],
 'cinder-ram':[4,4,4,8,6,4,6,6,8,8], 'backdraft':[5,5,6,8,6,6,4,8,8,10], 'brawlers-call':[4,4,4,4,4,4,5,5,6,6],
  'pocket-furnace':[8,8,8,12,8,6,10,10,6,10],
  ...DWARF_DEFENSE_TIMING,
  ...DWARF_GRAPPLE_TIMING,
  idle: [9,9,9,9,9,9,9,9,9,9],
  walk: [5,5,5,5,5,5,5,5,5,5],
  'walk-back': [6,6,6,6,6,6,6,6,6,6],
  jab: [3,2,2,1,2,2,3,3,3,3],
  hook: [4,4,3,2,3,3,4,4,4,5],
  'light-kick': [3,3,3,2,2,2,3,3,3,3],
  'heavy-kick': [4,4,4,3,3,4,3,4,4,5],
  smoke: [5,7,8,8,7,6,6,5,5,5],
  molotov: [5,6,10,6,6,4,3,5,5,6]
}
export const SMOKE_RULES = { windupTicks: 28, travelTicks: 6, dazeTicks: 60, cooldownTicks: 180, immunityTicks: 90, reach: 42 }
export const MOLOTOV_RULES = { igniteFrame: 2, releaseFrame: 6, releaseTick: 37, cooldownTicks: 180, speed: 3, lift: 2.4, gravity: .18, radius: 6, targetDistance: 155, burstTicks: [3,4,6,10,12,18] }
export type MolotovFlight = { x: number; height: number; vx: number; vy: number; age: number; facing: 1 | -1 }
export type MolotovImpact = { id: number; x: number; height: number; age: number; facing: 1 | -1; result: 'hit' | 'block' | 'miss' }
/** Segment/expanded-target collision, including crossing a thin target between ticks. */
export function dwarfSweep(x:number,y:number,nx:number,ny:number,left:number,right:number,bottom:number,top:number) {
  let enter=0,exit=1
  for(const [p,d,lo,hi] of [[x,nx-x,left,right],[y,ny-y,bottom,top]]) {
    if(Math.abs(d)<1e-8){if(p<lo||p>hi)return undefined;continue}
    const a=(lo-p)/d,b=(hi-p)/d;enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b))
    if(enter>exit)return undefined
  }
  return enter
}
const heavy = (clip: DwarfClip) => clip === 'hook' || clip === 'heavy-kick'
export const isDwarfAttack = (clip: DwarfClip): clip is DwarfAttack => ['jab','hook','light-kick','heavy-kick','smoke','molotov'].includes(clip)
export function dwarfContact(clip: DwarfAttack) {
  if (clip === 'molotov') return { x: MOLOTOV_RULES.targetDistance-10, height: 60 }
  const p = art.animations[clip].contact
  return { x: p.x + (clip === 'smoke' ? SMOKE_RULES.reach : 0), height: p.height }
}
export type DwarfEvent = { id: number; clip: DwarfAttack|'throw'; result: 'hit' | 'block' | 'miss' | 'daze'; x: number; height: number; pause: number }

/** Isolated, fixed-step rehearsal; not a substitute for the shared live combat core. */
export class DwarfRehearsal {
  readonly body = new DwarfDefenseMotion()
  readonly grapple = new DwarfGrappleMotion()
  private grappleCueId=0
  get drawFacing(){return this.grapple.clip?this.grapple.facing:this.facing}
  private bodyCueId=0
  private bodyDisplacement=0
  get height(){return this.body.height}
  clip: DwarfClip = 'idle'
  frame = 0
  age = 0
  x = 0
  facing: 1 | -1 = 1
  targetX = 74
  defense: DwarfDefense = 'hit'
  hitstop = 0
  daze = 0
  immunity = 0
  cooldown = 0
  reaction = 0
  smokeAge = -1
  smokeOrigin = { x: 0, facing: 1 as 1 | -1 }
  molotovCooldown = 0
  projectile?: MolotovFlight
  impact?: MolotovImpact
  targetBurn?: DwarfBurn
  targetLanding?: {id:number;x:number}
  private landingId = 0
  motionCue?: { id: number; kind: 'ignite' | 'release' }
  private cueId = 0
  private impactId = 0
  hits = 0
  loops = 0
  eventId = 0
  lastEvent?: DwarfEvent
  private resolved = false
  private queued?: { attack: DwarfAttack; life: number }

  start(attack: DwarfAttack) {
    if(this.body.clip||this.grapple.active)return false
    if (attack === 'smoke' && this.cooldown > 0) return false
    if (attack === 'molotov' && (this.molotovCooldown > 0 || this.projectile)) return false
    if (isDwarfAttack(this.clip) || this.hitstop) { this.queued = { attack, life: 6 }; return false }
    this.clip = attack; this.frame = 0; this.age = 0; this.resolved = false
    if (attack === 'smoke') this.cooldown = SMOKE_RULES.cooldownTicks
    if (attack === 'molotov') this.molotovCooldown = MOLOTOV_RULES.cooldownTicks
    return true
  }
  /** Arrange an exact-contact drill; keyboard attacks keep the player's spacing. */
  drill(attack: DwarfAttack) {
    this.grapple.clear()
    this.body.clear();this.bodyDisplacement=0
    this.clip = 'idle'; this.frame = 0; this.age = 0; this.hitstop = 0; this.x = 0
    this.daze = 0; this.immunity = 0; this.reaction = 0; this.cooldown = 0; this.smokeAge = -1; this.queued = undefined
    this.clearMolotov(); this.lastEvent = undefined
    this.targetX = this.facing * (dwarfContact(attack).x + 10 + (this.defense === 'miss' ? attack === 'molotov' ? 85 : 45 : 0))
    this.start(attack)
  }
  clearMolotov() { this.projectile = undefined; this.impact = undefined; this.molotovCooldown = 0; this.motionCue = undefined; this.targetBurn = undefined; this.targetLanding = undefined }
  cancelAction() { if(this.grapple.active)this.targetX=this.grapple.cancel();this.clip = 'idle'; this.frame = 0; this.age = 0; this.queued = undefined;this.body.clear();this.bodyDisplacement=0 }
  grab(autoThrow=false,escape=false){
    if(this.body.clip||isDwarfAttack(this.clip)||this.hitstop||this.targetBurn||this.projectile||this.grapple.active)return false
    this.reaction=this.daze=0;this.lastEvent=undefined;this.queued=undefined
    const accepted=this.grapple.start(this.x,this.facing,this.targetX,this.defense,autoThrow,escape);this.syncGrapple();return accepted
  }
  previewGrapple(clip:DwarfGrappleClip,escape=false){
    this.cancelAction();this.clearMolotov();this.x=0;this.hitstop=this.cooldown=this.daze=this.reaction=0;this.smokeAge=-1
    this.targetX=this.facing*(art.animations.grab.grips[4].x+7+(this.defense==='miss'?55:0))
    this.grab(clip==='throw',escape)
  }
  throwHeld(){const accepted=this.grapple.throw();if(accepted)this.syncGrapple();return accepted}
  breakGrip(){const accepted=this.grapple.breakFree();if(accepted)this.syncGrapple();return accepted}
  private syncGrapple(){
    const g=this.grapple
    if(g.clip){this.clip=g.clip;this.frame=g.frame;this.age=g.age}else{this.clip='idle';this.frame=this.age=0}
    if(g.turned)this.facing=-g.facing as 1|-1
    if(!g.active)this.targetX=g.targetEnd
    const c=g.cue
    if(c&&c.id!==this.grappleCueId){
      this.grappleCueId=c.id;this.hitstop=c.pause
      if(c.kind==='land'){this.hits++;this.lastEvent={id:++this.eventId,clip:'throw',result:'hit',x:g.targetEnd,height:11,pause:c.pause}}
    }
  }
  previewDefense(clip:DwarfDefensiveClip){
    this.cancelAction();this.clearMolotov();this.x=0;this.hitstop=0;this.daze=0;this.smokeAge=-1;this.lastEvent=undefined
    this.body.preview(clip);this.syncBody()
  }
  setGuard(guard?:DwarfGuard){
    if(isDwarfAttack(this.clip)||this.grapple.active)return
    this.body.requestGuard(guard);this.syncBody()
  }
  jump(){
    if(this.body.clip||isDwarfAttack(this.clip)||this.hitstop||this.grapple.active)return false
    this.body.clear();this.bodyDisplacement=0;this.body.play('jump');this.syncBody();return true
  }
  receiveHit(kind:'body'|'head'|'knockdown'){
    // A new reaction cancels an uncommitted attack; released projectiles stay independent.
    if(this.grapple.active)this.targetX=this.grapple.cancel()
    this.queued=undefined;this.body.clear();this.bodyDisplacement=0;this.hitstop=0
    this.body.play(kind==='knockdown'?'knockdown':kind==='body'?'hit-body':'hit-head');this.syncBody()
  }
  blockImpact(){const accepted=this.body.blockImpact();this.syncBody();return accepted}
  private syncBody(){
    if(this.body.clip){this.clip=this.body.clip;this.frame=this.body.frame;this.age=this.body.age}
    const cue=this.body.cue
    if(cue&&cue.id!==this.bodyCueId){this.bodyCueId=cue.id;this.hitstop=cue.pause}
  }
  private advanceMolotov() {
    if(this.targetBurn){
      const b=this.targetBurn;b.age++
      if(b.age===DWARF_BURN.landing){this.targetLanding={id:++this.landingId,x:b.originX+DWARF_BURN.displacement*b.facing};this.hitstop=DWARF_BURN.landingPause}
      if(b.age>=DWARF_BURN.end){this.targetX=b.originX+DWARF_BURN.displacement*b.facing;this.targetBurn=undefined;this.reaction=0}
    }
    if(this.impact && ++this.impact.age >= MOLOTOV_RULES.burstTicks.reduce((a,b)=>a+b,0))this.impact=undefined
    const p=this.projectile;if(!p)return
    const nx=p.x+p.vx,nh=p.height+p.vy;p.vy-=MOLOTOV_RULES.gravity;p.age++
    const r=MOLOTOV_RULES.radius
    const target=this.defense==='miss'||this.targetBurn?undefined:dwarfSweep(p.x,p.height,nx,nh,this.targetX-10-r,this.targetX+10+r,-r,(this.defense==='duck'?54:82)+r)
    const floor=nh<=r?Math.max(0,(r-p.height)/(nh-p.height)):undefined
    let t:number|undefined,result:MolotovImpact['result']='miss'
    if(target!==undefined&&(floor===undefined||target<=floor)){t=target;result=this.defense==='block'?'block':'hit'}else t=floor
    if(t===undefined){p.x=nx;p.height=nh;return}
    const x=p.x+(nx-p.x)*t,height=result==='miss'?0:p.height+(nh-p.height)*t
    this.impact={id:++this.impactId,x,height,age:0,facing:p.facing,result};this.projectile=undefined
    const pause=result==='hit'?10:result==='block'?4:0;this.hitstop=pause
    if(result==='hit'){this.hits++;this.reaction=0;this.daze=0;this.targetBurn={age:0,originX:this.targetX,facing:p.facing,crouched:this.defense==='duck'}}
    if(result==='block')this.reaction=8
    this.lastEvent={id:++this.eventId,clip:'molotov',result,x,height,pause}
  }
  tick(move: -1 | 0 | 1 = 0) {
    if (this.cooldown > 0) this.cooldown--
    if (this.molotovCooldown > 0) this.molotovCooldown--
    if (this.immunity > 0) this.immunity--
    if (this.hitstop > 0) { this.hitstop--; return }
    this.advanceMolotov()
    if (this.hitstop > 0) return
    if (this.daze > 0) this.daze--
    if (this.reaction > 0) this.reaction--
    if (this.smokeAge >= 0) { if (++this.smokeAge > 50) this.smokeAge = -1 }
    if (this.queued && --this.queued.life <= 0) this.queued = undefined
    if(this.grapple.active){this.grapple.tick();this.syncGrapple();return}
    if(this.body.clip){
      this.body.tick()
      this.x+=(this.body.displacement-this.bodyDisplacement)*this.facing;this.bodyDisplacement=this.body.displacement
      if(this.body.clip==='jump'&&this.body.height>0)this.x+=move*.5
      if(this.body.clip)this.syncBody()
      else{this.clip='idle';this.frame=this.age=0}
      return
    }
    if (!isDwarfAttack(this.clip)) {
      if (this.queued) { const q = this.queued; this.queued = undefined; this.start(q.attack) }
      else {
        const next = move === 0 ? 'idle' : move === this.facing ? 'walk' : 'walk-back'
        if (this.clip !== next) { this.clip = next; this.frame = 0; this.age = 0 }
        this.x = Math.max(-100, Math.min(100, this.x + move * (next === 'walk-back' ? .5 : .65)))
      }
    }
    this.age++
    if (this.age >= DWARF_TIMING[this.clip][this.frame]) {
      this.age = 0; this.frame++
      if (this.frame === 10) { this.frame = 0; this.loops++; if (isDwarfAttack(this.clip)) this.clip = 'idle' }
    }
    if (this.clip === 'smoke' && this.frame === 4 && this.age === 0) {
      this.smokeAge = 0; this.smokeOrigin = { x: this.x, facing: this.facing }
    }
    if(this.clip==='molotov'&&this.age===0){
      if(this.frame===MOLOTOV_RULES.igniteFrame)this.motionCue={id:++this.cueId,kind:'ignite'}
      if(this.frame===MOLOTOV_RULES.releaseFrame&&!this.resolved){
        this.resolved=true;const hand=art.animations.molotov.release
        this.projectile={x:this.x+hand.x*this.facing,height:hand.height,vx:MOLOTOV_RULES.speed*this.facing,vy:MOLOTOV_RULES.lift,age:0,facing:this.facing}
        this.motionCue={id:++this.cueId,kind:'release'}
      }
    }
    if (isDwarfAttack(this.clip) && this.clip !== 'molotov' && this.frame === 4 && !this.resolved && (this.clip !== 'smoke' || this.age >= SMOKE_RULES.travelTicks)) {
      this.resolved = true
      const contact = dwarfContact(this.clip), distance = (this.targetX - this.x) * this.facing
      // Training dummy's near surface is 10px before its root. No remote hits.
      const inRange = distance > 0 && Math.abs(distance - 10 - contact.x) <= (this.clip === 'smoke' ? 15 : 8)
      const smoke = this.clip === 'smoke'
      let result: DwarfEvent['result'] = 'miss'
      if (inRange && !this.targetBurn && this.defense !== 'miss' && !(smoke && (this.defense === 'duck' || this.immunity > 0 || this.daze > 0))) {
        result = this.defense === 'block' ? 'block' : smoke ? 'daze' : 'hit'
      }
      const pause = result === 'miss' ? 0 : result === 'block' ? 3 : smoke ? 3 : heavy(this.clip) ? 10 : 6
      this.hitstop = pause
      if (result === 'hit') { this.hits++; this.reaction = heavy(this.clip) ? 24 : 16; this.daze = 0 }
      if (result === 'block') this.reaction = 8
      if (result === 'daze') { this.daze = SMOKE_RULES.dazeTicks; this.immunity = SMOKE_RULES.immunityTicks }
      this.lastEvent = { id: ++this.eventId, clip: this.clip, result, x: this.x + contact.x * this.facing, height: contact.height, pause }
    }
  }
}
