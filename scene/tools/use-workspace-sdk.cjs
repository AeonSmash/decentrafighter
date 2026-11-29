// Optional offline bootstrap from a pre-existing trusted SDK install. No downloads,
// symlinks, install scripts, or mutations to that source installation.
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const source=path.resolve(process.env.DCL_SDK_ROOT || path.resolve(root,'../../vestigium/vestigium-wearable'))
for(const name of ['sdk','ecs','ecs-math','react-ecs','js-runtime']) {
  const pkg=JSON.parse(fs.readFileSync(path.join(source,'node_modules/@dcl',name,'package.json'),'utf8'))
  if(pkg.version!==(name==='ecs-math'?'2.1.0':'7.32.0')) throw new Error('Unexpected installed version: '+name)
}
for(const name of ['@dcl/sdk','@dcl/ecs','@dcl/ecs-math','@dcl/react-ecs','@dcl/js-runtime','react','react-reconciler','scheduler','loose-envify','js-tokens','protobufjs','@protobufjs','long']) {
  const destination=path.join(root,'node_modules',name)
  if(!fs.existsSync(destination)) {
    fs.mkdirSync(path.dirname(destination),{recursive:true})
    fs.cpSync(path.join(source,'node_modules',name),destination,{recursive:true,errorOnExist:true,force:false})
  }
}
console.log('Copied installed SDK packages locally. SDK commands may use the verified sibling CLI; sibling files are unchanged.')
