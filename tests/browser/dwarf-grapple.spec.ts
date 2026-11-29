import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='review/ember-dwarf-grapple-v1/browser'
test('paired dwarf throws, mirror, escape, miss, real Space input and pose scrub',async({page})=>{
 test.setTimeout(90000);mkdirSync(out,{recursive:true});const errors:string[]=[],observations:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));await page.goto('/ember-dwarf.html?grapple=1')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot?.().ready)
 await page.locator('#sound').click();await page.locator('#guides').uncheck();await page.locator('#effects').uncheck()
 for(const face of [1,-1]){
  if(face===-1)await page.locator('#mirror').click()
  await page.locator('[data-clip="throw"]').click()
  await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.grapple.phase==='hold'})
  await page.locator('#stage').screenshot({path:`${out}/grip-${face}.png`})
  await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.clip==='throw'&&s.frame>=3&&s.frame<5})
  await page.locator('#stage').screenshot({path:`${out}/turn-${face}.png`})
  await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='down')
  await page.locator('#stage').screenshot({path:`${out}/impact-${face}.png`})
  await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.clip==='idle'&&s.grapple.phase==='idle'})
  const s=await page.evaluate(()=>(window as any).dwarfSnapshot());expect(s.facing).toBe(-face);expect(s.loadedAtlases).toBe(8);expect(s.lastEvent.clip).toBe('throw');observations.push(s)
  await page.locator('#play').click()
 }
 await page.locator('#effects').check()
 await page.locator('#escape-grip').check();await page.locator('[data-clip="throw"]').click()
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='escape')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='idle')
 expect((await page.evaluate(()=>(window as any).dwarfSnapshot())).lastEvent).toBeUndefined()
 await page.locator('#escape-grip').uncheck()
 await page.locator('#defense').selectOption('miss');await page.waitForFunction(()=>(window as any).dwarfSnapshot().clip==='idle')
 expect((await page.evaluate(()=>(window as any).dwarfSnapshot())).lastEvent).toBeUndefined()
 await page.locator('#defense').selectOption('hit');await page.locator('[data-clip="grab"]').click()
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='hold')
 await page.locator('#stage').click();await page.keyboard.press('Space')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='down')
 await page.locator('#stage').screenshot({path:`${out}/keyboard-impact.png`})
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='idle')
 for(let frame=0;frame<10;frame++){
  await page.locator('#scrub').fill(String(frame));const s=await page.evaluate(()=>(window as any).dwarfSnapshot())
  expect(s.clip).toBe('throw');expect(s.frame).toBe(frame);expect(s.playing).toBe(false)
  await page.locator('#stage').screenshot({path:`${out}/pose-${frame}.png`})
 }
 // A fresh G uses actual spacing after an escaped hold, rather than a demo-only input.
 await page.locator('[data-clip="grab"]').click();await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='hold')
 await page.locator('#release-grip').click();await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='idle')
 await page.locator('[data-clip="idle"]').click();await page.locator('#stage').click()
 await page.keyboard.down('ArrowLeft');await page.waitForFunction(()=>(window as any).dwarfSnapshot().x<-20);await page.keyboard.up('ArrowLeft')
 await page.keyboard.press('g');await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='hold')
 await page.keyboard.press('Space');await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='down')
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().grapple.phase==='idle')
 const final=await page.evaluate(()=>(window as any).dwarfSnapshot());expect(errors).toEqual([]);expect(final.playbackErrors).toEqual([])
 writeFileSync(`${out}/observations.json`,JSON.stringify({errors,observations,final},null,2))
})
