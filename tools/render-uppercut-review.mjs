// Capture the actual canvas at exact simulation ticks, then assemble with Pillow.
// No pose interpolation, reshaping or retiming of the combat simulation.
import {createServer} from 'vite'
import {chromium} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const port=8078,dir='.cache/uppercut-v3-frames'
mkdirSync(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port,strictPort:true}});await server.listen()
const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined})
try{
 const page=await browser.newPage({viewport:{width:1280,height:1200},deviceScaleFactor:1})
 await page.goto(`http://127.0.0.1:${port}/uppercut.html`);await page.waitForFunction(()=>window.uppercutSnapshot().ready)
 const trace=await page.evaluate(()=>window.uppercutSnapshot());writeFileSync('review/tendai-uppercut-v3/simulation.json',JSON.stringify(trace,null,2))
 for(let frame=0;frame<160;frame+=3){await page.locator('#scrub').fill(String(frame));await page.locator('#review').screenshot({path:`${dir}/${String(frame).padStart(3,'0')}.png`})}
 const result=spawnSync('python',['tools/assemble-uppercut-review.py'],{stdio:'inherit'});if(result.status)throw Error('GIF assembly failed')
}finally{await browser.close();await server.close()}
