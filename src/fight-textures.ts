import {detailTexturePaths} from './roster-detail'
import {art} from './art'
import {dwarfArt} from './dwarf-fighter-art'
import {riseSheets} from './ontherise-live'
import {chronoSheets} from './chrono-live'
import {empressSheets} from './empress-live'
import {spriteClips} from './cast-sprites'
import {counterweightClips} from './counterweight-motion'
import {marionetteClips} from './marionette-motion'
import {throwArt} from './paired-throw-art'
import {grappleArt} from './grapple-art'
import {descentArt} from './descent-art'
import type {PlayableFighter} from './playable-fighter'

const sheets=(value:unknown):string[]=>!value||typeof value!=='object'?[]:Object.entries(value).flatMap(([k,v])=>k==='sheet'&&typeof v==='string'?[v]:sheets(v))
const unique=(values:string[])=>[...new Set(values)]
const banks:Record<PlayableFighter,string[]>={
 tendai:unique(sheets(art.animations)),
 'ember-dwarf':unique(sheets(dwarfArt)).map(s=>(s==='dwarf-air.png'||s==='dwarf-roundhouse.png'?'shared-kicks-v1/':'ember-dwarf-v1/')+s),
 ontherise:Object.keys(riseSheets),'chrono-t':Object.keys(chronoSheets),'empress-trash':Object.keys(empressSheets)
}
const receiverIds=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
const enemies=unique(sheets({normal:spriteClips('curtain-rigger'),counterweightClips,marionetteClips,receivers:receiverIds.map(id=>({throws:throwArt.characters[id],grapple:grappleArt[id],descent:descentArt[id]}))})).map(s=>'marionette-sprites/'+s)
const resolved=Object.fromEntries(Object.entries(banks).map(([id,paths])=>[id,detailTexturePaths(paths).map(s=>'assets/art/'+s)])) as Record<PlayableFighter,string[]>
const enemyPaths=detailTexturePaths(enemies).map(s=>'assets/art/'+s)
const fights=Object.fromEntries(Object.entries(resolved).map(([id,paths])=>[id,unique([...paths,...enemyPaths,'assets/art/effects/fire-v3.png'])])) as Record<PlayableFighter,string[]>
export const fighterTexturePaths=(fighter:PlayableFighter)=>resolved[fighter]
/** Prime all three encounters and paired receiver poses before the countdown. */
export const fightTexturePaths=(fighter:PlayableFighter)=>fights[fighter]
