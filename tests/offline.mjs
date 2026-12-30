import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import vm from 'node:vm'
const root=new URL('../docs/',import.meta.url)
const text=name=>readFileSync(new URL(name,root),'utf8')
const source=text('sw.js')
const scope="https://example.test/PushTo100/"
function launch(files,src=source,online=true){
  const events={}
  let claimed=false,installed=false
  const caches={
    open:async key=>{
      if(!files.has(key))files.set(key,new Map())
      const items=files.get(key)
      return {
        addAll:async requests=>{
          if(!online)throw Error('offline')
          const staged=[]
          for(const r of requests){
            assert(r.url.startsWith(scope))
            assert.equal(r.cache,'reload')
            assert.equal(r.credentials,'omit')
            staged.push([r.url,readFileSync(new URL(r.url.slice(scope.length),root))])
          }
          staged.forEach(([key,value])=>items.set(key,value))
        },
        match:async key=>items.get(key)
      }
    },
    keys:async()=>Array.from(files.keys()),delete:async key=>files.delete(key)
  }
  const self={registration:{scope},addEventListener:(type,fn)=>events[type]=fn,skipWaiting:async()=>{installed=true},clients:{claim:async()=>{claimed=true}}}
  vm.runInNewContext(src,{self,caches,Request,URL,fetch(){throw Error("Server nicht erreichbar")}})
  const dispatch=(name,request)=>new Promise((resolve,reject)=>{
    let handled=false
    const handle=result=>{handled=true;Promise.resolve(result).then(resolve,reject)}
    events[name]({waitUntil:handle,respondWith:handle,request})
    if(!handled)resolve(null)
  })
  return {install:()=>dispatch("install"),activate:()=>dispatch("activate"),fetch:(path,mode="cors")=>dispatch("fetch",{method:"GET",mode,url:new URL(path,scope).href}),active:()=>claimed&&installed}
}
test("Worker can boot under the GitHub project path with zero network access",async()=>{
  const files=new Map()
  const app=launch(files)
  await app.install();await app.activate()
  assert(app.active())
  const offline=launch(files,source,false)
  assert.equal((await offline.fetch("./?home=1","navigate")).toString(),text("index.html"))
  const html=text('index.html'),css=text('app.css').replace(/\s+/g,''),js=text('app.js')
  const paths=new Set([...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g),...css.matchAll(/url\(["']?\.\/([^"')]+)/g),...js.matchAll(/"\.\/([^"]+\.(?:webp|svg|png))"/g)].map(m=>m[1]))
  assert(paths.has('app.js')&&paths.has('app.css')&&paths.has('fire.webp'))
  for(const name of paths)assert.deepEqual(await offline.fetch(name),readFileSync(new URL(name,root)),name)
  assert.equal(await offline.fetch('https://outside.test/'),null)
  assert.equal(await offline.fetch('/other-app/','navigate'),null)
})
test("A failed install leaves the working shell untouched and a successful update only deletes this app's old caches",async()=>{
  const files=new Map([['another-project',new Map()]])
  const first=launch(files)
  await first.install();await first.activate()
  const update=source.replace(/"[0-9a-f]{16}"/,'"future-version"')
  assert.notEqual(update,source)
  const failed=launch(files,update,false)
  await assert.rejects(failed.install())
  assert.equal((await first.fetch("index.html")).toString(),text("index.html"))
  const second=launch(files,update)
  await second.install();await second.activate()
  assert(files.has('another-project'))
  assert.equal(files.size,2)
  assert(!/indexedDB|localStorage/.test(source))
})
test("All launch assets stay inside this directory, without a required backend, tracker, or remote runtime",()=>{
  for(const file of ['app.css','app.js','index.html','manifest.webmanifest','sw.js']){
    const code=text(file)
    if(!["app.js","index.html"].includes(file))assert(!/\.workers\.dev/i.test(code))
    assert(!/chatgpt|openai|\/api\/|api[_-]?key|ghp_|github_pat_/i.test(code))
    assert(!/(?:src|href)=["']\/|url\(["']?\//.test(code))
  }
  for(const file of JSON.parse(text('manifest.webmanifest')).icons)assert(existsSync(new URL(file.src,root)))
  assert(text('index.html').includes('viewport-fit=cover'))
  assert(text('index.html').includes('apple-mobile-web-app-capable'))
})
test("Standalone safe areas use the wallpaper on the document canvas, not a clipped fixed layer",()=>{
  const css=text('app.css')
  const rootRules=[...css.matchAll(/(?:^|[{}])html\{([^}]+)\}/g)].map(m=>m[1])
  assert(rootRules.some(rule=>rule.includes('aurora.webp')&&rule.includes('background-color:#82a8fa')))
  assert(rootRules.some(rule=>rule.includes('safe-area-inset-bottom')&&rule.includes('to top,#82a8fa')))
  assert(css.includes('body{background:transparent}'))
  assert(!css.includes('.backdrop{position:fixed'))
  assert(css.includes('scroll-padding-bottom:calc(88px + env(safe-area-inset-bottom))'))
  assert(text('index.html').includes('viewport-fit=cover'))
})

test("Installed WebKit app uses the native status bar and full available scroll viewport",()=>{
  const html=text('index.html'),css=text('app.css').replace(/\s+/g,'')
  assert(!html.includes('apple-mobile-web-app-status-bar-style'))
  assert(html.includes('viewport-fit=cover'))
  assert(css.includes('html,body,#root,.app,.scrollport{height:100%;min-height:0}'))
  assert(css.includes('env(safe-area-inset-bottom)'))
})
