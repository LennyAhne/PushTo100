import {League,useLeague} from "./League"
"use client";
import {useCallback,useEffect,useRef,useState} from "react"
import {PushSettings,usePush} from "./Push"
import {Bell} from "lucide-react"
import {CalendarDays,Check,ChevronRight,CloudCheck,CloudOff,Dices,Download,Flag,Info,Minus,Plus,RotateCcw,Settings,Smartphone,Snowflake,Target,Trash2,Trophy,Zap} from "lucide-react"
import {type Entry,clampDay,asDate,dateLong,daysText,FIRST,format,goal,LAST,monday,range,repsText,summarize,today,update,week} from "@/lib/challenge"
import {Modal,usePageArrival,usePresentation} from "./Presentation"
import {Restore} from "./Restore"
import {useOffline} from "./offline"
import {BackupButton} from "./BackupButton"
import GlassDock,{tabs} from "./GlassDock"
import {useElasticScroll} from "./useElasticScroll"
import {useTraining} from "./useTraining"
import {DicePreview,DieScene} from "./DieScene"
import {ActivityRing} from "./ActivityRing"
import {Achievements,Days,getBadges,History} from "./History"

type DialogType="push"|"entry"|"log"|"settings"|"year"|"ice"|"streak"|"roll"|"install"
type Toast={label:string,id?:string}
function confetti(){
  const target=document.querySelector("dialog[open]:not([data-closing])")||document.body
  const area=document.createElement("div")
  area.className="confetti"
  area.setAttribute("aria-hidden","true")
  target.appendChild(area)
  const colors=["#27a4ff","#814aff","#ff9642","#33dcaf","#ff6091","#ffcc29"]
  for(let n=0;n<64;n++){
    const bit=document.createElement("i")
    bit.style.cssText="background:"+colors[n%6]+";left:50%;top:50%;border-radius:"+(n%3===0?"50%":"3px")
    area.appendChild(bit)
    const x=(Math.random()-.5)*Math.min(940,window.innerWidth*1.35), y=-100-Math.random()*320
    bit.animate([{transform:"scale(.15)"},{transform:"translate("+x*.7+"px,"+y+"px) rotate("+x+"deg)",opacity:1,offset:.34},{transform:"translate("+x+"px,"+(-y+130)+"px) rotate("+x*3+"deg)",opacity:0}],{duration:1200+600*Math.random(),easing:"cubic-bezier(.15,.55,.72,1)",fill:"both",delay:Math.random()*90})
  }
  setTimeout(()=>area.remove(),2100)
}
function makeEntry(kind:Entry["kind"],day:number,reps=0):Entry{
  return {kind,day,reps,id:crypto.randomUUID(),created:Date.now()}
}
function Switch({label,enabled,onChange}:{label:string,enabled:boolean,onChange:()=>void}){
  return <button className="list-row" role="switch" aria-checked={enabled} onClick={onChange}>{label}<span className="switch"/></button>
}
export default function PushTo100(){
  const {data,ready,now:raw,commit,sync,notice,preference,previous,restore}=useTraining()
  const offline=useOffline()
  const {motion,vibrate:vibration,tilt}=data.preferences
  const reduced=!motion
  const now=raw??FIRST,n=clampDay(now),warmup=now<0,over=now>LAST,idx=week(n)
  const [tab,setTab]=useState(location.hash.startsWith("#liga")?2:0)
  useEffect(()=>{
    const invite=()=>{if(location.hash.startsWith("#liga="))setTab(2)}
    window.addEventListener("hashchange",invite)
    return ()=>window.removeEventListener("hashchange",invite)
  },[])
  const league=useLeague(data,ready,restore,tab===2)
  const [selected,selectDay]=useState(n),[input,setInput]=useState("10")
  const [toast,setToast]=useState<Toast|null>(null)
  const [rolling,setRolling]=useState(false),[result,setResult]=useState(0)
  const [tiltNote,setTiltNote]=useState("")
  const {panel,capture,show:present,dismiss:closePanel,reset}=usePresentation<DialogType>(reduced)
  const modal=panel?.id??null
  const arrival=usePageArrival(tab,reduced)
  const scrollView=useElasticScroll(tab,reduced||modal!==null)
  const toastTimer=useRef(0)
  const [nonce,setNonce]=useState(0)
  const s=summarize(data,now),count=s.totals[n]||0,target=goal(data.plan,n)
  const push=usePush(ready,now,s)
  const finished=count>=target,hasIce=s.frozen.has(n),finalWeek=idx===51
  const rolled=s.rolls.has(idx),increment=(data.plan[idx+1]||target)-target
  const needsRoll=ready&&!warmup&&!finalWeek&&!rolled
  const selectedGoal=goal(data.plan,selected),selectedCount=s.totals[selected]||0
  const selectedSets=data.rows.filter(r=>r.day===selected&&r.kind==="set").sort((a,b)=>a.created-b.created)
  const manual=s.ice.has(n)
  useEffect(()=>()=>{clearTimeout(toastTimer.current)},[])
  const finishClose=useCallback(()=>{setRolling(false);reset()},[reset])
  useEffect(()=>{finishClose();setToast(null)},[raw,finishClose])
  function buzz(ms=14){if(vibration&&navigator.vibrate)navigator.vibrate(ms)}
  function showToast(label:string,id?:string){
    clearTimeout(toastTimer.current)
    setToast({label,id})
    toastTimer.current=window.setTimeout(()=>setToast(null),id?5000:3000)
  }
  function changeTab(i:number,source:HTMLElement,dragged=false){
    if(i!==tab)arrival.prepare(source,dragged)
    setTab(i)
    setToast(null)
    scrollView.current?.scrollTo({top:0,behavior:"instant"})
  }
  function dismiss(){closePanel()}
  function show(id:DialogType){setToast(null);present(id)}
  function openLog(day:number){
    selectDay(day)
    show("log")
  }
  function entry(day:number){
    if(needsRoll&&week(day)===idx&&day>=0){roll();return}
    selectDay(day)
    const left=goal(data.plan,day)-(s.totals[day]||0)
    setInput(String(left>0?left:10))
    show("entry")
  }
  function add(reps:number,day=n){
    if(needsRoll&&week(day)===idx&&day>=0){roll();return}
    if(!ready||!Number.isInteger(reps)||reps<=0||reps>999)return
    if(now!==today()){dismiss();void sync();showToast("Der Tag hat gewechselt. Bitte aktualisieren.");return}
    const row=makeEntry("set",day,reps)
    const action={type:"add" as const,row}
    const reached=(s.totals[day]||0)+reps>=goal(data.plan,day)&&!s.done.has(day)
    const next=summarize(update(data,action),now),before=getBadges(s,now)
    const unlocked=getBadges(next,now).find((b,i)=>b.v>=b.goal&&before[i].v<b.goal)
    commit(action)
    dismiss()
    buzz(reached?48:12)
    if((reached||unlocked)&&!reduced)window.setTimeout(confetti,50)
    showToast(unlocked?"Erfolg „"+unlocked.label+"“ freigeschaltet!":reached?"Tagesziel geschafft!":"+"+reps+" eingetragen",row.id)
  }
  function remove(id:string){
    commit({type:"remove",id});buzz();setToast(null)
  }
  function freeze(){
    if(!s.canFreeze)return
    commit({type:"add",row:makeEntry("ice",n)})
    dismiss();showToast("Dein Streak ist heute geschützt.");buzz()
  }
  function roll(){
    if(!ready||rolling)return
    if(now!==today()){dismiss();void sync();showToast("Bitte nach dem Tageswechsel erneut würfeln.");return}
    if(finalWeek){show("year");return}
    setResult(warmup?1+Math.floor(Math.random()*3):increment)
    setNonce(num=>num+1)
    setRolling(true);show("roll");buzz(12)
  }
  function landed(){
    if(!rolling||panel?.closing)return
    if(needsRoll)commit({type:"add",row:makeEntry("roll",n)})
    setRolling(false)
    if(!reduced&&(warmup||!rolled))confetti()
    buzz(30)
  }
  function exportFile(){
    const csv=["Datum;Satz;Liegestütze;Tagesziel;Status"]
    for(let i=FIRST;i<=n;i++){
      const rows=data.rows.filter(r=>r.day===i&&r.kind==="set").sort((a,b)=>a.created-b.created)
      if(!rows.length&&!s.frozen.has(i))continue
      const status=s.done.has(i)?"Erreicht":s.frozen.has(i)?"Freeze":"Offen"
      for(let j=0;j<Math.max(1,rows.length);j++){
        csv.push([asDate(i).toISOString().slice(0,10),j+1,rows[j]?.reps||0,goal(data.plan,i),status].join(";"))
      }
    }
    const a=document.createElement("a")
    a.href=URL.createObjectURL(new Blob(["\uFEFF"+csv.join("\r\n")],{type:"text/csv;charset=utf-8;"}))
    a.download="PushTo100-2027.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  async function toggleTilt(){
    setTiltNote("")
    if(tilt){preference("tilt",false);return}
    const sensor=window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>})|undefined
    if(!sensor||!navigator.maxTouchPoints){
      setTiltNote("Dieses Gerät meldet keine Neigung. Beim Ziehen folgt das Licht deiner Bewegung.")
      return
    }
    try{
      if(sensor.requestPermission&&await sensor.requestPermission()!=="granted"){
        setTiltNote("Neigung wurde nicht freigegeben. Die Spiegelung beim Ziehen bleibt aktiv.")
        return
      }
      preference("tilt",true)
    }catch{setTiltNote("Der Browser konnte die Neigung nicht freigeben. Du kannst die Auswahl weiterhin ziehen.")}
  }
  const quick=target<25?[1,5,10]:[5,10,20]
  const labels={push:"Mitteilungen",entry:"Satz eintragen",log:"Tagesverlauf",settings:"Einstellungen",year:"Jahresziel",ice:"Dein Freeze",streak:"Dein Streak",roll:"Wochenwurf",install:"Zum Home-Bildschirm"}
  return <div className={'app'+(reduced?' reduced':'')} onClickCapture={e=>{capture(e);if(panel?.closing)e.stopPropagation()}} onPointerMove={e=>{
    if(reduced||e.pointerType!=="mouse")return
    const card=(e.target as Element).closest<HTMLElement>(".glass")
    if(!card||card.matches(".dock"))return
    const box=card.getBoundingClientRect()
    card.style.setProperty("--sx",((e.clientX-box.left)*100/box.width).toFixed(1)+"%")
    card.style.setProperty("--sy",((e.clientY-box.top)*100/box.height).toFixed(1)+"%")
  }}>
    <div className="scrollport" ref={scrollView} tabIndex={0} role="region" aria-label="Training">
    <div className="scroll-layer">
    <div className="shell">
      <header className="top">
        <button className="brand" aria-label="PushTo100 – Heute" onClick={e=>changeTab(0,e.currentTarget)}><img alt="" src="./favicon.svg"/><span>PushTo<span>100</span></span></button>
        <GlassDock active={tab} select={changeTab} reduced={reduced} tilt={tilt}/>
        <button className="icon-btn glass settings" aria-label="Einstellungen" onClick={()=>show("settings")}><Settings size={23}/></button>
      </header>
      <main ref={arrival.main}>
        {notice&&<button className="sync-error" onClick={()=>void sync()}><CloudOff size={17}/>{notice}<RotateCcw size={16}/></button>}
        <h1 className="sr-only">PushTo100 · {tabs[tab].name}</h1>
        {tab===0&&<div className="dashboard content-in">
          <section className="glass goal">
            <div className="section-head">
              <div><h2>{over?"Jahresfinale":"Tagesziel"}</h2><p className="date">{raw===null?"Heute":dateLong(n)}</p></div>
              <button className="tag" onClick={()=>show("year")}><Zap size={15} strokeWidth={2.5} fill="currentColor"/>{warmup?"Warm-up":"Woche "+(idx+1)}</button>
            </div>
            <div className="ring-hold">
              <ActivityRing target={target} count={count} frozen={hasIce} onClick={()=>openLog(n)} reduced={reduced}/>
            </div>
            {needsRoll?<div className="pending">
              <p>Würfle vor deinem ersten Satz das Ziel für nächste Woche aus.</p>
              <button className="primary purple" onClick={roll}><Dices size={22}/>Wochenwurf starten</button>
            </div>:<><div className="quick">
              {quick.map(v=><button key={v} disabled={!ready} onClick={()=>add(v)} aria-label={repsText(v)+" hinzufügen"}>+{v}</button>)}
            </div>
            <button className="primary" disabled={!ready} onClick={()=>entry(n)}><Plus strokeWidth={2.5} size={22}/>Satz eintragen</button></>}
          </section>
          <div className="stack right">
            <section className="glass week">
              <div className="section-head"><h2>{over?"Letzte Woche":"Diese Woche"}</h2>
                <button className="icon-btn calendar" aria-label="Kalender öffnen" onClick={e=>changeTab(1,e.currentTarget)}><CalendarDays size={21}/></button>
              </div>
              <Days days={range(7,monday(n))} now={n} s={s} onSelect={openLog}/>
              <div className="perks">
                <button onClick={()=>show("streak")}><img alt="" src="./fire.webp"/><span><b>{daysText(s.streak)}</b><small>Streak</small></span></button>
                <button onClick={()=>show("ice")}><img alt="" src="./freeze.webp"/><span><b>{s.available?"1 Freeze":"0 Freezes"}</b><small>{hasIce?"Heute aktiv":s.available?"Verfügbar":"Verbraucht"}</small></span></button>
              </div>
            </section>
            <button className={warmup?"glass roll-card practice":"glass roll-card"} disabled={!ready} onClick={roll}>
              <span className="roll-content">
                <span className="headline">{finalWeek?"Finale": "Wochenwurf"}</span>
                <span className="roll-note">{finalWeek?"Dein Tagesziel liegt bei 100.":rolled?"Nächstes Ziel · "+repsText(target+increment):<>Jede Woche +1 bis +3<span> Liegestütze</span></>}</span>
                <span className="roll-btn">{finalWeek?<Flag size={18}/>:<Dices size={19}/>}{finalWeek?"Dein Jahr":warmup?"Probewurf":rolled?"Wurf ansehen":"Jetzt würfeln"}</span>
              </span>
              {finalWeek?<Trophy className="big-trophy"/>:<DicePreview value={rolled&&!warmup?increment:0}/>}
            </button>
            <button className="glass year" onClick={()=>show("year")}>
              <span className="section-head"><span className="headline">Jahresziel</span><span className="target"><b>{target}</b> / 100</span></span>
              <span className="meter"><i style={{width:target+"%"}}/></span>
              <span className="year-foot"><span>{warmup?"Start am 1. Januar 2027":over?"Challenge beendet":finalWeek?"Finalwoche": "Woche "+(idx+1)+" von 52"}</span><span><Flag size={15} strokeWidth={2.1}/>31. Dez. 2027</span></span>
            </button>
          </div>
        </div>}
        {tab===1&&<History now={n} s={s} onSelect={openLog}/>}
        {tab===2&&<League {...league} day={now}/>}
        {tab===3&&<Achievements now={n} s={s}/>}
      </main>
    </div>
    </div>
    </div>
    {toast&&<div className="toast" role="status"><Check size={18}/><span>{toast.label}</span>{toast.id&&<button onClick={()=>remove(toast.id!)}>Rückgängig</button>}</div>}
    {panel&&modal&&<Modal panel={panel} onClosed={finishClose} game={modal==="roll"} onDismiss={dismiss} label={labels[modal]}>
      {modal==="entry"&&<form onSubmit={e=>{e.preventDefault();add(Number(input),selected)}}>
        <h2>Satz eintragen</h2>
        <p>{dateLong(selected)} · {selectedCount} von {selectedGoal}</p>
        <div className="number-entry">
          <button type="button" className="icon-btn" disabled={Number(input)<=1} aria-label="Eine weniger" onClick={()=>setInput(String(Number(input)-1))}><Minus/></button>
          <label><input type="text" inputMode="numeric" value={input} aria-label="Anzahl Liegestütze" onFocus={e=>e.target.select()} autoComplete="off" maxLength={3} onChange={e=>setInput(e.target.value.replace(/\D/g,""))}/>Liegestütze</label>
          <button type="button" className="icon-btn" disabled={Number(input)>=999} aria-label="Eine mehr" onClick={()=>setInput(String(Number(input)+1))}><Plus/></button>
        </div>
        <button className="primary" type="submit" disabled={!ready||Number(input)<1}><Check size={20}/>Speichern</button>
        {!!selectedSets.length&&<button type="button" className="text-btn" onClick={()=>openLog(selected)}>Alle Sätze ansehen ({selectedSets.length})</button>}
      </form>}
      {modal==="log"&&<>
        <h2>{format(selected)}</h2><p>{selectedCount} von {selectedGoal} Liegestützen {s.done.has(selected)?"· Geschafft!":s.frozen.has(selected)?"· Freeze":""}</p>
        <div className="inset">
          {selectedSets.length?selectedSets.map((r,j)=><div className="list-row" key={r.id}>
            <span>Satz {j+1}</span><b>{r.reps}</b><button className="icon-btn small" aria-label={"Satz "+(j+1)+" löschen"} onClick={()=>remove(r.id)}><Trash2 size={17}/></button>
          </div>):<div className="empty">Noch keine Sätze eingetragen.</div>}
        </div>
        <button className="primary" disabled={!ready} onClick={()=>entry(selected)}><Plus/>Satz eintragen</button>
      </>}
      {modal==="push"&&<PushSettings push={push}/>}
      {modal==="settings"&&<>
        <h2>Einstellungen</h2>
        <div className="inset">
          <Switch label="Animationen" enabled={!reduced} onChange={()=>{preference("motion",reduced)}}/>
          <Switch label="Licht bei Neigung" enabled={tilt} onChange={toggleTilt}/>
          <Switch label="Vibration" enabled={vibration} onChange={()=>{preference("vibrate",!vibration);if(!vibration)navigator.vibrate?.(16)}}/>
        </div>
        <p className="tilt-info" role="status">{tiltNote||(tilt&&reduced?"Aktiviere Animationen für bewegte Lichtreflexe.":tilt?"Neige dein Gerät für Lichtreflexe am Glasrand. Die Neigung wird nur auf deinem Gerät verarbeitet.":"Halte die Auswahl gedrückt und ziehe sie nach links oder rechts. Du kannst den Finger dabei weit über die Leiste bewegen. Beim Loslassen öffnet sich der markierte Tab.")}</p>
        <div className="inset">
          <button className="list-row" disabled={!ready} onClick={()=>show("push")}><Bell/>Mitteilungen<ChevronRight/></button>
          <button className="list-row" onClick={()=>show("install")}><Smartphone/>Zum Home-Bildschirm<ChevronRight/></button>
          <button className="list-row" onClick={()=>show("year")}><Info/>So läuft die Challenge<ChevronRight/></button>
          <button className="list-row" onClick={()=>show("ice")}><Snowflake/>Streak-Schutz<ChevronRight/></button>
          <BackupButton data={data} ready={ready} preferences={{motion:!reduced,vibrate:vibration,tilt}}/>
          <Restore ready={ready} restore={restore} previous={previous}/>
          <button className="list-row" onClick={exportFile} disabled={!ready}><Download/>Trainingsdaten als CSV</button>
        </div>
        {push.status&&<p className="footnote">{push.status}</p>}
        <p className="footnote">{notice?<CloudOff/>:<CloudCheck/>} {notice||("Auf diesem Gerät · "+offline)}</p>
        <p className="footnote">Sichere deinen Stand vor einem Gerätewechsel oder dem Löschen von App-Daten. Alle Tage folgen der deutschen Zeit.</p>
        <p className="footnote">Vibration ist nur auf unterstützten Geräten verfügbar.</p>
      </>}
      {modal==="install"&&<div className="install">
        <img alt="" src="./apple-touch-icon.png" width={76} height={76}/>
        <h2>PushTo100 auf dem iPhone</h2>
        <ol>
          <li>Öffne diese Seite in <b>Safari</b>.</li>
          <li>Tippe auf <b>Teilen</b>. Je nach Ansicht findest du es unter <b>…</b>.</li>
          <li>Wähle <b>Zu Home-Bildschirm hinzufügen</b>.</li>
          <li>Aktiviere <b>Als Web-App öffnen</b> und tippe auf <b>Hinzufügen</b>.</li>
        </ol>
        <button className="primary" onClick={()=>show("settings")}>Zurück zu den Einstellungen</button>
      </div>}
      {modal==="roll"&&<div className="roll-reveal">
        <h2>{warmup?"Probewurf":"Wochenwurf"}</h2>
        <p className="roll-caption">{warmup?"Warm-up · ohne Wertung":"Dein Tagesziel für Woche "+(idx+2)}</p>
        <DieScene value={result} nonce={nonce} reduced={reduced} vibration={vibration} onLand={landed} onReplay={roll}/>
        <div className="roll-bottom" aria-live="polite">
          {rolling?<div className="rolling-status"><strong>Der Würfel rollt …</strong></div>:<div className="roll-answer" key={nonce}>
            <div className="result">+{result}</div>
            <strong>{warmup?"Testziel":"Ab "+format((idx+1)*7)} · {repsText(target+result)}</strong>
            <p>{warmup?"Am 1. Januar startest du mit 10 pro Tag.":"Diese Woche bleibt dein Tagesziel bei "+target+"."}</p>
            <button className="primary purple" onClick={warmup?roll:dismiss}>{warmup?<><Dices size={21}/>Nochmal würfeln</>:<><Check size={21}/>Zum Training</>}</button>
            <button className="text-btn" onClick={warmup?dismiss:roll}>{warmup?"Zum Training":<><RotateCcw size={17}/>Wurf erneut ansehen</>}</button>
          </div>}
        </div>
      </div>}
      {modal==="streak"&&<div className="perk-sheet">
        <img src="./fire.webp" alt=""/>
        <h2>{daysText(s.streak)} Streak</h2>
        <p>{s.streak===0?"Erreiche dein Tagesziel, um eine Serie zu starten.":"Jedes erreichte Tagesziel verlängert deine Serie um einen Tag."} Ein Freeze überbrückt eine Pause, ohne als Trainingstag zu zählen.</p>
        <div className="inset"><div className="list-row">Bester Streak<b>{daysText(s.best)}</b></div><div className="list-row">Erreichte Ziele<b>{s.hits}</b></div></div>
        {warmup&&<p>Am 1. Januar beginnt deine Jahreswertung mit einem neuen Streak.</p>}
        <button className="primary" onClick={()=>show("ice")}><Snowflake size={20}/>Zum Freeze</button>
      </div>}
      {modal==="ice"&&<div className="perk-sheet">
        <img src="./freeze.webp" alt=""/>
        <h2>{hasIce?"Streak eingefroren":s.available?"1 Freeze verfügbar":"Freeze verbraucht"}</h2>
        <p>Jeden Freitag bekommst du einen Freeze. Verpasst du ein Tagesziel, schützt er deinen laufenden Streak automatisch. Bei zwei Pausentagen in Folge endet die Serie.</p>
        <p>{over?"Die Jahreswertung ist abgeschlossen.":manual&&hasIce?"Heute ist dein Streak geschützt. Schaffst du dein Ziel doch noch, bekommst du den Freeze zurück.":s.done.has(n)?"Du hast dein Tagesziel schon erreicht.":!s.available?(finalWeek?"Dein Freeze für die letzte Woche ist verbraucht.":"Nächster Freeze am "+format(warmup?0:(idx+1)*7)+"."):s.streak===0?"Sobald du deinen Streak startest, ist der Schutz aktiv.":s.frozen.has(n-1)?"Gestern war schon Pause. Heute zählt dein Tagesziel.":"Du kannst den Freeze auch schon jetzt für heute einsetzen."}</p>
        {manual&&hasIce&&!over?<button className="primary" onClick={()=>{for(const r of data.rows.filter(r=>r.day===n&&r.kind==="ice"))remove(r.id);dismiss()}}>Freeze zurücknehmen</button>:s.canFreeze?<button className="primary" onClick={freeze}><Snowflake/>Heute einfrieren</button>:<button className="primary" onClick={dismiss}>Alles klar</button>}
      </div>}
      {modal==="year"&&<>
        <h2>Von 10 auf 100</h2>
        <p>Deine Liegestütz-Challenge 2027</p>
        <div className="inset rules">
          <div><Target/><p><b>1. Januar · 10 pro Tag</b>Teile dein Tagesziel in beliebig viele Sätze auf. Das Warm-up im Dezember zählt separat.</p></div>
          <div><Dices/><p><b>Freitags ist Würfeltag</b>Vor deinem ersten Satz der Woche würfelst du die Steigerung für die nächste Woche aus. Du bekommst +1, +2 oder +3. Der Wurf bleibt fest, auch beim erneuten Ansehen. Wenn du eine Woche auslässt, läuft der Plan weiter.</p></div>
          <div><Flag/><p><b>24. bis 31. Dezember · 100 pro Tag</b>Die letzte Trainingswoche hat acht Tage. Der Balken zeigt dein aktuelles Tagesziel auf dem Weg zur 100.</p></div>
        </div>
        <button className="primary" onClick={dismiss}>Alles klar</button>
      </>}
    </Modal>}
  </div>
}
