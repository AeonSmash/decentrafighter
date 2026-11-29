import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

test('all Tendai moves expose synchronized contact rehearsals, mirrored poses and shared audio',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 const dir='review/impact-standard-v1';mkdirSync(dir,{recursive:true})
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot().ready)
 const snapshot=()=>page.evaluate(()=>(window as any).uppercutSnapshot())
 const receipts=[]
 for(const facing of ['1','-1']){
  await page.selectOption('#facing',facing)
  for(const technique of ['lp','hp','lk','hk','low-lp','low-hp','low-lk','low-hk','air-lp','air-hp','air-lk','air-hk','fireball','palm','uppercut']){
   await page.selectOption('#technique',technique)
   for(const strength of ['fireball','palm','uppercut'].includes(technique)?['lp','hp']:['hp']){
    if(!await page.locator('#strength').isDisabled())await page.selectOption('#strength',strength)
    const s=await snapshot(),hits=s.events.filter((e:any)=>e.kind==='hit')
    expect(hits.length).toBe(technique==='uppercut'?strength==='hp'?3:2:1)
    const contacts=s.frames.filter((f:any,i:number)=>f.hits>(s.frames[i-1]?.hits??0))
    expect(contacts.every((f:any)=>f.hitStop>0&&f.receiver.impact.age===0)).toBe(true)
    receipts.push({move:s.move,facing,hits,contacts})
    if(facing==='1'&&['hk','palm','fireball'].includes(technique)&&strength==='hp'){
     await page.locator('#effects').uncheck();await page.locator('#scrub').fill(String(s.frames.findIndex((f:any)=>f.hits===1)))
     await page.screenshot({path:`${dir}/${technique}-contact.png`,fullPage:true})
    }
   }
  }
 }
 writeFileSync(`${dir}/all-moves.json`,JSON.stringify(receipts,null,2))
 await page.selectOption('#technique','palm');await page.selectOption('#facing','1')
 await page.locator('#effects').check();await page.getByRole('button',{name:'Enable sound'}).click()
 if(!(await snapshot()).playing)await page.getByRole('button',{name:'Play',exact:true}).click()
 await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=2)
 expect((await snapshot()).audio.played).toBeGreaterThan(3);expect((await snapshot()).audio.error).toBe('')
 expect(errors).toEqual([])
})
