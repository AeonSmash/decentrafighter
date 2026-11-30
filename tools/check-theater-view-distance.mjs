/** Diagnostic browser projection of the mobile client's documented far/fog ranges.
 * No production module changes; this does not emulate Android or prove its settings.
 * Serves only local files through a test route, with no network dependencies. */
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'
const out='review/android-visibility-v1/distance'
fs.mkdirSync(out,{recursive:true})
const probe=`\nwindow.distanceProbe=(far,close)=>{
  camera.far=far;camera.updateProjectionMatrix();
  scene.fog=new THREE.Fog('#b8d7e6',far*.6,far*.9);renderer.setClearColor('#b8d7e6');
  const p=cameraPose(DEFAULT_BLOCKOUT,close?'backstage':'throne');
  camera.position.set(p.position[0],p.position[1],-p.position[2]);
  camera.lookAt(p.target[0],p.target[1],-p.target[2]);
  return {far,fogBegin:far*.6,fogEnd:far*.9,camera:p.position,target:p.target,
   centerDistance:Math.hypot(...p.target.map((n,i)=>n-p.position[i]))};
 };\n`
const compiled=await build({stdin:{contents:fs.readFileSync('src/blockout-preview.ts','utf8')+probe,resolveDir:path.resolve('src'),loader:'ts'},bundle:true,write:false,format:'iife',loader:{'.css':'empty'}})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[]
page.on('pageerror',e=>errors.push(e.message))
await page.route('https://theater.test/**',route=>{
 const url=new URL(route.request().url())
 if(url.pathname==='/blockout.html')return route.fulfill({contentType:'text/html',body:'<style>'+fs.readFileSync('src/blockout.css','utf8')+'</style><div id="blockout"></div><script src="/probe.js"></script>'})
 if(url.pathname==='/probe.js')return route.fulfill({contentType:'text/javascript',body:compiled.outputFiles[0].text})
 const file=path.resolve('public',decodeURIComponent(url.pathname).slice(1))
 if(!file.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:'Missing local test asset'})
 const type=file.endsWith('.png')?'image/png':file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.wav')?'audio/wav':'application/octet-stream'
 return route.fulfill({contentType:type,body:fs.readFileSync(file)})
})
try{
 await page.goto('https://theater.test/blockout.html')
 await page.waitForFunction(()=>window.blockoutSnapshot?.().theaterReady&&window.blockoutSnapshot?.().ready,{},{timeout:30000})
 const results=[]
 for(const close of [false,true])for(const far of [100,150,200,300,1000]){
  const sample=await page.evaluate(({far,close})=>window.distanceProbe(far,close),{far,close})
  await page.waitForTimeout(200)
  const filename=`${close?'stage':'throne'}-${far}.png`
  await page.locator('#viewport').screenshot({path:out+'/'+filename})
  results.push({filename,...sample})
 }
 if(errors.length)throw Error(errors.join('\n'))
 fs.writeFileSync(out+'/results.json',JSON.stringify({kind:'Browser projection only; actual installed Android profile unknown',results,errors},null,2)+'\n')
 console.log('Captured '+results.length+' distance/fog projections without changing production rendering.')
}catch(error){
 fs.writeFileSync(out+'/failure.json',JSON.stringify({error:String(error),errors,state:await page.evaluate(()=>({text:document.body.innerText.slice(-2000),snapshot:window.blockoutSnapshot?.()})).catch(()=>null)},null,2)+'\n')
 throw error
}finally{await browser.close()}
