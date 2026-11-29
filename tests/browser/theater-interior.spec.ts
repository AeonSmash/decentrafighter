import {test,expect} from '@playwright/test'
import {writeFileSync,mkdirSync} from 'node:fs'
const dir=process.env.THEATER_REVIEW_DIR??'review/theater-interior-v1'

test('finished theater routes, shared textures and four roster choices render without errors',async({page})=>{
 test.setTimeout(90000);mkdirSync(dir,{recursive:true});const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.setViewportSize({width:1600,height:1000})
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready&&(window as any).blockoutSnapshot().theaterReady)
 await page.locator('.menu-exit').click()
 for(const view of ['throne','hall','overview','west','east','upper','lower','backstage']){
  await page.locator(`[data-view="${view}"]`).click();await page.waitForTimeout(200)
  const s=await page.evaluate(()=>(window as any).blockoutSnapshot());records.push(s)
  expect(s.finishedTheater).toBe(true);expect(s.architectureSurfaces).toBeLessThanOrEqual(100);expect(s.renderCalls).toBeLessThan(100)
  expect(s.textureImages).toBeLessThanOrEqual(9) // Five environment maps, preview and optional relief.
  await page.locator('#viewport').screenshot({path:`${dir}/${view}.png`})
  if(view==='throne'){
   await page.locator('#lights').click();await expect(page.locator('#lights')).toHaveText('Spotlights: off');await page.waitForTimeout(200)
   await page.locator('#viewport').screenshot({path:`${dir}/throne-lights-off.png`})
   await page.locator('#lights').click();await expect(page.locator('#lights')).toHaveText('Spotlights: on')
  }
 }
 await page.locator('#service').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().theaterReady&&(window as any).blockoutSnapshot().passageOpen)
 await page.locator('#service').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().theaterReady&&!(window as any).blockoutSnapshot().passageOpen)
 await page.locator('[data-view="throne"]').click();await page.locator('#open-fighter-select').click()
 for(const fighter of ['tendai','ember-dwarf','ontherise','chrono-t']){
  await page.locator(`[data-fighter="${fighter}"]`).click();await expect(page.locator('#start-throne-fight')).toBeEnabled();await page.locator('#start-throne-fight').click()
  await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
  await page.waitForTimeout(900) // Let the FIGHT graphic clear before judging sprite lighting.
  await page.keyboard.down('s');await page.keyboard.press('Space',{delay:50});await page.keyboard.up('s');await page.waitForTimeout(250)
  const s=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(s.duel.fighter).toBe(fighter);expect(s.duel.events.some((e:any)=>e.kind==='action')).toBe(true)
  expect(s.renderCalls).toBeLessThan(150);expect(Number.isFinite(s.curtainY)).toBe(true);records.push(s)
  await page.locator('#viewport').screenshot({path:`${dir}/fight-${fighter}.png`})
  await page.locator('#leave-throne-fight').click();await expect(page.getByLabel('distance',{exact:true})).toBeDisabled()
 }
 expect(errors).toEqual([]);writeFileSync(`${dir}/browser.json`,JSON.stringify({errors,records,note:'Headless Chrome render counts; not native DCL performance or a crowd test.'},null,2))
})

test('legacy scale study remains adjustable without changing the finished geometry',async({page})=>{
 await page.goto('/blockout.html?blockout=1');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.locator('.menu-exit').click();await page.getByLabel('distance',{exact:true}).fill('210')
 expect(await page.evaluate(()=>(window as any).blockoutSnapshot().config.distance)).toBe(210)
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().theaterReady)
 expect(await page.evaluate(()=>(window as any).blockoutSnapshot().config.distance)).toBe(180)
})
