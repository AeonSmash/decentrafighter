import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('Twin Tempest uses Space throughout, real impacts and a clean partner return',async({page})=>{
 test.setTimeout(180000);const errors:string[]=[],runs:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)})
 await page.goto('/ontherise.html');await page.waitForFunction(()=>(window as any).ontheriseReview?.().ready)
 await page.locator('#sound').click()
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#attack').click()
   const contacts:any[]=[]
   for(let n=1;n<=12;n++){
    if(n>1){await page.waitForFunction(n=>{const r=(window as any).ontheriseReview();return r.cue?.open&&r.cue.next===n&&!r.hitStop&&!r.pair.pending},n);await page.keyboard.press('Space')}
    await page.waitForFunction(n=>{const r=(window as any).ontheriseReview();return r.events.filter((e:any)=>e.kind==='hit').length===n&&r.hitStop>0},n)
    const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.enemy.impact.age).toBe(0)
    contacts.push({n,hero:r.hero.twinMotion,enemy:r.enemyPose,partner:r.partner,receipt:r.events.filter((e:any)=>e.kind==='hit').at(-1),a:{x:r.hero.x,y:r.hero.y},b:{x:r.enemy.x,y:r.enemy.y}})
    if([2,6,7,8,9,10,11,12].includes(n))await page.screenshot({path:`review/ontherise-twin-tempest-v1/hit-${n}-${enemy}-${dir}.png`})
   }
   await page.waitForFunction(()=>{const r=(window as any).ontheriseReview();return !r.pair&&r.partner.mounted&&!r.hero.attack})
   const r=await page.evaluate(()=>(window as any).ontheriseReview());expect(r.enemy.hp).toBe(123);expect(r.played).toHaveLength(12);expect(r.partner.facing).toBe(-r.hero.facing)
   runs.push({dir,enemy,contacts,end:r.partner})
  }
 }
 expect(errors).toEqual([]);expect(await page.evaluate(()=>(window as any).ontheriseReview().audioErrors)).toEqual([])
 writeFileSync('review/ontherise-twin-tempest-v1/browser.json',JSON.stringify({errors,runs},null,2))
})
