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

test("Privater Einladungsbeitritt ohne Mail und Admin dauerhaft an UID gebunden",async()=>{
 const {leagueRequest}=await import("../push/league.mjs")
 const db=new DatabaseSync(":memory:")
 const store=new LeagueStore({storage:{sql:{exec:(sql,...args)=>db.prepare(sql).all(...args)}}})
 const env={FIREBASE_KEY:"test",OWNER_EMAIL:"owner@example.invalid",OWNER_UID:"owner",LEAGUE:{idFromName:v=>v,get:()=>({fetch:(_,options)=>store.fetch(new Request("https://internal/",options))})}}
 const accounts={owner:{localId:"owner",email:"owner@example.invalid",emailVerified:false},impostor:{localId:"not-owner",email:"owner@example.invalid",emailVerified:true},friend:{localId:"friend",email:"friend@example.invalid",emailVerified:false},other:{localId:"other",email:"other@example.invalid",emailVerified:true}}
 const original=globalThis.fetch
 globalThis.fetch=async(_,options)=>{
   const user=accounts[JSON.parse(options.body).idToken]
   return user?Response.json({users:[user]}):Response.json({error:"invalid"},{status:400})
 }
 try{
   const call=(token,body,config=env)=>leagueRequest(new Request("https://test.invalid/league",{method:"POST",headers:{authorization:"Bearer "+token},body:JSON.stringify(body)}),config)
   assert.equal((await call("owner",{action:"join",name:"Owner"},{...env,OWNER_UID:""})).status,503)
   assert.equal((await call("impostor",{action:"join",name:"Impostor"})).status,400)
   assert.equal((await call("fake",{action:"join",name:"Fake"})).status,401)
   assert.equal((await call("friend",{action:"join",name:"Friend"})).status,400)
   assert.equal((await (await call("owner",{action:"join",name:"Owner"})).json()).owner,true)
   const {invites:[{code}]}=await (await call("owner",{action:"invite"})).json()
   const friend=await (await call("friend",{action:"join",name:"Friend",code})).json()
   assert.equal(friend.owner,false)
   assert.equal(friend.players.length,2)
   assert.equal(friend.invites.length,0)
   assert.equal((await call("friend",{action:"login"})).status,200)
   assert.equal((await call("friend",{action:"invite"})).status,403)
   assert.equal((await call("other",{action:"join",name:"Other",code})).status,400)
   assert(!JSON.stringify(friend).includes("@example.invalid"))
 }finally{globalThis.fetch=original}
})
