import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makePlan,week,today,goal,summarize,update,range,monday,asDate} from '../lib/challenge.ts'

const plan=makePlan()
const set=(day,reps=100)=>({day,reps,id:day+"a",kind:'set',created:Date.now()})
const hit=days=>days.map(d=>set(d))
const stats=(now,rows)=>summarize({plan,rows},now)
test("10,000 independent plans, +1/+2/+3 only, finish on 100",()=>{
  for(let i=0;i<10000;i++){
    const p=makePlan()
    assert.equal(p.length,52)
    assert.equal(p[0],10)
    assert.equal(p[51],100)
    for(let k=1;k<52;k++)assert([1,2,3].includes(p[k]-p[k-1]))
  }
})
test("Dates follow Berlin, including DST and both ends of 2027",()=>{
  assert.equal(today(new Date('2026-12-31T22:59:59Z')),-1)
  assert.equal(today(new Date('2026-12-31T23:00:00Z')),0)
  assert.equal(today(new Date('2027-03-28T22:01:00Z')),87)
  assert.equal(today(new Date('2027-10-31T22:59:59Z')),303)
  assert.equal(today(new Date('2027-12-31T22:59:00Z')),364)
  assert.equal(today(new Date('2027-12-31T23:00:00Z')),365)
  assert.equal(monday(0),-4)
  for(const d of range(365)){
    if(d>0)assert.equal(week(d)!==week(d-1),asDate(d).getUTCDay()===5&&d!==364)
    if(d<7)assert.equal(goal(plan,d),10)
    if(d>=357)assert.equal(goal(plan,d),100)
  }
})
test("Warm-up stays in history but resets streak and totals",()=>{
 const s=stats(0,hit([-4,-3,-2,-1]))
 assert(s.done.has(-1))
 assert.equal(s.streak,0);assert.equal(s.total,0);assert.equal(s.hits,0)
 assert.equal(stats(0,hit([-1,0])).streak,1)
})
test("Current day remains open; one skipped day maintains streak, two break it",()=>{
 const rows=hit([0,1])
 assert.equal(stats(2,rows).streak,2);assert(stats(2,rows).available)
 assert(stats(3,rows).frozen.has(2));assert.equal(stats(3,rows).streak,2)
 assert.equal(stats(4,rows).streak,0)
 assert.equal(stats(3,hit([0,1,3])).streak,3)
 assert.equal(stats(5,hit([0,1,3])).streak,0)
})
test("New weekly freeze cannot bridge two consecutive days",()=>{
 const rows=hit([5])
 assert(stats(7,rows).available)
 assert(!stats(7,rows).canFreeze)
 assert.equal(stats(8,rows).streak,0)
 assert.equal(stats(9,hit([5,7])).streak,2)
})
test("Manual freeze and backfill return the token",()=>{
 const rows=[set(0),{day:1,kind:"ice"}]
 assert(stats(1,rows).frozen.has(1))
 assert(!stats(1,rows).available)
 const full=[...rows,set(1)]
 assert(stats(1,full).available);assert.equal(stats(1,full).streak,2)
 assert(stats(3,full).frozen.has(2))
})
test("Writes, duplicate retries and undo",()=>{
 const add={type:"add",row:set(0,5)}
 let data=update(update({rows:[],plan},add),add)
 assert.equal(data.rows.length,1)
 data=update(data,{type:"add",row:{...set(0,5),id:"b"}})
 assert.equal(summarize(data,0).hits,1)
 data=update(data,{type:'remove',id:"b"})
 assert.equal(summarize(data,0).hits,0)
})
test("Full completion and final day",()=>{
 assert.equal(stats(365,hit(range(365))).streak,365)
 assert.equal(stats(365,hit(range(365))).hits,365)
 assert.equal(stats(364,hit(range(364))).streak,364)
})
