import {detailTexturePaths} from '../src/roster-detail'
/** Read-only inventory of SDK upload files and the native throne asset contract.
 * Usage: npm run audit:scene -- [--out report.json]
 * Libraries below are inventories, NOT simultaneous texture/VRAM measurements.
 */
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {art} from '../src/art'
import {dwarfArt} from '../src/dwarf-fighter-art'
import {riseSheets} from '../src/ontherise-live'
import {empressSheets} from '../src/empress-live'
import {chronoSheets} from '../src/chrono-live'
import {spriteClips} from '../src/cast-sprites'
import {counterweightClips} from '../src/counterweight-motion'
import {marionetteClips} from '../src/marionette-motion'
import {throwArt} from '../src/paired-throw-art'
import {grappleArt} from '../src/grapple-art'
import {descentArt} from '../src/descent-art'
import {SOUND_NAMES,duelAudioFile} from '../src/duel-feedback'
import {MUSIC_TRACKS,SELECT_FIGHTERS,portraitFile} from '../src/fighter-select'
import cheers from '../src/art/selection-cheers.json'
import theater from '../src/art/theater-finish.json'
import {blockoutGeometry,DEFAULT_BLOCKOUT} from '../src/blockout'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),scene=path.join(root,'scene')
const require=createRequire(import.meta.url)
const sdkVersion=JSON.parse(fs.readFileSync(path.join(scene,'package.json'),'utf8')).devDependencies['@dcl/sdk']
let sdk=''
for(const base of [scene,process.env.DCL_SDK_ROOT,path.resolve(root,'../vestigium/vestigium-wearable')].filter(Boolean) as string[]){
 try{const manifest=require.resolve('@dcl/sdk-commands/package.json',{paths:[base]});if(JSON.parse(fs.readFileSync(manifest,'utf8')).version===sdkVersion){sdk=path.dirname(manifest);break}}catch{}
}
if(!sdk)throw new Error(`Install SDK ${sdkVersion} or set DCL_SDK_ROOT, as for scene/tools/sdk.cjs`)
const {getPublishableFiles}=require(path.join(sdk,'dist/logic/project-files.js'))
const {createFsComponent}=require(path.join(sdk,'dist/components/fs.js'))
const published:string[]=(await getPublishableFiles({fs:createFsComponent()},scene)).map((p:string)=>p.replaceAll('\\','/')).sort()
const publishedSet=new Set(published)
const unique=(items:string[])=>[...new Set(items)].sort()
function sheets(value:unknown):string[]{
 if(!value||typeof value!=='object')return []
 return unique(Object.entries(value).flatMap(([k,v])=>k==='sheet'&&typeof v==='string'?[v]:sheets(v)))
}
const groups:Record<string,string[]>={
 tendai:sheets(art.animations),
 dwarf:sheets(dwarfArt).map(s=>(s==='dwarf-air.png'||s==='dwarf-roundhouse.png'?'shared-kicks-v1/':'ember-dwarf-v1/')+s),
 ontherise:Object.keys(riseSheets),
 chrono:Object.keys(chronoSheets),
 empress:Object.keys(empressSheets),
}
const enemies=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
for(const [i,id] of enemies.entries())groups[id]=sheets({clips:i===0?spriteClips(id):i===1?counterweightClips:marionetteClips,throws:throwArt.characters[id],grapple:grappleArt[id],descent:descentArt[id]}).map(s=>'marionette-sprites/'+s)
// Inventory the native UI helper's literal names plus its dynamic portraits.
const ui=fs.readFileSync(path.join(scene,'src/fighter-select-hud.tsx'),'utf8')
groups.selection=unique([
 ...[...ui.matchAll(/texture\('([^']+)'\)/g)].map(m=>m[1]),
 'button-active','button','key','panel',...SELECT_FIGHTERS.map(portraitFile)
]).map(s=>'fighter-select-v1/'+s+'.png')
groups.countdown=['3','2','1','fight'].map(s=>'countdown/'+s+'.png')
groups.combo=Array.from({length:12},(_,i)=>'chain-counter/'+(i+1)+'.png')
groups.fire=['effects/fire-v3.png']
groups.arcade=['arcade-brand-v1/down-arrow.png','fight-coach-v1/keys.png','fight-coach-v1/burst.png','arcade-hud-v1/announcements.png','theater-show-v1/arcade.png']
for(const id of [...Object.keys(groups).slice(0,5),...enemies])groups[id]=detailTexturePaths(groups[id])
const texturePaths=unique(Object.values(groups).flat()).map(p=>'assets/art/'+p)
const audioPaths=unique([
 ...SOUND_NAMES.map(n=>'assets/audio/duel/'+duelAudioFile(n)),
 ...Object.values(MUSIC_TRACKS).filter(t=>t.file).map(t=>'assets/audio/music/'+t.file),
 ...Object.values(cheers).flat().map(c=>'assets/audio/selection/'+c.file),
 'assets/audio/ui/fighter-select.ogg'
])
const environmentPaths=theater.textureFiles.map(p=>'assets/theater-v1/'+p)
const modelPaths=[...theater.chunks.map(c=>c.file),...theater.movingFiles].map(p=>'assets/theater-v1/'+p)
const required=unique(['scene.json','main.crdt','bin/game.js',JSON.parse(fs.readFileSync(path.join(scene,'scene.json'),'utf8')).display.navmapThumbnail,...texturePaths,...environmentPaths,...audioPaths,...modelPaths])
const missing=required.filter(p=>!fs.existsSync(path.join(scene,p)))
const excludedRequired=required.filter(p=>!publishedSet.has(p))
const sha=(b:Buffer)=>createHash('sha256').update(b).digest('hex')
const read=(p:string)=>fs.readFileSync(path.join(scene,p))
function png(b:Buffer){if(b.subarray(1,4).toString()!=='PNG')throw new Error('Expected PNG');const width=b.readUInt32BE(16),height=b.readUInt32BE(20);return {width,height,rgbaBytes:width*height*4}}
function walk(dir:string):string[]{return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.relative(scene,path.join(dir,e.name)).replaceAll('\\','/')])}
const assets=walk(path.join(scene,'assets')).sort().map(p=>{const b=read(p);return {path:p,bytes:b.length,sha256:sha(b),published:publishedSet.has(p),required:required.includes(p),...(p.endsWith('.png')?png(b):{})}})
const inventory=published.map(p=>({path:p,bytes:fs.statSync(path.join(scene,p)).size}))
const category=(p:string)=>p.startsWith('assets/')?p.split('/').slice(0,2).join('/'):'code/config/tools'
const categories:Record<string,number>={}
for(const f of inventory)categories[category(f.path)]=(categories[category(f.path)]??0)+f.bytes
const library=Object.fromEntries(Object.entries(groups).map(([name,paths])=>{const entries=paths.map(p=>assets.find(a=>a.path==='assets/art/'+p)!).filter(Boolean);return [name,{textures:paths.length,bytes:entries.reduce((n,f)=>n+f.bytes,0),rgbaMiB:entries.reduce((n,f)=>n+('rgbaBytes'in f?f.rgbaBytes!:0),0)/2**20,paths}]}))
const embedded=modelPaths.map(p=>{
 const b=read(p),jsonSize=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+jsonSize).toString())
 let offset=20+jsonSize,bin=Buffer.alloc(0)
 while(offset+8<=b.length){const length=b.readUInt32LE(offset),type=b.readUInt32LE(offset+4);if(type===0x004e4942)bin=b.subarray(offset+8,offset+8+length);offset+=8+length}
 const images=(g.images??[]).map((im:any)=>{if(im.uri){const resolved=path.posix.join(path.posix.dirname(p),im.uri);return {uri:im.uri,resolved,published:publishedSet.has(resolved)}};const view=g.bufferViews[im.bufferView],data=bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength);return {mimeType:im.mimeType,bytes:data.length,...(im.mimeType==='image/png'?png(data):{})}})
 return {path:p,materials:g.materials?.length??0,textures:g.textures?.length??0,images}
})
const geometry=blockoutGeometry(DEFAULT_BLOCKOUT),sc=JSON.parse(read('scene.json').toString()),parcels=sc.scene.parcels.length
const coordinates=sc.scene.parcels.map((p:string)=>p.split(',').map(Number)) as number[][]
const extent=(axis:number)=>(Math.max(...coordinates.map(p=>p[axis]))-Math.min(...coordinates.map(p=>p[axis]))+1)*16
// A deliberately conservative library reservation: every enemy encounter and
// every UI frame, not just the images on screen during one rendered frame.
const shared=unique([...groups['curtain-rigger'],...groups['counterweight-rigger'],...groups['midnight-marionette'],...groups.selection,...groups.countdown,...groups.combo,...groups.fire,...groups.arcade])
const previewIdle=detailTexturePaths(sheets(art.animations.idle))
const profiles=Object.fromEntries(['tendai','dwarf','ontherise','chrono','empress'].map(id=>{
 const paths=unique([...groups[id],...shared,...previewIdle]);const embeddedTextures=embedded.filter(m=>m.path.includes('/models/')).reduce((n,m)=>n+m.textures,0)
 return [id,{imageFiles:paths.length,embeddedTextures,environmentImages:environmentPaths.length,totalTextureReservation:paths.length+embeddedTextures+environmentPaths.length,note:'One selected fighter, all three encounters, all UI/countdown/combo images, fire, shared environment and sprite preview; not a live simultaneous count or a guarantee of cache eviction.'}]
}))
const report={
 measuredAt:new Date().toISOString(),version:JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version,
 note:'SDK publish inventory; unique image libraries are not simultaneous render counts or measured GPU memory. All asset bytes/hashes included to verify lossless packaging cleanup.',
 parcels,areaMeters:[extent(0),extent(1)],guidance:{textures:Math.log2(parcels+1)*10,materials:Math.log2(parcels+1)*20,kind:'soft guidance; wallet-wide Worlds upload quota must be checked separately'},
 published:{files:published.length,bytes:inventory.reduce((n,f)=>n+f.bytes,0),categories,inventory},
 library,uniqueNativeImageFiles:texturePaths.length+environmentPaths.length,embedded,profiles,
 environment:{images:environmentPaths.length,textureBytes:environmentPaths.reduce((n,p)=>n+read(p).length,0),rgbaMiB:environmentPaths.reduce((n,p)=>n+png(read(p)).rgbaBytes,0)/2**20,geometryBytes:modelPaths.filter(p=>p.includes('/theater-v1/')).reduce((n,p)=>n+read(p).length,0),chunks:theater.chunks.length,staticSurfaces:theater.staticSurfaces,dynamicSurfaces:theater.dynamicSurfaces,totalArchitectureSurfaces:theater.staticSurfaces+theater.dynamicSurfaces,show:theater.show,staticTriangles:theater.staticTriangles,curtainTriangles:theater.curtainTriangles,primitiveTriangles:theater.primitiveTriangles,lanternTriangles:theater.lanternTriangles,propTriangles:theater.propTriangles,instancedTriangles:theater.instancedTriangles,colliders:theater.colliders,reusedPortraitImages:unique(embedded.flatMap(m=>m.images.filter((im:any)=>im.resolved?.includes('/fighter-select-v1/')).map((im:any)=>im.resolved))).length,note:'Authored geometry budgets, not measured native draw calls; shared architecture maps and gallery image files already counted in the UI library. A portrait atlas can contain multiple fighters.'},
 blockout:{boxes:geometry.length,triangles:geometry.length*12,colliders:geometry.filter(b=>b.solid).length,materialAssignments:geometry.length,distinctColorEmissivePairs:unique(geometry.map(b=>`${b.color}:${b.emissive??.25}`)).length,note:'Source construction counts, excluding fighters, UI, optional relief and engine optimizations; not a live draw-call measurement.'},
 validation:{missing,excludedRequired,workingBudgetBytes:80e6,workingBudgetExceeded:inventory.reduce((n,f)=>n+f.bytes,0)>80e6,missingModelTextures:embedded.flatMap(m=>m.images.filter((im:any)=>im.uri&&!im.published).map((im:any)=>im.resolved)),invalidEnvironmentTextures:environmentPaths.filter(p=>{const {width:w,height:h}=png(read(p));return w>1024||h>1024||(w&(w-1))!==0||(h&(h-1))!==0}),oversizeFiles:inventory.filter(f=>f.bytes>50e6),requiredFiles:required.length},
 unclassifiedPublishedAssets:assets.filter(f=>f.published&&!f.required).map(f=>({path:f.path,bytes:f.bytes})),
 assets
}
const mobile={
 source:'https://github.com/decentraland/sdk-skills/blob/main/optimize-scene/SKILL.md',verified:'2026-11-29',
 content:{bytes:report.published.bytes,softBytes:120e6,hardBytes:150e6,softExceeded:report.published.bytes>120e6,hardExceeded:report.published.bytes>150e6,headroomToHardBytes:150e6-report.published.bytes},
 architecture:{triangles:theater.staticTriangles+theater.curtainTriangles+theater.primitiveTriangles+theater.lanternTriangles+theater.propTriangles+theater.instancedTriangles,softTriangles:1000000,hardTriangles:1200000,colliders:theater.colliders,softColliders:1200,hardColliders:1500,note:'Authored theater only; live fighter surfaces, UI, effects and client avatars are not measured here.'},
 textureInventory:{imageFiles:report.uniqueNativeImageFiles,softTextures:400,hardTextures:500,note:'Unique file inventory is not a live resident texture/material count.'},
 bundle:{bytes:inventory.find(f=>f.path==='bin/game.js')?.bytes??0,developmentSizeSuspected:(inventory.find(f=>f.path==='bin/game.js')?.bytes??0)>5e6},
 deviceAcceptance:'pending',unmeasured:['Live entities / meshes / geometries / materials / textures','Native draw calls','Process RSS (soft 1638 MB / hard 2048 MB)','Performance percentage (target >90%)','Real simultaneous touch input, phone focus/background recovery and sustained frame pacing'],
}
const outAt=process.argv.indexOf('--out')
if(outAt>=0){const out=path.resolve(process.argv[outAt+1]);fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify({...report,mobile},null,2)+'\n')}
console.log(JSON.stringify({version:report.version,publishMB:report.published.bytes/1e6,files:published.length,mobile,libraries:Object.fromEntries(Object.entries(library).map(([k,v])=>[k,{textures:v.textures,rgbaMiB:v.rgbaMiB}])),profiles,environment:report.environment,blockout:report.blockout,validation:report.validation,unclassified:report.unclassifiedPublishedAssets},null,2))
// The old 80 MB working target remains visible. --mobile evaluates the separately
// verified mobile hard cap; a soft-cap warning is never labelled full compliance.
if(missing.length||excludedRequired.length||report.validation.oversizeFiles.length||(process.argv.includes('--mobile')?mobile.content.hardExceeded:report.validation.workingBudgetExceeded)||report.validation.missingModelTextures.length||report.validation.invalidEnvironmentTextures.length)process.exitCode=1
