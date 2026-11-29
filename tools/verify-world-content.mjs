/** Read-only remote verification after Creator Hub publishes. No signing/upload. */
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),scene=path.join(root,'scene')
const require=createRequire(path.join(scene,'package.json'))
const {hashV1}=require('@dcl/hashing')
const [entity,output='review/native-control-visibility-v1']=process.argv.slice(2)
if(!/^bafkrei[a-z2-7]+$/.test(entity??''))throw new Error('Provide the entity CID reported by Creator Hub')
const out=path.resolve(root,output)
if(!out.startsWith(root+path.sep)&&out!==root)throw new Error('Review output must stay in the repository')
const response=await fetch('https://worlds-content-server.decentraland.org/contents/'+entity)
if(!response.ok)throw new Error('Entity fetch failed: '+response.status)
const manifest=await response.json(),mismatches=[]
let bytes=0
for(const item of manifest.content){
 const file=path.resolve(scene,item.file)
 if(!file.startsWith(scene+path.sep))throw new Error('Invalid remote content path')
 try{
  const content=await readFile(file);bytes+=content.length
  const actual=await hashV1(content)
  if(actual!==item.hash)mismatches.push({file:item.file,expected:item.hash,actual})
 }catch(error){mismatches.push({file:item.file,error:String(error)})}
}
const local=JSON.parse(await readFile(path.join(scene,'scene.json'),'utf8'))
const version=JSON.parse(await readFile(path.join(scene,'package.json'),'utf8')).version
const world=manifest.metadata?.worldConfiguration?.name
if(world!==local.worldConfiguration?.name)mismatches.push({field:'world',expected:local.worldConfiguration?.name,actual:world})
if(manifest.metadata?.main!==local.main)mismatches.push({field:'main',expected:local.main,actual:manifest.metadata?.main})
if(JSON.stringify([...manifest.pointers].sort())!==JSON.stringify([...local.scene.parcels].sort()))mismatches.push({field:'parcels'})
await mkdir(out,{recursive:true})
await writeFile(path.join(out,'deployed-entity.json'),JSON.stringify(manifest,null,2)+'\n')
const report={checkedAt:new Date().toISOString(),entity,version,world,files:manifest.content.length,bytes,mismatches}
await writeFile(path.join(out,'deployed-verification.json'),JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify(report,null,2))
if(mismatches.length)process.exitCode=1
