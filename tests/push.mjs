import test from "node:test"
import assert from "node:assert/strict"
import vm from "node:vm"
import {readFileSync} from "node:fs"
import {next,valid,validAddress} from "../push/schedule.mjs"
const plan={daily:"19:00",roll:"09:00",streak:"21:30",skip:-10,warnUntil:-10,rolled:-10}
const when=(iso,p={},sent)=>next({...plan,...p},Date.parse(iso+"Z"),sent)
test("Berlin schedule and completion suppress both evening alerts",()=>{
  assert.equal(when("2027-01-02T10:00").at,Date.parse("2027-01-02T18:00Z"))
  assert.equal(when("2027-01-02T10:00",{skip:1,warnUntil:2}).day,2)
  assert.deepEqual(when("2027-01-02T18:30",{warnUntil:1}).kinds,["streak"])
  assert.equal(when("2027-01-02T18:30").day,2)
  assert.equal(when("2027-01-02T10:00",{}, {daily:1}).day,2)
})
test("Weekly reminders only at challenge week start before final week",()=>{
  assert.deepEqual(when("2027-01-01T06:00").kinds,["roll"])
  assert.deepEqual(when("2027-01-01T06:00",{rolled:0}).kinds,["daily"])
  assert.equal(when("2027-12-24T06:00",{daily:null}),null)
  assert.equal(when("2027-12-31T22:00"),null)
})
test("Winter, summer, skipped and repeated hours",()=>{
  for(const [d,h,at] of [["03-28","02:30","01:30"],["10-31","02:30","00:30"],["06-02","19:00","17:00"]]){
    assert.equal(when("2027-"+d+"T00:00",{daily:h}).at,Date.parse("2027-"+d+"T"+at+"Z"))
  }
})
test("Reject invalid times and unrelated push hosts",()=>{
  assert(valid(plan));assert(!valid({...plan,daily:"24:03"}))
  const keys={auth:"a".repeat(22),p256dh:"a".repeat(87)}
  assert(validAddress({keys,endpoint:"https://web.push.apple.com/test"}))
  assert(!validAddress({keys,endpoint:"https://web.push.apple.com.example.org/test"}))
})
test("Worker shows notifications and taps open the app",async()=>{
  const events={},shown=[]
  const scope="https://example.test/PushTo100/"
  const self={registration:{scope,showNotification:(title,opt)=>shown.push([title,opt.body])},clients:{matchAll:async()=>[],openWindow:url=>shown.push(url)},addEventListener:(k,fn)=>events[k]=fn}
  vm.runInNewContext(readFileSync("docs/sw.js","utf8"),{self,URL})
  events.push({data:{json:()=>({kinds:["test"]})},waitUntil(){}})
  assert.match(shown[0][1],/Testmitteilung/)
  await new Promise(resolve=>events.notificationclick({notification:{close(){}},waitUntil:resolve}))
  assert.equal(shown[1],scope)
})
