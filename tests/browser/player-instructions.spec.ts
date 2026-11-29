import {test,expect} from '@playwright/test'
import {buildSync} from 'esbuild'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir=process.env.REVIEW_DIR??'review/player-journey-v1'
test('compact selector lessons fit short windows; live keycap pauses and resumes cleanly',async({page})=>{
 test.setTimeout(60000);mkdirSync(dir,{recursive:true})
 const missing:string[]=[];page.on('response',r=>{if(r.status()>=400)missing.push(r.url())})
 await page.setViewportSize({width:1280,height:720});await page.goto('/blockout.html?fighter=chrono-t')
 await expect(page.locator('#start-throne-fight')).toBeEnabled()
 for(const fighter of ['tendai','ember-dwarf','ontherise','chrono-t']){
  await page.locator(`[data-fighter="${fighter}"]`).click();await expect(page.locator('#start-throne-fight')).toBeEnabled()
  await expect(page.locator('#starter-lesson')).toContainText(fighter==='tendai'?'S + Space uppercut':fighter==='ember-dwarf'?'mix punches and kicks':'standing Space')
 }
 const widths=await page.locator('#fighter-select-menu').evaluate(el=>({viewport:el.clientWidth,content:el.scrollWidth}));expect(widths.content).toBeLessThanOrEqual(widths.viewport)
 await page.locator('#start-throne-fight').scrollIntoViewIfNeeded();await page.screenshot({path:dir+'/selector-720.png'})
 await page.setViewportSize({width:1280,height:1000});await page.locator('#start-throne-fight').click()
 await expect(page.locator('#discoveries')).toBeHidden();await expect(page.locator('#transit-controls')).toBeHidden()
 await expect(page.locator('.fight-basics')).toBeVisible();expect((await page.locator('#duel-health').boundingBox())!.y).toBeLessThan(240)
 await page.locator('#full-move-guide summary').click();await expect(page.locator('#fighter-move-guide')).toContainText('Time Stop')
 await page.locator('#full-move-guide summary').click()
 await expect(page.locator('#viewport')).toBeFocused()
 const pilot=buildSync({entryPoints:['tools/player-journey-policy.ts'],bundle:true,write:false,format:'iife',globalName:'JourneyPolicy'}).outputFiles[0].text
 await page.addScriptTag({content:pilot})
 await page.evaluate(()=>{
  const w=window as any,held=new Set<string>()
  const loop=()=>{
   const d=w.blockoutSnapshot().duel;if(!d)return
   if(d.twinCue?.open){for(const key of held)window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));w.sawKeyCue=true;return}
   const keys=w.JourneyPolicy.journeyKeys(d,held) as Set<string>
   for(const key of held)if(!keys.has(key)){window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));held.delete(key)}
   for(const key of keys)if(!held.has(key)){window.dispatchEvent(new KeyboardEvent('keydown',{code:key,bubbles:true}));held.add(key)}
   requestAnimationFrame(loop)
  };requestAnimationFrame(loop)
 })
 await page.waitForFunction(()=>(window as any).sawKeyCue,{},{timeout:25000})
 await expect(page.locator('#dwarf-chain-cue kbd')).toBeVisible();await expect(page.locator('#dwarf-chain-cue kbd')).toHaveText('SPACE')
 await page.screenshot({path:dir+'/live-space-keycap.png'})
 await page.locator('#pause-throne-fight').click();await expect(page.locator('#dwarf-chain-cue')).toBeHidden()
 await expect(page.locator('#fight-ending [data-badge=paused]')).toBeVisible()
 await page.screenshot({path:dir+'/arcade-paused.png'})
 const at=await page.evaluate(()=>(window as any).blockoutSnapshot().duel.elapsedSeconds)
 await page.waitForTimeout(1100)
 const after=await page.evaluate(()=>(window as any).blockoutSnapshot().duel.elapsedSeconds);expect(after-at).toBeGreaterThan(1)
 await page.locator('#pause-throne-fight').click();await expect(page.locator('#duel-cue')).not.toHaveText('PAUSED')
 expect(missing).toEqual([])
 writeFileSync(dir+'/instructions.json',JSON.stringify({viewport:widths,pausedWallSeconds:after-at,missing,key:'SPACE',nativeVisualAcceptance:'pending'},null,2))
})
