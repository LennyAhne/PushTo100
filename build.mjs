import {build} from "esbuild"
import {mkdir,readFile,writeFile,copyFile} from "node:fs/promises"
import {createHash} from "node:crypto"
const assets=["apple-touch-icon.png","aurora.webp","crystal.webp","favicon.svg","fire.webp","freeze.webp","geist.woff2","manifest.webmanifest","push-192.png","push-512.png"]
await mkdir("docs",{recursive:true})
for(const file of [...assets,"Geist-OFL.txt"])await copyFile("public/"+file,"docs/"+file)
await copyFile("index.html","docs/index.html")
await writeFile("docs/.nojekyll","")
const packages=["react","react-dom","scheduler","lucide-react"]
const licenses=await Promise.all(packages.map(async name=>name+"\n"+await readFile("node_modules/"+name+"/LICENSE","utf-8")))
await writeFile("docs/NOTICE.txt",licenses.join("\n\n"))
await build({
  entryPoints:["app/main.tsx"],bundle:true,minify:true,legalComments:"none",jsx:"automatic",
  define:{"process.env.NODE_ENV":'"production"'},format:"iife",target:["safari16","chrome105"],outfile:"docs/app.js"
})
await build({entryPoints:["app/globals.css"],minify:true,target:["safari16","chrome105"],outfile:"docs/app.css"})
const shell=["index.html","app.js","app.css",...assets]
const template=await readFile("sw.template.js","utf-8")
const version=createHash("sha256").update(template)
for(const name of shell)version.update(name).update(await readFile("docs/"+name))
const hash=version.digest("hex").slice(0,16)
await writeFile("docs/sw.js",template.replace("__BUILD__",hash).replace("__PRECACHE__",JSON.stringify(shell)))
console.log("Offline bundle",hash,shell.length,"files")
