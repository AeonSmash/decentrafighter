import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
// Keep this browser harness independent of the Node loader for runtime JSON imports.
// Unit coverage separately checks manifest/runtime sound-name parity.
const SOUND_NAMES=(JSON.parse(readFileSync('assets/audio/duel-provenance.json','utf8')).sounds as {name:string}[]).map(s=>s.name)

const dir=process.env.FEEDBACK_REVIEW_DIR??'review/uppercut-feedback-v1/browser'
test('three normal-speed loops play the benchmark; both facings, guard and miss keep honest feedback',async({page})=>{
 mkdirSync(dir,{recursive:true})
 const errors:string[]=[],loaded:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.url().includes('/audio/duel/')){expect(r.status()).toBe(200);loaded.push(r.url().split('/').at(-1)!)}})
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot().ready)
 await page.getByRole('button',{name:'Enable sound'}).click()
 await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=3)
 const snapshot=()=>page.evaluate(()=>(window as any).uppercutSnapshot())
 const s=await snapshot()
 expect(s.audio.ready).toBe(true);expect(s.audio.error).toBe('');expect(s.audio.played).toBeGreaterThan(20)
 expect(loaded).toHaveLength(SOUND_NAMES.length)
 const receipts=[]
 for(const facing of ['1','-1'])for(const scenario of ['hit','guard','whiff']){
  await page.selectOption('#facing',facing);await page.selectOption('#scenario',scenario)
  const take=await snapshot(),hits=take.frames.flatMap((f:any)=>f.sounds).filter((c:any)=>c.name.startsWith('hit-')).map((c:any)=>c.name)
  expect(hits).toEqual(scenario==='hit'?['hit-uppercut-body','hit-uppercut-chin','hit-uppercut-finish']:[])
  receipts.push({facing,scenario,events:take.events,hits})
  if(scenario==='hit')for(const strike of [1,2,3]){
   const frame=take.frames.findIndex((f:any)=>f.hits===strike)
   await page.locator('#scrub').fill(String(frame))
   await page.screenshot({path:`${dir}/${facing==='1'?'right':'left'}-hit-${strike}.png`})
  }
 }
 expect(errors).toEqual([])
 writeFileSync(`${dir}/rehearsal.json`,JSON.stringify({normalSpeedLoops:s.loops,audio:s.audio,loaded,receipts,errors},null,2)+'\n')
})

test('actual throne encounter accepts repeated crouch uppercuts with active enemy retaliation',async({page})=>{
 mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 const seen=new Map<number,any>()
 // Let the live director demonstrate an attack before pressure can interrupt it.
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.actor===2&&e.kind==='action'))
 for(let i=0;i<100;i++){
  const s=await snapshot(),h=s.actors[0],e=s.actors[1]
  for(const event of s.events)seen.set(event.id,event)
  if(s.phase!=='fighting')break
  if(!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing){
   if(Math.abs(e.x-h.x)>55){
    const key=e.x>h.x?'d':'a';await page.keyboard.down(key);await page.waitForTimeout(100);await page.keyboard.up(key)
   }else {await page.keyboard.down('s');await page.keyboard.press('q');await page.keyboard.up('s')}
  }
  await page.waitForTimeout(100)
 }
 const s=await snapshot();for(const event of s.events)seen.set(event.id,event)
 const events=[...seen.values()]
 expect(events.filter(e=>e.actor===0&&e.kind==='action'&&e.move==='uppercut-hp').length).toBeGreaterThan(1)
 expect(events.some(e=>e.actor===2&&e.kind==='action')).toBe(true)
 expect(s.audio.ready).toBe(true);expect(s.audio.error).toBe('');expect(errors).toEqual([])
 await page.screenshot({path:`${dir}/throne-live.png`})
 writeFileSync(`${dir}/throne-live.json`,JSON.stringify({events,state:s,errors},null,2)+'\n')
})
