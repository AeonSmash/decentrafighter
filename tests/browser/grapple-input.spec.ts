import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
test('live throne accepts down plus Shift, shows hold guidance and loads grapple artwork',async({page})=>{
 test.setTimeout(60000)
 const dir=process.env.GRAPPLE_REVIEW_DIR||'review/grapple-polish-v2';mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 let held:any=null
 for(let i=0;i<150;i++){
  const d=await snapshot(),h=d.actors[0],e=d.actors[1]
  if(e.grabbedBy===0){held=d;break}
  if(d.phase!=='fighting')break
  if(!h.attack&&!h.stun&&!h.knockdown&&!h.landing){
   if(Math.abs(e.x-h.x)>43){const toward=e.x>h.x?'d':'a';await page.keyboard.down(toward);await page.waitForTimeout(80);await page.keyboard.up(toward)}
   else {await page.keyboard.down('s');await page.keyboard.press('Shift');await page.keyboard.up('s')}
  }
  await page.waitForTimeout(80)
 }
 expect(held).not.toBeNull();await expect(page.locator('#duel-cue')).toContainText('HOLD 0/3')
 await expect(page.locator('#grapple-escape')).toHaveAttribute('data-mode','open')
 await page.keyboard.down('s');await page.keyboard.press('j');await page.keyboard.up('s')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.kind==='hit'&&e.clinch))
 await page.screenshot({path:`${dir}/live-throne.png`})
 await page.waitForTimeout(3100)
 const end=await snapshot();expect(end.events.some((e:any)=>e.kind==='hit'&&e.clinch)).toBe(true)
 expect(end.audio.error).toBe('');expect(errors).toEqual([])
 expect(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('tendai-unified-')))).toBe(true)
 writeFileSync(`${dir}/live-input.json`,JSON.stringify({held,end,errors},null,2))
})
