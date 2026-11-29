import fs from 'node:fs'
const report=JSON.parse(fs.readFileSync(process.argv[2]??'review/theater-show-v1/budget.json','utf8'))
const paths=report.assets.filter(a=>a.published&&a.required&&/\.(png|ogg|wav)$/.test(a.path)).map(a=>a.path.replace(/^assets\//,''))
paths.push('art/theater-show-v1/arcade.png')
fs.writeFileSync('src/art/show-assets.json',JSON.stringify([...new Set(paths)].sort(),null,2)+'\n')
