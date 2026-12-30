import {useEffect,useRef,useState,useLayoutEffect} from "react"
import {Medal,Users,ChevronLeft,ChevronRight,Copy,Crown,RefreshCw} from "lucide-react"
import {pushHost} from "./push-host"
import {KEY,type Snapshot} from "../lib/device"
import {today} from "../lib/challenge"

type Player={name:string,pid:string,sums:number[],days:number,streak:number}
type Board={players:Player[],pid:string,owner:boolean,rev:number,data:Snapshot|null,invites:{code:string}[],blocked:Player[]}
const endpoint=pushHost+"/league"
const storage=()=>localStorage
const user=()=>storage().getItem("league-user")
const baseKey=KEY+":base"
const localKey="pushto100-2027:device:v1"
let firebaseKey=""
async function post(url:string,body:object,token=""){
  const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(18000)})
  const out=await res.json()
  if(!res.ok)throw Error(typeof out.error==="string"?out.error:"Anmeldung fehlgeschlagen. Prüfe E-Mail und Passwort.")
  return out
}
async function auth(method:string,body:object){
  firebaseKey ||= (await post(endpoint+"-config",{})).key
  if(!firebaseKey)throw Error("Liga noch nicht freigeschaltet.")
  if(method==="token"){
    const response=await fetch("https://securetoken.googleapis.com/v1/token?key="+firebaseKey,{method:"POST",body:new URLSearchParams(body as Record<string,string>),signal:AbortSignal.timeout(18000)})
    if(!response.ok)throw Error("Sitzung abgelaufen. Bitte abmelden und erneut anmelden.")
    return response.json()
  }
  return post("https://identitytoolkit.googleapis.com/v1/accounts:"+method+"?key="+firebaseKey,body)
}
function merge(base:Snapshot|null,local:Snapshot,remote:Snapshot){
  const before=new Set(base?.rows.map(r=>r.id))
  const kept=new Set(local.rows.map(r=>r.id))
  const rows=new Map(remote.rows.filter(r=>!before.has(r.id)||kept.has(r.id)).map(r=>[r.id,r]))
  for(const r of local.rows)if(!before.has(r.id))rows.set(r.id,r)
  return {...remote,rows:[...rows.values()],preferences:base&&JSON.stringify(base.preferences)!==JSON.stringify(local.preferences)?local.preferences:remote.preferences}
}
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
function changeAccount(uid:string,refresh:string){
  if(uid){storage().setItem("league-user",uid);storage().setItem("league-session",refresh)}
  else{storage().removeItem("league-session");storage().removeItem("league-user")}
  location.replace(location.pathname+"#liga")
  location.reload()
}
export function useLeague(data:Snapshot,ready:boolean,restore:(s:Snapshot)=>void,open:boolean){
  const [board,set]=useState<Board|null>(null),[note,msg]=useState(""),[busy,wait]=useState(false)
  const [logged,login]=useState(()=>{try{return !!user()}catch{return false}})
  const live=useRef(data),running=useRef(false),session=useRef({token:"",until:0})
  live.current=data
  async function run(fn:()=>Promise<void>){
    if(running.current)return
    running.current=true;wait(true);msg("")
    try{await fn()}catch(e){if((e as Error).message==="Zugang gesperrt.")set(null);msg(e instanceof TypeError?"Keine Verbindung. Training bleibt lokal gespeichert.":(e as Error).message)}
    finally{running.current=false;wait(false)}
  }
  function sync(action="sync",args:object={}){
    return run(async()=>{
      if(!ready||!logged||KEY!==localKey+":"+user())return
      if(Date.now()>session.current.until){
        const t=await auth("token",{grant_type:"refresh_token",refresh_token:storage().getItem("league-session")})
        if(t.user_id!==user())throw Error("Konto gewechselt. App neu öffnen.")
        session.current={token:t.id_token,until:Date.now()+3000000}
        storage().setItem("league-session",t.refresh_token)
      }
      const base=JSON.parse(storage().getItem(baseKey)||"null")
      const sent=live.current
      const result:Board=await post(endpoint,{action,...args,rev:base?.rev??0,data:action==="sync"?sent:undefined},session.current.token)
      if(KEY!==localKey+":"+user())return
      set(result)
      if(action!=="sync"||!result.data)return
      const next=same(result.data,sent)?live.current:merge(base?.data||null,live.current,result.data)
      storage().setItem(baseKey,JSON.stringify({rev:result.rev,data:result.data}))
      if(!same(next,live.current))restore(next)
      else if(!same(next,result.data))setTimeout(()=>void sync(),500)
    })
  }
  useEffect(()=>{
    if(!logged||!ready)return
    const refresh=()=>{if(!document.hidden)void sync()}
    const id=setTimeout(refresh,400),timer=setInterval(refresh,open?30000:120000)
    window.addEventListener("online",refresh);document.addEventListener("visibilitychange",refresh)
    return ()=>{clearTimeout(id);clearInterval(timer);window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh)}
  },[data,ready,logged,open])
  function enter(form:FormData,mode:string){
    return run(async()=>{
      const email=String(form.get("email")).trim(),password=form.get("password")
      if(mode==="reset"){await auth("sendOobCode",{requestType:"PASSWORD_RESET",email});msg("Prüfe dein E-Mail-Postfach.");return}
      const code=String(form.get("code")||"").trim(),name=String(form.get("name")||"").trim()
      let account
      if(mode==="join"){
        try{account=await auth("signUp",{email,password,returnSecureToken:true})}catch{}
      }
      account ||= await auth("signInWithPassword",{email,password,returnSecureToken:true})
      const {idToken,localId,refreshToken}=account
      const {users}=await auth("lookup",{idToken})
      if(!users[0]?.emailVerified){
        await auth("sendOobCode",{requestType:"VERIFY_EMAIL",idToken})
        msg("Bestätige die E-Mail und tippe danach erneut auf Beitreten.");return
      }
      await post(endpoint,{action:mode,name,code},idToken)
      if(mode==="join"&&!user()&&data.rows.length&&!storage().getItem(localKey+":"+localId)&&confirm("Dein bisheriges Training in dieses Konto kopieren? Die lokale Kopie bleibt erhalten.")){
        storage().setItem(localKey+":"+localId,JSON.stringify({revision:1,current:data}))
      }
      changeAccount(localId,refreshToken)
    })
  }
  return {board,note,busy,logged,sync,enter,logout:()=>{login(false);changeAccount("","")}}
}
export function League({board,note,busy,logged,sync,enter,logout}:ReturnType<typeof useLeague>){
  const code=location.hash.split("=")[1]||""
  const [join,toggle]=useState(!!code),[period,periodSet]=useState(1+[90,181,273].filter(n=>today()>=n).length)
  const [metric,metricSet]=useState(0),[detail,select]=useState(""),[copied,copy]=useState("")
  const list=useRef<HTMLDivElement>(null),positions=useRef(new Map<string,number>())
  const points=(p:Player)=>metric===1?p.days:metric===2?p.streak:p.sums[period]
  const players=[...board?.players||[]].sort((a,b)=>points(b)-points(a)||a.name.localeCompare(b.name))
  const ranks=players.map(p=>players.findIndex(q=>points(q)===points(p))+1)
  const me=players.findIndex(p=>p.pid===board?.pid)
  useLayoutEffect(()=>{
    for(const node of list.current?.querySelectorAll<HTMLElement>("[data-player]")||[]){
      const id=node.dataset.player!,old=positions.current.get(id),y=node.offsetTop
      if(old!==undefined&&old!==y&&!node.closest(".reduced")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)
        node.animate([{transform:"translateY("+(old-y)+"px)"},{transform:"translateY("+(y-old)*.035+"px)",offset:.76},{transform:"none"}],{duration:480,easing:"cubic-bezier(.2,.8,.25,1)"})
      positions.current.set(id,y)
    }
  })
  return <section className="league content-in">
    <div className="glass league-card">
      <div className="league-head"><h2>Freundesliga</h2>{logged?<button aria-label="Aktualisieren" disabled={busy} onClick={()=>sync()}><RefreshCw size={19}/></button>:<Users/>}</div>
      {!logged?<form onSubmit={e=>{e.preventDefault();enter(new FormData(e.currentTarget),(e.nativeEvent as SubmitEvent).submitter?.getAttribute("value")==="reset"?"reset":join?"join":"login")}}>
        <div className="segments" data-index={Number(join)}>{["Anmelden","Beitreten"].map((x,i)=><button type="button" aria-pressed={join===!!i} key={x} onClick={()=>toggle(!!i)}>{x}</button>)}</div>
        {join&&<><input aria-label="Einladungscode" placeholder="Einladungscode" name="code" defaultValue={code}/><input aria-label="Benutzername" name="name" required placeholder="Benutzername" maxLength={20} autoComplete="nickname"/></>}
        <input aria-label="E-Mail" name="email" type="email" required autoComplete="email" placeholder="E-Mail"/>
        <input aria-label="Passwort" name="password" type="password" required minLength={8} autoComplete={join?"new-password":"current-password"} placeholder="Passwort · mind. 8 Zeichen"/>
        <button className="primary" disabled={busy}>{join?"Beitreten":"Anmelden"}</button>
        {!join&&<button value="reset" formNoValidate disabled={busy}>Passwort vergessen?</button>}
        <p>Nur mit Einladung. Dein Konto synchronisiert Training und Einstellungen. Mitglieder sehen deinen Namen, deine Summen, Trainingstage und deinen Streak.</p>
      </form>:board&&<>
        <div className="league-head"><button aria-label="Vorherige Wertung" onClick={()=>periodSet((period+4)%5)}><ChevronLeft/></button><b>{["Jahr 2027","Season 1 · Jan–Mär","Season 2 · Apr–Jun","Season 3 · Jul–Sep","Season 4 · Okt–Dez"][period]}</b><button aria-label="Nächste Wertung" onClick={()=>periodSet((period+1)%5)}><ChevronRight/></button></div>
        <div className="segments three" data-index={metric}>{["Liegestütze","Tage 2027","Streak"].map((x,i)=><button key={x} aria-pressed={metric===i} onClick={()=>metricSet(i)}>{x}</button>)}</div>
        {metric!==0&&<p>{metric===1?"Trainingstage im ganzen Jahr":"Aktuelle Serie in Tagen"} · unabhängig von der Season</p>}
        <div className="podium" key={period+"-"+metric}>{[1,0,2].map(i=>players[i]&&<button key={i} onClick={()=>select(players[i].pid)}><span>{ranks[i]===1?<Crown/>:<Medal/>}{ranks[i]}</span><b>{players[i].name}</b><strong>{points(players[i]).toLocaleString("de-DE")}</strong></button>)}</div>
        {me>=0&&<p>Du bist auf Platz {ranks[me]}{ranks[me]>1&&metric===0?" · Noch "+(points(players[ranks[me]-2])-points(players[me])+1)+" bis zum Überholen":""}</p>}
        <div ref={list}>{players.map((p,i)=><div key={p.pid} data-player={p.pid}>
          <button className={"player "+(i===me?"mine":"")} onClick={()=>select(detail===p.pid?"":p.pid)}><b>{ranks[i]}</b><span>{p.name}</span><b>{points(p).toLocaleString("de-DE")}</b></button>
          {detail===p.pid&&<div className="profile"><p>{p.days} Trainingstage · {p.streak} Tage Streak</p><p>{p.sums.slice(1).map((v,i)=>"S"+(i+1)+" · "+v).join("　")}</p>{board.owner&&i!==me&&<button onClick={()=>confirm(p.name+" sperren?")&&sync("toggle",{pid:p.pid})}>Zugang sperren</button>}</div>}
        </div>)}</div>
      </>}
      <p role="status">{note||(busy?"Verbinde …":"")}</p>
      {logged&&<button onClick={logout} disabled={busy}>Abmelden</button>}
    </div>
    {board?.owner&&<div className="glass league-card"><h2>Deine Einladungen</h2><p>Einmal verwendbar · 7 Tage gültig</p>
      <button className="primary" disabled={busy} onClick={()=>sync("invite")}>Einladung erstellen</button>
      {board.invites.map(({code})=><div className="league-head" key={code}><button onClick={async()=>{const url=location.origin+location.pathname+"#liga="+code;try{await navigator.clipboard.writeText(url);copy(code)}catch{prompt("Link kopieren",url)}}}><Copy size={17}/>{copied===code?"Kopiert":code.slice(0,8)}</button><button onClick={()=>sync("revoke",{code})}>Widerrufen</button></div>)}
      {board.blocked.map(p=><button key={p.pid} onClick={()=>sync("toggle",{pid:p.pid})}>{p.name} freigeben</button>)}</div>}
  </section>
}
