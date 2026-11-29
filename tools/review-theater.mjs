// Keep the local Vite server and browser test runner in the same sandbox session.
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
const server=await createServer({server:{host:'127.0.0.1',port:0,strictPort:false,hmr:false,watch:null}})
await server.listen()
try{
 const port=server.httpServer.address().port
 const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test',...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,PLAYTEST_PORT:String(port),REVIEW_DIR:process.env.REVIEW_DIR??'review/theater-interior-v1/full-run'}})
 process.exitCode=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>resolve(code??1))})
}finally{await server.close()}
