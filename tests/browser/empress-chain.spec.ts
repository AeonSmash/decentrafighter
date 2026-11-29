import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('Black Heart plays twelve separate hits and retreats at normal speed against every enemy and facing',async({page})=>{
 test.setTimeout(160000);const errors:string[]=[],runs:any[]=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 await page.goto('/empress-trash.html');await page.waitForFunction(()=>(window as any).empressReview?.().ready)
 await page.locator('#practice').selectOption('chain')
 for(const facing of ['right','left']){
  if(facing==='left')await page.locator('#mirror').click()
  for(const enemy of ['1','2','3']){
   await page.locator('#enemy').selectOption(enemy);await page.locator('#stage').focus()
   await page.evaluate(()=>{
    const w=window as any,c=document.getElementById('stage') as HTMLCanvasElement;w.chainCaptures=[];w.chainDone=false
    let first=true,held=false,count=0,finishedAt=0
    const loop=()=>{const r=w.empressReview(),hits=r.events.filter((e:any)=>e.kind==='hit'&&e.actor===0)
     if(hits.length>count){count=hits.length;w.chainCaptures.push({count,view:r.liveView,pair:r.blackHeartPair,hero:r.hero,enemy:r.enemy,hitStop:r.hitStop,png:c.toDataURL()})}
     const press=first||!!r.blackHeartCue?.open&&!held;first=false
     if(held&&!press)c.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',bubbles:true}))
     if(press&&!held)c.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}))
     held=press
     if(count===12&&!r.blackHeartPair&&!r.liveView.extras.length){finishedAt++;if(finishedAt>30){w.chainDone=true;return}}
     requestAnimationFrame(loop)
    };requestAnimationFrame(loop)
   })
   await page.waitForFunction(()=>(window as any).chainDone,undefined,{timeout:20000})
   const result=await page.evaluate(()=>({captures:(window as any).chainCaptures,end:(window as any).empressReview()}))
   expect(result.captures).toHaveLength(12);expect(result.end.enemy.hp).toBe(115);expect(result.end.liveView.extras).toHaveLength(0);expect(result.end.audio.error).toBe('')
   for(const c of result.captures){expect(c.hitStop).toBeGreaterThan(0);writeFileSync(`review/empress-chain-v1/${enemy}-${facing}-hit-${c.count}.png`,Buffer.from(c.png.split(',')[1],'base64'));delete c.png}
   runs.push({facing,enemy,...result})
  }
 }
 expect(errors).toEqual([]);writeFileSync('review/empress-chain-v1/browser.json',JSON.stringify({errors,runs},null,2))
})
