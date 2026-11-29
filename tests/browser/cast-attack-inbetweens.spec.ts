import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

test('eight live cast attacks play three normal-speed loops in both facings',async({page})=>{
 test.setTimeout(90000)
 const dir='review/cast-attack-inbetweens-v1/browser';mkdirSync(dir,{recursive:true})
 const errors:string[]=[],records:any[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/sprites.html?attacks=1')
 await page.waitForFunction(()=>(window as any).spriteSnapshot?.().ready)
 for(const [actor,clips] of Object.entries({'curtain-rigger':['Jab','Sweep','Lunge'],'counterweight-rigger':['Drop','Floorbreaker'],'midnight-marionette':['Cut','Slam','Scythe']})){
  await page.locator('#character').selectOption(actor)
  for(const clip of clips)for(let direction=0;direction<2;direction++){
   await page.locator('#clip').selectOption(clip)
   await page.locator('#scrub').fill('0')
   if(direction===1)await page.locator('#flip').click()
   await page.locator('#play').click()
   await page.waitForFunction(()=>(window as any).spriteSnapshot().loops>=3)
   await page.locator('#play').click()
   const snapshot=await page.evaluate(()=>(window as any).spriteSnapshot())
   expect(snapshot.error).toBe('');expect(snapshot.comparing).toBe(true)
   records.push({actor,clip,facing:snapshot.facing,loops:snapshot.loops})
   // Inspect every newly inserted exposure, including the short startup poses.
   const duration=Number(await page.locator('#scrub').getAttribute('max'))+1,seen=new Set<number>()
   for(let tick=0;tick<duration;tick++){
    await page.locator('#scrub').fill(String(tick))
    const s=await page.evaluate(()=>(window as any).spriteSnapshot())
    if(s.frame.pose>=300&&!seen.has(s.frame.pose)){
     seen.add(s.frame.pose);await page.screenshot({path:`${dir}/${actor}-${clip}-${s.facing}-${s.frame.pose}.png`})
    }
   }
   expect(seen.size).toBe(2)
   if(direction===1)await page.locator('#flip').click()
  }
 }
 expect(errors).toEqual([])
 writeFileSync(`${dir}/playback.json`,JSON.stringify({records,errors,scope:'Art playback at 2.25x; simulation contact tests run separately. Native throne and owner acceptance pending.'},null,2))
})
