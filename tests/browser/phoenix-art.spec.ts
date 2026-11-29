import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
test('Phoenix original follow-up plays three loops in each facing, effects off then on',async({page})=>{
 const dir='review/tendai-hype-v2/browser';mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/uppercut.html');await page.waitForFunction(()=>(window as any).uppercutSnapshot().ready)
 await page.selectOption('#power','hype');const snapshots=[]
 await page.evaluate(()=>{
  const stream=(document.querySelector('#review') as HTMLCanvasElement).captureStream(60),chunks:Blob[]=[]
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:1500000})
  recorder.ondataavailable=e=>chunks.push(e.data);recorder.start()
  Object.assign(window,{phoenixRecording:{recorder,chunks,stream}})
 })
 for(const effects of [false,true])for(const facing of ['1','-1']){
  await page.locator('#effects').setChecked(effects);await page.selectOption('#facing',facing)
  // Select resets the take clock. Resume after any previous contact inspection.
  if(await page.getByRole('button',{name:'Play',exact:true}).count())await page.getByRole('button',{name:'Play',exact:true}).click()
  await page.waitForFunction(()=>(window as any).uppercutSnapshot().loops>=3)
  const s=await page.evaluate(()=>(window as any).uppercutSnapshot());expect(s.error).toBe('')
  expect(s.events.filter((e:any)=>e.kind==='hit')).toHaveLength(4)
  snapshots.push({effects,facing,loops:s.loops,events:s.events})
  for(const pose of [16,17,18,19,20,21,22,26]){
   const at=s.frames.findIndex((f:any)=>f.clip==='phoenix-rise'&&f.pose===pose)
   expect(at).toBeGreaterThan(-1);await page.locator('#scrub').fill(String(at))
   await page.locator('#review').screenshot({path:`${dir}/phoenix-${facing}-${effects?'fx':'clean'}-${pose}.png`})
  }
 }
 expect(errors).toEqual([]);writeFileSync(`${dir}/phoenix-playback.json`,JSON.stringify({snapshots,errors},null,2))
 const recording=await page.evaluate(async()=>{
  const {recorder,chunks,stream}=(window as any).phoenixRecording
  await new Promise<void>(resolve=>{recorder.onstop=()=>resolve();recorder.stop()})
  stream.getTracks().forEach((t:MediaStreamTrack)=>t.stop())
  const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());let binary=''
  for(const b of bytes)binary+=String.fromCharCode(b)
  return btoa(binary)
 })
 writeFileSync(`${dir}/phoenix-normal-speed.webm`,Buffer.from(recording,'base64'))
})
