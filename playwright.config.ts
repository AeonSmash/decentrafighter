import {defineConfig} from '@playwright/test'
const port=Number(process.env.PLAYTEST_PORT??8040)
export default defineConfig({testDir:'tests/browser',timeout:60000,workers:1,use:{baseURL:`http://127.0.0.1:${port}`,channel:process.platform==='win32'?'chrome':undefined,viewport:{width:1280,height:1000},headless:true,screenshot:'only-on-failure'},webServer:{command:`node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,url:`http://127.0.0.1:${port}/blockout.html`,reuseExistingServer:false},reporter:'list'})
