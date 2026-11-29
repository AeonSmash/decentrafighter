import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/theater-discoveries-v1'
test('discoveries, miniature recovery, transit cues and combat isolation',async({page})=>{
 test.setTimeout(90000);mkdirSync(dir,{recursive:true});const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready&&(window as any).blockoutSnapshot().theaterReady);await page.locator('.menu-exit').click()
 const records=[]
 for(const id of ['masks','rig','overlook']){
  await page.locator(`[data-discovery-visit="${id}"]`).click();await page.locator('#inspect-discovery').click();await page.waitForTimeout(1200)
  const s=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(s.discoveries.active).toBe(id);records.push(s)
  if(id==='rig'){expect(s.discoveries.rig.lift).toBeGreaterThan(.1);expect(s.discoveries.miniVisible).toBe(true)}
  await page.locator('#viewport').screenshot({path:`${dir}/${id}.png`})
 }
 expect(records[2].discoveries.visited).toHaveLength(3)
 await page.waitForTimeout(7000);expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).discoveries.rig.lift).toBe(0)
 await page.locator('#ride-stage').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().transit.message.startsWith('Arrived'),{},{timeout:20000})
 let s=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(s.theaterCues.slice(-3)).toEqual(['board','depart','arrive'])
 await page.locator('#theater-sound').click();const before=s.theaterCues.length
 await page.locator('#ride-throne').click();await page.waitForTimeout(800);await page.locator('#stop-ride').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().transit.busy===false)
 s=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(s.theaterCues).toHaveLength(before)
 await page.locator('#theater-sound').click();await page.locator('[data-view="throne"]').click();await page.locator('#open-fighter-select').click()
 await expect(page.locator('[data-discovery-visit="rig"]')).toBeDisabled();await expect(page.locator('#ride-stage')).toBeDisabled();expect(await page.locator('.theater-wayfinding:visible').count()).toBe(0)
 await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting');await expect(page.locator('#inspect-discovery')).toBeDisabled()
 expect(await page.locator('.theater-wayfinding:visible').count()).toBe(0);expect(errors).toEqual([])
 writeFileSync(`${dir}/browser.json`,JSON.stringify({records,errors,checks:['three discoveries','rig returns to rest','arrival cues','mute','combat isolation']},null,2))
})
test('busy views and bounded synthetic crowd rendering',async({page})=>{
 test.setTimeout(120000);const results=[];await page.goto('/blockout.html?stress=1');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready&&(window as any).blockoutSnapshot().theaterReady);await page.locator('.menu-exit').click()
 for(const view of ['throne','overview','stage','loft'])for(const proxies of [0,32]){
  await page.locator(`[data-view="${view}"]`).click()
  await page.evaluate(proxies=>(window as any).blockoutStress.configure({proxies,extraAtlases:0,atlasSize:1024,frameRate:12}),proxies)
  await page.waitForFunction(()=>(window as any).blockoutStress.snapshot().samples>=90)
  const s=await page.evaluate(()=>(window as any).blockoutStress.snapshot());expect(s.samples).toBeGreaterThanOrEqual(90);results.push({view,...s})
 }
 await page.evaluate(()=>(window as any).blockoutStress.reset());mkdirSync(dir,{recursive:true})
 writeFileSync(`${dir}/performance.json`,JSON.stringify({viewport:page.viewportSize(),headless:true,results,note:'Browser renderer proxies only. Not native avatars, physics, wearables, networking or a real crowd test.'},null,2))
})
