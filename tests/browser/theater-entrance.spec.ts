import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/theater-entrance-v1'
test('entrance and five-fighter gallery load, preserve the throne view and remain readable with lights off',async({page})=>{
 test.setTimeout(90000);mkdirSync(dir,{recursive:true});const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready&&(window as any).blockoutSnapshot().theaterReady)
 await page.locator('.menu-exit').click();const records=[]
 for(const view of ['entrance','fighters','throne']){
  await page.locator(`[data-view="${view}"]`).click();await page.waitForTimeout(600)
  const s=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(s.architectureSurfaces).toBeLessThanOrEqual(100);expect(s.view).toBe(view);records.push(s)
  await page.locator('#viewport').screenshot({path:`${dir}/${view}.png`})
 }
 await page.locator('[data-view="fighters"]').click();await page.locator('#lights').click();await page.waitForTimeout(400)
 await page.locator('#viewport').screenshot({path:`${dir}/fighters-lights-off.png`})
 await page.locator('#lights').click();await page.locator('#open-fighter-select').click();await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).view).toBe('throne')
 await expect(page.locator('[data-view="entrance"]')).toBeDisabled();await expect(page.locator('[data-view="fighters"]')).toBeDisabled()
 await page.locator('#leave-throne-fight').click();await expect(page.locator('#fighter-select-menu')).toBeVisible()
 expect(errors).toEqual([]);writeFileSync(dir+'/browser.json',JSON.stringify({records,errors},null,2)+'\n')
})
