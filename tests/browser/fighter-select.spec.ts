import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const review='review/fighter-select-v1'

for(const fighter of ['tendai','ember-dwarf'])test(`${fighter} cheers rotate four lines in one voice and stop on switch, leave, start and mute`,async({page})=>{
 await page.addInitScript(()=>{
  const play=HTMLMediaElement.prototype.play
  ;(window as any).cheerPlays=[]
  HTMLMediaElement.prototype.play=function(){if(this.src.includes('/audio/selection/'))(window as any).cheerPlays.push({audio:this,src:this.src});return play.call(this)}
 })
 await page.goto('/blockout.html');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 for(let i=1;i<=4;i++){
  await page.locator(`[data-fighter="${fighter}"]`).click()
  await page.waitForFunction(n=>{const plays=(window as any).cheerPlays;return plays.length===n&&plays.at(-1).audio.currentTime>.025&&!plays.at(-1).audio.paused},i)
 }
 expect(await page.evaluate(()=>new Set((window as any).cheerPlays.map((x:any)=>x.src)).size)).toBe(4)
 expect(await page.evaluate(()=>new Set((window as any).cheerPlays.map((x:any)=>x.audio)).size)).toBe(1)
 await page.keyboard.press(fighter==='tendai'?'d':'a')
 expect(await page.evaluate(()=>(window as any).cheerPlays.at(-1).audio.paused)).toBe(true)
 await page.locator(`[data-fighter="${fighter}"]`).click()
 await page.waitForFunction(()=>(window as any).cheerPlays.at(-1).audio.currentTime>.025&&!(window as any).cheerPlays.at(-1).audio.paused)
 await page.locator('.menu-exit').click()
 expect(await page.evaluate(()=>(window as any).cheerPlays.at(-1).audio.paused)).toBe(true)
 await page.locator('#open-fighter-select').click()
 await page.waitForFunction(()=>(window as any).cheerPlays.at(-1).audio.currentTime>.025&&!(window as any).cheerPlays.at(-1).audio.paused)
 await page.keyboard.press('Space');await expect(page.locator('#fighter-select-menu')).toBeHidden()
 expect(await page.evaluate(()=>(window as any).cheerPlays.at(-1).audio.paused)).toBe(true)
 await page.locator('#sound-throne-fight').click();await page.locator('#leave-throne-fight').click()
 const count=await page.evaluate(()=>(window as any).cheerPlays.length)
 await page.locator(`[data-fighter="${fighter}"]`).click();await page.waitForTimeout(250)
 expect(await page.evaluate(()=>(window as any).cheerPlays.length)).toBe(count)
})

