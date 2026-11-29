import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
const baseline=JSON.parse(readFileSync('assets/animations/tendai-normal-inbetweens-v1/baseline-scene.json','utf8'))
const moves={lp:'jab',hp:'cross',lk:'weak-kick',hk:'strong-kick','low-lp':'low-lp','low-lk':'low-lk','low-hk':'low-hk','air-lp':'air-lp','air-hp':'air-hp','air-lk':'air-lk','air-hk':'air-hk'} as const
test('all eleven smoothed normals play mirrored hit/block/miss takes and three normal-speed loops',async({page})=>{
 test.setTimeout(260000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 const dir='review/tendai-normal-inbetweens-v1/browser';mkdirSync(dir,{recursive:true})
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot?.().ready)
 await page.locator('#effects').uncheck();await page.selectOption('#speed','1')
 const records=[]
 for(const [move,clip] of Object.entries(moves).filter(([move])=>!process.env.NORMAL_REVIEW_MOVES||process.env.NORMAL_REVIEW_MOVES.split(',').includes(move)))for(const facing of ['1','-1']){
  await page.selectOption('#technique',move);await page.selectOption('#facing',facing)
  for(const scenario of ['hit','guard','whiff']){
   await page.selectOption('#scenario',scenario)
   const s=await page.evaluate(()=>(window as any).uppercutSnapshot())
   expect(s.error).toBe('');expect(s.frames).toHaveLength(160)
   const hits=s.events.filter((e:any)=>e.kind==='hit'&&e.actor===0)
   if(scenario==='whiff')expect(hits).toHaveLength(0)
   const active=s.frames.findIndex((f:any)=>f.clip===clip&&baseline.animations[clip].phaseFrames.active.includes(f.pose))
   expect(active,`${move}/${facing}/${scenario}: contact art sampled`).toBeGreaterThan(-1)
   const added=s.frames.findIndex((f:any)=>f.clip===clip&&f.pose>=baseline.animations[clip].frames.length)
   expect(added,`${move}/${facing}: new transit sampled`).toBeGreaterThan(-1)
   if(scenario==='hit'){
    await page.locator('#scrub').fill(String(added));await page.screenshot({path:`${dir}/${move}-${facing}-transit.png`})
    await page.locator('#scrub').fill(String(active));await page.screenshot({path:`${dir}/${move}-${facing}-contact.png`})
   }
   records.push({move,facing,scenario,events:s.events,addedFrame:added,activeFrame:active,poses:[...new Set(s.frames.filter((f:any)=>f.clip===clip).map((f:any)=>f.pose))]})
  }
  await page.selectOption('#scenario','hit')
  if(!(await page.evaluate(()=>(window as any).uppercutSnapshot().playing)))await page.locator('#play').click()
  await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=3)
 }
 expect(errors).toEqual([])
 writeFileSync(`${dir}/review${process.env.NORMAL_REVIEW_MOVES?'-'+process.env.NORMAL_REVIEW_MOVES:''}.json`,JSON.stringify({normalSpeedLoopsPerFacing:3,effects:false,records,errors,nativeClient:'not tested this pass'},null,2)+'\n')
})
