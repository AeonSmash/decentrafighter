// Copy installed packages into this repository. No junctions or sibling mutations.
const fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module')
const root=path.resolve(__dirname,'..'),source=path.resolve(root,'../ruwa-beatemup')
const resolve=(name,from)=>{
 const r=createRequire(path.join(from,'package.json'))
 try{return path.dirname(r.resolve(name+'/package.json'))}catch{}
 let p=path.dirname(r.resolve(name))
 while(p!==path.dirname(p)){if(fs.existsSync(path.join(p,'package.json'))&&JSON.parse(fs.readFileSync(path.join(p,'package.json'))).name===name)return p;p=path.dirname(p)}
 throw Error('Missing package '+name)
}
const visited=new Set()
function copy(name,from,parent=root){
 let src;try{src=resolve(name,from)}catch{return}
 const pkg=JSON.parse(fs.readFileSync(path.join(src,'package.json')))
 let dest=path.join(root,'node_modules',name)
 if(fs.existsSync(path.join(dest,'package.json'))&&JSON.parse(fs.readFileSync(path.join(dest,'package.json'))).version!==pkg.version)dest=path.join(parent,'node_modules',name)
 const key=dest+'@'+pkg.version;if(visited.has(key))return;visited.add(key)
 if(!fs.existsSync(path.join(dest,'package.json'))){fs.mkdirSync(path.dirname(dest),{recursive:true});fs.cpSync(src,dest,{recursive:true})}
 for(const dep of Object.keys({...pkg.dependencies,...pkg.optionalDependencies}))copy(dep,src,dest)
}
for(const name of Object.keys(require('../package.json').devDependencies))copy(name,source)
console.log('Copied '+visited.size+' installed toolchain packages; upstream unchanged.')
