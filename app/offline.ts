import {useEffect,useState} from "react"
export function useOffline(){
  const [status,setStatus]=useState("Offline-Daten werden vorbereitet …")
  useEffect(()=>{
    if(!("serviceWorker" in navigator)){
      setStatus("Offline-Start hier nicht unterstützt.")
      return
    }
    let disposed=false
    const ready=()=>{if(!disposed)setStatus("Offline bereit")}
    const error=()=>{if(!disposed)setStatus("Für den Offline-Start einmal online neu öffnen.")}
    const sw=navigator.serviceWorker
    function setup(){
      sw.ready.then(ready).catch(error)
      sw.register("./sw.js",{scope:"./",updateViaCache:"none"}).then(reg=>{
        if(reg.active)ready()
        const installing=reg.installing
        installing?.addEventListener("statechange",()=>{
          if(installing.state==="redundant"&&!reg.active)error()
        })
      }).catch(error)
    }
    setup()
    const persist=()=>{void navigator.storage?.persist?.().catch(()=>false)}
    window.addEventListener("online",setup)
    window.addEventListener("pointerdown",persist,{once:true})
    return ()=>{disposed=true;window.removeEventListener("online",setup);window.removeEventListener("pointerdown",persist)}
  },[])
  return status
}
