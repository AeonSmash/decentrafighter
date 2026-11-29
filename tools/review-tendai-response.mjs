// One process tree owns the dev server and browser runner. Avoid npm shim
// teardown hangs on Windows; only terminate the server created by this script.
import {spawn} from 'node:child_process'
const port='8048',env={...process.env,PLAYTEST_PORT:port,TENDAI_REVIEW_DIR:'review/tendai-response-v1'}
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',port,'--strictPort'],{env,windowsHide:true,stdio:['ignore','pipe','inherit']})
try{
 await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Vite startup timeout')),15000);server.stdout.on('data',data=>{if(data.toString().includes('Local:')){clearTimeout(timeout);resolve()}});server.once('exit',code=>{clearTimeout(timeout);reject(Error('Vite exited '+code))})})
 const cli=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test','--config','review/tendai-response-v1/playwright.config.ts','tests/browser/tendai-response.spec.ts','tests/browser/tendai-unified.spec.ts','tests/browser/tendai-flow.spec.ts'],{env,windowsHide:true,stdio:'inherit'})
 process.exitCode=await new Promise(resolve=>cli.once('exit',code=>resolve(code??1)))
}finally{server.kill()}
