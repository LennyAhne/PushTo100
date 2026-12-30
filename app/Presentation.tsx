"use client"

import {useCallback,useLayoutEffect,useRef,useState,type MouseEvent,type ReactNode} from "react"
import {X} from "lucide-react"
import {center,sheetPose,type Box} from "@/lib/motion"

type Trigger={node:HTMLElement,box:Box,radius:number}
type Panel<Id extends string>={id:Id,from:Trigger|null,home:Trigger|null,closing:boolean,animate:boolean}

function animated(reduced:boolean){
  return !reduced&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&typeof Element.prototype.animate==="function"
}
function locate(node:HTMLElement):Trigger{
  const box=node.getBoundingClientRect()
  const half=Math.min(box.width,box.height)/2
  const corner=getComputedStyle(node).borderTopLeftRadius
  const radius=corner.endsWith("%")?half:Math.min(half,parseFloat(corner)||14)
  return {node,box,radius}
}

// Keep the old pane visible behind a newly opening sub-menu. The inert
// copy only lives for the crossfade and never mounts a second form or die.
function fadeBehind(button:HTMLElement){
  const old=button.closest<HTMLElement>(".sheet")
  if(!old)return
  const rect=old.getBoundingClientRect()
  const copy=old.cloneNode(true) as HTMLElement
  copy.inert=true
  copy.setAttribute("aria-hidden","true")
  copy.classList.add("departing")
  Object.assign(copy.style,{position:"absolute",left:rect.left+"px",top:rect.top+"px",width:rect.width+"px",height:rect.height+"px"})
  old.parentNode!.insertBefore(copy,old)
  copy.scrollTop=old.scrollTop
  const fade=copy.animate([{opacity:1,transform:"scale(1)"},{opacity:0,transform:"scale(.935)"}],{duration:245,easing:"ease-out",fill:"forwards"})
  fade.oncancel=fade.onfinish=()=>copy.remove()
}

export function usePresentation<Id extends string>(reduced:boolean){
  const [panel,setPanel]=useState<Panel<Id>|null>(null)
  const trigger=useRef<Trigger|null>(null)
  function capture(e:MouseEvent<HTMLElement>){
    const button=(e.target as Element).closest<HTMLElement>("button")
    // Record before React replaces a row, scrolls the page or moves focus.
    const node=(e.target as Element).closest<HTMLElement>(".roll-btn")??button?.querySelector<HTMLElement>(".day > span")??button
    trigger.current=node?locate(node):null
  }
  function show(id:Id){
    if(panel?.closing||id===panel?.id)return
    const from=trigger.current
    if(panel&&from&&animated(reduced))fadeBehind(from.node)
    setPanel({id,from,home:panel?.home??from,closing:false,animate:animated(reduced)})
  }
  function dismiss(){
    if(!panel||panel.closing)return
    setPanel({...panel,closing:true,animate:animated(reduced)})
  }
  const reset=useCallback(()=>setPanel(null),[])
  return {panel,capture,show,dismiss,reset}
}

function morph(sheet:HTMLElement,from:Trigger|null,closing:boolean,interrupted:Box|null){
  const rect=sheet.getBoundingClientRect()
  const start=interrupted??rect
  const a=center(start),b=center(rect)
  const src=from?.box??{left:rect.left+rect.width*.42,top:rect.top+rect.height*.42,width:rect.width*.16,height:rect.height*.16}
  const css=getComputedStyle(sheet)
  const top=parseFloat(css.borderTopLeftRadius),bottom=parseFloat(css.borderBottomLeftRadius)
  const corner=from?.radius??20
  const surface:Keyframe[]=[],content:Keyframe[]=[]
  const visibleAtClose=interrupted?Math.min(1,start.width/rect.width,start.height/rect.height):1
  // Sample an analytic spring into compositor keyframes. The sheet is laid
  // out just once, even when expanding from a small circular source.
  for(let i=0;i<=36;i++){
    const t=i/36
    const pose=sheetPose(src,start,t,closing)
    const p=pose.progress,dx=pose.dx+a.x-b.x,dy=pose.dy+a.y-b.y
    const sx=pose.sx*start.width/rect.width,sy=pose.sy*start.height/rect.height
    const radii=(scale:number)=>{
      const r1=Math.max(0,corner+(top-corner)*p)/scale
      const r2=Math.max(0,corner+(bottom-corner)*p)/scale
      return r1+"px "+r1+"px "+r2+"px "+r2+"px"
    }
    const alpha=closing?Math.min(1,p*6):Math.min(1,.32+p*4)
    surface.push({
      transform:"translate3d("+dx+"px,"+dy+"px,0) scale("+sx+","+sy+")",
      borderRadius:radii(sx)+" / "+radii(sy),opacity:alpha
    })
    const size=Math.min(sx,sy)
    const visible=Math.min(1,Math.max(0,(p*visibleAtClose-.20)/.63))
    content.push({transform:"scale("+size/sx+","+size/sy+")",opacity:visible*visible*(3-2*visible)})
  }
  const opts:KeyframeAnimationOptions={duration:closing?285:520,easing:"linear",fill:closing?"forwards":"none"}
  return [
    sheet.animate(surface,opts),
    sheet.querySelector(".sheet-body")!.animate(content,opts),
    sheet.querySelector(".dismiss")!.animate(content,opts)
  ]
}

