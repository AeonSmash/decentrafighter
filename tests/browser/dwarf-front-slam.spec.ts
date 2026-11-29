import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'

test('descending hits, front-flip grip and floor slam render for each enemy in both directions',async({page})=>{
 test.setTimeout(120000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/fire-specials.html');await page.waitForFunction(()=>(window as any).fireReview?.().ready)
 const receipts:any[]=[]
 for(const mirrored of [false,true]){
  if(mirrored)await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#replay').click()
   for(const hit of [7,8]){
    await page.waitForFunction(n=>(window as any).fireReview().aerial?.hits===n,hit)
    if(enemy==='1')await page.screenshot({path:`review/dwarf-front-slam-v1/hit-${hit}-${mirrored?'left':'right'}.png`})
   }
   await page.waitForFunction(()=>{const r=(window as any).fireReview();return r.aerial?.beat===9&&r.aerial.t>=16&&r.aerial.t<24})
   const turn=await page.evaluate(()=>(window as any).fireReview())
   expect(turn.hero.dwarfAerialMotion.clip).toBe('front-slam');expect(Math.abs(turn.enemy.dwarfAerialMotion.angle)).toBeGreaterThan(1)
   expect(turn.aerial.hits).toBe(8)
   await page.screenshot({path:`review/dwarf-front-slam-v1/turn-${enemy}-${mirrored?'left':'right'}.png`})
   await page.waitForFunction(()=>(window as any).fireReview().aerial?.hits===9)
   const slam=await page.evaluate(()=>(window as any).fireReview());expect(slam.enemy.y).toBe(0);expect(slam.enemy.dwarfAerialMotion.angle).toBe(0)
   await page.screenshot({path:`review/dwarf-front-slam-v1/slam-${enemy}-${mirrored?'left':'right'}.png`})
   await page.waitForFunction(()=>(window as any).fireReview().aerial?.hits===12)
   await expect(page.locator('#dwarf-chain-cue')).toContainText('12 HITS! SKYBREAKER!')
   const r=await page.evaluate(()=>(window as any).fireReview());const hits=r.events.filter((e:any)=>e.kind==='hit'&&e.chain)
   expect(hits.map((e:any)=>e.combo)).toEqual(Array.from({length:12},(_,i)=>i+1));expect(hits[7].y).toBeLessThan(hits[6].y-25)
   receipts.push({enemy,mirrored,hits:hits.map((e:any)=>({combo:e.combo,y:e.y,frame:e.frame}))})
  }
 }
 expect(errors).toEqual([]);writeFileSync('review/dwarf-front-slam-v1/browser.json',JSON.stringify({errors,receipts},null,2))
})
