import {test,expect} from '@playwright/test'
test('Tendai walks, strikes and returns to guard at normal speed in both facings',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/tendai-flow.html');await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().ready)
 for(const move of ['lk','hk','lp','hp']){
  await page.selectOption('#move',move)
  await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().loops>=2)
  const s=await page.evaluate(()=>(window as any).tendaiFlowSnapshot());expect(s.error).toBe('');expect(s.frames.length).toBe(2)
 }
 await page.selectOption('#move','hk');const contact=await page.evaluate(()=>(window as any).tendaiFlowSnapshot().contactTick)
 await page.locator('#scrub').fill(String(contact))
 await page.waitForFunction(at=>(window as any).tendaiFlowSnapshot().tick===at,contact)
 expect((await page.evaluate(()=>(window as any).tendaiFlowSnapshot())).frames.every((f:any)=>f.active)).toBeTruthy()
 await page.screenshot({path:`${process.env.TENDAI_REVIEW_DIR??'review/tendai-head-kicks-v2'}/mirrored-contact.png`,fullPage:true});expect(errors).toEqual([])
})

test('retreat entries and guard returns stay valid at normal speed',async({page})=>{
 await page.goto('/tendai-flow.html');await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().ready)
 await page.selectOption('#entry','-1')
 for(const move of ['lp','hk','palm-hp','fireball-hp']){
  await page.selectOption('#move',move)
  await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().loops>=2)
  const s=await page.evaluate(()=>(window as any).tendaiFlowSnapshot())
  expect(s.direction).toBe(-1);expect(s.error).toBe('')
  for(const f of s.frames){expect(f.selection.frame).toBeGreaterThanOrEqual(0);expect(f.selection.frame).toBeLessThan(10)}
 }
})
