import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
const out='review/empress-disposal-v1'
test('Approach, throw and front-kick transition play with impact accents off then on in both facings',async({page})=>{
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 const records=[]
 for(const dir of ['right','left'])for(const fx of [false,true]){
  if(dir==='left'&&!fx)await page.locator('#mirror').click()
  await page.locator('#reset').click();await page.locator('#effects').setChecked(fx);await page.locator('#stage').focus()
  await page.keyboard.down(dir==='right'?'d':'a');await page.waitForTimeout(100);await page.keyboard.up(dir==='right'?'d':'a')
  // Observe the renderer at normal speed, without changing combat or its clock.
  await page.evaluate(()=>{const seen=new Set<string>(),frames:any[]=[];Object.assign(window,{disposalPlaybackFrames:frames});const collect=()=>{const r=(window as any).empressReview(),v=r.disposalView;if(v){const key=v.pose+':'+v.phase;if(!seen.has(key)){seen.add(key);frames.push({tick:r.tick,view:v,png:(document.getElementById('stage') as HTMLCanvasElement).toDataURL()})}}if(frames.length===0||r.hero.attack)requestAnimationFrame(collect)};requestAnimationFrame(collect)})
  await page.keyboard.press('Shift',{delay:20})
  await page.waitForFunction(()=>{const r=(window as any).empressReview();return r.events.some((e:any)=>e.kind==='slam')&&!r.hero.attack})
  const r=await page.evaluate(()=>(window as any).empressReview());expect(r.enemy.hp).toBe(156);expect(r.disposalView).toBeUndefined()
  const frames=await page.evaluate(()=>(window as any).disposalPlaybackFrames)
  for(const f of frames){writeFileSync(`${out}/playback-${dir}-${fx?'fx':'plain'}-${f.view.pose}.png`,Buffer.from(f.png.split(',')[1],'base64'));delete f.png}
  records.push({dir,fx,frames})
  await page.keyboard.press('e',{delay:20});await page.waitForFunction(()=>(window as any).empressReview().hero.attack?.move==='lk');expect((await page.evaluate(()=>(window as any).empressReview())).normalPose.clip).toBe('front-kick')
 }
 writeFileSync(`${out}/approach-playback.json`,JSON.stringify(records,null,2))
})
