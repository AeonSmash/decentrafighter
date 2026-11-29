// Prefer this project's SDK. An existing workspace install can be used offline;
// no dependencies in that sibling repository are changed.
const { spawnSync } = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const root = path.resolve(__dirname, '..')
const sdkVersion = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).devDependencies['@dcl/sdk']
const candidates = [root, process.env.DCL_SDK_ROOT, path.resolve(root, '../../vestigium/vestigium-wearable')].filter(Boolean)
let cli, sdkModules
for (const base of candidates) {
  try {
    const manifest = require.resolve('@dcl/sdk-commands/package.json', { paths: [base] })
    const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'))
    if (pkg.version !== sdkVersion) continue
    cli = path.resolve(path.dirname(manifest), pkg.bin['sdk-commands'])
    sdkModules = path.resolve(path.dirname(manifest), '../..')
    break
  } catch {}
}
if (!cli) throw new Error(`Install the pinned dependencies, or set DCL_SDK_ROOT to an existing SDK ${sdkVersion} project.`)
const child = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  cwd: root, stdio: 'inherit', env: {
    ...process.env, DCL_DISABLE_ANALYTICS: 'true', HTTP_SERVER_HOST: '127.0.0.1',
    NODE_PATH: [sdkModules, process.env.NODE_PATH].filter(Boolean).join(path.delimiter)
  }
})
if (child.error) throw child.error
process.exitCode = child.status ?? 1
