import {test,expect} from '@playwright/test'

for(const fighter of ['tendai','ember-dwarf','ontherise','chrono-t','empress-trash'])test(`${fighter} uses Tendai's physical attack keys`,async({page})=>{
 test.setTimeout(60000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(`/blockout.html?fighter=${fighter}&room=keys-${fighter}`)
 await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 for(const [key,move] of [['1','lp'],['2','hp'],['e','lk'],['f','hk']]){
  await page.waitForFunction(()=>{const h=(window as any).blockoutSnapshot().duel.actors[0];return !h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing&&!h.grabbedBy})
  const serial=await page.evaluate(()=>(window as any).blockoutSnapshot().duel.events.at(-1)?.id??0)
  await page.keyboard.press(key,{delay:40})
  await page.waitForFunction(({serial,move})=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.id>serial&&e.actor===0&&e.kind==='action'&&e.move===move),{serial,move})
 }
 expect(errors).toEqual([])
})
