import {test,expect} from '@playwright/test'

test('complete walking cycles, stops and reversals run in both facings at combat speed',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/tendai-flow.html?walk=1')
 await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().ready)
 await expect(page.locator('#move')).toHaveValue('walk-cycle')
 await page.waitForFunction(()=>(window as any).tendaiFlowSnapshot().loops>=3)
 for(const [name,tick] of [['advance',34],['retreat',119],['reversal',169],['guard',257]] as const){
  await page.locator('#scrub').fill(String(tick))
  await page.waitForFunction(t=>(window as any).tendaiFlowSnapshot().tick===t,tick)
  const s=await page.evaluate(()=>(window as any).tendaiFlowSnapshot())
  expect(s.error).toBe('');expect(s.frames.length).toBe(2)
  await page.screenshot({path:`review/tendai-locomotion-v2/browser-${name}.png`,fullPage:true})
 }
 expect(errors).toEqual([])
})