type ModalProps={
  panel:Panel<string>,game:boolean,children:ReactNode,
  onDismiss:()=>void,onClosed:()=>void,label:string
}
export function Modal({panel,game,children,onDismiss,onClosed,label}:ModalProps){
  const dialog=useRef<HTMLDialogElement>(null)
  const pane=useRef<HTMLDivElement>(null)
  const animations=useRef<Animation[]>([])
  useLayoutEffect(()=>{
    const d=dialog.current!
    d.showModal()
    const old=document.body.style.overflow
    document.body.style.overflow="hidden"
    return ()=>{
      for(const a of animations.current)a.cancel()
      d.close()
      document.body.style.overflow=old
    }
  },[])
  useLayoutEffect(()=>{
    const sheet=pane.current!
    const {closing,from,home}=panel
    // A quick dismissal can interrupt the opening. Capture the surface at
    // its current pose before cancelling, so closing never flashes full size.
    const interrupted=closing&&animations.current[0]?.playState==="running"
    const current=interrupted?sheet.getBoundingClientRect():null
    for(const a of animations.current)a.cancel()
    animations.current=[]
    if(!closing){
      sheet.scrollTop=0
      sheet.querySelector<HTMLButtonElement>(".dismiss")!.focus({preventScroll:true})
    }
    if(!panel.animate){
      if(closing)onClosed()
      return
    }
    if(closing&&document.activeElement instanceof HTMLInputElement)document.activeElement.blur()
    const anchor=closing&&home?.node.isConnected?locate(home.node):closing?home:from
    animations.current=morph(sheet,anchor,closing,current)
    if(closing)animations.current[0].onfinish=onClosed
  },[panel,onClosed])
  return <dialog className={game?"game-modal":""} ref={dialog} data-closing={panel.closing?"":undefined}
    onCancel={e=>{e.preventDefault();onDismiss()}} onClick={e=>{if(e.target===dialog.current)onDismiss()}} aria-label={label}>
    <div key={panel.id} ref={pane} className="sheet" inert={panel.closing}>
      <button className="dismiss icon-btn small" aria-label="Schließen" onClick={onDismiss}><X/></button>
      <div className="sheet-body">{children}</div>
    </div>
  </dialog>
}

// On taps the new page unfolds from the actual control. Scrubbing the dock
// uses a subtler expansion so the lens remains the focus while it settles.
export function usePageArrival(tab:number,reduced:boolean){
  const main=useRef<HTMLElement>(null)
  const start=useRef<{box:Box,dragged:boolean}|null>(null)
  useLayoutEffect(()=>{
    if(!start.current||!main.current)return
    const {box,dragged}=start.current
    start.current=null
    if(!animated(reduced))return
    const page=main.current.querySelector<HTMLElement>(".content-in")
    if(!page)return
    const rect=page.getBoundingClientRect()
    const a=center(box),x=a.x-rect.left,y=a.y-rect.top
    const origin=x+"px "+y+"px"
    const animations=[page.animate([
      {transformOrigin:origin,transform:dragged?"scale(.955)":"scale(.62)",opacity:dragged ? .65 : .38},
      {transformOrigin:origin,transform:"scale(1)",opacity:1}
    ],{duration:dragged?285:410,easing:"cubic-bezier(.18,.84,.24,1)"})]
    if(!dragged){
      const size=Math.hypot(Math.max(x,rect.width-x),Math.max(y,rect.height-y))+60
      const mask=(radius:number)=>"circle("+radius+"px at "+origin+")"
      animations.push(page.animate([
        {clipPath:mask(Math.max(box.width/2,36))},{clipPath:mask(size)}
      ],{duration:265,easing:"cubic-bezier(.23,.72,.26,1)"}))
    }
    animations[0].onfinish=()=>page.dispatchEvent(new Event("arrival",{bubbles:true}))
    return ()=>{for(const a of animations)a.cancel()}
  },[tab,reduced])
  return {main,prepare:(node:HTMLElement,dragged:boolean)=>{start.current={box:node.getBoundingClientRect(),dragged}}}
}
