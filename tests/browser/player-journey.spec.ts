import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
import {buildSync} from 'esbuild'
const dir=process.env.REVIEW_DIR??'review/player-journey-v1'
const pilot=buildSync({entryPoints:['tools/player-journey-policy.ts'],bundle:true,write:false,format:'iife',globalName:'JourneyPolicy'}).outputFiles[0].text
test.describe.configure({mode:'parallel'})
for(const fighter of ['tendai','ember-dwarf','ontherise','chrono-t','empress-trash'])test(`${fighter}: selection, full live run, finisher, retry and leave`,async({page})=>{
 test.setTimeout(340000);mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter='+fighter)
 await expect(page.locator('#start-throne-fight')).toBeEnabled({timeout:60000})
 await expect(page.locator('#starter-lesson')).toContainText('FIRST MOVES')
 await expect(page.locator('#starter-lesson')).toContainText('1, 2: punches')
 await page.screenshot({path:`${dir}/${fighter}-selection.png`})
 await page.waitForTimeout(20000)
 await page.keyboard.press('Space')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel?.phase==='fighting')
 await page.addScriptTag({content:pilot})
 await page.evaluate(()=>{
  const w=window as any,held=new Set<string>(),trace:any[]=[],actions=new Set<string>();let last='',maxHits=0
  w.journeyTrace=trace;w.journeyActions=actions
  const loop=()=>{
   const s=w.blockoutSnapshot(),d=s.duel;if(!d)return
   const state=d.encounter+':'+d.phase
   if(state!==last){trace.push({state,seconds:d.elapsedSeconds,hp:d.actors[0].hp,enemyVisible:s.enemyVisible,reveal:s.reveal});last=state}
   for(const e of d.events)if(e.actor===0&&e.kind==='action')actions.add(e.move)
   maxHits=Math.max(maxHits,d.twinPair?.hits??0,d.blackHeartPair?.hits??0);w.journeyMaxHits=maxHits
   const keys=w.JourneyPolicy.journeyKeys(d,held) as Set<string>
   for(const key of held)if(!keys.has(key)){window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));held.delete(key)}
   for(const key of keys)if(!held.has(key)){window.dispatchEvent(new KeyboardEvent('keydown',{code:key,bubbles:true}));held.add(key)}
   if(!['victory','defeat'].includes(d.phase))requestAnimationFrame(loop)
   else for(const key of held)window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}))
  };requestAnimationFrame(loop)
 })
 await page.waitForFunction(()=>['victory','defeat'].includes((window as any).blockoutSnapshot().duel.phase),undefined,{timeout:300000})
 const result=await page.evaluate(()=>{const w=window as any;return {state:w.blockoutSnapshot(),trace:w.journeyTrace,actions:[...w.journeyActions],maxHits:w.journeyMaxHits}})
 writeFileSync(`${dir}/${fighter}-live.json`,JSON.stringify({note:'Normal-speed renderer and ordinary keyboard events; 20 seconds reading before start. Current-state policy, no health/clock/phase edits. Not a novice or crowd playtest.',result,errors},null,2)+'\n')
 await page.screenshot({path:`${dir}/${fighter}-ending.png`})
 expect(result.state.duel.phase).toBe('victory');expect(result.state.duel.completedRiggers).toBe(2)
 expect(result.state.duel.elapsedSeconds).toBeLessThan(300);expect(result.state.duel.onboardingSeconds).toBeGreaterThanOrEqual(20)
 expect(result.state.duel.finale.cast).toBe(true);expect(result.trace.find((t:any)=>t.state==='3:reveal').enemyVisible).toBe(false)
 expect(result.state.duel.audio.error).toBe('');expect(errors).toEqual([])
 if(fighter==='empress-trash'){expect(result.actions).toContain('black-heart');expect(result.actions).toContain('raccoon-royalty');expect(result.actions).toContain('throw-hp');expect(result.maxHits).toBe(12)}
 await page.locator('#start-throne-fight').click()
 const retry=await page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 expect(retry.fighter).toBe(fighter);expect(retry.phase).toBe('countdown');expect(retry.onboardingSeconds).toBeLessThan(1)
 expect(retry.grab).toBeNull();expect(retry.twinPair??null).toBeNull();expect(retry.actors[0].hp).toBe(140)
 expect(retry.blackHeartPair??null).toBeNull()
 await page.locator('#leave-throne-fight').click();await expect(page.locator('#fighter-select-menu')).toBeVisible()
 expect(await page.evaluate(()=>(window as any).blockoutSnapshot().duel)).toBeNull()
})
