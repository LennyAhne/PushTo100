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

test("Sätze zählen ab 2027 vollständig, auch über dem Tagesziel; Warm-up, Würfel und Freeze zählen nicht",async t=>{
 t.mock.timers.enable({apis:["Date"],now:new Date("2026-12-30T12:00:00Z")})
 const db=new DatabaseSync(":memory:")
 const store=new LeagueStore({storage:{sql:{exec:(sql,...args)=>db.prepare(sql).all(...args)}}})
 const call=async(uid,action,args={})=>store.fetch({json:async()=>({uid,owner:uid==="owner",body:{action,...args}})})
 const own=(board)=>board.players.find(p=>p.name==="Chef")
 const row=(day,reps,kind="set")=>({kind,day,reps,id:crypto.randomUUID(),created:Date.now()})
 const state={plan:makePlan(),rows:[row(-2,25)],preferences:{motion:true,tilt:false,vibrate:true}}
 await call("owner","join",{name:"Chef"})
 const {invites:[{code}]}=await (await call("owner","invite")).json()
 await call("friend","join",{code,name:"Anna"})
 let board=await (await call("owner","sync",{rev:0,data:state})).json()
 assert.deepEqual(own(board).sums,[0,0,0,0,0]);assert.equal(own(board).days,0);assert.equal(own(board).streak,0)
 t.mock.timers.setTime(Date.parse("2027-01-01T10:00:00Z"))
 const a=row(0,7),b=row(0,12)
 const d={...state,rows:[...state.rows,row(0,0,"roll"),a,b]}
 board=await(await call("owner","sync",{rev:board.rev,data:d})).json()
 assert.deepEqual(own(board).sums,[19,19,0,0,0])
 assert.equal(own(board).days,1);assert.equal(own(board).streak,1)
 // A friend's board sees the same server-calculated count.
 let friend=await(await call("friend","login")).json()
 assert.equal(own(friend).sums[0],19)
 assert.equal(friend.data,null)
 // An identical retry is idempotent and does not increase the revision.
 const rev=board.rev
 board=await(await call("owner","sync",{rev,data:d})).json()
 assert.equal(board.rev,rev);assert.equal(own(board).sums[0],19)
 // Undo removes exactly the deleted set; freeze is never a repetition.
 t.mock.timers.setTime(Date.parse("2027-01-02T10:00:00Z"))
 const q={...d,rows:[...d.rows.filter(r=>r.id!==a.id),row(1,0,"ice"),row(1,5)]}
 board=await(await call("owner","sync",{rev,data:q})).json()
 assert.deepEqual(own(board).sums,[17,17,0,0,0]);assert.equal(own(board).days,2)
 // April starts the next season without touching the year or prior season.
 t.mock.timers.setTime(Date.parse("2027-04-01T10:00:00Z"))
 const apr={...q,rows:[...q.rows,row(90,23)]}
 board=await(await call("owner","sync",{rev:board.rev,data:apr})).json()
 assert.deepEqual(own(board).sums,[40,17,23,0,0]);assert.equal(own(board).days,3)
 friend=await(await call("friend","login")).json()
 assert.deepEqual(own(friend).sums,[40,17,23,0,0])
})

test("Synchronisation merge preserves pending sets, remote additions and deletions without duplication",async()=>{
 const {sameSnapshot,mergeLeagueSnapshot}=await import("../lib/league-sync.ts")
 const {readBackup}=await import("../lib/backup.ts")
 const row=reps=>({kind:"set",day:0,reps,id:crypto.randomUUID(),created:1})
 const a=row(7),b=row(8),c=row(11),d=row(6)
 const base={plan:makePlan(),rows:[a,b],preferences:{motion:true,tilt:false,vibrate:true}}
 const local={...base,rows:[a,c,d]}
 const remote={...base,rows:[b,c]}
 const normalized=readBackup(JSON.stringify({...local,format:"PushTo100",version:1,year:2027}))
 assert.notEqual(JSON.stringify(local),JSON.stringify(normalized))
 assert(sameSnapshot(local,normalized))
 const next=mergeLeagueSnapshot(base,local,remote)
 assert.deepEqual(next.rows.map(r=>r.id),[c.id,d.id])
 assert.equal(next.rows.reduce((n,r)=>n+r.reps,0),17)
 assert(!sameSnapshot(next,remote))
 assert(sameSnapshot(mergeLeagueSnapshot(null,local,normalized),normalized))
})

