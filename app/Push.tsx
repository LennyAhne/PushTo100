import {useEffect,useState} from "react"
import {pushHost} from "./push-host"
import {LAST,summarize,week} from "@/lib/challenge"

const key="pushto100:push:v1"
const defaults={daily:"19:00",streak:"21:30",roll:"09:00"}
type Times=typeof defaults
type Config={host:string,id:string,times:Times,enabled:boolean}
const labels={daily:"Tagesziel",streak:"Streak schützen",roll:"Wochenwurf"}
type Signals={skip:number,warnUntil:number,rolled:number}
function read():Config{
  try{const item=localStorage.getItem(key);if(item){const c=JSON.parse(item);if(c.host===pushHost)return c}}catch{}
  return {host:pushHost,id:"",times:defaults,enabled:false}
}
function valid(host:string){return /^https:\/\/[a-z\d-]+\.[a-z\d-]+\.workers\.dev$/.test(host)}
async function post(c:Config,action:string,extra={}){
  if(!valid(c.host)||!c.id)throw Error("Prüfe die Adresse des Push-Dienstes.")
  const r=await fetch(c.host,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+c.id},credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(12000),body:JSON.stringify({action,...extra})})
  if(!r.ok)throw Error(r.status===429?"Bitte warte 15 Sekunden.":r.status===410?"Abo abgelaufen. Bitte aus- und wieder einschalten.":"Push-Dienst nicht erreichbar. Bitte erneut versuchen.")
  return r.json()
}
let queue=Promise.resolve()
function serial(fn:()=>Promise<void>){
  const job=queue.then(fn)
  queue=job.catch(()=>{})
  return job
}
async function registration(){
  const reg=await navigator.serviceWorker.getRegistration()
  if(!reg?.active)throw Error("Öffne die App einmal online neu.")
  return reg
}
function plan(c:Config,signals:Signals){
  return {...signals,daily:c.times.daily||null,roll:c.times.roll||null,streak:c.times.streak||null}
}
async function send(c:Config,signals:Signals,sub:PushSubscription){
  await post(c,"plan",{plan:plan(c,signals),sub:sub.toJSON()})
}
export function usePush(ready:boolean,day:number,s:ReturnType<typeof summarize>){
  const [status,setStatus]=useState("")
  const skip=s.done.has(day)||s.frozen.has(day)?day:-10
  const warnUntil=day>=0&&s.streak>0?Math.min(day+(skip===day?1:0),LAST):-10
  const rolled=s.rolls.has(week(day))?week(day):-10
  const signals={skip,warnUntil,rolled}
  useEffect(()=>{
    if(!ready||day>LAST)return
    function sync(){
      if(!read().enabled)return
      void serial(async()=>{
        const c=read()
        if(!c.enabled)return
        const sub=await (await registration()).pushManager.getSubscription()
        if(!sub||Notification.permission!=="granted")throw Error()
        await send(c,{skip,warnUntil,rolled},sub)
        setStatus("")
      }).catch(()=>setStatus("Push-Plan nicht aktualisiert. Bitte online öffnen und die Berechtigung prüfen."))
    }
    function visible(){if(!document.hidden)sync()}
    sync()
    window.addEventListener("online",sync)
    document.addEventListener("visibilitychange",visible)
    return ()=>{window.removeEventListener("online",sync);document.removeEventListener("visibilitychange",visible)}
  },[ready,skip,warnUntil,rolled,day])
  return {signals,status,setStatus}
}
export function PushSettings({push}:{push:ReturnType<typeof usePush>}){
  const [c,set]=useState(read)
  const [busy,wait]=useState(false)
  const [message,tell]=useState("")
  const installed=matchMedia("(display-mode: standalone)").matches||(navigator as Navigator&{standalone?:boolean}).standalone
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1
  const supported="serviceWorker" in navigator&&"Notification" in window&&"PushManager" in window
  function save(cfg:Config){localStorage.setItem(key,JSON.stringify(cfg));set(cfg)}
  async function act(action:"on"|"off"|"test"){
    wait(true);tell("")
    try{
      if(action==="on"&&Notification.permission!=="granted"&&await Notification.requestPermission()!=="granted")throw Error("Erlaube PushTo100 in den iPhone-Einstellungen unter Mitteilungen.")
      await serial(async()=>{
        if(action==="test"){await post(c,"test");tell("Test an den Push-Dienst übergeben.");return}
        if(action==="off"){
          await post(c,"off")
          save({...c,enabled:false,id:""})
          push.setStatus("")
          const sub=await (await registration()).pushManager.getSubscription()
          await sub?.unsubscribe()
          tell("Mitteilungen ausgeschaltet.");return
        }
        const cfg={...c,id:c.id||Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("")}
        if(!c.enabled)save(cfg)
        const reg=await registration()
        const res=await post(cfg,"key")
        let sub=await reg.pushManager.getSubscription()
        const raw=Uint8Array.from(atob(res.key.replace(/-/g,"+").replace(/_/g,"/")+"="),x=>x.charCodeAt(0))
        const old=sub?.options.applicationServerKey
        if(sub&&(!old||String(new Uint8Array(old))!==String(raw))){await sub.unsubscribe();sub=null}
        sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw})
        await send(cfg,push.signals,sub)
        save({...cfg,enabled:true})
        push.setStatus("")
        tell("Gespeichert. Sende eine Testmitteilung, um die Zustellung zu prüfen.")
      })
    }catch(e){tell(e instanceof Error&&e.constructor===Error?e.message:"Verbindung fehlgeschlagen. Prüfe Internet und Mitteilungsrechte und versuche es erneut.")}
    finally{wait(false)}
  }
  return <div className="push"><h2>Mitteilungen</h2>
    {ios&&!installed?<p>Öffne PushTo100 über das Symbol auf deinem Home-Bildschirm. In Safari kannst du es über „Teilen“ hinzufügen.</p>:!supported?<p>Dieser Browser unterstützt keine Push-Mitteilungen. Auf dem iPhone brauchst du die installierte Web-App ab iOS 16.4.</p>:<>
      <p>{c.enabled?"Aktiv":"Aus"} · Deutsche Zeit</p>
      <div className="inset">
        {(Object.keys(labels) as (keyof Times)[]).map(k=><div className="list-row" key={k}>
          <button role="switch" aria-checked={!!c.times[k]} disabled={busy} onClick={()=>set({...c,times:{...c.times,[k]:c.times[k]?"":defaults[k]}})}>{labels[k]}<span className="switch"/></button>
          {c.times[k]&&<input type="time" aria-label={labels[k]+" Uhrzeit"} disabled={busy} value={c.times[k]} onChange={e=>set({...c,times:{...c.times,[k]:e.target.value}})}/>}
        </div>)}
      </div>
      <p>Nur bei offenem Ziel, aktiver Serie oder ausstehendem Wurf am ersten Wochentag der Challenge.</p>
      {!pushHost&&!c.enabled&&<label>Dein Cloudflare-Dienst<input type="url" autoCapitalize="none" placeholder="https://….workers.dev" value={c.host} onChange={e=>set({...c,id:"",host:e.target.value.trim().replace(/\/$/,"")})}/></label>}
      <p>Bei Aktivierung erhält der Dienst deine Push-Adresse, Zeiten und Ausnahmen für Ziel, Serie und Wurf. Sätze und Wiederholungen bleiben hier. Nach Offline-Training bitte online öffnen, sonst kann eine Erinnerung trotzdem kommen.</p>
      <button className="primary" disabled={busy||!valid(c.host)||!Object.values(c.times).some(Boolean)} onClick={()=>act("on")}>{busy?"Bitte warten …":c.enabled?"Zeiten speichern":"Mitteilungen erlauben"}</button>
      {c.enabled&&<><button className="text-btn" disabled={busy} onClick={()=>act("test")}>Testmitteilung senden</button><button className="text-btn" disabled={busy} onClick={()=>act("off")}>Mitteilungen ausschalten</button></>}
      <p role="status">{message||push.status}</p>
    </>}
  </div>
}
