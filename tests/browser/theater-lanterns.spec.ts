import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/theater-lantern-sway-v1'
test('hanging lamps move around fixed anchors and pause without snapping',async({page})=>{
 test.setTimeout(60000);mkdirSync(dir,{recursive:true});const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().theaterReady)
 await page.locator('.menu-exit').click();await page.locator('[data-view="hall"]').click()
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot())
 const first=await snapshot();expect(first.lanterns.anchors).toHaveLength(12);expect(first.lanterns.lampCorners).toHaveLength(12)
 await page.locator('#viewport').screenshot({path:dir+'/sway-a.png'})
 await page.waitForTimeout(3000);const second=await snapshot();await page.locator('#viewport').screenshot({path:dir+'/sway-b.png'})
 expect(second.lanterns.anchors).toEqual(first.lanterns.anchors)
 expect(second.lanterns.lampCorners.some((p:number[],i:number)=>Math.hypot(...p.map((v,k)=>v-first.lanterns.lampCorners[i][k]))>.1)).toBe(true)
 await page.locator('#animate').uncheck();await page.waitForTimeout(100);const stopped=await snapshot();await page.waitForTimeout(600)
 expect((await snapshot()).lanterns).toEqual(stopped.lanterns)
 await page.locator('#animate').check();await page.waitForTimeout(200);const resumed=await snapshot();expect(resumed.lanterns.time).toBeGreaterThan(stopped.lanterns.time)
 // No restart when the service passage rebuilds the static scene.
 await page.locator('#service').click();await page.waitForTimeout(200);const rebuilt=await snapshot();expect(rebuilt.lanterns.time).toBeGreaterThan(resumed.lanterns.time)
 expect(rebuilt.architectureSurfaces).toBe(100);expect(errors).toEqual([])
 await page.locator('[data-view="throne"]').click();await page.locator('#viewport').screenshot({path:dir+'/throne.png'})
 writeFileSync(dir+'/browser.json',JSON.stringify({first,second,stopped,resumed,rebuilt,errors},null,2)+'\n')
})