test("Einladungslinks, vollständige Codes, Ablauf und einmaliger Verbrauch",async t=>{
 const {invitationCode}=await import("../lib/invitation.ts")
 t.mock.timers.enable({apis:["Date"],now:Date.parse("2026-12-31T12:00:00Z")})
 const db=new DatabaseSync(":memory:")
 const store=new LeagueStore({storage:{sql:{exec:(sql,...args)=>db.prepare(sql).all(...args)}}})
 const call=(uid,action,args={})=>store.fetch({json:async()=>({uid,owner:uid==="owner",body:{action,...args}})})
 await call("owner","join",{name:"Chef"})
 const {invites:[{code}]}=await(await call("owner","invite")).json()
 const url="https://lennyahne.github.io/PushTo100/#liga="+code
 assert.equal(invitationCode(" "+url+" "),code)
 assert.equal(invitationCode(code.toUpperCase()),code)
 assert.equal(invitationCode("#liga="+code),code)
 assert.equal(invitationCode(code.slice(0,8)),"")
 assert.equal(invitationCode("https://example.invalid/#liga="+code),"")
 const short=await call("a","join",{name:"Anna",code:code.slice(0,8)})
 assert.equal(short.status,400)
 assert.match((await short.json()).error,/vollständigen/)
 // A typo in the username never consumes a good invitation.
 assert.equal((await call("a","join",{name:"Chef",code:url})).status,400)
 const joined=await call("a","join",{name:"Anna",code:" "+url+" "})
 assert.equal(joined.status,200)
 assert.equal((await joined.json()).players.length,2)
 const reused=await call("b","join",{name:"Ben",code})
 assert.equal(reused.status,400)
 assert.match((await reused.json()).error,/bereits verwendet/)
 assert.equal((await call("a","login")).status,200)
 const {invites:[{code:second}]}=await(await call("owner","invite")).json()
 t.mock.timers.setTime(Date.parse("2027-01-07T12:00:00Z"))
 assert.equal((await call("b","join",{name:"Ben",code:second})).status,400)
})

test("Registrierung unterscheidet vorhandene Konten, Passwortfehler und sonstige Fehler",async()=>{
 const {LeagueAuthError,registerOrSignIn}=await import("../lib/league-auth.ts")
 const calls=[]
 const account={idToken:"test",localId:"mock",refreshToken:"test"}
 const auth=async method=>{calls.push(method);if(method==="signUp")throw new LeagueAuthError("EMAIL_EXISTS");return account}
 assert.equal(await registerOrSignIn(auth,"test@example.invalid","test-only",true),account)
 assert.deepEqual(calls,["signUp","signInWithPassword"])
 for(const code of ["WEAK_PASSWORD : password policy","INVALID_EMAIL","TOO_MANY_ATTEMPTS_TRY_LATER","OPERATION_NOT_ALLOWED"]){
   calls.length=0
   await assert.rejects(registerOrSignIn(async method=>{calls.push(method);throw new LeagueAuthError(code)},"test@example.invalid","test-only",true),e=>e instanceof LeagueAuthError&&e.code===code.split(/[:\s]/)[0])
   assert.deepEqual(calls,["signUp"])
 }
 assert.match(new LeagueAuthError("INVALID_LOGIN_CREDENTIALS").message,/zurück/)
 assert.match(new LeagueAuthError("WEAK_PASSWORD : password policy").message,/schwach/)
})

