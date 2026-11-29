import {test,expect} from '@playwright/test'
test('transition rehearsal plants, releases, attacks and returns at normal speed in both facings',async({page})=>{
 test.setTimeout(40000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/sprites.html');await page.waitForFunction(()=>(window as any).spriteSnapshot?.().ready)
 await page.locator('#clip').selectOption('Flow_Test');await page.locator('#compare').check();await page.locator('#guides').check()
 await page.locator('#scrub').fill('38');await page.waitForFunction(()=>(window as any).spriteSnapshot().transitioning)
 await page.screenshot({path:'review/cast-transitions-v1/plant-to-guard.png'})
 for(let pass=0;pass<2;pass++){
  await page.locator('#scrub').fill('0');await page.locator('#play').click();const before=await page.evaluate(()=>(window as any).spriteSnapshot())
  await page.waitForFunction((loops:number)=>(window as any).spriteSnapshot().loops>loops,before.loops,{timeout:15000})
  await page.locator('#play').click();await page.locator('#flip').click()
 }
 expect(errors).toEqual([])
})
