import {test,expect} from '@playwright/test'
test('guard practice teaches a low opening using actual controls',async({page})=>{
 await page.goto('/');await page.getByLabel('Practice defense').selectOption('high')
 await page.getByRole('button',{name:'Practice',exact:true}).click()
 await page.keyboard.press('j')
 await page.waitForFunction(()=>(window as any).fightSnapshot().events.some((e:any)=>e.kind==='block'&&e.actor===0))
 await page.waitForFunction(()=>!(window as any).fightSnapshot().actors[0].attack)
 expect((await page.evaluate(()=>(window as any).fightSnapshot())).actors[1].hp).toBe(240)
 await page.keyboard.down('s');await page.keyboard.press('u');await page.keyboard.up('s')
 await page.waitForFunction(()=>(window as any).fightSnapshot().actors[1].hp<240)
 await page.screenshot({path:'review/browser-guard-practice.png',fullPage:true})
})
test('real inputs start a fight, move, strike, pause and restart',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await page.getByRole('button',{name:'Take the stage',exact:true}).click()
 await page.keyboard.down('d');await page.waitForTimeout(800);await page.keyboard.up('d');await page.keyboard.press('j');await page.waitForTimeout(130)
 let s=await page.evaluate(()=>(window as any).fightSnapshot());expect(s.actors[0].x).toBeGreaterThan(300);expect(s.events.some((e:any)=>e.actor===0&&e.kind==='action')).toBeTruthy()
 await page.keyboard.press('Enter');s=await page.evaluate(()=>(window as any).fightSnapshot());expect(s.paused).toBeTruthy();await page.waitForTimeout(180);expect((await page.evaluate(()=>(window as any).fightSnapshot())).frame).toBe(s.frame)
 await page.getByRole('button',{name:'Resume',exact:true}).click();await page.keyboard.press('r');s=await page.evaluate(()=>(window as any).fightSnapshot());expect(s.actors[0].hp).toBe(140);expect(s.counterHits).toBe(0);expect(errors).toEqual([])
 await page.screenshot({path:'review/browser-fight.png',fullPage:true})
})
test('practice accepts confirmed jab-jab-cross with actual key edges',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Practice',exact:true}).click()
 await page.waitForFunction(()=>(window as any).fightSnapshot().audio.ready)
 await page.keyboard.press('j');await page.waitForFunction(()=>(window as any).fightSnapshot().events.some((e:any)=>e.kind==='hit'&&e.actor===0))
 await page.keyboard.press('j');await page.waitForFunction(()=>(window as any).fightSnapshot().bestCombo>=2)
 await page.keyboard.press('k');await page.waitForFunction(()=>(window as any).fightSnapshot().bestCombo>=3)
 const audio=await page.evaluate(()=>(window as any).fightSnapshot().audio);expect(audio.error).toBe('');expect(audio.played).toBeGreaterThanOrEqual(6)
 await page.screenshot({path:'review/browser-combo.png',fullPage:true})
})
test('all 306 frames display in the fixed-scale facing comparison',async({page})=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'Take the stage',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Tendai animation review',exact:true}).click()
 const clips=await page.locator('#clip option').evaluateAll(opts=>opts.map(o=>(o as HTMLOptionElement).value));expect(clips.length).toBe(40);let frames=0
 for(const clip of clips){await page.selectOption('#clip',clip);await page.waitForFunction(name=>document.querySelector('#review-status')!.textContent!.startsWith(name+' ·'),clip);const max=Number(await page.locator('#frame').getAttribute('max'));for(let i=0;i<=max;i++){await page.locator('#frame').evaluate((el,i)=>{(el as HTMLInputElement).value=String(i);el.dispatchEvent(new Event('input'))},i);await page.waitForFunction(i=>document.querySelector('#review-status')!.textContent!.includes(`frame ${i+1}/`),i);frames++}}
 expect(frames).toBe(306);await page.selectOption('#clip','strong-kick');await page.waitForFunction(()=>document.querySelector('#frame')!.getAttribute('max')==='11');await page.locator('#frame').fill('5');await page.waitForTimeout(50);await page.screenshot({path:'review/browser-alignment.png',fullPage:true})
})
