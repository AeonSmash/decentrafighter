import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('third selector card loads OTR, independent partner sprites, both specials and retry',async({page})=>{
 test.setTimeout(90000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await page.locator('[data-fighter="ontherise"]').click();await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await expect(page.locator('#selected-name')).toHaveText('ONTHERISE');await page.screenshot({path:'review/ontherise-throne-v1/browser-select.png'})
 await page.keyboard.press('Space');await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 const snap=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 await expect(page.locator('#duel-health')).toContainText('ONTHERISE');await expect(page.locator('#duel-hype')).toBeHidden()
 await page.keyboard.press('e');await page.waitForTimeout(1900)
 expect((await snap()).events.some((e:any)=>e.kind==='action'&&e.move==='double-trouble')).toBe(true)
 await page.keyboard.press('Space');await page.waitForTimeout(300)
 expect((await snap()).events.some((e:any)=>e.kind==='action'&&e.move==='twin-tempest')).toBe(true)
 expect((await snap()).heroSprite.path).toContain('ontherise-');expect((await snap()).partnerSprite.path).toContain('ontherise-')
 await page.screenshot({path:'review/ontherise-throne-v1/browser-fight.png'})
 await page.locator('#start-throne-fight').click();expect((await snap()).fighter).toBe('ontherise')
 await page.locator('#leave-throne-fight').click();await page.locator('[data-fighter="ember-dwarf"]').click();await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await page.locator('#start-throne-fight').click();expect((await snap()).fighter).toBe('ember-dwarf');expect((await snap()).partnerSprite).toBeUndefined()
 expect(errors).toEqual([])
})

test('OTR full live run reaches both riggers, concealed reveal and victory using keyboard events',async({page})=>{
 test.setTimeout(240000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=ontherise');await expect(page.locator('#start-throne-fight')).toBeEnabled();await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 await page.evaluate(()=>{
  const held=new Set<string>(),trace:any[]=[];let last='',release=false
  ;(window as any).otrTrace=trace
  const loop=()=>{
   const s=(window as any).blockoutSnapshot(),d=s.duel,keys=new Set<string>();if(!d)return
   const [h,e]=d.actors,g=d.grab,gap=Math.abs(e.x-h.x),toward=e.x>=h.x?'KeyD':'KeyA',away=e.x>=h.x?'KeyA':'KeyD',ai=d.director
   const state=d.encounter+':'+d.phase;if(state!==last){trace.push({state,time:d.elapsedSeconds,hp:h.hp,enemyVisible:s.enemyVisible});last=state}
   if(d.phase==='finisher'){if(release)keys.add('Space');release=true}
   if(d.phase==='fighting'){
    if(d.twinPair){if(d.twinCue?.open&&!held.has('Space'))keys.add('Space')}
    else if(g?.target===0){if(d.ticks%2===0)keys.add('ShiftLeft')}
    else if(g?.attacker===0&&g.interactive){if(g.interactive.idle>=12)keys.add(g.facing===1?'KeyA':'KeyD')}
    else if(!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing){
     const incoming=ai.stage==='tell'||e.attack&&!e.recovering||d.projectiles.some((p:any)=>p.owner===2)
     if(d.encounter===3&&d.slamTarget!==null&&incoming){if(Math.abs(h.x-d.slamTarget)<55)keys.add(h.x<180?'KeyD':'KeyA')}
     else if(incoming){keys.add(away);if(['sweep','floorbreaker','curtain-scythe'].includes(ai.move)||d.projectiles.some((p:any)=>p.move.startsWith('fault')))keys.add('KeyS')}
     else if(gap<58&&e.guarding&&!e.crouching){if(!held.has('KeyU'))keys.add('KeyU')}
     else if(gap<60&&!e.knockdown){if(!held.has('ShiftLeft'))keys.add('ShiftLeft')}
     else if(gap<70){if(!held.has('KeyI'))keys.add('KeyI')}
     else keys.add(toward)
    }
   }
   for(const key of held)if(!keys.has(key)){window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));held.delete(key)}
   for(const key of keys)if(!held.has(key)){window.dispatchEvent(new KeyboardEvent('keydown',{code:key,bubbles:true}));held.add(key)}
   if(!['victory','defeat'].includes(d.phase))requestAnimationFrame(loop)
  };requestAnimationFrame(loop)
 })
 for(const n of [2,3]){
  await page.waitForFunction(n=>{const d=(window as any).blockoutSnapshot().duel;return d.encounter===n||d.phase==='defeat'},n,{timeout:180000})
  expect((await page.evaluate(()=>(window as any).blockoutSnapshot().duel)).phase).not.toBe('defeat')
  if(n===3)await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
  await page.screenshot({path:`review/ontherise-throne-v1/browser-encounter-${n}.png`})
 }
 await page.waitForFunction(()=>['victory','defeat'].includes((window as any).blockoutSnapshot().duel.phase),undefined,{timeout:180000})
 const result=await page.evaluate(()=>({state:(window as any).blockoutSnapshot(),trace:(window as any).otrTrace}))
 writeFileSync('review/ontherise-throne-v1/browser-full-run.json',JSON.stringify({result,errors,note:'Normal-speed browser state-reading keyboard policy; no health, clock or phase edits. Not a human or crowd playtest.'},null,2))
 await page.screenshot({path:'review/ontherise-throne-v1/browser-victory.png'})
 expect(result.state.duel.phase).toBe('victory');expect(result.state.duel.elapsedSeconds).toBeLessThan(300);expect(result.state.duel.finale.cast).toBe(true)
 expect(result.trace.find((x:any)=>x.state==='3:reveal').enemyVisible).toBe(false);expect(errors).toEqual([])
})
