import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/tendai-identity-v2'

test('installed defensive art displays every corrected frame in both facings',async({page})=>{
 mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/');await page.getByRole('button',{name:'Tendai animation review',exact:true}).click()
 const clips=['walk-back','turn','guard','block-high','block-low','hurt','hurt-heavy','hurt-air','knockdown','getup','floor-impact','downed','defeat','landing','landing-committed','crouch-transition','low-guard','grabbed-thrown']
 let count=0
 for(const clip of clips){
  await page.selectOption('#clip',clip)
  await page.waitForFunction(name=>document.querySelector('#review-status')!.textContent!.startsWith(name+' ·'),clip)
  const max=Number(await page.locator('#frame').getAttribute('max'))
  for(let i=0;i<=max;i++){
   await page.locator('#frame').evaluate((el,i)=>{(el as HTMLInputElement).value=String(i);el.dispatchEvent(new Event('input'))},i)
   await page.waitForFunction(i=>document.querySelector('#review-status')!.textContent!.includes(`frame ${i+1}/`),i)
   count++
   if(['walk-back','hurt-heavy','getup'].includes(clip)&&i===Math.floor(max/2))await page.screenshot({path:`${dir}/${clip}-mirrored.png`,fullPage:true})
  }
 }
 expect(count).toBe(98);expect(errors).toEqual([])
 writeFileSync(`${dir}/browser-frames.json`,JSON.stringify({clips,frameReferences:count,pageErrors:errors},null,2))
})

test('throne retreat and actual incoming damage remain playable with corrected art',async({page})=>{
 test.setTimeout(60000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>{const s=(window as any).blockoutSnapshot().duel;return s.phase==='fighting'&&s.openingCue===null})
 const snap=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 await page.keyboard.down('d');await page.waitForTimeout(500);await page.keyboard.up('d')
 const forward=await snap()
 await page.keyboard.down('a');await page.waitForTimeout(220)
 const retreat=await snap();expect(retreat.actors[0].x).toBeLessThan(forward.actors[0].x)
 await page.screenshot({path:`${dir}/throne-retreat.png`});await page.keyboard.up('a')
 await page.waitForFunction(()=>{const s=(window as any).blockoutSnapshot().duel;return s.actors[0].hp<140&&s.actors[0].stun>0},{},{timeout:35000})
 await page.screenshot({path:`${dir}/throne-reaction.png`})
 const hit=await snap();expect(hit.events.some((e:any)=>e.kind==='hit'&&e.actor!==0)).toBe(true)
 await page.waitForFunction(()=>{const f=(window as any).blockoutSnapshot().duel.actors[0];return !f.stun&&!f.knockdown&&f.hp>0})
 await page.keyboard.press('q')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='action'&&e.actor===0))
 const result=await snap();expect(result.model.error).toBe('');expect(errors).toEqual([])
 writeFileSync(`${dir}/throne-playback.json`,JSON.stringify({forward,retreat,hit,result,pageErrors:errors},null,2))
})
