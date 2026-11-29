import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='review/ember-dwarf-molotov-v1/browser'
test('Molotov lighting, release, flight and impact in both directions; block and floor miss',async({page})=>{
 mkdirSync(out,{recursive:true});const errors:string[]=[],captures:any[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/ember-dwarf.html?molotov=1');await page.waitForFunction(()=>(window as any).dwarfSnapshot?.().ready)
 await page.locator('#sound').click()
 const audio=await page.evaluate(async()=>{const c=new AudioContext(),result=[];for(const name of ['molotov-ignite','molotov-release','molotov-impact']){const r=await fetch('/audio/ember-dwarf-v1/'+name+'.ogg');if(!r.ok)throw Error(name);const b=await c.decodeAudioData(await r.arrayBuffer());result.push({name,duration:b.duration})}await c.close();return result})
 for(const facing of [1,-1]){
  if(facing===-1)await page.locator('#mirror').click()
  await page.locator('#speed').selectOption('0.25');await page.locator('[data-clip="molotov"]').click()
  await page.waitForFunction(()=>{const s=(window as any).dwarfSnapshot();return s.clip==='molotov'&&s.frame===2})
  await page.locator('#play').click();await page.locator('#stage').screenshot({path:`${out}/lighting-${facing}.png`})
  await page.locator('#scrub').fill('6');await page.locator('#effects').uncheck();await page.locator('#stage').screenshot({path:`${out}/release-pose-${facing}.png`});await page.locator('#effects').check()
  await page.locator('[data-clip="molotov"]').click();await page.waitForFunction(()=>{const p=(window as any).dwarfSnapshot().projectile;return p&&p.age>=7&&p.age<=12})
  await page.locator('#play').click();captures.push(await page.evaluate(()=>(window as any).dwarfSnapshot()));await page.locator('#stage').screenshot({path:`${out}/flight-${facing}.png`})
  await page.locator('#speed').selectOption('1')
  for(const defense of ['hit','block','miss']){
   await page.locator('#defense').selectOption(defense);await page.locator('[data-clip="molotov"]').click()
   await page.waitForFunction(()=>!!(window as any).dwarfSnapshot().impact)
   await page.locator('#play').click();const s=await page.evaluate(()=>(window as any).dwarfSnapshot());captures.push(s);expect(s.impact.result).toBe(defense)
   expect(s.projectile).toBeUndefined();if(defense==='miss'){expect(s.hitstop).toBe(0);expect(s.impact.height).toBe(0)}
   await page.locator('#stage').screenshot({path:`${out}/${defense}-${facing}.png`})
   await page.locator('#play').click();await page.waitForFunction(()=>{const i=(window as any).dwarfSnapshot().impact;return i&&i.age>=10&&i.age<22})
   await page.locator('#play').click();await page.locator('#stage').screenshot({path:`${out}/${defense}-flames-${facing}.png`})
  }
 }
 const events=(await page.evaluate(()=>(window as any).dwarfSnapshot())).lastEvent?.id??0
 await page.locator('#defense').selectOption('hit');await page.locator('[data-clip="idle"]').click();await page.locator('#stage').click()
 await page.keyboard.down('Digit4');await page.waitForFunction(n=>((window as any).dwarfSnapshot().lastEvent?.id??0)>n,events)
 await page.waitForFunction(()=>(window as any).dwarfSnapshot().molotovCooldown===0)
 const done=await page.evaluate(()=>(window as any).dwarfSnapshot());await page.keyboard.up('Digit4');expect(done.lastEvent.id).toBe(events+1);expect(done.projectile).toBeUndefined()
 expect(done.playbackErrors).toEqual([]);expect(errors).toEqual([])
 writeFileSync(`${out}/observations.json`,JSON.stringify({errors,audio,captures},null,2))
})
