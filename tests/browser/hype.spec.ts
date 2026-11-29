import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir=process.env.HYPE_REVIEW_DIR??'review/tendai-hype-v2/browser'

test('powered uppercut, fireball and palm keep mirrored contact, guard and miss feedback',async({page})=>{
 mkdirSync(dir,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot().ready)
 await page.selectOption('#power','hype');await page.getByRole('button',{name:'Enable sound'}).click()
 await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=3)
 const snapshot=()=>page.evaluate(()=>(window as any).uppercutSnapshot()),takes=[]
 const first=await snapshot();expect(first.audio.ready).toBe(true);expect(first.audio.played).toBeGreaterThan(20)
 for(const facing of ['1','-1'])for(const technique of ['uppercut','fireball','palm'])for(const scenario of ['hit','guard','whiff']){
  await page.selectOption('#facing',facing);await page.selectOption('#technique',technique);await page.selectOption('#scenario',scenario)
  const s=await snapshot(),hits=s.events.filter((e:any)=>e.kind==='hit')
  expect(hits.reduce((n:number,e:any)=>n+e.damage,0)).toBe(scenario==='hit'?{uppercut:24,fireball:19,palm:22}[technique]:0)
  expect(hits.every((e:any)=>e.empowered)).toBe(true)
  expect(s.frames.flatMap((f:any)=>f.sounds).filter((c:any)=>c.name==='hype-hit')).toHaveLength(hits.length)
  takes.push({facing,technique,scenario,events:s.events})
  if(scenario==='hit'){
   await page.locator('#scrub').fill(String(s.frames.findIndex((f:any)=>f.hits===hits.length)))
   await page.screenshot({path:`${dir}/${technique}-${facing==='1'?'right':'left'}.png`})
  }
 }
 expect(errors).toEqual([])
 writeFileSync(`${dir}/powered-rehearsals.json`,JSON.stringify({loops:first.loops,audio:first.audio,takes,errors},null,2)+'\n')
})

test('live throne meter earns from real contacts and Retry resets it with the countdown',async({page})=>{
 mkdirSync(dir,{recursive:true})
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await expect(page.locator('#duel-hype-label')).toContainText('HYPE 0/100')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 let earned=false
 for(let i=0;i<180;i++){
  const s=await snapshot(),h=s.actors[0],e=s.actors[1]
  if(s.hype.meter>0||s.hype.pips>0){earned=true;break}
  if(!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing){
   if(Math.abs(e.x-h.x)>50){const key=e.x>h.x?'d':'a';await page.keyboard.down(key);await page.waitForTimeout(90);await page.keyboard.up(key)}
   else await page.keyboard.press('q')
  }
  await page.waitForTimeout(70)
 }
 expect(earned).toBe(true);const s=await snapshot()
 await expect(page.locator('#duel-hype')).toBeVisible();await page.screenshot({path:`${dir}/throne-earned.png`})
 await page.getByRole('button',{name:'Retry fight · R',exact:true}).click()
 await expect(page.locator('#duel-hype-label')).toContainText('HYPE 0/100');expect((await snapshot()).phase).toBe('countdown')
 writeFileSync(`${dir}/throne-earned.json`,JSON.stringify(s,null,2)+'\n')
})
