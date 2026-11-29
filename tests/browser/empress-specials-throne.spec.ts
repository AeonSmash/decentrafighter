import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'

test('Empress directional art and effects reach a theater spectator during ordinary live inputs',async({page,context})=>{
 test.setTimeout(65000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=empress-trash&room=empress-directionals&visitor=Performer')
 await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 const observer=await context.newPage();observer.on('pageerror',e=>errors.push(e.message))
 await observer.goto('/blockout.html?room=empress-directionals&visitor=Observer')
 await observer.waitForFunction(()=>(window as any).blockoutSnapshot().show?.frame?.fighter==='empress-trash')
 await observer.evaluate(()=>{
  const w=window as any;w.directionalPackets=[];w.recordDirectionals=true
  const loop=()=>{const s=w.blockoutSnapshot().show;if(s.frame?.sprites.some((p:any)=>p.path.startsWith('art/roster-detail-v1/empress-')))w.directionalPackets.push(s);if(w.recordDirectionals)requestAnimationFrame(loop)};requestAnimationFrame(loop)
 })
 await page.bringToFront()
 await page.evaluate(()=>{
  const w=window as any,held=new Set<string>();w.directionalReview={done:false,moves:[],frames:[],receipts:[]};let stage=0
  const loop=()=>{
   const d=w.blockoutSnapshot().duel,keys=new Set<string>(),tap=(key:string)=>{if(!held.has(key))keys.add(key)}
   if(d?.phase==='fighting'){
    const [h,e]=d.actors,a=h.attack,gap=Math.abs(h.x-e.x),toward=e.x>=h.x?'KeyD':'KeyA',away=e.x>=h.x?'KeyA':'KeyD'
    if(a?.move==='rainbow-riot'||a?.move==='glitch-queen'){
     if(!w.directionalReview.moves.includes(a.move))w.directionalReview.moves.push(a.move)
     w.directionalReview.frames.push({move:a.move,frame:a.frame,sprite:d.heroSprite,extras:d.empressExtras,hitStop:d.hitStop})
     if(a.move==='glitch-queen'&&a.frame>=12&&a.frame<22&&!a.countered&&!d.hitStop)tap('Space')
     if(stage===0&&a.move==='rainbow-riot')stage=1
     if(stage===2&&a.move==='glitch-queen')stage=3
    }else if(!a&&!h.stun&&!h.knockdown&&!h.blockStun){
     if(stage===1)stage=2
     if(stage===3){w.directionalReview.done=true;w.directionalReview.receipts=d.events.filter((e:any)=>['rainbow-riot','glitch-queen'].includes(e.move));stage=4}
     if(stage===0){keys.add(toward);if(gap<=82)tap('Space')}
     if(stage===2){if(e.attack&&!e.recovering)keys.add(away);else if(gap>50)keys.add(toward);else {keys.add(away);tap('Space')}}
    }
   }
   for(const code of held)if(!keys.has(code)){window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));held.delete(code)}
   for(const code of keys)if(!held.has(code)){window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));held.add(code)}
   if(!w.directionalReview.done)requestAnimationFrame(loop)
  };requestAnimationFrame(loop)
 })
 await page.waitForFunction(()=>(window as any).directionalReview.done,undefined,{timeout:45000})
 const result=await page.evaluate(()=>(window as any).directionalReview)
 expect(result.moves).toEqual(['rainbow-riot','glitch-queen'])
 expect(result.frames.every((f:any)=>f.sprite.path==='empress-specials-v1/specials.png')).toBe(true)
 const packets=await observer.evaluate(()=>{const w=window as any;w.recordDirectionals=false;return w.directionalPackets})
 expect(packets.length).toBeGreaterThan(1);expect(packets.every((p:any)=>p.wireValid&&p.bytes<24000)).toBe(true)
 await page.locator('#pause-throne-fight').click()
 await page.screenshot({path:'review/empress-specials-v1/throne-directionals.png'})
 await page.locator('#leave-throne-fight').click();await observer.waitForFunction(()=>(window as any).blockoutSnapshot().show.owner==='')
 expect(errors).toEqual([])
 writeFileSync('review/empress-specials-v1/throne-directionals.json',JSON.stringify({note:'Live enemy AI; actions and spectator presentation checked, hit outcomes recorded without forcing them.',result,packets,errors},null,2))
})
