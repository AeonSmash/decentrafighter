import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir=process.env.DESCENT_REVIEW_DIR??'review/tendai-descent-v1/browser'
test('normal-speed descent against every enemy in both facings, with four synchronized contacts',async({page})=>{
 test.setTimeout(120000);mkdirSync(dir,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/descent.html');await page.waitForFunction(()=>(window as any).descentSnapshot?.().ready)
 await page.getByRole('button',{name:'Enable sound'}).click()
 const receipts=[]
 for(const enemy of ['curtain-rigger','counterweight-rigger','midnight-marionette'])for(const facing of ['1','-1']){
  await page.selectOption('#enemy',enemy);await page.selectOption('#facing',facing);await page.waitForFunction(()=>(window as any).descentSnapshot().ready)
  if(await page.getByRole('button',{name:'Play',exact:true}).count())await page.getByRole('button',{name:'Play',exact:true}).click()
  await page.waitForFunction(()=>(window as any).descentSnapshot().loops>=1)
  const snap=await page.evaluate(()=>(window as any).descentSnapshot())
  expect(snap.error).toBe('');expect(snap.audio.ready).toBe(true)
  const hits=snap.events.filter((e:any)=>e.descent&&e.kind==='hit');expect(hits.map((e:any)=>e.damage)).toEqual([3,3,4,6])
  receipts.push({enemy,facing,loops:snap.loops,events:snap.events})
  for(const hit of hits){const index=snap.frames.findIndex((f:any)=>f.events.some((e:any)=>e.id===hit.id));await page.locator('#scrub').fill(String(index));await page.locator('#review').screenshot({path:`${dir}/${enemy}-${facing}-hit-${hit.strike}.png`})}
  const cue=snap.frames.findIndex((f:any)=>f.prompt?.mode==='open');expect(cue).toBeGreaterThan(0);await page.locator('#scrub').fill(String(cue));await expect(page.locator('#grapple-escape')).toContainText('PRESS NOW');
  await expect(page.locator('#grapple-escape kbd')).toHaveCSS('font-size','46px');
  if(enemy==='curtain-rigger'&&facing==='1')await page.locator('#stage').screenshot({path:`${dir}/larger-cue.png`});
 }
 for(const scenario of ['held','miss','block','late']){
  await page.selectOption('#scenario',scenario);const snap=await page.evaluate(()=>(window as any).descentSnapshot());expect(snap.events.filter((e:any)=>e.descent&&e.kind==='hit')).toHaveLength(scenario==='late'?4:0)
 }
 await page.selectOption('#scenario','hit');await page.selectOption('#power','hype');const powered=await page.evaluate(()=>(window as any).descentSnapshot());expect(powered.events.filter((e:any)=>e.kind==='hit')).toHaveLength(8)
 expect(errors).toEqual([]);writeFileSync(`${dir}/rehearsal.json`,JSON.stringify({receipts,errors},null,2))
})

test('larger prompt fits its banner without clipping the key or instruction',async({page})=>{
 mkdirSync(dir,{recursive:true});await page.goto('/descent.html');await page.waitForFunction(()=>(window as any).descentSnapshot?.().ready)
 const index=await page.evaluate(()=>(window as any).descentSnapshot().frames.findIndex((f:any)=>f.prompt?.mode==='open'))
 await page.locator('#scrub').fill(String(index));await expect(page.locator('#grapple-escape')).toContainText('PRESS NOW')
 const fits=await page.locator('#grapple-escape').evaluate(el=>[el,...el.querySelectorAll('strong,kbd,[data-detail]')].every(e=>e.scrollWidth<=e.clientWidth+1))
 expect(fits).toBe(true);await page.locator('#stage').screenshot({path:`${dir}/larger-cue.png`})
})

test('live throne keyboard confirms the gold aerial cue and finishes the ground punch',async({page})=>{
 test.setTimeout(90000);mkdirSync(dir,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 let accepted=false
 for(let i=0;i<330;i++){
  const s=await page.evaluate(()=>(window as any).blockoutSnapshot().duel),h=s.actors[0],e=s.actors[1]
  if(s.events.some((e:any)=>e.descent&&e.kind==='hit'&&e.strike===4)){accepted=true;break}
  if(s.phase!=='fighting')break
  const cue=page.locator('#grapple-escape')
  if(await cue.isVisible()&&await cue.getAttribute('data-mode')==='open'&&(await cue.textContent())?.includes('FOLLOW UP')){
   await page.keyboard.up('s');await page.keyboard.up('q');await page.keyboard.press('q')
  }else if(!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing&&!h.grabbedBy){
   if(Math.abs(e.x-h.x)>58){const key=e.x>h.x?'d':'a';await page.keyboard.down(key);await page.waitForTimeout(70);await page.keyboard.up(key)}
   else{await page.keyboard.down('s');await page.keyboard.press('q');await page.keyboard.up('s')}
  }
  await page.waitForTimeout(35)
 }
 const state=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 await page.screenshot({path:`${dir}/throne-followup.png`});writeFileSync(`${dir}/throne-live.json`,JSON.stringify({accepted,state,errors},null,2));expect(accepted).toBe(true);expect(errors).toEqual([])
})
