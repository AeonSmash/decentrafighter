import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

const out='review/empress-royalty-v1'
test('normal-speed keyboard summon connects three times, recoils and retreats against every opponent in both facings',async({page})=>{
 test.setTimeout(90000);mkdirSync(out,{recursive:true});const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 await page.locator('#practice').selectOption('royalty')
 for(const dir of ['right','left']){
  if(dir==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#stage').focus()
   await page.keyboard.down('s');await page.keyboard.press('Space',{delay:30});await page.keyboard.up('s')
   const contacts=[]
   for(const strike of [1,2,3]){
    await page.waitForFunction(n=>{const r=(window as any).empressReview();return r.hitStop>0&&r.events.some((e:any)=>e.kind==='hit'&&e.strike===n&&e.id===r.enemy.impact?.id)},strike,{polling:'raf'})
    const r=await page.evaluate(()=>(window as any).empressReview());expect(r.enemyPose.clip).toMatch(/Hit|Fall|Knock|Down/i)
    contacts.push({strike,frame:r.hero.attack.frame,reaction:r.enemyPose.clip,hitStop:r.hitStop,view:r.view,event:r.events.find((e:any)=>e.id===r.enemy.impact?.id)})
    await page.locator('#stage').screenshot({path:`${out}/contact-${enemy}-${dir}-${strike}.png`})
   }
   await page.waitForFunction(()=>{const r=(window as any).empressReview();return r.view.phase==='retreating'&&r.view.raccoons.length>0})
   await page.locator('#stage').screenshot({path:`${out}/retreat-${enemy}-${dir}.png`})
   await page.waitForFunction(()=>{const r=(window as any).empressReview();return !r.hero.attack&&r.view.raccoons.length===0})
   const end=await page.evaluate(()=>(window as any).empressReview());expect(end.enemy.hp).toBe(152);expect(end.played.filter((e:any)=>e.kind==='hit').map((e:any)=>e.strike)).toEqual([1,2,3]);expect(end.audio.error).toBe('')
   records.push({dir,enemy,contacts,end:{hp:end.enemy.hp,view:end.view,played:end.played,audio:end.audio}})
  }
 }
 expect(errors).toEqual([]);writeFileSync(`${out}/browser.json`,JSON.stringify({errors,records},null,2))
})

test('guard, miss, interruption, KO, pause and held-key cleanup',async({page})=>{
 test.setTimeout(60000);const records=[]
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 await page.locator('#practice').selectOption('royalty')
 for(const response of ['block','miss','interrupt','ko']){
  await page.locator('#response').selectOption(response);await page.locator('#cast').click()
  await page.waitForFunction(()=>{const r=(window as any).empressReview();return r.tick>190&&!r.hero.attack&&!r.view.raccoons.length})
  const r=await page.evaluate(()=>(window as any).empressReview());records.push({response,view:r.view,hp:[r.hero.hp,r.enemy.hp],events:r.events})
  if(response==='block')expect(r.events.filter((e:any)=>e.kind==='block')).toHaveLength(1)
  if(response==='miss')expect(r.events.some((e:any)=>e.kind==='hit')).toBe(false)
  if(response==='interrupt'){expect(r.hero.hp).toBeLessThan(r.hero.maxHp);expect(r.events.some((e:any)=>e.kind==='hit'&&e.move==='raccoon-royalty')).toBe(false)}
  if(response==='ko')expect(r.enemy.hp).toBe(0)
 }
 await page.locator('#response').selectOption('hit');await page.locator('#stage').focus()
 await page.keyboard.down('s');await page.keyboard.down('Space')
 await page.waitForFunction(()=>(window as any).empressReview().view.raccoons.length>0)
 await page.locator('#pause').click();const before=await page.evaluate(()=>(window as any).empressReview());await page.waitForTimeout(200)
 expect((await page.evaluate(()=>(window as any).empressReview())).view).toEqual(before.view)
 await page.locator('#pause').click();await page.waitForTimeout(5000)
 const held=await page.evaluate(()=>(window as any).empressReview());expect(held.events.filter((e:any)=>e.kind==='action'&&e.move==='raccoon-royalty')).toHaveLength(1)
 await page.keyboard.up('Space');await page.keyboard.up('s');await page.locator('#reset').click()
 await page.locator('#stage').focus();await page.keyboard.press('Space');await page.waitForTimeout(100)
 expect((await page.evaluate(()=>(window as any).empressReview())).events.some((e:any)=>e.kind==='action'&&e.actor===0&&e.move==='black-heart')).toBe(true)
 writeFileSync(`${out}/outcomes.json`,JSON.stringify(records,null,2))
})
