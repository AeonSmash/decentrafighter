/** Browser projection of the actual ReactEcs tree, for layout checks only.
 * This does not claim to emulate the native renderer, touch driver or GPU. */
import {build} from 'esbuild'
import {chromium} from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const out=process.env.MOBILE_LAYOUT_OUT||'review/mobile-readiness-v1/layout';fs.mkdirSync(out,{recursive:true})
const enums=Object.fromEntries([...fs.readFileSync('scene/node_modules/@dcl/ecs/dist/components/generated/pb/decentraland/sdk/components/common/input_action.gen.d.ts','utf8').matchAll(/(IA_\w+) = (\d+)/g)].map(m=>[m[1],+m[2]]))
const mocks={
 '@dcl/sdk/react-ecs':`export const UiEntity=p=>({kind:'entity',...p}),Label=p=>({kind:'label',...p});export default {createElement:(type,p,...children)=>type({...p,children:children.flat(Infinity).filter(Boolean)})}`,
 '@dcl/sdk/ecs':`export const InputAction=${JSON.stringify(enums)},inputSystem={isPressed:()=>false};`,
 '@dcl/sdk/math':`export const Color4={fromHexString:s=>s,White:()=> '#ffffff'};`,
}
const entry=`
import {createMobileHud} from './scene/src/mobile-hud.tsx';
import {createThroneDuel,advanceThroneRunClock} from './src/throne-duel';
import {DEFAULT_BLOCKOUT} from './src/blockout';
let hud=createMobileHud(),current;
window.preview=(mode,width,height,insets,fighter='chrono-t')=>{
 hud=createMobileHud();
 const d=createThroneDuel(true,'run',0,fighter);if(mode!=='countdown')advanceThroneRunClock(d,3);
 if(mode==='paused')d.paused=true;if(mode==='victory')d.phase='victory';
 const s={theaterLoad:mode==='theater-failed'?{label:'THEATER 5/17 · 2 failed',detail:'bay-0-1.glb could not load.',canRetry:true}:mode==='theater-ready'?{label:'THEATER 17/17',detail:'',canRetry:false}:undefined,artStatus:mode==='loading'?'Preparing fighter artwork…':'',cheerCooldown:0,discoveryCount:0,rideBusy:false,rideMessage:'',lights:true,music:'neon-rush',musicPlaying:true,musicVolume:.35,fighter,welcomeSeconds:0,config:DEFAULT_BLOCKOUT,view:'throne',seated:!['spectator','theater-failed','theater-ready'].includes(mode),clip:'idle',motion:true,passageOpen:false,travelError:'',duel:['select','spectator','theater-failed','theater-ready'].includes(mode)?null:d,muted:false,inputSuspended:false};
 const a=Object.fromEntries(['retryTheater','joinShow','cancelShow','cheerShow','inspectDiscovery','visitDiscovery','boardRide','cancelRide','toggleLights','selectionKeyboard','selectMusic','previewMusic','changeMusicVolume','selectFighter','toggleSound','startFight','pauseFight','enter','leave','visit','reset','view','clip','toggleMotion'].map(k=>[k,(value)=>{window.events.push([k,value]);if(k==='selectFighter')s.fighter=value;if(k==='selectMusic')s.music=value;if(k==='pauseFight')d.paused=!d.paused;render()}]));
 window.events=[];current={s,a,width,height,insets};render();
};
window.patchPreview=patch=>{Object.assign(current.s,patch);render()};
window.resizePreview=(width,height,insets)=>{Object.assign(current,{width,height,insets});render()};
function render(){const {s,a,width,height,insets}=current;document.body.replaceChildren(draw(hud(s,a,width,height,insets)))}
function draw(n){
 const e=document.createElement('div'),t=n.uiTransform||{},p=t.position||{};e.style.display='flex';e.style.boxSizing='border-box';e.style.flexDirection=t.flexDirection||'row';
 for(const k of ['width','height','padding','margin','flexShrink','flexGrow','alignItems','justifyContent'])if(t[k]!==undefined)e.style[k]=typeof t[k]==='number'&&!['flexShrink','flexGrow'].includes(k)?t[k]+'px':t[k];
 if(t.positionType==='absolute'){e.style.position='absolute';for(const k in p)e.style[k]=typeof p[k]==='number'?p[k]+'px':p[k]}
 e.style.pointerEvents=t.pointerFilter==='none'?'none':'auto';
 if(n.uiBackground){const b=n.uiBackground;if(b.color)e.style.backgroundColor=b.color;if(b.texture){e.style.backgroundImage='url(http://mobile.test/'+b.texture.src+')';e.style.backgroundSize='100% 100%';if(b.uvs){const u=b.uvs,x=u[0],w=u[4]-x;if(w>0){e.style.backgroundSize=(100/w)+'% 100%';e.style.backgroundPosition=(w===1?0:x/(1-w)*100)+'% center'}}}}
 if(n.kind==='label'){e.textContent=n.value;e.style.fontSize=(n.fontSize||14)+'px';e.style.color=n.color||'#fff';e.style.whiteSpace='pre-wrap';e.style.textAlign='center';e.style.alignItems='center';e.style.justifyContent='center';e.dataset.label=n.value;e.style.lineHeight='1.15'}
 if(n.onMouseDown){e.dataset.click='true';e.addEventListener('pointerdown',()=>{n.onMouseDown();render()})}
 if(n.uiInputBinding)e.dataset.binding=JSON.stringify(n.uiInputBinding.actions);
 for(const c of n.children||[])e.append(draw(c));return e;
}
`
const built=await build({stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsxFactory:'ReactEcs.createElement',plugins:[{name:'sdk-projection',setup(b){b.onResolve({filter:/^@dcl\/sdk\//},a=>({path:a.path,namespace:'sdk'}));b.onLoad({filter:/.*/,namespace:'sdk'},a=>({contents:mocks[a.path]||'throw Error("unmocked SDK")',loader:'js'}))}}]})
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage(),errors=[],results=[]
page.on('pageerror',e=>errors.push(e.message))
await page.route('http://mobile.test/**',route=>{
 const file=path.resolve('scene',new URL(route.request().url()).pathname.slice(1))
 if(!file.startsWith(path.resolve('scene/assets')+path.sep))return route.abort()
 return route.fulfill({body:fs.readFileSync(file),contentType:'image/png'})
})
try{
 for(const size of [{w:320,h:568,insets:{}},{w:568,h:320,insets:{}},{w:390,h:844,insets:{top:47,bottom:34}},{w:844,h:390,insets:{left:47,right:47,bottom:21}},{w:1024,h:768,insets:{}},{w:1280,h:590,insets:{}}]){
  await page.setViewportSize({width:size.w,height:size.h});await page.setContent('<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#252033;font-family:Arial}</style>');await page.addScriptTag({content:built.outputFiles[0].text})
  for(const mode of ['select','fighting','countdown','loading','paused','victory','spectator','theater-failed','theater-ready']){
   await page.evaluate(({mode,size})=>window.preview(mode,size.w,size.h,size.insets),{mode,size})
   await page.waitForTimeout(80)
   const targets=await page.locator('[data-click],[data-binding]').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent,x:r.x,y:r.y,w:r.width,h:r.height,binding:e.getAttribute('data-binding')}}))
   for(const t of targets){assert.ok(t.w>=43.9&&t.h>=43.9,JSON.stringify({mode,size,t}));assert.ok(t.x>=0&&t.y>=0&&t.x+t.w<=size.w+.1&&t.y+t.h<=size.h+.1,JSON.stringify({mode,size,t}))}
   const bindings=targets.filter(t=>t.binding);assert.equal(bindings.length,mode==='fighting'?16:0)
   results.push({size,mode,targets:targets.length,bindings:bindings.length})
   if(size.w===390||size.w===844||size.w===1280)await page.screenshot({path:out+'/'+size.w+'-'+mode+'.png'})
   if(mode==='select'){
    await page.locator('[data-click]').filter({hasText:'EMPRESS'}).click();assert.ok((await page.evaluate(()=>window.events)).some(e=>e[0]==='selectFighter'&&e[1]==='empress-trash'))
   }
   if(mode==='paused'){
    await page.locator('[data-click]').filter({hasText:'MOVES'}).click();assert.ok(await page.locator('[data-label="MOVE GUIDE"]').count())
   }
   if(['spectator','theater-failed','theater-ready'].includes(mode)){
    assert.equal(targets.length,1,'Exploration starts with only the collapsed dock')
    const dock=targets[0],safeLeft=(size.insets.left||0)+8,safeRight=(size.insets.right||0)+8
    assert.ok(Math.abs(dock.x+dock.w/2-(safeLeft+(size.w-safeLeft-safeRight)/2))<.1,'Dock is centered in the safe area')
    assert.ok(Math.abs(dock.y+dock.h-(size.h-(size.insets.bottom||0)-8))<.1,'Dock is at the safe bottom edge')
    await page.locator('[data-click]').filter({hasText:/^THEATER/}).click()
    if(mode==='theater-failed'){await page.locator('[data-click]').filter({hasText:'RETRY THEATER'}).click();assert.ok((await page.evaluate(()=>window.events)).some(e=>e[0]==='retryTheater'))}
    await page.locator('[data-click]').filter({hasText:'VIEWS'}).click()
    const expanded=await page.locator('[data-click]').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent,x:r.x,y:r.y,w:r.width,h:r.height}}));
    for(const t of expanded)assert.ok(t.w>=43.9&&t.h>=43.9&&t.x>=0&&t.y>=0&&t.x+t.w<=size.w+.1&&t.y+t.h<=size.h+.1,JSON.stringify({mode,size,expanded:t}));
    if(size.w===390||size.w===844||size.w===1280)await page.screenshot({path:out+'/'+size.w+'-'+mode+'-views.png'})
    await page.locator('[data-click]').filter({hasText:'GALLERY'}).click()
    assert.ok((await page.evaluate(()=>window.events)).some(e=>e[0]==='visit'&&e[1]==='upper'))
    assert.equal(await page.locator('[data-click]').count(),1,'Travel collapses the menu')
    await page.locator('[data-click]').filter({hasText:/^THEATER/}).click()
    await page.locator('[data-click]').filter({hasText:'VIEWS'}).click()
    await page.locator('[data-click]').filter({hasText:/^STAGE$/}).click()
    assert.ok((await page.evaluate(()=>window.events)).some(e=>e[0]==='visit'&&e[1]==='backstage'))
    assert.equal(await page.locator('[data-click]').count(),1,'Stage travel collapses the menu')
    await page.locator('[data-click]').filter({hasText:/^THEATER/}).click()
    await page.locator('[data-click]').filter({hasText:/^HIDE/}).click()
    assert.equal(await page.locator('[data-click]').count(),1,'Hide collapses the full panel')
    await page.evaluate(()=>window.patchPreview({show:{queued:2}}))
    await page.locator('[data-click]').filter({hasText:/^QUEUE #2/}).click()
    await page.locator('[data-click]').filter({hasText:/^CANCEL$/}).click()
    assert.ok((await page.evaluate(()=>window.events)).some(e=>e[0]==='cancelShow'))
    assert.equal(await page.locator('[data-click]').count(),1,'Cancel queue collapses the menu')
    await page.evaluate(()=>window.patchPreview({show:undefined}))
    await page.locator('[data-click]').filter({hasText:/^THEATER/}).click()
    await page.evaluate(()=>{window.patchPreview({seated:true});window.patchPreview({seated:false})})
    assert.equal(await page.locator('[data-click]').count(),1,'Returning from selection starts collapsed')
   }
  }
 }
 assert.deepEqual(errors,[])
 fs.writeFileSync(out+'/results.json',JSON.stringify({kind:'DOM projection of actual ReactEcs tree; not native-device acceptance',results,errors},null,2)+'\n')
 console.log('Passed '+results.length+' phone/tablet layouts; menu actions and binding lifetimes checked.')
}finally{await browser.close()}