test("Private Watchlist, stabile Spieler-ID, 14 Tage ab erfolgreicher Umbenennung",async t=>{
  const db=new DatabaseSync(":memory:")
  const store=new LeagueStore({storage:{sql:{exec:(sql,...args)=>db.prepare(sql).all(...args)}}})
  const call=(uid,action,args={})=>store.fetch({json:async()=>({uid,owner:uid==="owner",body:{action,...args}})})
  const owner=await (await call("owner","join",{name:"Chef"})).json()
  const {invites:[{code}]}=await (await call("owner","invite")).json()
  const a=await (await call("a","join",{name:"Anna",code})).json()
  assert.deepEqual((await (await call("owner","watch",{pid:a.pid,include:true})).json()).watchlist,[a.pid])
  assert.equal((await call("a","rename",{name:"cHEF"})).status,409)
  assert.equal((await call("a","rename",{name:"?"})).status,400)
  const now=Date.now()
  t.mock.method(Date,"now",()=>now)
  const b=await (await call("a","rename",{name:"Ana",uid:"owner"})).json()
  assert.deepEqual(b.watchlist,[])
  assert.equal(b.nextRename,now+14*86400000)
  assert.equal(b.players.find(p=>p.pid===a.pid).name,"Ana")
  assert.equal(b.players.find(p=>p.pid===owner.pid).name,"Chef")
  assert.equal((await call("a","rename",{name:"Again"})).status,409)
  Date.now.mock.mockImplementation(()=>b.nextRename)
  assert.equal((await call("a","rename",{name:"Again"})).status,200)
  assert.deepEqual((await (await call("owner","login")).json()).watchlist,[a.pid])
  assert.deepEqual((await (await call("owner","watch",{pid:a.pid,include:false})).json()).watchlist,[])
  db.close()
})
test("Zwei kurze Sätze zählen zur Summe, ein voller Satz zum Tagesziel",async()=>{
  const {summarize}=await import("../lib/challenge.ts")
  const data={plan:makePlan(),rows:[6,4].map(reps=>({day:1,kind:"set",reps}))}
  const s=summarize(data,1)
  assert.equal(s.total,10)
  assert.equal(s.progress[1],6)
  assert.equal(s.hits,0)
  data.rows.push({day:1,kind:"set",reps:10})
  assert.equal(summarize(data,1).hits,1)
  assert.equal(score(data,1).sums[0],20)
})

test("Mitglieder sehen Profilwerte und nur freigegebene Bilder",async()=>{
  const db=new DatabaseSync(":memory:")
  const store=new LeagueStore({storage:{sql:{exec:(sql,...args)=>db.prepare(sql).all(...args)}}})
  const call=(uid,action,args={})=>store.fetch({json:async()=>({uid,owner:uid==="owner",body:{action,...args}})})
  const owner=await (await call("owner","join",{name:"Chef"})).json()
  const {invites:[{code}]}=await (await call("owner","invite")).json()
  await call("a","join",{name:"Anna",code})
  const view=async()=> (await (await call("a","login")).json()).players.find(p=>p.pid===owner.pid)
  const p=await view()
  assert.deepEqual(Object.keys(p).sort(),["credits","days","name","photo","pid","stats","streak","sums","xp"])
  assert.deepEqual(Object.keys(p.stats).sort(),["best","bestSet","hits","peak","streak","total","warmup"])
  assert.equal(p.photo,null)
  assert.equal((await call("owner","portrait",{photo:"https://example.com/image.jpg"})).status,400)
  const photo="data:image/jpeg;base64,/9j/AAAA"
  await call("owner","portrait",{photo})
  assert.equal((await view()).photo,photo)
  await call("a","portrait",{pid:owner.pid,photo:""})
  assert.equal((await view()).photo,photo)
  await call("owner","portrait",{photo:""})
  assert.equal((await view()).photo,null)
  db.close()
})

test("Liga-Code, Rotation, Sperre und manuelle Freigabe ohne Datenverlust",async()=>{
 const db=new DatabaseSync(":memory:")
 const store=new LeagueStore({storage:{sql:{exec:(sql,...args)=>db.prepare(sql).all(...args)}}})
 const call=(uid,action,args={})=>store.fetch({json:async()=>({uid,owner:uid==="owner",body:{action,...args}})})
 const join=(uid,code)=>call(uid,"join",{name:uid,code})
 const owner=await (await join("owner","")).json()
 const {invites:[{code:link}]}=await (await call("owner","invite")).json()
 const secret=crypto.randomUUID().slice(0,20)
 const config={mode:"code",approval:false,links:true,secret,version:0}
 const first=await (await call("owner","access",config)).json()
 assert.equal(first.access.mode,"code")
 assert(!JSON.stringify(first).includes(secret))
 assert.equal((await join("Max","not-the-code")).status,400)
 const max=await (await join("Max",secret)).json()
 assert.equal(max.access,undefined)
 assert.equal(max.players.length,2)
 assert.equal((await join("Tom",secret)).status,200)
 assert.equal((await call("Tom","access",{...config,version:1,mode:"open"})).status,403)
 assert.equal((await call("owner","access",{...config,version:1,secret:secret+"x",approval:true})).status,200)
 assert.equal((await join("Leo",secret)).status,400)
 assert.equal((await join("Leo",secret+"x")).status,403)
 assert.equal((await call("Leo","login")).status,403)
 const {access:{requests:[{ticket}]}}=await (await call("owner","login")).json()
 assert.equal((await call("Tom","approve",{ticket})).status,403)
 assert.equal((await call("owner","approve",{ticket})).status,200)
 assert.equal((await call("Leo","login")).status,200)
 assert.equal((await call("owner","access",{...config,version:2,mode:"closed",links:false})).status,200)
 assert.equal((await join("Ben",link)).status,400)
 assert.equal((await join("Ben",secret+"x")).status,400)
 assert.equal((await (await call("Max","login")).json()).pid,max.pid)
 assert.equal((await call("owner","access",{...config,version:3,mode:"open"})).status,200)
 assert.equal((await join("Ben","")).status,200)
 assert.equal((await join("Ria",link)).status,200)
 assert.equal((await call("owner","access",{...config,version:4})).status,200)
 for(let i=0;i<6;i++)assert.equal((await join("Test","bad")).status,400)
 assert.equal((await join("Test",secret)).status,429)
 assert.equal((await (await call("owner","login")).json()).pid,owner.pid)
 db.close()
})

