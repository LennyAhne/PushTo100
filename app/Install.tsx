import {useEffect,useState} from "react"
import {Smartphone,X} from "lucide-react"
const key="push-install-hint-v1"
function standalone(){
  return matchMedia("(display-mode: standalone)").matches||(navigator as Navigator&{standalone?:boolean}).standalone
}
export function InstallHint({open}:{open:()=>void}){
  const [hide,close]=useState(()=>{try{return !!standalone()||!!localStorage.getItem(key)}catch{return false}})
  function dismiss(){close(true);try{localStorage.setItem(key,"1")}catch{}}
  useEffect(()=>{
    window.addEventListener("appinstalled",dismiss)
    return ()=>window.removeEventListener("appinstalled",dismiss)
  },[])
  if(hide)return null
  return <aside className="install-hint">
    <button onClick={open}><Smartphone size={22}/><span>PushTo100 als App nutzen<small>So geht’s auf deinem Gerät</small></span></button>
    <button onClick={dismiss} aria-label="Installationshinweis ausblenden"><X size={18}/></button>
  </aside>
}
const devices=[
  ["iPhone & iPad","Öffne PushTo100 in Safari.","Tippe auf „Teilen“ (ggf. unter „…“).","Wähle „Zu Home-Bildschirm hinzufügen“. Aktiviere, falls vorhanden, „Als Web-App öffnen“ und tippe auf „Hinzufügen“."],
  ["Android","Öffne PushTo100 in Chrome.","Tippe rechts oben auf ⋮ und dann auf „Zum Startbildschirm hinzufügen“.","Wähle „Installieren“ oder „Verknüpfung erstellen“ und bestätige."],
  ["Windows & Linux","Öffne PushTo100 in Chrome oder Edge.","Klicke in der Adressleiste auf das Installationssymbol. In Chrome geht es auch über ⋮ → „Streamen, speichern und teilen“ → „Seite als App installieren“.","Bestätige die Installation. Unter Windows kannst du die App per Rechtsklick an die Taskleiste anheften."],
  ["Mac","Öffne PushTo100 in Safari (macOS Sonoma oder neuer).","Klicke auf „Ablage“ → „Zum Dock hinzufügen“.","Bestätige mit „Hinzufügen“."]]
export function InstallGuide({dismiss}:{dismiss:()=>void}){
  const [choice,select]=useState(()=>/Android/i.test(navigator.userAgent)?1:/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)?0:/Mac/.test(navigator.platform)?3:2)
  return <div className="install">
    <img alt="" src="./apple-touch-icon.png" width={60} height={60}/>
    <h2>PushTo100 installieren</h2>
    <div className="platforms">{devices.map(([name],i)=><button key={name} aria-pressed={choice===i} onClick={()=>select(i)}>{name}</button>)}</div>
    <ol>{devices[choice].slice(1).map(text=><li key={text}>{text}</li>)}</ol>
    <p>Schon im Browser trainiert? Sichere vor dem Wechsel deine Daten in den Einstellungen oder synchronisiere sie mit deinem Ligakonto.</p>
    <button className="primary" onClick={dismiss}>Alles klar</button>
  </div>
}
