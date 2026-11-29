// Isolated asset/contact-sheet review, plus real phase-selector boundaries.
import {createServer} from 'vite'
import {chromium} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='review/arcade-graphics-v1'
mkdirSync(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}})
await server.listen()
const browser=await chromium.launch({channel:process.platform==='win32'?'chrome':undefined})
try{
 const page=await browser.newPage({viewport:{width:1100,height:1320}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/__arcade-review',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><head></head><body></body></html>'}))
 await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__arcade-review`)
 const result=await page.evaluate(async()=>{
  const {createArcadeBadge}=await import('/src/arcade-hud-browser.ts')
  const {ARCADE_BADGES,fightAnnouncement,arcadeUvs}=await import('/src/arcade-hud.ts')
  const {createThroneDuel}=await import('/src/throne-duel.ts')
  document.body.style.cssText='margin:0;background:#201b2b;color:#fff4d8;font:18px system-ui;padding:24px'
  document.body.innerHTML='<h1 style="font-size:24px">MIDNIGHT THEATRE · ARCADE ANNOUNCEMENTS</h1><p>One shared 1024 × 1024 transparent atlas · displayed using live HUD regions</p>'
  const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:12px';document.body.append(grid)
  for(const badge of Object.keys(ARCADE_BADGES)){
   const cell=document.createElement('div');cell.style.cssText='border:1px solid #534158;padding:10px;background:#11101c';const art=createArcadeBadge(badge);art.style.width='100%';cell.append(art);grid.append(cell)
  }
  const d=createThroneDuel(false,'run'),before=JSON.stringify(d)
  const countdown=fightAnnouncement(d);if(before!==JSON.stringify(d))throw Error('Announcement changed duel state')
  d.phase='reveal';d.encounter=3;d.revealTicks=59;const concealed=fightAnnouncement(d);d.revealTicks=60;const revealed=fightAnnouncement(d)
  d.phase='fighting';const fighting=fightAnnouncement(d);d.paused=true;const paused=fightAnnouncement(d);d.phase='defeat';const defeat=fightAnnouncement(d)
  if(countdown||concealed||fighting||revealed?.badge!=='marionette'||paused?.badge!=='paused'||defeat?.badge!=='defeat')throw Error('Announcement priority or concealment failed')
  const image=new Image();image.src='/art/arcade-hud-v1/announcements.png';await image.decode()
  return {dimensions:[image.naturalWidth,image.naturalHeight],concealed,revealed,paused,defeat,uvs:Object.fromEntries(Object.keys(ARCADE_BADGES).map(b=>[b,arcadeUvs(b)]))}
 })
 await page.screenshot({path:dir+'/announcement-gallery.png',fullPage:true})
 if(errors.length)throw Error(errors.join('\n'))
 writeFileSync(dir+'/art-review.json',JSON.stringify({kind:'isolated artwork preview and presentation boundary probes; not a native renderer check',...result,errors},null,2)+'\n')
 console.log('All eight atlas regions rendered; countdown/fighting/hidden reveal suppressed; reveal, pause and terminal priorities passed.')
}finally{await browser.close();await server.close()}