test("150 % pro Tag, volle Rohwerte und XP für regelmäßiges Training",async()=>{
 const {dailyLimit,credited,leagueTotals,seasonIndex,bonusHundredths}=await import("../lib/challenge.ts")
 assert.equal(dailyLimit(1),10)
 assert.equal(dailyLimit(364),100)
 for(let day=0;day<=364;day++){
   const limit=dailyLimit(day)
   assert.equal(credited(limit,day),limit)
   assert.equal(credited(limit+1,day),limit+bonusHundredths[seasonIndex(day)]/100)
   assert.equal(credited(3*limit,day),1.5*limit)
   assert.equal(credited(9999,day),1.5*limit)
 }
 assert.deepEqual(leagueTotals({"-1":42,0:300,1:11,2:25},1),{days:2,xp:65,credits:[25.25,25.25,0,0,0]})
 const board=score({plan:makePlan(),rows:[{kind:"set",day:1,reps:14},{kind:"set",day:1,reps:286}]},1)
 assert.equal(board.credits[0],15)
 assert.equal(board.sums[0],300)
 assert.equal(board.stats.total,300)
 assert.equal(board.xp,35)
 assert.ok(leagueTotals({0:10,1:10},1).credits[0]>board.credits[0])
})

test("Jahreswertung summiert die Season-Punkte, 150 % Tageslimit",async()=>{
 const {dailyLimit,credited,leagueTotals,seasonIndex,bonusHundredths}=await import("../lib/challenge.ts")
 for(const [day,season,factor] of [[0,1,25],[89,1,25],[90,2,33],[180,2,33],[181,3,50],[272,3,50],[273,4,100],[364,4,100]]){
   const g=dailyLimit(day)
   assert.equal(seasonIndex(day),season)
   assert.equal(bonusHundredths[season],factor)
   assert.equal(credited(g+1,day),g+factor/100)
   assert.equal(credited(g,day),g)
   assert.equal(credited(9999,day),g*1.5)
   const {credits,xp}=leagueTotals({[day]:g+1},day)
   assert.equal(credits[0],g+factor/100)
   assert.equal(credits[season],g+factor/100)
   assert.equal(xp,Math.floor(g+factor/100)+20)
 }
 // Hundredths must accumulate exactly before flooring for the ranking.
 const entries=Object.fromEntries(Array.from({length:100},(_,i)=>[i+90,dailyLimit(i+90)+1]).filter(([d])=>d<181))
 const sum=Object.keys(entries).reduce((a,d)=>a+dailyLimit(+d)*100+33,0)
 assert.equal(leagueTotals(entries,364).credits[2],sum/100)
 assert.equal(leagueTotals(entries,364).credits[0],sum/100)
 const all=Object.fromEntries([0,90,181,273].map(d=>[d,dailyLimit(d)+5]))
 const totals=leagueTotals(all,364)
 const cents=[0,90,181,273].reduce((a,d)=>a+dailyLimit(d)*100+5*bonusHundredths[seasonIndex(d)],0)
 assert.equal(totals.credits[0],cents/100)
 assert.equal(totals.xp,Math.floor(cents/100)+80)
 assert.equal(Math.round(totals.credits.slice(1).reduce((a,n)=>a+n,0)*100),cents)
})
