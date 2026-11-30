/** Enumerate the actual live selectors, including every paired receiver pose. */
import fs from 'node:fs'
import {spriteClips} from '../src/cast-sprites'
import {counterweightClips} from '../src/counterweight-motion'
import {marionetteClips} from '../src/marionette-motion'
import {throwArt} from '../src/paired-throw-art'
import {grappleArt} from '../src/grapple-art'
import {descentArt} from '../src/descent-art'
import {detailSprite} from '../src/roster-detail'

const characters=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
const rows=characters.flatMap((id,i)=>{
 const clips=i===0?spriteClips(id):i===1?counterweightClips:marionetteClips
 const groups={...Object.fromEntries(Object.entries(clips).map(([k,c])=>[k,c.frames])),Throws:throwArt.characters[id].frames,Clinch:grappleArt[id].frames,Air_Receiver:descentArt[id].frames}
 return Object.entries(groups).flatMap(([clip,frames])=>frames.map((cell,index)=>{
  const path='marionette-sprites/'+cell.sheet
  const sprite=detailSprite({path,cell,x:0,y:0,facing:1,angle:0,depth:0,rootY:168,width:1024,height:1024})
  if(!sprite.path.startsWith('roster-detail-v1/'))throw new Error(`Legacy fallback: ${id}/${clip}/${index}`)
  return {id,clip,index,ticks:'ticks' in cell?cell.ticks:null,source:{path,cell},sprite}
 }))
})
fs.mkdirSync('review/enemy-polish-v1',{recursive:true})
fs.writeFileSync('review/enemy-polish-v1/live-frames.json',JSON.stringify(rows,null,2)+'\n')
console.log(JSON.stringify({references:rows.length,perCharacter:Object.fromEntries(characters.map(id=>[id,rows.filter(r=>r.id===id).length]))}))
