import {useEffect,useRef,useState,useLayoutEffect} from "react"
import {Medal,Users,ChevronLeft,ChevronRight,Copy,Crown,RefreshCw} from "lucide-react"
import {pushHost} from "./push-host"
import {KEY,type Snapshot} from "../lib/device"
import {Avatar} from "./Rank"
import {today,dailyLimit,clampDay,bonusHundredths,seasonIndex} from "../lib/challenge"
import {mergeLeagueSnapshot,sameSnapshot} from "../lib/league-sync"
import {invitationCode} from "../lib/invitation"
import {LeagueAuthError,registerOrSignIn} from "../lib/league-auth"

type Player={credits?:number[],xp?:number,stats?:import("./History").ProfileStats,photo?:string|null,name:string,pid:string,sums:number[],days:number,streak:number}
type Access={mode:"code"|"closed"|"open",links:boolean,approval:boolean,version:number,requests:{ticket:string,name:string}[]}
type Board={access?:Access,watchlist?:string[],nextRename?:number,players:Player[],pid:string,owner:boolean,rev:number,data:Snapshot|null,invites:{code:string}[],blocked:Player[]}
const endpoint=pushHost+"/league"
const storage=()=>localStorage
const user=()=>storage().getItem("league-user")
const baseKey=KEY+":base"
const localKey="pushto100-2027:device:v1"
let firebaseKey=""
async function post(url:string,body:object,token=""){
  const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(18000)})
  const out=await res.json()
  if(!res.ok){
    if(typeof out.error==="string")throw Error(out.error)
    throw new LeagueAuthError(out.error?.message)
  }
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
function changeAccount(uid:string,refresh:string){
  if(uid){storage().setItem("league-user",uid);storage().setItem("league-session",refresh)}
  else{storage().removeItem("league-session");storage().removeItem("league-user")}
  location.replace(location.pathname+"#liga")
  location.reload()
}
export function useLeague(data:Snapshot,ready:boolean,restore:(s:Snapshot)=>void,open:boolean){
  const [board,set]=useState<Board|null>(null),[note,msg]=useState(""),[busy,wait]=useState(false)
  const [logged,login]=useState(()=>{try{return !!user()}catch{return false}})
  const live=useRef(data),running=useRef(false),pending=useRef(false),retry=useRef(0),session=useRef({token:"",until:0})
  live.current=data
  async function run(fn:()=>Promise<void>){
    if(running.current)return
    running.current=true;wait(true);msg("")
    try{await fn()}catch(e){if((e as Error).message==="Zugang gesperrt.")set(null);msg(e instanceof TypeError?"Keine Verbindung. Training bleibt lokal gespeichert.":(e as Error).message)}
    finally{
      running.current=false;wait(false)
      if(pending.current){
        pending.current=false
        clearTimeout(retry.current)
        retry.current=window.setTimeout(()=>void sync(),120)
      }
    }
  }
  function sync(action="sync",args:object={}){
    // A set entered while a request is in flight must not be dropped.
    if(running.current&&action==="sync"){pending.current=true;return Promise.resolve()}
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
      if(action==="rename"&&result.nextRename===undefined)throw Error("Namensänderungen sind auf dem Server noch nicht verfügbar.")
      if(action==="portrait"&&"photo" in args){
        const saved=result.players.find(p=>p.pid===result.pid)?.photo
        if((saved||"")!==args.photo)throw Error("Ligabild konnte nicht aktualisiert werden.")
      }
      if(action==="access"&&!result.access)throw Error("Server wird aktualisiert. Bitte erneut versuchen.")
      set(result)
      if(action==="access")msg("Beitrittseinstellungen gespeichert.")
      if(action!=="sync"||!result.data)return
      const next=sameSnapshot(result.data,sent)?live.current:mergeLeagueSnapshot(base?.data||null,live.current,result.data)
      storage().setItem(baseKey,JSON.stringify({rev:result.rev,data:result.data}))
      if(!sameSnapshot(next,live.current))restore(next)
      if(!sameSnapshot(next,result.data))pending.current=true
    })
  }
  useEffect(()=>()=>{clearTimeout(retry.current)},[])
  useEffect(()=>{
    if(!logged||!ready)return
    const refresh=()=>{if(!document.hidden)void sync()}
    const id=setTimeout(refresh,400),timer=setInterval(refresh,open?30000:120000)
    window.addEventListener("online",refresh);document.addEventListener("visibilitychange",refresh)
    return ()=>{clearTimeout(id);clearInterval(timer);window.removeEventListener("online",refresh);document.removeEventListener("visibilitychange",refresh)}
  },[data,ready,logged,open])
  function enter(form:FormData,mode:string){
    return run(async()=>{
      const email=String(form.get("email")||"").trim(),password=String(form.get("password")||"")
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error("Bitte gib eine gültige E-Mail-Adresse ein.")
      if(mode==="reset"){
        try{await auth("sendOobCode",{requestType:"PASSWORD_RESET",email})}catch(e){if(!(e instanceof LeagueAuthError)||e.code!=="EMAIL_NOT_FOUND")throw e}
        msg("Falls ein Konto zu dieser Adresse besteht, erhältst du eine E-Mail zum Zurücksetzen. Prüfe auch den Spam-Ordner.");return
      }
      const raw=String(form.get("code")||"").trim(),code=invitationCode(raw)||raw,name=String(form.get("name")||"").trim()
      if(mode==="join"&&raw&&raw===password)throw Error("Wähle ein eigenes Passwort, das sich vom Liga-Code unterscheidet.")
      const account=await registerOrSignIn(auth,email,password,mode==="join")
      const {idToken,localId,refreshToken}=account
      await post(endpoint,{action:mode,name,code},idToken)
      if(!user()&&data.rows.length&&!storage().getItem(localKey+":"+localId)&&confirm("Dein bisheriges Training in dieses Konto kopieren? Die lokale Kopie bleibt erhalten.")){
        storage().setItem(localKey+":"+localId,JSON.stringify({revision:1,current:data}))
      }
      changeAccount(localId,refreshToken)
    })
  }
  return {board,note,busy,logged,sync,enter,logout:()=>{login(false);changeAccount("","")}}
}
export function League({board,note,busy,logged,sync,enter,logout,day,openProfile}:ReturnType<typeof useLeague>&{day:number,openProfile:(pid:string)=>void}){
  const [code,setCode]=useState(()=>invitationCode(location.hash))
  const [join,toggle]=useState(location.hash.startsWith("#liga=")),[period,periodSet]=useState(seasonIndex(today()))
  useEffect(()=>{
    const invite=()=>{if(location.hash.startsWith("#liga=")){setCode(invitationCode(location.hash));toggle(true)}}
    window.addEventListener("hashchange",invite)
    return ()=>window.removeEventListener("hashchange",invite)
  },[])
  const [metric,metricSet]=useState(0),[copied,copy]=useState("")
  const list=useRef<HTMLDivElement>(null),positions=useRef(new Map<string,number>())
  const points=(p:Player)=>metric===1?p.days:metric===2?p.streak:Math.floor((p.credits??p.sums)[period])
  const [watchOnly,filter]=useState(()=>{try{return storage().getItem(KEY+":filter")==="watch"}catch{return false}})
  const [editing,edit]=useState(false),[search,find]=useState("")
  const [local,setLocal]=useState<string[]>(()=>{try{return JSON.parse(storage().getItem(KEY+":watch")||"[]")}catch{return []}})
  const ids=board?.watchlist??local
  const others=board?.players.filter(p=>p.pid!==board.pid)||[]
  const count=others.filter(p=>ids.includes(p.pid)).length
  function changeWatch(pid:string){
    const include=!ids.includes(pid)
    if(board?.watchlist)return void sync("watch",{pid,include})
    const next=include?[...ids,pid]:ids.filter(x=>x!==pid)
    setLocal(next)
    try{storage().setItem(KEY+":watch",JSON.stringify(next))}catch{}
  }
  const players=(board?.players||[]).filter(p=>!watchOnly||p.pid===board?.pid||ids.includes(p.pid)).sort((a,b)=>points(b)-points(a)||a.name.localeCompare(b.name))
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
        {join&&<><input aria-label="Liga-Code oder Einladungslink" placeholder="Liga-Code oder Einladungslink" name="code" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false}/><input aria-label="Benutzername" name="name" required pattern="[a-zA-Z0-9_.\-]{2,20}" title="2–20 Zeichen, ohne Leerzeichen" placeholder="Benutzername" maxLength={20} autoComplete="nickname"/></>}
        <input aria-label="E-Mail" name="email" type="email" required autoCapitalize="none" autoComplete="email" placeholder="E-Mail"/>
        <input aria-label="Passwort" name="password" type="password" required minLength={8} autoComplete={join?"new-password":"current-password"} placeholder="Passwort · mind. 8 Zeichen"/>
        <button className="primary" disabled={busy}>{join?"Beitreten":"Anmelden"}</button>
        <button value="reset" formNoValidate disabled={busy}>Passwort vergessen?</button>
        <p>{join&&"Gib den gemeinsamen Liga-Code oder deinen Einladungslink ein. Bei offenem Beitritt bleibt das Feld leer. Verwende ein eigenes Passwort. "}Mitglieder sehen deinen Namen, Statistiken, Abzeichen und dein freigegebenes Foto.</p>
      </form>:board&&<>
        <div className="segments" data-index={Number(watchOnly)}>
          {["Alle","Watchlist"].map((label,i)=><button key={label} aria-pressed={watchOnly===!!i} onClick={()=>{
            filter(!!i);edit(false)
            try{storage().setItem(KEY+":filter",i?"watch":"all")}catch{}
          }}>{label}</button>)}
        </div>
        {watchOnly&&<>
          <button className="watch-edit" aria-expanded={editing} onClick={()=>{edit(!editing);find("")}}>{editing?"Fertig":count?"Watchlist bearbeiten · "+count:"Mitspieler auswählen"}</button>
          {editing?<div className="watch-picker">
            <input type="search" aria-label="Mitspieler suchen" placeholder="Mitspieler suchen" value={search} onChange={e=>find(e.target.value)}/>
            {others.filter(p=>p.name.toLowerCase().includes(search.trim().toLowerCase())).map(p=>
              <button key={p.pid} disabled={busy} aria-pressed={ids.includes(p.pid)} onClick={()=>changeWatch(p.pid)}>{p.name}<span>{ids.includes(p.pid)?"✓ Dabei":"+ Hinzufügen"}</span></button>)}
            {!others.length&&<p>Noch keine weiteren Mitglieder.</p>}
            <p>Nur du siehst deine Auswahl{board.watchlist?"":" auf diesem Gerät"}. In der gesamten Liga bleibst du sichtbar.</p>
          </div>:!count&&<p>Wähle Freunde aus, um eure Platzierungen zu vergleichen.</p>}
        </>}
        {metric===0&&<div className="league-head"><button aria-label="Vorherige Wertung" onClick={()=>periodSet((period+4)%5)}><ChevronLeft/></button><b>{["Jahr 2027","Season 1 · Jan–Mär","Season 2 · Apr–Jun","Season 3 · Jul–Sep","Season 4 · Okt–Dez"][period]}</b><button aria-label="Nächste Wertung" onClick={()=>periodSet((period+1)%5)}><ChevronRight/></button></div>}
        {day<0&&<p>Warm-up bis 31.12. · Das Ranking startet am 1. Januar.</p>}
        <div className="segments three" data-index={metric}>{["Ligapunkte","Tage 2027","Streak"].map((x,i)=><button key={x} aria-pressed={metric===i} onClick={()=>metricSet(i)}>{x}</button>)}</div>
        {metric===1?<p><b>{day<0?"Start am 1. Januar":(day>364?"Abschluss":"Heute")+" · Tag "+(clampDay(day)+1)+" von 365"}</b><br/>Trainingstage im ganzen Jahr</p>:metric===2?<p>Aktuelle Serie in Tagen · unabhängig von der Season</p>:
          <details className="rank-guide"><summary>So zählen deine Liegestütze</summary>
            <p>Bis zur gemeinsamen Tagesgrenze zählt jede Wiederholung voll. {period===0?"Die Jahreswertung addiert alle vier Season-Wertungen.":"In Season "+period+" bringt jede weitere Wiederholung "+(bonusHundredths[period]/100).toLocaleString("de-DE")+" Punkte."} Pro Tag zählen maximal 150 % der Tagesgrenze.</p>
            <p>Aktuelle Tagesgrenze: {dailyLimit(day)}. Die Grenze steigt für alle von 10 auf 100. Über der Grenze gelten 0,25 (S1), 0,33 (S2), 0,50 (S3) und 1 (S4) Punkte pro Wiederholung. Dein persönliches Würfelziel gilt für den Streak. Bruchteile werden gesammelt. Für den Platz zählen ganze Punkte. Im Profil siehst du alle Wiederholungen.</p>
          </details>}
        <div className="podium" key={period+"-"+metric}>{[1,0,2].map(i=>players[i]&&<button key={i} onClick={()=>openProfile(players[i].pid)}><span>{ranks[i]===1?<Crown/>:<Medal/>}{ranks[i]}</span><Avatar p={players[i]}/><b>{players[i].name}</b><strong>{points(players[i]).toLocaleString("de-DE")}</strong></button>)}</div>
        {me>=0&&<p>Du bist auf Platz {ranks[me]}{ranks[me]>1&&metric===0?" · Noch "+(points(players[ranks[me]-2])-points(players[me])+1).toLocaleString("de-DE")+" Punkte bis zum Überholen":""}</p>}
        <div ref={list}>{players.map((p,i)=><div key={p.pid} data-player={p.pid}>
          <button className={"player "+(i===me?"mine":"")} onClick={()=>openProfile(p.pid)}><b>{ranks[i]}</b><Avatar p={p}/><span>{p.name}</span><b>{points(p).toLocaleString("de-DE")}</b></button>
        </div>)}</div>
      </>}
      <p role="status">{note||(busy?"Verbinde …":"")}</p>
      {logged&&<button onClick={logout} disabled={busy}>Abmelden</button>}
    </div>
    {board?.owner&&<details className="glass administration">
      <summary>Ligaverwaltung {board.access?.requests.length?<span>{board.access.requests.length} offen</span>:null}</summary>
      <div className="league-card">
      {board.access&&<AccessSettings key={board.access.version} access={board.access} busy={busy} sync={sync}/>}
      {board.access?.requests.map(({ticket,name})=><div className="request-row" key={ticket}>
        <strong>{name}</strong>
        <button disabled={busy} onClick={()=>sync("approve",{ticket})}>Annehmen</button>
        <button disabled={busy} onClick={()=>sync("reject",{ticket})}>Ablehnen</button>
      </div>)}
      <p role="status">{note}</p>
      <h3>Einweg-Links</h3><p>{board.access?.links===false?"Pausiert. Bestehende Links behalten ihr Ablaufdatum.":"Ein Link pro Person · 7 Tage gültig"}</p>
      <button className="primary" disabled={busy||board.access?.links===false} onClick={()=>sync("invite")}>Einladung erstellen</button>
      {board.invites.map(({code},i)=><div className="league-head" key={code}><button onClick={async()=>{const url=location.origin+location.pathname+"#liga="+code;try{await navigator.clipboard.writeText(url);copy(code)}catch{prompt("Link kopieren",url)}}}><Copy size={17}/>{copied===code?"Kopiert":"Link "+(i+1)+" kopieren"}</button><button onClick={()=>sync("revoke",{code})}>Widerrufen</button></div>)}
      {board.blocked.map(p=><button key={p.pid} onClick={()=>sync("toggle",{pid:p.pid})}>{p.name} freigeben</button>)}</div></details>}
  </section>
}

