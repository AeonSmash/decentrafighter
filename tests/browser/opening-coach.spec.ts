import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

test('throne opening teaches from live tells and earned feedback, then clears on retry',async({page})=>{
 const dir='review/first-run-v1/coaching';mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 await expect(page.locator('#duel-cue')).toContainText('2 RIGGERS')
 expect((await snapshot()).timeRemaining).toBe('4:52')
 await page.screenshot({path:`${dir}/countdown-objective.png`})
 await page.waitForFunction(()=>{const d=(window as any).blockoutSnapshot().duel;return d.phase==='fighting'&&d.director.stage==='tell'})
 const firstWarning=await snapshot();expect(firstWarning.director.turn).toBe(1)
 await page.screenshot({path:`${dir}/first-warning.png`})
 await page.waitForFunction(()=>{const d=(window as any).blockoutSnapshot().duel;return d.phase==='fighting'&&d.coach?.focus==='uppercut'})
 await expect(page.locator('[data-duel-action="uppercut"]')).toHaveAttribute('data-suggested','true')
 await expect(page.locator('#duel-cue')).toContainText('Space uppercut')
 const firstTell=await snapshot();await page.screenshot({path:`${dir}/first-step-in.png`})
 await page.keyboard.press('q')
 const cues=new Set<string>();let meter=false
 for(let i=0;i<180;i++){
  const d=await snapshot();cues.add(d.cue)
  if(d.hype.meter>0)meter=true
  if(d.cue.startsWith('HYPE GAINED')){await page.screenshot({path:`${dir}/first-hype-gain.png`});break}
  const h=d.actors[0],e=d.actors[1],toward=e.x>h.x?'d':'a'
  if(!h.attack&&!h.stun&&!h.knockdown&&!h.landing){
   if(Math.abs(e.x-h.x)>50){await page.keyboard.down(toward);await page.waitForTimeout(50);await page.keyboard.up(toward)}
   else if(d.coach?.focus==='low'){await page.keyboard.down('s');await page.keyboard.press('u');await page.keyboard.up('s')}
   else if(d.coach?.focus==='palm')await page.keyboard.press('l')
   else if(d.coach?.focus==='uppercut')await page.keyboard.press('q')
  }
  await page.waitForTimeout(60)
 }
 expect(meter).toBe(true);expect([...cues].some(c=>c.startsWith('HYPE GAINED'))).toBe(true)
 const earned=await snapshot();expect(earned.elapsedSeconds).toBeGreaterThan(0)
 await page.getByRole('button',{name:'Retry fight · R',exact:true}).click()
 const retry=await snapshot();expect(retry.phase).toBe('countdown');expect(retry.hype.meter).toBe(0)
 expect(retry.coach).toBeNull();expect(retry.timeRemaining).toBe('4:52')
 expect(errors).toEqual([])
 writeFileSync(`${dir}/browser.json`,JSON.stringify({firstWarning,firstTell,earned,cues:[...cues],retry,errors},null,2))
})
