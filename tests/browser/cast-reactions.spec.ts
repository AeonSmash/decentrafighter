import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

test('cast contact, recovery and get-up playback in both directions',async({page})=>{
 test.setTimeout(200000)
 const dir='review/cast-reactions-v1/browser';mkdirSync(dir,{recursive:true})
 const errors:string[]=[],records:any[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot?.().ready)
 await page.locator('#effects').uncheck()
 for(const enemy of ['1','2','3'])for(const facing of ['1','-1'])for(const move of ['lp','hp','lk','hk','low-hk','uppercut']){
  await page.locator('#enemy').selectOption(enemy);await page.locator('#facing').selectOption(facing);await page.locator('#technique').selectOption(move);await page.locator('#scenario').selectOption('hit')
  await page.locator('#scrub').fill('0');await page.locator('#play').click()
  await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=1)
  await page.locator('#play').click()
  const s=await page.evaluate(()=>(window as any).uppercutSnapshot());expect(s.error).toBe('')
  const hits=s.events.filter((e:any)=>e.kind==='hit');expect(hits.length).toBe(move==='uppercut'?3:1)
  for(const hit of hits){const impact=s.frames.find((f:any)=>f.receiver.impact?.id===hit.id&&f.receiver.impact.age===0);expect(impact).toBeTruthy();expect(impact.receiver.clip).toMatch(/^Hit_/)}
  records.push({enemy,facing,move,hits:hits.length,loops:s.loops,damage:180-s.frames.at(-1).enemy.hp})
  if(['hp','low-hk','uppercut'].includes(move)){
   const recovery=s.frames.findIndex((f:any)=>f.receiver.clip==='Get_Up'||f.receiver.pose>=400&&f.receiver.pose<404)
   expect(recovery).toBeGreaterThanOrEqual(0)
   await page.locator('#scrub').fill(String(recovery));await page.screenshot({path:`${dir}/${enemy}-${facing}-${move}-recovery.png`})
  }
  for(const scenario of ['guard','whiff']){
   await page.locator('#scenario').selectOption(scenario)
   const result=await page.evaluate(()=>(window as any).uppercutSnapshot())
   expect(result.events.filter((e:any)=>e.kind==='hit')).toHaveLength(0)
   if(scenario==='guard')expect(result.events.some((e:any)=>e.kind==='block')).toBe(true)
   else expect(result.events.some((e:any)=>e.kind==='block')).toBe(false)
  }
 }
 // Effects-on still displays the exact recoil on the first receipt.
 await page.locator('#scenario').selectOption('hit');await page.locator('#effects').check()
 const s=await page.evaluate(()=>(window as any).uppercutSnapshot()),impact=s.frames.findIndex((f:any)=>f.hitStop>0)
 await page.locator('#scrub').fill(String(impact));await page.screenshot({path:`${dir}/contact-effects-on.png`})
 expect(errors).toEqual([]);writeFileSync(`${dir}/playback.json`,JSON.stringify({records,errors,scenarios:108,nativeAcceptance:'pending'},null,2))
})
