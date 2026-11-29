import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
test('a repeated-fireball counter is visible, audible, and blockable after a human reaction delay',async({page})=>{
 const dir='review/fireball-responses-v1/browser';mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 let warned:any=null
 for(let i=0;i<650;i++){
  const s=await snapshot(),h=s.actors[0]
  if(s.cue.startsWith('THREAD COUNTER')){warned=s;break}
  if(s.phase==='fighting'&&!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing)await page.keyboard.press('e')
  await page.waitForTimeout(40)
 }
 expect(warned).not.toBeNull();const hp=warned.actors[0].hp,last=warned.events.at(-1)?.id??0
 await page.screenshot({path:`${dir}/thread-warning.png`})
 await page.waitForTimeout(300)
 const away=warned.actors[1].x>warned.actors[0].x?'a':'d';await page.keyboard.down(away)
 await page.waitForFunction(serial=>(window as any).blockoutSnapshot().duel.events.some((e:any)=>e.id>serial&&e.actor===2&&e.target===0&&e.kind==='block'&&e.move==='fireball-lp'),last,{timeout:12000})
 await page.keyboard.up(away);const blocked=await snapshot();expect(blocked.actors[0].hp).toBe(hp)
 expect(blocked.audio.error).toBe('');expect(blocked.audio.played).toBeGreaterThan(warned.audio.played);expect(errors).toEqual([])
 await page.screenshot({path:`${dir}/guarded-counter.png`})
 writeFileSync(`${dir}/counter-receipts.json`,JSON.stringify({reactionDelayMs:300,warned,blocked,errors},null,2))
})
