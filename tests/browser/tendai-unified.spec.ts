import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const output=process.env.TENDAI_REVIEW_DIR??'review/tendai-unified-v1'
test('all ten-frame sheets load in both facings; idle plays three normal-speed loops',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/tendai-unified.html');await page.waitForFunction(()=>(window as any).tendaiUnifiedSnapshot().ready)
 const names=await page.locator('#clip option').evaluateAll(options=>options.map(o=>(o as HTMLOptionElement).value))
 expect(names).toHaveLength(51)
 for(const facing of ['1','-1'])for(const name of names){await page.selectOption('#facing',facing);await page.selectOption('#clip',name);await page.locator('#scrub').fill('9');const s=await page.evaluate(()=>(window as any).tendaiUnifiedSnapshot());expect(s.error).toBe('');expect(s.index).toBe(9)}
 await page.selectOption('#clip','idle');await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>(window as any).tendaiUnifiedSnapshot().loops>=3)
 expect(errors).toEqual([])
})
test('replacement normals and specials load, hit, block and miss in both facings at gameplay speed',async({page})=>{
 test.setTimeout(90000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));mkdirSync(output+'/browser',{recursive:true})
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot().ready)
 const techniques=await page.locator('#technique option').evaluateAll(os=>os.map(o=>(o as HTMLOptionElement).value)),records=[]
 for(const facing of ['1','-1'])for(const move of techniques)for(const scenario of ['hit','guard','whiff']){
  await page.selectOption('#facing',facing);await page.selectOption('#technique',move);await page.selectOption('#scenario',scenario)
  const s=await page.evaluate(()=>(window as any).uppercutSnapshot());expect(s.error).toBe('');expect(s.frames.every((f:any)=>f.pose>=0&&f.pose<10)).toBe(true)
  const contacts=s.events.filter((e:any)=>['hit','block'].includes(e.kind));if(scenario==='whiff')expect(contacts).toHaveLength(0);else expect(contacts.length).toBeGreaterThan(0)
  records.push({facing,move,scenario,hits:contacts.length})
  if(scenario==='hit'&&facing==='1'){const at=s.frames.findIndex((f:any)=>f.hits>0);if(at>=0){await page.locator('#scrub').fill(String(at));await page.locator('#review').screenshot({path:`${output}/browser/contact-${move}.png`})}}
 }
 await page.selectOption('#scenario','hit');await page.selectOption('#technique','uppercut');await page.getByRole('button',{name:'Play',exact:true}).click();await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=3)
 writeFileSync(output+'/browser/move-outcomes.json',JSON.stringify(records,null,2));expect(errors).toEqual([])
})
