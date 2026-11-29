import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='review/ember-dwarf-v1/browser'
test('dwarf artwork, contact drill, smoke counter and keyboard movement',async({page})=>{
 mkdirSync(out,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/ember-dwarf.html');await page.waitForFunction(()=> (window as any).dwarfSnapshot?.().ready)
 const captures:any[]=[]
 for(const facing of [1,-1]){
  if(facing===-1)await page.locator('#mirror').click()
  for(const clip of ['idle','walk','walk-back','jab','hook','light-kick','heavy-kick','smoke']){
   await page.locator(`[data-clip="${clip}"]`).click()
   if(['idle','walk','walk-back'].includes(clip)){
    const start=(await page.evaluate(()=>(window as any).dwarfSnapshot())).loops
    await page.waitForFunction(n=>(window as any).dwarfSnapshot().loops>=n+3,start)
   }else await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.frame===4&&s.hitstop>0})
   await page.locator('#play').click()
   const snap=await page.evaluate(()=>(window as any).dwarfSnapshot());captures.push(snap)
   if(!['idle','walk','walk-back'].includes(clip))expect(snap.lastEvent.result).toBe(clip==='smoke'?'daze':'hit')
   await page.locator('#stage').screenshot({path:`${out}/${clip}-${facing}.png`})
  }
 }
 await page.locator('#defense').selectOption('duck');await page.locator('[data-clip="smoke"]').click()
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().lastEvent?.result==='miss')
 expect((await page.evaluate(()=>(window as any).dwarfSnapshot())).daze).toBe(0)
 await page.locator('#defense').selectOption('block');await page.locator('[data-clip="hook"]').click()
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().lastEvent?.result==='block')
 await page.locator('#defense').selectOption('hit');await page.locator('[data-clip="idle"]').click()
 await page.locator('#stage').click();await page.keyboard.down('ArrowRight');await page.waitForFunction(()=>(window as any).dwarfSnapshot().x>10);await page.keyboard.up('ArrowRight')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().clip==='idle')
 expect(errors).toEqual([]);writeFileSync(`${out}/observations.json`,JSON.stringify({errors,captures},null,2))
})

test('dwarf Ogg contact cues decode and play from a user gesture',async({page})=>{
 await page.goto('/ember-dwarf.html');await page.waitForFunction(()=>(window as any).dwarfSnapshot?.().ready)
 await page.locator('#sound').click()
 const clips=await page.evaluate(async()=>{
  const context=new AudioContext();const result=[]
  for(const name of ['light','heavy','block','swing','smoke']){
   const response=await fetch('/audio/ember-dwarf-v1/'+name+'.ogg');if(!response.ok)throw Error(name)
   const buffer=await context.decodeAudioData(await response.arrayBuffer());result.push({name,duration:buffer.duration,channels:buffer.numberOfChannels})
  }
  await context.close();return result
 })
 expect(clips.every(c=>c.duration>0&&c.duration<4)).toBe(true)
 await page.locator('[data-clip="heavy-kick"]').click();await page.waitForFunction(()=>(window as any).dwarfSnapshot().lastEvent?.result==='hit')
 expect((await page.evaluate(()=>(window as any).dwarfSnapshot())).playbackErrors).toEqual([])
 writeFileSync(`${out}/audio.json`,JSON.stringify(clips,null,2));await page.screenshot({path:`${out}/page.png`,fullPage:true})
})
