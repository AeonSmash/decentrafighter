import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'

test('new specials and twelve actual hit-count graphics render against all enemies and mirrored',async({page})=>{
 test.setTimeout(90000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/fire-specials.html');await page.waitForFunction(()=>(window as any).fireReview?.().ready)
 const outcomes:any[]=[]
 for(const mirrored of [false,true]){
  if(mirrored)await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#replay').click()
   if(enemy==='1')for(const hit of [7,10]){
    await page.waitForFunction((n)=>{const r=(window as any).fireReview();return r.aerial?.hits===n},hit)
    await page.screenshot({path:`review/dwarf-aerial-v1/hit-${hit}-${mirrored?'left':'right'}.png`})
   }
   await page.waitForFunction(()=>{const r=(window as any).fireReview();return r.events.filter((e:any)=>e.kind==='hit'&&e.chain).length===12})
   await expect(page.locator('#dwarf-chain-cue')).toContainText('12 HITS! SKYBREAKER!')
   const r=await page.evaluate(()=>(window as any).fireReview());expect(r.events.filter((e:any)=>e.kind==='hit'&&e.chain).map((e:any)=>e.combo)).toEqual(Array.from({length:12},(_,i)=>i+1))
   await expect(page.locator('#dwarf-chain-cue img')).toHaveAttribute('src','/art/chain-counter/12.png')
   await page.screenshot({path:`review/dwarf-aerial-v1/chain-${enemy}-${mirrored?'left':'right'}.png`});outcomes.push({enemy,mirrored,hits:12,hp:r.enemy.hp})
   if(enemy==='1'){
    await page.waitForFunction(()=>{const p=(window as any).fireReview().aerial;return p?.stage==='flip'&&p.t>=8&&p.t<24})
    await page.screenshot({path:`review/dwarf-aerial-v1/backflip-${mirrored?'left':'right'}.png`})
   }
  }
  for(const move of ['ram','breath']){
   await page.locator('#move').selectOption(move);await page.locator('#replay').click()
   await page.waitForFunction(()=>{const r=(window as any).fireReview();return r.events.some((e:any)=>e.kind==='hit')})
   await page.locator('#pause').click();await page.screenshot({path:`review/dwarf-aerial-v1/${move}-${mirrored?'left':'right'}.png`})
   const r=await page.evaluate(()=>(window as any).fireReview());expect(r.enemy.hp).toBeLessThan(240);expect(r.hero.attack.move).toBe(move==='ram'?'dwarf-ram':'dwarf-breath')
   await page.locator('#pause').click()
  }
  await page.locator('#move').selectOption('chain')
 }
 expect(errors).toEqual([]);writeFileSync('review/dwarf-aerial-v1/browser.json',JSON.stringify({errors,outcomes},null,2))
})

test('live throne accepts dwarf neutral and directional special keys with updated hints',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=ember-dwarf');await expect(page.locator('#start-throne-fight')).toBeEnabled();await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 await page.keyboard.press('q');await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='action'&&e.move==='dwarf-call'))
 await expect(page.locator('#duel-audio-status')).toContainText('Chain:')
 await page.waitForTimeout(1200);await page.keyboard.down('d');await page.keyboard.press('q');await page.keyboard.up('d')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='action'&&e.move==='dwarf-ram'))
 await page.screenshot({path:'review/dwarf-aerial-v1/live-throne.png'})
 expect(errors).toEqual([])
})
