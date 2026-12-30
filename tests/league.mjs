import test from "node:test"
import assert from "node:assert/strict"
import {DatabaseSync} from "node:sqlite"
import {LeagueStore,score} from "../push/league.mjs"
import {dockTarget} from "../lib/dock.ts"
import {makePlan} from "../lib/challenge.ts"
test("Quartale, Jahreswertung und Warm-up",()=>{
 const data={plan:makePlan(),rows:[-1,0,89,90,180,181,272,273,364].map(day=>({day,kind:"set",reps:5}))}
 assert.deepEqual(score(data,364).sums,[40,10,10,10,10])
 assert.deepEqual(score(data,90).sums,[15,10,5,0,0])
})
test("Vier Positionen und elastischer Rand",()=>{
 for(let i=0;i<4;i++)assert.equal(dockTarget(i*80+40,0,80,4).slot,i)
 assert.equal(dockTarget(1000,0,80,4).slot,3)
})
test("Einladung, Isolation, Sperre und konkurrierende Geräte",async()=>{
 const db=new DatabaseSync(":memory:")
 const store=new LeagueStore({storage:{sql:{exec:(sql,...args)=>db.prepare(sql).all(...args)}}})
 const call=async(uid,action,args={})=>store.fetch({json:async()=>({uid,owner:uid==="owner",body:{action,...args}})})
 assert.equal((await call("a","join",{name:"Anna"})).status,400)
 await call("owner","join",{name:"Chef"})
 const {invites:[{code}]}=await (await call("owner","invite")).json()
 const a=await (await call("a","join",{code,name:"Anna"})).json()
 assert.deepEqual(a.invites,[])
 assert.equal((await call("b","join",{code,name:"Bob"})).status,400)
 assert.equal((await call("a","invite")).status,403)
 const data={plan:makePlan(),rows:[],preferences:{motion:true,tilt:false,vibrate:true}}
 await call("a","sync",{rev:0,data})
 const conflict=await (await call("a","sync",{rev:0,data:{...data,plan:makePlan()}})).json()
 assert.deepEqual(conflict.data,data)
 await call("owner","toggle",{pid:a.pid})
 assert.equal((await call("a","sync")).status,403)
})
