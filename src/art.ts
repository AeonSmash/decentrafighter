import {descentArt} from './descent-art'
import {descentPose} from '../vendor/ruwa/src/combat/descent'
import {grappleArt,grapplePose} from './grapple-art'
import {throwArt,throwPose,tendaiThrowContentHash} from './paired-throw-art'
import manifest from './art/tendai.json'
import unifiedManifest from './art/tendai-unified.json'
import {TendaiUnifiedSelection,unifiedPairedPose} from './tendai-unified-selection'
import {TendaiUnifiedTransitions} from './tendai-unified-transitions'
import {selectPilotSprite,SpriteLocomotion,SpritePunchTransitions,SpriteCrouchTransitions,SpriteTurnTransitions,type SpriteAtlas,type SpriteReview,type SpriteSelection} from '../vendor/ruwa/src/pilot/sprite-timing'
import {TendaiTransitions} from './tendai-transitions'
import type {PilotFighter} from '../vendor/ruwa/src/combat/runtime'
export const legacyArt={...manifest,sources:{...manifest.sources,'uppercut-descent':{folder:'tendai-descent-v1',origin:{x:96,y:168}},'grapple-strikes':{folder:'grapple-strikes-v1',origin:{x:96,y:168}},'paired-throw':{folder:'paired-throws-v1',origin:{x:96,y:168}}},review:{...manifest.review,clips:{...manifest.review.clips,'uppercut-descent':{contentHash:descentArt.tendai.sha256,verdict:'pilot-candidate',ownerVisualApproval:'pending',frameOffsets:descentArt.tendai.frames.map(()=>({x:0,y:0})),notes:['Original aerial continuation and kneeling ground punch; coordinated reaction and hitstop.']},'grapple-strikes':{contentHash:grappleArt.tendai.sha256,verdict:'pilot-candidate',ownerVisualApproval:'pending',frameOffsets:grappleArt.tendai.frames.map(()=>({x:0,y:0})),notes:['Original short-range grapple poses; paired clock and per-hit recoil.']},'paired-throw':{contentHash:tendaiThrowContentHash,verdict:'pilot-candidate',ownerVisualApproval:'pending',frameOffsets:throwArt.characters.tendai.frames.map(()=>({x:0,y:0})),notes:['Dedicated paired throw poses; shared grab clock and measured grip registration.']}}},animations:{...manifest.animations,'uppercut-descent':{fps:15,loop:false,contentHash:descentArt.tendai.sha256,frames:descentArt.tendai.frames},'grapple-strikes':{fps:15,loop:false,contentHash:grappleArt.tendai.sha256,frames:grappleArt.tendai.frames},'paired-throw':{fps:10,loop:false,contentHash:tendaiThrowContentHash,frames:throwArt.characters.tendai.frames}}}
export const art=unifiedManifest
export const unifiedArt=unifiedManifest
export class LegacyFighterArt {
  locomotion=new SpriteLocomotion(); punches=new SpritePunchTransitions(); crouches=new SpriteCrouchTransitions();turns=new SpriteTurnTransitions()
  private flow=new TendaiTransitions()
  private cached=new WeakMap<PilotFighter,{tick:number;selection:SpriteSelection|null}>()
  private wasPaired=false
  sample(f:PilotFighter,tick:number,frozen=false){
    if(f.descentMotion){this.wasPaired=true;return {clip:'uppercut-descent',frame:descentPose(f.descentMotion),offsetX:0,offsetY:0}}
    const grapple=grapplePose(f);if(grapple!==null){this.wasPaired=true;return {clip:'grapple-strikes',frame:grapple,offsetX:0,offsetY:0}}
    const paired=throwPose(f);if(paired!==null){this.wasPaired=true;return {clip:'paired-throw',frame:paired,offsetX:0,offsetY:0}}
    // The authored kip-up already turns into guard. Do not replay an obsolete
    // pre-grab facing transition when ordinary locomotion resumes.
    if(this.wasPaired){this.wasPaired=false;this.locomotion=new SpriteLocomotion();this.punches=new SpritePunchTransitions();this.crouches=new SpriteCrouchTransitions();this.turns=new SpriteTurnTransitions();this.flow=new TendaiTransitions();this.cached=new WeakMap()}
    const previous=this.cached.get(f);if(previous?.tick===tick)return previous.selection
    const atlas=manifest as SpriteAtlas,review=manifest.review as SpriteReview
    const base=selectPilotSprite(f,tick,atlas,review,this.flow.walkDistance(f,tick,this.locomotion.sample(f,tick,frozen)),this.locomotion.idleTick(f,tick,frozen),this.locomotion.isBlocked(f))
    const selected=this.turns.sample(f,tick,atlas,review,this.crouches.sample(f,tick,atlas,review,this.punches.sample(f,tick,atlas,review,base),frozen),frozen)
    const selection=this.flow.sample(f,tick,selected,frozen)
    this.cached.set(f,{tick,selection});return selection
  }
}

/** Complete replacement, selected by one shared adapter in every viewer. */
export class UnifiedFighterArt {
 private locomotion=new SpriteLocomotion()
 private crouches=new SpriteCrouchTransitions()
 private turns=new SpriteTurnTransitions()
 private unified=new TendaiUnifiedSelection()
 private transitions=new TendaiUnifiedTransitions()
 private paired=new WeakSet<PilotFighter>()
 private cached=new WeakMap<PilotFighter,{tick:number;selection:SpriteSelection|null}>()
 sample(f:PilotFighter,tick:number,frozen=false){
  const last=this.cached.get(f);if(last?.tick===tick)return last.selection
  const pair=unifiedPairedPose(f)
  if(pair)this.paired.add(f)
  else if(this.paired.has(f)){this.paired.delete(f);this.turns.clear();this.crouches.clear();this.locomotion.clear()}
  const atlas=unifiedManifest as SpriteAtlas,review=unifiedManifest.review as SpriteReview
  const base=pair??selectPilotSprite(f,tick,atlas,review,this.locomotion.sample(f,tick,frozen),this.locomotion.idleTick(f,tick,frozen),this.locomotion.isBlocked(f))
  const selected=pair??this.turns.sample(f,tick,atlas,review,this.crouches.sample(f,tick,atlas,review,base,frozen),frozen)
  const selection=selected?this.transitions.sample(f,tick,this.unified.sample(f,tick,selected,frozen),frozen):null
  this.cached.set(f,{tick,selection});return selection
 }
}
export class FighterArt extends UnifiedFighterArt {}
