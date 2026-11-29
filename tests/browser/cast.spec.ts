import {test,expect} from '@playwright/test'
test('all exported characters load, play distinct clips, pause and expose review views',async({page})=>{
 test.setTimeout(120000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/cast.html')
 for(const [id,attack] of [['curtain-rigger','Sweep'],['counterweight-rigger','Weight_Slam'],['midnight-marionette','String_Pull']]){
  await page.locator('#character').selectOption(id);await page.waitForFunction(id=>(window as any).castSnapshot?.().loaded===id,id)
  const snapshot=await page.evaluate(()=>(window as any).castSnapshot());expect(snapshot.triangles).toBeLessThan(16000);expect(snapshot.bones).toBeGreaterThan(30);expect(snapshot.clips.length).toBeGreaterThan(15);expect(snapshot.error).toBe('')
  await page.screenshot({path:`review/marionette-cast-v1/${id}-browser-idle.png`})
  await page.locator('#clip').selectOption(attack);await page.waitForFunction(()=>(window as any).castSnapshot().time>.15)
  await page.locator('#play').click();const before=await page.evaluate(()=>(window as any).castSnapshot().time);await page.waitForTimeout(150);expect(await page.evaluate(()=>(window as any).castSnapshot().time)).toBe(before)
  await page.locator('#scrub').fill('0.45');await page.screenshot({path:`review/marionette-cast-v1/${id}-browser-attack.png`})
  await page.locator('#side').click();await page.waitForTimeout(200);await page.screenshot({path:`review/marionette-cast-v1/${id}-browser-side.png`})
  await page.locator('#rear').click();await page.waitForTimeout(200);await page.screenshot({path:`review/marionette-cast-v1/${id}-browser-rear.png`})
  await page.locator('#front').click();await page.locator('#wire').click();await page.waitForTimeout(200);await page.screenshot({path:`review/marionette-cast-v1/${id}-browser-wire.png`});await page.locator('#wire').click()
  await page.locator('#clip').selectOption(id==='midnight-marionette'?'Idle_Hover':'Idle');await page.locator('#play').click();await page.waitForFunction(()=>(window as any).castSnapshot().loops>=3,{},{timeout:20000})
 }
 expect(errors).toEqual([])
})
