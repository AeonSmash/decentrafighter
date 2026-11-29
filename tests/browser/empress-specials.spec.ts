import {test,expect} from '@playwright/test'
import {writeFileSync,mkdirSync} from 'node:fs'
test('directional Empress specials play at normal speed in both facings, against all cast',async({page})=>{
 test.setTimeout(120000);const runs:any[]=[],errors:string[]=[];mkdirSync('review/empress-specials-v1',{recursive:true})
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 for(const dir of [1,-1]){
  if(dir===-1)await page.locator('#mirror').click()
  for(const enemy of ['1','2','3'])for(const move of ['rainbow-riot','glitch-queen']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#reset').click();await page.locator('#stage').focus()
   await page.evaluate(({dir,move})=>{
    const w=window as any,c=document.querySelector('canvas')!;w.specialDone=false;w.specialCapture=null;w.specialHolds=[];let start=true,held=false,frames=0
    const loop=()=>{const r=w.empressReview(),a=r.hero.attack,hit=r.events.find((e:any)=>e.kind==='hit'&&e.actor===0)
     if(hit&&!w.specialCapture)w.specialCapture={hero:r.hero,enemy:r.enemy,view:r.liveView,png:c.toDataURL(),hitStop:r.hitStop}
     if(hit&&r.hitStop)w.specialHolds.push(JSON.stringify(r.liveView))
     const press=start||move==='glitch-queen'&&a?.frame>=14&&a?.frame<20&&!a.countered&&!held
     if(start)c.dispatchEvent(new KeyboardEvent('keydown',{code:(dir*(move==='rainbow-riot'?1:-1)>0)?'KeyD':'KeyA',bubbles:true}))
     if(press&&!held)c.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))
     if(held&&!press){for(const code of ['Space','KeyA','KeyD'])c.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}))}
     held=press;start=false
     if(++frames>150){w.specialDone=true;return}requestAnimationFrame(loop)
    };requestAnimationFrame(loop)
   },{dir,move})
   await page.waitForFunction(()=>(window as any).specialDone)
   const r=await page.evaluate(()=>({capture:(window as any).specialCapture,end:(window as any).empressReview(),holds:(window as any).specialHolds}))
   // RAF can observe contact after more than one fixed tick. Exact 12/14-tick
   // durations are checked in the core; here verify a visible, unchanged hold.
   expect(r.capture,move+enemy+dir).toBeTruthy();expect(r.capture.hitStop).toBeGreaterThan(0);expect(r.holds.length).toBeGreaterThan(1);expect(new Set(r.holds).size).toBe(1);expect(r.end.enemy.hp).toBe(move==='rainbow-riot'?164:160);expect(r.end.hero.attack).toBeNull();expect(r.end.liveView.extras).toHaveLength(0);expect(r.end.audio.error).toBe('')
   writeFileSync(`review/empress-specials-v1/${move}-${enemy}-${dir}.png`,Buffer.from(r.capture.png.split(',')[1],'base64'));delete r.capture.png;runs.push({dir,enemy,move,...r})
  }
 }
 for(const mode of ['block','miss'])for(const move of ['riot','glitch']){
  await page.locator('#response').selectOption(mode);await page.locator('#'+move).click()
  if(move==='glitch'){await page.waitForFunction(()=>{const a=(window as any).empressReview().hero.attack;return a?.frame>=12&&a.frame<22});await page.keyboard.press('Space')}
  await page.waitForTimeout(1300);const r=await page.evaluate(()=>(window as any).empressReview());expect(r.events.filter((e:any)=>e.kind==='hit'&&e.actor===0)).toHaveLength(0);expect(r.hero.attack).toBeNull()
  if(mode==='block')expect(r.events.filter((e:any)=>e.kind==='block')).toHaveLength(1)
 }
 expect(errors).toEqual([]);writeFileSync('review/empress-specials-v1/browser.json',JSON.stringify({errors,runs},null,2))
})
