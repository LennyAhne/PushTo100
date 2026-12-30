"use client"
import {useCallback,useEffect,useLayoutEffect,useRef,type KeyboardEvent,type PointerEvent,type CSSProperties} from "react"
import {Medal,Target,ChartNoAxesColumn,Trophy} from "lucide-react"
import {clamp,dockTarget} from "@/lib/dock"
import {dockSpring,settleTime} from "@/lib/motion"
import {mountReflections} from "./reflections"

export const tabs=[{name:"Heute",Icon:Target},{name:"Verlauf",Icon:ChartNoAxesColumn},{name:"Ranking",Icon:Medal},{name:"Erfolge",Icon:Trophy}]
type Press={id:number,left:number,top:number,step:number,down:number,time:number,dragging:boolean}
type Props={active:number,select:(i:number,source:HTMLElement,dragged?:boolean)=>void,reduced:boolean,tilt:boolean}

export default function GlassDock({active,select,reduced,tilt}:Props){
  const bar=useRef<HTMLElement>(null),slider=useRef<HTMLSpanElement>(null),press=useRef<Press|null>(null)
  const glass=useRef<ReturnType<typeof mountReflections>|null>(null)
  const motion=useRef({position:active,speed:0,target:active,animation:null as Animation|null})
  const suppressUntil=useRef(0)

  const paint=useCallback((position:number,speed:number)=>{
    const m=motion.current
    m.position=position
    m.speed=speed
    slider.current?.style.setProperty("--slot",String(position))
  },[])
  const stop=useCallback(()=>{
    const m=motion.current
    if(!m.animation)return
    // Re-grabbing or switching rapidly continues at the live position.
    const elapsed=Number(m.animation.currentTime??0)/1000
    const current=dockSpring(m.position,m.target,m.speed,elapsed)
    m.animation.cancel()
    m.animation=null
    paint(current.position,current.speed)
  },[paint])
  const settle=useCallback((target:number)=>{
    const m=motion.current,node=slider.current
    const instant=reduced||matchMedia("(prefers-reduced-motion: reduce)").matches||!node?.animate
    if(!instant&&m.animation&&m.target===target)return
    stop()
    m.target=target
    if(instant||(Math.abs(m.position-target)<.0005&&Math.abs(m.speed)<.05)){
      paint(target,0)
      return
    }
    // Own the transform through the entire React tab change. The compositor
    // can keep moving the lens even while a new calendar is being laid out.
    const frames=Array.from({length:49},(_,i)=>{
      const {position}=dockSpring(m.position,target,m.speed,settleTime*i/48)
      return {transform:"translate3d("+position*100+"%,0,0)"}
    })
    const animation=node.animate(frames,{duration:settleTime*1000,easing:"linear",fill:"both"})
    m.animation=animation
    animation.onfinish=()=>{
      if(m.animation!==animation)return
      paint(target,0)
      m.animation=null
      animation.cancel()
    }
  },[paint,stop,reduced])
  function release(){
    press.current=null
    const node=bar.current
    if(!node)return
    delete node.dataset.held
    delete node.dataset.hovering
    node.style.removeProperty("--swell")
    glass.current?.point(0,0,false)
  }
  useEffect(()=>{
    const dock=bar.current!
    glass.current=mountReflections(dock,tilt,reduced)
    const reset=()=>{
      stop()
      release()
      paint(Number(dock.style.getPropertyValue("--tab")),0)
    }
    window.addEventListener("blur",reset)
    const resize=()=>{
      if(!press.current)return
      const first=dock.querySelector("button")!.getBoundingClientRect()
      Object.assign(press.current,{left:first.left,step:first.width,top:first.top+first.height*.5})
    }
    window.addEventListener("resize",resize)
    document.addEventListener("visibilitychange",reset)
    return ()=>{
      stop()
      window.removeEventListener("blur",reset)
      window.removeEventListener("resize",resize)
      document.removeEventListener("visibilitychange",reset)
      glass.current?.destroy()
      glass.current=null
    }
  },[tilt,reduced,paint,stop])
  useLayoutEffect(()=>{
    if(!press.current)settle(active)
  },[active,settle,tilt])
  function preview(e:PointerEvent<HTMLElement>,p:Press){
    const node=e.currentTarget
    const {position,slot}=dockTarget(e.clientX,p.left,p.step,tabs.length)
    const m=motion.current
    if(!p.dragging&&Math.abs(e.clientX-p.down)>3){
      p.dragging=true
      stop()
      m.speed=0
    }
    if(p.dragging){
      const dt=e.timeStamp-p.time
      const speed=dt>0&&dt<85 ? .38*m.speed+.62*clamp((position-m.position)*1000/dt,-7,7) : 0
      paint(position,speed)
    }else settle(slot)
    p.time=e.timeStamp
    const over=String(slot)
    if(node.dataset.hovering!==over)node.dataset.hovering=over
    node.style.setProperty("--swell",String(p.dragging?Math.abs(Math.sin(m.position*Math.PI))*.055:0))
    glass.current?.point(clamp(position-1.5,-1.45,1.45),clamp((e.clientY-p.top)/23,-1,1),true)
  }
  function down(e:PointerEvent<HTMLElement>){
    if(!e.isPrimary||e.button!==0||press.current)return
    const node=e.currentTarget
    const first=node.querySelector("button")!.getBoundingClientRect()
    const p={id:e.pointerId,left:first.left,top:first.top+first.height*.5,step:first.width,down:e.clientX,time:e.timeStamp,dragging:false}
    press.current=p
    node.setPointerCapture(e.pointerId)
    node.dataset.held=""
    preview(e,p)
  }
  function move(e:PointerEvent<HTMLElement>){
    const p=press.current
    if(p&&e.pointerId===p.id)preview(e,p)
    else if(!p&&e.pointerType==="mouse"){
      const rect=e.currentTarget.getBoundingClientRect()
      glass.current?.point((e.clientX-rect.left)/rect.width*3-1.5,(e.clientY-rect.top)/rect.height*2-1,true)
    }
  }
  function up(e:PointerEvent<HTMLElement>){
    const p=press.current
    if(!p||e.pointerId!==p.id)return
    suppressUntil.current=performance.now()+500
    const {slot}=dockTarget(e.clientX,p.left,p.step,tabs.length)
    // Let a stationary hold lose its momentum without changing the target.
    if(p.dragging)motion.current.speed*=clamp(1-(e.timeStamp-p.time)/70,0,1)
    release()
    settle(slot)
    select(slot,e.currentTarget.querySelectorAll("button")[slot],p.dragging)
  }
  function cancel(e:PointerEvent<HTMLElement>){
    if(e.type==="lostpointercapture"&&e.target!==e.currentTarget)return
    if(press.current?.id===e.pointerId){release();settle(active)}
  }
  function keys(e:KeyboardEvent<HTMLElement>){
    if(e.key==="Escape"){release();settle(active);return}
    const buttons=Array.from(e.currentTarget.querySelectorAll("button"))
    const i=buttons.indexOf(e.target as HTMLButtonElement)
    const next=({ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3} as Record<string,number>)[e.key]
    if(next===undefined||e.altKey||e.metaKey||e.ctrlKey)return
    e.preventDefault()
    buttons[next].focus({preventScroll:true})
    select(next,buttons[next])
  }
  return <nav className="glass dock" aria-label="Hauptmenü" ref={bar} style={{"--tab":active} as CSSProperties}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}
    onPointerLeave={()=>{if(!press.current)glass.current?.point(0,0,false)}} onKeyDown={keys} onContextMenu={e=>e.preventDefault()}>
    <canvas className="dock-rim" aria-hidden="true"/>
    <span ref={slider} className="dock-slider" aria-hidden="true"><span className="dock-lens"><canvas/></span></span>
    {tabs.map(({name,Icon},i)=><button type="button" key={name} aria-current={active===i?"page":undefined}
      onClick={e=>{if(!e.detail||performance.now()>=suppressUntil.current)select(i,e.currentTarget)}}>
      <span className="dock-label"><Icon size={19} strokeWidth={2.25}/>{name}</span>
    </button>)}
  </nav>
}
