import {today,summarize} from "../lib/challenge.ts"
import {readBackup} from "../lib/backup.ts"
import {invitationCode} from "../lib/invitation.ts"

const result=(data,status=200)=>Response.json(data,{status})
const fail=(error,status=400)=>result({error},status)
export async function leagueRequest(req,env){
  if(!env.FIREBASE_KEY||!env.OWNER_EMAIL||!env.OWNER_UID)return fail("Liga noch nicht freigeschaltet.",503)
  if(req.method!=="POST"||Number(req.headers.get("content-length"))>1500000)return fail("Anfrage ungültig.")
  const token=req.headers.get("Authorization")?.match(/^Bearer (\S+)$/)?.[1]
  if(!token)return fail("Anmeldung erforderlich.",401)
  const auth=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+env.FIREBASE_KEY,{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:token})})
  if(!auth.ok)return fail("Bitte erneut anmelden.",401)
  const user=(await auth.json()).users?.[0]
  if(!user?.localId||!user.email||user.disabled)return fail("Bitte erneut anmelden.",401)
  const text=await req.text()
  if(text.length>1500000)return fail("Trainingsstand zu groß.")
  const body=JSON.parse(text)
  const obj=env.LEAGUE.get(env.LEAGUE.idFromName("2027"))
  return obj.fetch("https://internal/",{method:"POST",body:JSON.stringify({uid:user.localId,owner:user.localId===env.OWNER_UID.trim()&&user.email.toLowerCase()===env.OWNER_EMAIL.trim().toLowerCase(),body})})
}
export function score(data,day){
  const sums=[0,0,0,0,0],days=new Set()
  for(const row of data.rows)if(row.kind==="set"&&row.day>=0&&row.day<=day){
    sums[0]+=row.reps
    sums[1+Number(row.day>=90)+Number(row.day>=181)+Number(row.day>=273)]+=row.reps
    days.add(row.day)
  }
  const {total,hits,streak,best,peak,bestSet,warmup}=summarize(data,day)
  return {sums,days:days.size,streak:day<0?0:streak,stats:{total,hits,streak,best,peak,bestSet,warmup}}
}
export class LeagueStore{
  constructor(ctx){
    this.sql=ctx.storage.sql
    this.sql.exec("CREATE TABLE IF NOT EXISTS players(uid TEXT PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE, snapshot TEXT, rev INTEGER DEFAULT 0, active INTEGER DEFAULT 1, pid TEXT UNIQUE)")
    this.sql.exec("CREATE TABLE IF NOT EXISTS profiles(uid TEXT PRIMARY KEY, nextRename INTEGER DEFAULT 0, watchlist TEXT DEFAULT '[]')")
    this.sql.exec("CREATE TABLE IF NOT EXISTS portraits(uid TEXT PRIMARY KEY, photo TEXT NOT NULL)")
    this.sql.exec("CREATE TABLE IF NOT EXISTS invites(code TEXT PRIMARY KEY, expires INTEGER)")
  }
  async fetch(req){
    const {uid,owner,body:b}=await req.json()
    const query=(sql,...args)=>[...this.sql.exec(sql,...args)]
    const day=today()
    let [me]=query("SELECT * FROM players WHERE uid=?",uid)
    if(b.action==="join"&&!me){
      const name=String(b.name||"").trim()
      if(!/^[a-zA-Z0-9_.-]{2,20}$/.test(name))return fail("Name mit 2–20 Zeichen wählen (A–Z, 0–9, Punkt, Strich).")
      const code=invitationCode(b.code)
      if(!owner&&!code)return fail("Bitte den vollständigen Einladungslink oder Code eingeben.")
      if(!owner&&!query("SELECT 1 FROM invites WHERE code=? AND expires>?",code,Date.now()).length)return fail("Einladung bereits verwendet, widerrufen oder abgelaufen. Bitte einen neuen Link anfordern.")
      if(query("SELECT 1 FROM players WHERE name=?",name).length)return fail("Name schon vergeben.")
      query("INSERT INTO players(uid,name,pid) VALUES(?,?,?)",uid,name,crypto.randomUUID())
      if(!owner)query("DELETE FROM invites WHERE code=?",code)
      ;[me]=query("SELECT * FROM players WHERE uid=?",uid)
    }
    if(!me)return fail("Zum Beitreten Einladung und Benutzernamen eingeben.",403)
    if(!me.active)return fail("Zugang gesperrt.",403)
    const profile=query("SELECT nextRename,watchlist FROM profiles WHERE uid=?",uid)[0]||{nextRename:0,watchlist:"[]"}
    if(b.action==="portrait"){
      if(b.photo==="")query("DELETE FROM portraits WHERE uid=?",uid)
      else{
        if(typeof b.photo!=="string"||b.photo.length>12000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(b.photo))return fail("Bild ungültig oder zu groß.")
        query("INSERT INTO portraits(uid,photo) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET photo=excluded.photo",uid,b.photo)
      }
    }
    if(b.action==="rename"){
      const name=typeof b.name==="string"?b.name.trim():""
      if(!/^[a-zA-Z0-9_.-]{2,20}$/.test(name))return fail("Wähle 2–20 Zeichen aus A–Z, a–z, 0–9, Punkt, Unter- und Bindestrich.")
      if(name!==me.name){
        const now=Date.now()
        if(now<profile.nextRename)return fail("Du kannst deinen Namen nur alle 14 Tage ändern.",409)
        if(query("SELECT 1 FROM players WHERE name=? AND uid<>?",name,uid).length)return fail("Name schon vergeben.",409)
        profile.nextRename=now+14*86400000
        query("UPDATE players SET name=? WHERE uid=?",name,uid)
        query("INSERT INTO profiles(uid,nextRename) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET nextRename=excluded.nextRename",uid,profile.nextRename)
      }
    }
    if(b.action==="watch"){
      if(typeof b.pid!=="string"||typeof b.include!=="boolean"||b.pid===me.pid||!query("SELECT 1 FROM players WHERE pid=? AND active=1",b.pid).length)return fail("Mitglied nicht verfügbar.")
      const ids=new Set(JSON.parse(profile.watchlist))
      if(b.include)ids.add(b.pid)
      else ids.delete(b.pid)
      profile.watchlist=JSON.stringify([...ids])
      query("INSERT INTO profiles(uid,watchlist) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET watchlist=excluded.watchlist",uid,profile.watchlist)
    }
    if(["invite","revoke","toggle"].includes(b.action)){
      if(!owner)return fail("Nur für die Ligaleitung.",403)
      if(b.action==="invite")query("INSERT INTO invites VALUES(?,?)",crypto.randomUUID(),Date.now()+604800000)
      if(b.action==="revoke")query("DELETE FROM invites WHERE code=?",b.code)
      if(b.action==="toggle")query("UPDATE players SET active=1-active WHERE pid=? AND uid<>?",b.pid,uid)
    }
    if(b.action==="sync"&&b.rev===me.rev){
      let data
      try{data=readBackup(JSON.stringify({...b.data,year:2027,format:"PushTo100",version:1}))}catch{return fail("Ungültiger Trainingsstand.")}
      if(data.rows.some(r=>r.day>day))return fail("Training liegt in der Zukunft.")
      const snapshot=JSON.stringify(data)
      if(snapshot!==me.snapshot){
        me.snapshot=snapshot
        query("UPDATE players SET snapshot=?,rev=rev+1 WHERE uid=?",snapshot,uid)
        me.rev++
      }
    }
    const players=query("SELECT players.*,portraits.photo FROM players LEFT JOIN portraits USING(uid) WHERE active=1").map(p=>({name:p.name,pid:p.pid,photo:p.photo,...score(JSON.parse(p.snapshot)||{rows:[],plan:[10]},day)}))
    return result({nextRename:profile.nextRename,watchlist:JSON.parse(profile.watchlist),pid:me.pid,rev:me.rev,data:JSON.parse(me.snapshot),players,owner,
      invites:owner?query("SELECT code FROM invites WHERE expires>? ORDER BY expires DESC",Date.now()):[],
      blocked:owner?query("SELECT pid,name FROM players WHERE active=0"):[]})
  }
}
