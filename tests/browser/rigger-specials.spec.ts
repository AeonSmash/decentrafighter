import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

test('the first rigger warns and performs both specials in the live throne fight',async({page})=>{
 test.setTimeout(100000)
 const dir='review/marionette-fight-v1/first-specials';mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.model.ready)
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 const held=new Set<string>(),captured=new Set<string>(),events=new Map<number,any>(),receipts:any[]=[]
 for(let i=0;i<1500;i++){
  const s=await snapshot(),h=s.actors[0],e=s.actors[1],away=e.x>h.x?'a':'d',keys=new Set([away])
  if(s.director.move==='sweep')keys.add('s')
  for(const key of held)if(!keys.has(key)){await page.keyboard.up(key);held.delete(key)}
  for(const key of keys)if(!held.has(key)){await page.keyboard.down(key);held.add(key)}
  for(const event of s.events)events.set(event.id,event)
  let capture=''
  if(s.director.stage==='tell'&&s.director.move==='thread-shot')capture='thread-charge'
  if(s.projectiles.some((p:any)=>p.owner===2))capture='thread-projectile'
  if(s.director.stage==='tell'&&s.director.move==='double-pull')capture=`pull-${s.pullBeat}-warning`
  if(capture&&!captured.has(capture)){captured.add(capture);receipts.push({capture,snapshot:s});await page.screenshot({path:`${dir}/${capture}.png`})}
  if(s.director.move==='double-pull'&&s.director.stage==='recover'&&captured.has('pull-2-warning'))break
  expect(s.phase).not.toBe('defeat')
  await page.waitForTimeout(40)
 }
 for(const key of held)await page.keyboard.up(key)
 const end=await snapshot(),all=[...events.values()]
 expect(captured.has('thread-charge')).toBe(true)
 expect(captured.has('pull-1-warning')).toBe(true);expect(captured.has('pull-2-warning')).toBe(true)
 expect(all.some(e=>e.kind==='projectile'&&e.actor===2)).toBe(true)
 const first=receipts.find(r=>r.capture==='pull-1-warning').snapshot.ticks
 // Simulation frame and duel ticks track equally here except hitstop, so use receipt serials.
 const before=receipts.find(r=>r.capture==='pull-1-warning').snapshot.events.at(-1)?.id??0
 const pullBlocks=all.filter(e=>e.id>before&&e.actor===2&&e.kind==='block'&&e.move==='palm-hp')
 expect(pullBlocks).toHaveLength(2)
 expect(end.actors.map((f:any)=>f.id)).toEqual([0,2]);expect(end.actors[0].hp).toBe(140)
 expect(end.timeRemaining).not.toBe('5:00');expect(end.elapsedSeconds).toBeGreaterThan(first/60)
 expect(end.audio.played).toBeGreaterThan(10);expect(end.audio.error).toBe('');expect(errors).toEqual([])
 writeFileSync(`${dir}/browser-receipts.json`,JSON.stringify({receipts,end,pullBlocks,errors},null,2))
 await page.screenshot({path:`${dir}/double-pull-recovery.png`})
})