test('WASD chooses fighters, only roster brackets pulse, and Space confirms once',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  const play=HTMLMediaElement.prototype.play
  ;(window as any).selectorPlays=[]
  HTMLMediaElement.prototype.play=function(){if(this.src.endsWith('/ui/fighter-select.ogg'))(window as any).selectorPlays.push(this);return play.call(this)}
 })
 await page.goto('/blockout.html');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await expect(page.locator('.select-basics')).toContainText('SPACE')
 for(const [key,fighter] of [['d','ember-dwarf'],['w','tendai'],['s','ember-dwarf'],['a','tendai']]){
  await page.keyboard.press(key)
  await expect(page.locator(`[data-fighter="${fighter}"]`)).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#start-throne-fight')).toBeEnabled()
 }
 const sound=await page.evaluate(()=>{const a=(window as any).selectorPlays;return {count:a.length,volume:a.at(-1)?.volume}})
 expect(sound.count).toBe(4);expect(sound.volume).toBe(.55)
 expect(await page.locator('.hero-border').evaluate(e=>getComputedStyle(e).animationName)).toBe('none')
 expect(await page.locator('[aria-pressed=true] .card-frame').evaluate(e=>getComputedStyle(e).animationDuration)).toBe('0.4s')
 await page.keyboard.down('Space');await expect(page.locator('#fighter-select-menu')).toBeHidden()
 expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).duel.phase).toBe('countdown')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 await page.keyboard.up('Space')
 const hero=(await page.evaluate(()=>(window as any).blockoutSnapshot())).duel.actors[0]
 expect(hero.attack).toBeFalsy();expect(hero.y).toBe(0);expect(errors).toEqual([])
})
test('arcade selection, music preview, confirmed countdown, retry and return',async({page})=>{
 test.setTimeout(90000);mkdirSync(review,{recursive:true});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await expect(page.getByRole('dialog',{name:'Choose your fighter'})).toBeVisible()
 await expect(page.locator('[data-fighter="tendai"]')).toHaveAttribute('aria-pressed','true')
 expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).duel).toBeNull()
 await page.locator('#preview-fight-music').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().music.playing)
 expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).music.selected).toBe('neon-rush')
 await page.screenshot({path:review+'/tendai-selection.png',fullPage:true})
 await page.locator('[data-fighter="ember-dwarf"]').click();await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await expect(page.locator('#selected-name')).toHaveText('EMBER DWARF')
 await page.locator('[data-music="rigger-strings"]').click();await expect(page.locator('#music-name')).toHaveText('STRINGS OF THE RIGGER')
 await page.locator('[data-music="off"]').click();await expect(page.locator('#preview-fight-music')).toBeDisabled()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().music.playing===false)
 await page.locator('[data-music="neon-rush"]').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().music.playing)
 await page.screenshot({path:review+'/dwarf-selection.png',fullPage:true})
 await page.locator('#start-throne-fight').click();await expect(page.locator('#fighter-select-menu')).toBeHidden()
 const opening=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(opening.duel.phase).toBe('countdown');expect(opening.duel.fighter).toBe('ember-dwarf')
 expect(opening.duel.onboardingSeconds).toBeGreaterThan(0)
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 await page.locator('#pause-throne-fight').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().music.playing===false)
 await page.locator('#pause-throne-fight').click();await page.waitForFunction(()=>(window as any).blockoutSnapshot().music.playing)
 await page.locator('#sound-throne-fight').click();await page.waitForTimeout(650)
 expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).music.outputVolume).toBeLessThan(.002)
 await page.locator('#start-throne-fight').click();expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).duel.fighter).toBe('ember-dwarf')
 await page.locator('#leave-throne-fight').click();await expect(page.locator('#fighter-select-menu')).toBeVisible()
 expect((await page.evaluate(()=>(window as any).blockoutSnapshot())).music.playing).toBe(false)
 await page.locator('[data-fighter="tendai"]').click();await expect(page.locator('#selected-name')).toHaveText('TENDAI')
 await page.locator('.menu-exit').click();await expect(page.locator('#fighter-select-menu')).toBeHidden()
 await page.locator('#open-fighter-select').click();await expect(page.locator('#fighter-select-menu')).toBeVisible()
 writeFileSync(review+'/browser-result.json',JSON.stringify({errors,opening:opening.duel.phase,selected:opening.duel.fighter,music:opening.music},null,2));expect(errors).toEqual([])
})
test('selection fits compact screens and arrow-key selection works',async({page})=>{
 mkdirSync(review,{recursive:true});await page.setViewportSize({width:480,height:800});await page.goto('/blockout.html')
 await expect(page.locator('#start-throne-fight')).toBeEnabled();await page.locator('[data-fighter="tendai"]').focus()
 await page.keyboard.press('ArrowRight');await expect(page.locator('[data-fighter="ember-dwarf"]')).toHaveAttribute('aria-pressed','true')
 await page.keyboard.press('ArrowLeft');await expect(page.locator('[data-fighter="tendai"]')).toHaveAttribute('aria-pressed','true')
 expect(await page.locator('#fighter-select-menu').evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true)
 await page.screenshot({path:review+'/compact-selection.png',fullPage:true})
})