function AccessSettings({access,busy,sync}:{access:Access,busy:boolean,sync:ReturnType<typeof useLeague>["sync"]}){
  const [mode,choose]=useState(access.mode)
  const [links,allow]=useState(access.links)
  const [approval,review]=useState(access.approval)
  const [secret,change]=useState("")
  const [visible,reveal]=useState(false)
  const [status,tell]=useState("")
  const dirty=mode!==access.mode||links!==access.links||approval!==access.approval||!!secret.trim()
  const labels={closed:"Geschlossen",code:"Liga-Code",open:"Offen"}
  return <form className="access-form" onSubmit={e=>{
    e.preventDefault()
    if(mode==="open"&&!approval&&!confirm("Jeder mit einem Konto kann ohne Code und ohne Freigabe auf die Liga und ihre Profile zugreifen. Öffnen?"))return
    if(mode==="code"&&secret.trim()&&access.mode==="code"&&!confirm("Bisherigen Liga-Code ersetzen? Bestehende Mitglieder behalten ihren Zugang."))return
    void sync("access",{mode,approval,links,version:access.version,secret:mode==="code"?secret.trim():""})
  }}>
    <h3>Beitritt</h3>
    <p>Aktiv · {labels[access.mode]}{access.links?" + Einweg-Links":""}{access.approval?" · mit Freigabe":""}</p>
    <div className="segments three" data-index={Object.keys(labels).indexOf(mode)}>
      {(["closed","code","open"] as const).map(k=><button type="button" key={k} aria-pressed={mode===k} onClick={()=>{choose(k);change("");tell("");reveal(false)}}>{labels[k]}</button>)}
    </div>
    {mode==="code"?<>
      <input type={visible?"text":"password"} aria-label="Neuer Liga-Code" placeholder={access.mode==="code"?"Leer lassen zum Beibehalten":"Liga-Code · mind. 10 Zeichen"} autoComplete="new-password" spellCheck={false} autoCapitalize="none" value={secret} onChange={e=>{change(e.target.value);tell("")}} minLength={10} maxLength={80} required={access.mode!=="code"}/>
      <div className="league-head">
        <button type="button" onClick={()=>reveal(!visible)}>{visible?"Verbergen":"Anzeigen"}</button>
        <button type="button" onClick={()=>{change(crypto.randomUUID().replaceAll("-","").slice(0,16));reveal(true);tell("")}}>Generieren</button>
        <button type="button" disabled={secret.trim().length<10} onClick={async()=>{
          try{await navigator.clipboard.writeText(secret.trim());tell("Code kopiert. Zum Aktivieren speichern.")}
          catch{reveal(true);tell("Bitte den Code von Hand kopieren.")}
        }}>Kopieren</button>
      </div>
      <p>{status||"Code vor dem Speichern kopieren. Danach kannst du ihn nur ersetzen. Gib ihn mit der normalen App-Adresse weiter."}</p>
    </>:<p>{mode==="open"?"Jeder kann sich ohne Liga-Code bewerben.":"Kein Beitritt mit Liga-Code. Beim Speichern wird ein bisheriger Code entfernt."}</p>}
    <label><input type="checkbox" checked={approval} onChange={e=>review(e.target.checked)}/>Neue Mitglieder manuell freigeben</label>
    <label><input type="checkbox" checked={links} onChange={e=>allow(e.target.checked)}/>Einweg-Links erlauben</label>
    {mode==="closed"&&!links&&<p>Alle neuen Beitritte sind gesperrt. Bestehende Konten bleiben aktiv.</p>}
    <button className="primary" disabled={busy||!dirty}>Einstellungen speichern</button>
    {access.requests.length>0&&<h3>Anfragen · 7 Tage gültig</h3>}
  </form>
}
