import {test} from "node:test"
import assert from "node:assert/strict"
import {build} from "esbuild"
import {summarize} from "../lib/challenge.ts"
import {backupFile,readBackup} from "../lib/backup.ts"
const js=(await build({entryPoints:[new URL("../lib/device.ts",import.meta.url).pathname],bundle:true,format:"esm",write:false})).outputFiles[0].text
const {edited,fresh,decode,loadDevice,saveDevice,KEY}=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"))
const values=new Map()
globalThis.matchMedia=()=>({matches:false})
globalThis.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
test("Cold start and restart keep the plan, settings, log and achievements without IndexedDB",async()=>{
  let r=await loadDevice()
  for(const [day,kind,reps] of [[0,'roll',0],[0,'set',10],[1,'ice',0],[2,'set',10]]){
    r=edited(r,{type:'add',row:{id:crypto.randomUUID(),day,kind,reps,created:1100}})
  }
  r=edited(r,{type:'preference',key:"vibrate",value:false})
  await saveDevice(r)
  const restored=await loadDevice()
  assert.deepEqual(restored,r)
  assert.equal(summarize(restored.current,2).streak,2)
  assert.equal(summarize(restored.current,2).frozen.size,1)
  assert(summarize(restored.current,2).rolls.has(0))
  assert.equal(restored.current.preferences.vibrate,false)
})
test("Restore a validated export and return to the last local state without losing its plan",async()=>{
  const old=await loadDevice()
  const imported=fresh(false).current
  const next=edited(old,{type:"restore",data:readBackup(backupFile(imported,imported.preferences))})
  await saveDevice(next)
  const loaded=await loadDevice()
  assert.deepEqual(loaded.current,imported)
  assert.deepEqual(loaded.previous,old.current)
  assert.deepEqual(edited(loaded,{type:'restore',data:loaded.previous}).current,old.current)
})
test("Never replace an unreadable stored record with a blank training log",async()=>{
  values.set(KEY,'not-a-record')
  assert.throws(()=>decode(values.get(KEY)))
  await assert.rejects(loadDevice())
  assert.equal(values.get(KEY),'not-a-record')
})
