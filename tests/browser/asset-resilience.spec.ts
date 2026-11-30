import {readFileSync} from 'node:fs'
const detail=JSON.parse(readFileSync('src/art/roster-detail.json','utf8'))
import {test,expect} from '@playwright/test'

test('late enemy art gates combat and a rapid fighter change cannot enable stale assets',async({page})=>{
 test.setTimeout(90000)
 const requested:string[]=[],errors:string[]=[];page.on('request',r=>requested.push(r.url()));page.on('pageerror',e=>errors.push(e.message))
 let release!:()=>void;const delayed=new Promise<void>(r=>release=r)
 await page.route('**/art/roster-detail-v1/counterweight-0.png',async route=>{await delayed;await route.continue()})
 await page.goto('/blockout.html?fighter=chrono-t&room=resilience-delay')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().loading.foundationReady)
 await page.locator('[data-fighter="ontherise"]').click();await page.locator('[data-fighter="empress-trash"]').click()
 await page.keyboard.press('Space');await page.waitForTimeout(400)
 const pending=await page.evaluate(()=>(window as any).blockoutSnapshot())
 expect(pending.duel).toBeNull();expect(pending.loading.ready).toBe(false);expect(pending.loading.loading).toBeLessThanOrEqual(6)
 expect(pending.loading.fighter).toBe('empress-trash');await expect(page.locator('#start-throne-fight')).toBeDisabled()
 release();await expect(page.locator('#start-throne-fight')).toBeEnabled({timeout:60000})
 await page.keyboard.press('Space');await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 const playing=await page.evaluate(()=>(window as any).blockoutSnapshot())
 expect(playing.duel.fighter).toBe('empress-trash');expect(playing.duel.model.ready).toBe(true)
 expect(requested.some(p=>p.includes('tendai-idle-relief'))).toBe(false)
 const retired=new Set(detail.completePaths)
 expect(requested.filter(p=>retired.has(new URL(p).pathname.replace(/^\/art\/(?:scene\/)?/,'')))).toEqual([])
 expect(errors).toEqual([])
})

test('failed artwork retries once, then offers a working explicit retry without starting an invisible fight',async({page})=>{
 test.setTimeout(90000);let attempts=0,allow=false
 await page.route('**/art/roster-detail-v1/counterweight-0.png',route=>{attempts++;return allow?route.continue():route.abort()})
 await page.goto('/blockout.html?fighter=tendai&room=resilience-failure')
 await expect(page.locator('#start-throne-fight')).toHaveText('Retry loading artwork',{timeout:60000})
 expect(attempts).toBe(2);expect(await page.evaluate(()=>(window as any).blockoutSnapshot().duel)).toBeNull()
 allow=true;await page.locator('#start-throne-fight').click()
 await expect(page.locator('#start-throne-fight')).toHaveText('Start first fight',{timeout:60000})
 const loaded=await page.evaluate(()=>(window as any).blockoutSnapshot().loading)
 expect(loaded.failed).toBe(0);expect(loaded.ready).toBe(true);expect(attempts).toBe(3)
 await page.locator('#start-throne-fight').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 for(let i=0;i<3;i++){
  await page.locator('#leave-throne-fight').click();await page.locator('#start-throne-fight').click()
  await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 }
 const reused=await page.evaluate(()=>(window as any).blockoutSnapshot().loading)
 expect(reused.total).toBe(loaded.total);expect(reused.readyPaths).toEqual(loaded.readyPaths);expect(attempts).toBe(3)
})
