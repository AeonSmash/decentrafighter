import {test,expect} from '@playwright/test'
import {writeFileSync,mkdirSync} from 'node:fs'

test('three distinct enemy throws play at normal speed in both facings, with landing recovery',async({page})=>{
 test.setTimeout(120000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/throws.html');await page.selectOption('#role','enemy')
 const reports=[]
 for(const enemy of ['curtain-rigger','counterweight-rigger','midnight-marionette'])for(const facing of ['1','-1']){
  await page.selectOption('#enemy',enemy);await page.selectOption('#facing',facing)
  await page.waitForFunction(()=>(window as any).throwSnapshot().ready)
  if(!(await page.evaluate(()=>(window as any).throwSnapshot().playing)))await page.getByRole('button',{name:'Play',exact:true}).click()
  await page.waitForFunction(()=>(window as any).throwSnapshot().loops>=3)
  const s=await page.evaluate(()=>(window as any).throwSnapshot());expect(s.error).toBe('');expect(s.events.filter((e:any)=>e.kind==='slam')).toHaveLength(1)
  reports.push({enemy,facing,loops:s.loops,events:s.events})
  for(const pose of [17,19,20,21,22,23,26,29,31]){
   const tick=s.frames.findIndex((f:any)=>f.cells[1].pose===pose);if(tick<0)continue
   await page.locator('#scrub').fill(String(tick));await page.locator('#review').screenshot({path:`review/cast-throws-v2/${enemy}-${facing}-${pose}.png`})
  }
  if(facing==='1'){
   const folder=`.cache/cast-throw-preview/${enemy}`;mkdirSync(folder,{recursive:true})
   for(let tick=0;tick<180;tick+=3){
    await page.locator('#scrub').fill(String(tick));await page.waitForFunction(t=>Math.floor((window as any).throwSnapshot().tick)===t,tick)
    const data=await page.locator('#review').evaluate((c:HTMLCanvasElement)=>c.toDataURL('image/png').split(',')[1]);writeFileSync(`${folder}/${String(tick).padStart(3,'0')}.png`,Buffer.from(data,'base64'))
   }
  }
 }
 writeFileSync('review/cast-throws-v2/normal-speed-playback.json',JSON.stringify(reports,null,2));expect(errors).toEqual([])
})
