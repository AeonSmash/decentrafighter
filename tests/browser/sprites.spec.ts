import {test,expect} from '@playwright/test'
test('2D cast rehearses all three identities beside Tendai, scrubs and mirrors',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/sprites.html');await page.waitForFunction(()=>(window as any).spriteSnapshot?.().ready);await page.screenshot({path:'review/marionette-sprites-v2/lineup.png'})
 for(const [id,clip] of [['curtain-rigger','Sweep'],['counterweight-rigger','Floorbreaker'],['midnight-marionette','Scythe']]){
  await page.locator('#character').selectOption(id);await page.locator('#clip').selectOption(clip);const lastTick=Number(await page.locator('#scrub').getAttribute('max'));await page.locator('#scrub').fill(String(Math.min(id==='curtain-rigger'?13:45,lastTick)));const s=await page.evaluate(()=>(window as any).spriteSnapshot());expect(s.playing).toBe(false);expect(s.selected).toBe(id);expect(s.clip).toBe(clip);await page.waitForTimeout(70);await page.screenshot({path:`review/marionette-sprites-v2/${id}-rehearsal.png`})
  for(let facingPass=0;facingPass<2;facingPass++){
   await page.locator('#flip').click();const before=await page.evaluate(()=>(window as any).spriteSnapshot());expect(before.facing).toBe(facingPass===0?-s.facing:s.facing)
   await page.locator('#play').click();await page.waitForFunction((loops:number)=>(window as any).spriteSnapshot().loops>=loops+2,before.loops,{timeout:10000});await page.locator('#play').click()
  }
 }
 await page.locator('#compare').check();await page.locator('#guides').check();expect((await page.evaluate(()=>(window as any).spriteSnapshot())).comparing).toBe(true);await page.screenshot({path:'review/marionette-sprites-v2/comparison.png'});await page.locator('#compare').uncheck();expect(errors).toEqual([]);await page.setViewportSize({width:390,height:844});await page.screenshot({path:'review/marionette-sprites-v2/mobile-rehearsal.png'})
})
