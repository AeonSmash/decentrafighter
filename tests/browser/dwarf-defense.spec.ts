import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='review/ember-dwarf-defense-v1/browser'
test('defensive animation playback, connected recovery, held controls and keyboard jump',async({page})=>{
 test.setTimeout(100000);mkdirSync(out,{recursive:true});const errors:string[]=[],observations:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));await page.goto('/ember-dwarf.html?defense=1')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot?.().ready)
 await page.locator('#sound').click();await page.locator('#guides').uncheck()
 expect((await page.evaluate(()=>(window as any).dwarfSnapshot())).loadedAtlases).toBe(8)
 for(const facing of [1,-1]){
  if(facing===-1)await page.locator('#mirror').click()
  for(const clip of ['crouch','block-high','block-low','jump','hit-body','hit-head','knockdown','get-up']){
   await page.locator(`[data-clip="${clip}"]`).click()
   await page.waitForFunction(clip=>{const s=(window as any).dwarfSnapshot();return s.clip===clip&&s.frame>=2},clip)
   await page.locator('#stage').screenshot({path:`${out}/${clip}-${facing}.png`})
   if(clip==='knockdown')await page.waitForFunction(()=>(window as any).dwarfSnapshot().clip==='get-up')
   await page.waitForFunction(()=>(window as any).dwarfSnapshot().clip==='idle')
   const s=await page.evaluate(()=>(window as any).dwarfSnapshot());expect(s.facing).toBe(facing);expect(s.height).toBe(0);observations.push({clip,...s})
   await page.locator('#play').click()
  }
 }
 await page.locator('[data-clip="idle"]').click();await page.locator('#stage').click()
 await page.keyboard.down('s');await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.clip==='crouch'&&s.bodyPhase==='hold'})
 await page.keyboard.down('Shift');await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.clip==='block-low'&&s.bodyPhase==='hold'})
 await page.keyboard.press('b');await page.waitForFunction(()=>(window as any).dwarfSnapshot().bodyCue?.kind==='block')
 await page.keyboard.up('s');await page.keyboard.up('Shift');await page.waitForFunction(()=>(window as any).dwarfSnapshot().clip==='idle')
 await page.keyboard.press('w');await page.waitForFunction(()=>(window as any).dwarfSnapshot().height>20)
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().clip==='idle')
 await page.keyboard.down('ArrowRight');await page.waitForFunction(()=>(window as any).dwarfSnapshot().x>2);await page.keyboard.up('ArrowRight')
 await page.keyboard.down('Shift');await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.clip==='block-high'&&s.bodyPhase==='hold'});await page.keyboard.up('Shift')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().clip==='idle')
 const final=await page.evaluate(()=>(window as any).dwarfSnapshot());expect(errors).toEqual([]);expect(final.playbackErrors).toEqual([])
 writeFileSync(`${out}/observations.json`,JSON.stringify({errors,observations,final},null,2))
})
