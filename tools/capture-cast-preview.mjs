// Capture the actual GLB viewer through its scrub control for portable motion GIFs.
import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
const port=process.env.PLAYTEST_PORT??'8051',server=await createServer({server:{host:'127.0.0.1',port:Number(port),strictPort:true}});await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:640,height:640},deviceScaleFactor:1})
await page.goto(`http://127.0.0.1:${port}/cast.html`)
await page.addStyleTag({content:'main{grid-template-columns:1fr}aside{display:none}#badge{font-size:15px}'})
const plans=[['curtain-rigger',['Idle','Jab','Sweep','Lunge']],['counterweight-rigger',['Idle','Hammerfist','Weight_Slam','Stomp']],['midnight-marionette',['Idle_Hover','Conduct_Sweep','String_Pull','Control_Break']]]
const durations={Idle:1,Jab:.3,Sweep:46/60,Lunge:.8,Hammerfist:1.2,Weight_Slam:1.5,Stomp:1.2,Idle_Hover:2,Conduct_Sweep:1.5,String_Pull:1.5,Control_Break:1.2}
for(const [id,clips] of plans){
 await page.locator('#character').selectOption(id,{force:true});await page.waitForFunction(id=>window.castSnapshot?.().loaded===id,id)
 const dir=`.cache/cast-frames/${id}`;await mkdir(dir,{recursive:true});let count=0
 for(const clip of clips){
  await page.locator('#clip').selectOption(clip,{force:true});const seconds=durations[clip],frames=Math.ceil(seconds*20)
  for(let i=0;i<frames;i++){
   await page.locator('#scrub').evaluate((el,q)=>{el.value=String(q);el.dispatchEvent(new Event('input',{bubbles:true}))},i/frames)
   await page.evaluate(()=>new Promise(requestAnimationFrame));await page.screenshot({path:`${dir}/${String(count++).padStart(4,'0')}.png`})
  }
 }
 await writeFile(`${dir}/receipt.json`,JSON.stringify({id,clips,frames:count,frameMilliseconds:50,source:'Actual GLB WebGL renderer, sampled through viewer scrub control; no concept-image substitution',note:'Idle cycle compressed to fit preview; attacks use authored duration.'},null,2))
 console.log(id,count,'frames')
}
await browser.close();await server.close();process.exit(0)
