import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makePlan,summarize} from '../lib/challenge.ts'
import {backupFile,readBackup} from '../lib/backup.ts'
const preferences={motion:true,vibrate:false,tilt:true}
const rows=["roll","set","ice","set"].map((kind,i)=>({kind,id:crypto.randomUUID(),day:Math.max(0,i-1),created:10000+i,reps:kind==="set"?10:0}))
const plan=makePlan()
const backup=backupFile({rows,plan},preferences)
test("Backup preserves weekly plan, rolls, entries, streak, freezes and preferences",()=>{
  const restored=readBackup(backup)
  assert.deepEqual(restored,{plan,rows,preferences})
  assert.deepEqual(summarize(restored,3),summarize({rows,plan},3))
})
test("Reject malformed, repeated and out-of-range data",()=>{
  for(const override of [{version:2},{plan:[10]},{rows:rows.concat(rows)},{rows:[{...rows[1],reps:0}]},{rows:[{...rows[0],day:360}]},{preferences:null}]){
    assert.throws(()=>readBackup(JSON.stringify({...JSON.parse(backup),...override})))
  }
})
