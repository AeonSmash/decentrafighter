import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/theater-exploration-v1'
test('new galleries, both gondola journeys, cancellation and fight handoff',async({page})=>{
 test.setTimeout(90000);mkdirSync(dir,{recursive:true});const errors:string[]=[],records:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.setViewportSize({width:1600,height:1000});await page.goto('/blockout.html')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready&&(window as any).blockoutSnapshot().theaterReady)
 await page.locator('.menu-exit').click()
 for(const view of ['throne','stage','loft','transit','backstage','overview']){
  await page.locator(`[data-view="${view}"]`).click();await page.waitForTimeout(150)
  records.push(await page.evaluate(()=>(window as any).blockoutSnapshot()))
  await page.locator('#viewport').screenshot({path:`${dir}/${view}.png`})
 }
 for(const to of ['stage','throne']){
  await page.locator('#ride-'+to).click();await expect(page.locator('#stop-ride')).toBeVisible()
  await page.waitForTimeout(6500);await page.locator('#viewport').screenshot({path:`${dir}/ride-${to}.png`})
  await page.waitForFunction(()=>(window as any).blockoutSnapshot().transit.message.startsWith('Arrived'),{},{timeout:20000})
  const s=await page.evaluate(()=>(window as any).blockoutSnapshot());records.push(s);expect(s.transit.busy).toBe(false);expect(s.transit.dock).toBe(to)
 }
 await page.locator('#ride-stage').click();await page.waitForTimeout(600);await page.locator('#stop-ride').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().transit.busy===false)
 const stopped=await page.evaluate(()=>(window as any).blockoutSnapshot())
 expect(stopped.view).toBe('transit');expect(stopped.camera).toEqual(records.find(r=>r.view==='transit').camera)
 await page.locator('#ride-stage').click();await page.waitForTimeout(600);await page.locator('[data-view="loft"]').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().transit.busy===false)
 expect(await page.evaluate(()=>(window as any).blockoutSnapshot().camera)).toEqual(records.find(r=>r.view==='loft').camera)
 await page.locator('[data-view="throne"]').click();await page.locator('#open-fighter-select').click();await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 await expect(page.locator('#ride-stage')).toBeDisabled()
 const s=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(s.transit.busy).toBe(false);expect(s.view).toBe('throne')
 expect(errors).toEqual([]);writeFileSync(`${dir}/browser.json`,JSON.stringify({errors,records,note:'Headless browser verification; native travel and crowd performance are separate.'},null,2))
})
