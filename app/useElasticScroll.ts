"use client"
import {useEffect,useRef} from "react"
import {excess,rubberBand,springAt} from "@/lib/elastic"

// The iOS scroll view owns dragging, coasting, and edge physics. On other
// platforms, observe native scrolling and only draw the motion beyond its limits.
export function useElasticScroll(tab:number,paused:boolean) {
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const port=ref.current!
    if(!port||paused||getComputedStyle(port).overscrollBehaviorY==="contain")return
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)")
    let offset=0,raw=0,raf=0,timer=0
    let touch:{x:number,y:number,top:number,time:number,vertical:boolean}|null=null
    let speed=0,lastTop=port.scrollTop,lastTime=0,coastUntil=0

    function draw(y:number){
      offset=y
      if(y===0){
        port.style.removeProperty("--pull")
        port.removeAttribute("data-elastic")
      }else{
        port.setAttribute("data-elastic","")
        port.style.setProperty("--pull",y.toFixed(2)+"px")
      }
    }
    function stop(){
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      raw=0
    }
    function reset(){
      stop()
      touch=null
      coastUntil=0
      speed=0
      draw(0)
    }
    function release(velocity=0){
      stop()
      const start=performance.now(),from=offset
      const step=(time:number)=>{
        const t=Math.max(0,(time-start)/1000)
        const y=springAt(from,velocity,t)
        if(t>=.56||t>.28&&Math.abs(y)<.08){draw(0);return}
        draw(y)
        raf=requestAnimationFrame(step)
      }
      raf=requestAnimationFrame(step)
    }
    function wheel(event:WheelEvent){
      if(motion.matches||event.ctrlKey||event.shiftKey||touch||Math.abs(event.deltaX)>Math.abs(event.deltaY))return
      const h=port.clientHeight
      const delta=-event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?h:1)
      const beyond=excess(port.scrollTop,port.scrollHeight-h,delta)
      coastUntil=0
      if(!beyond){
        if(offset)reset()
        return
      }
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      // Account for large mouse wheel notches and accumulate fine trackpad deltas.
      const impulse=Math.sign(beyond)*Math.min(96,Math.abs(beyond))
      raw=(Math.sign(raw)===Math.sign(impulse)?raw:0)+impulse*.65
      draw(rubberBand(raw,h))
      timer=window.setTimeout(()=>release(),58)
    }
    function start(event:TouchEvent){
      reset()
      if(event.target instanceof Element&&event.target.closest(".dock"))return
      if(motion.matches||event.touches.length!==1||window.visualViewport&&window.visualViewport.scale>1.01)return
      const {clientX:x,clientY:y}=event.touches[0]
      lastTop=port.scrollTop
      lastTime=event.timeStamp
      touch={x,y,top:lastTop,time:lastTime,vertical:false}
    }
    function move(event:TouchEvent){
      if(!touch)return
      if(event.touches.length!==1){reset();return}
      const {clientX:x,clientY:y}=event.touches[0]
      const dx=x-touch.x,dy=y-touch.y
      if(!touch.vertical){
        if(Math.hypot(dx,dy)<5)return
        if(Math.abs(dx)>Math.abs(dy)){reset();return}
        touch.vertical=true
      }
      const h=port.clientHeight,max=port.scrollHeight-h,top=port.scrollTop
      const pull=excess(touch.top,max,dy)
      const next=pull>0&&top<=1||pull<0&&top>=max-1?rubberBand(pull,h):0
      if(next||offset){
        const dt=Math.max(6,event.timeStamp-touch.time)
        speed=.38*speed+.62*(next-offset)*1000/dt
        draw(next)
      }
      touch.time=event.timeStamp
    }
    function end(event:TouchEvent){
      const gesture=touch
      touch=null
      if(!gesture?.vertical)return
      if(offset){
        const v=event.timeStamp-gesture.time>65?0:Math.min(900,Math.max(-900,speed))
        release(v)
      }else coastUntil=event.timeStamp+900
    }
    function scroll(event:Event){
      const top=port.scrollTop,max=port.scrollHeight-port.clientHeight
      const dt=event.timeStamp-lastTime
      // A fling can reach the edge well after the finger leaves the screen.
      if(!touch&&event.timeStamp<coastUntil&&dt<85&&max>1&&
        ((top<=.5&&speed>0)||(top>=max-.5&&speed<0))){
        coastUntil=0
        if(Math.abs(speed)>130)release(Math.sign(speed)*Math.min(2200,Math.abs(speed)*.72))
      }
      if(dt>0&&dt<85&&!offset)speed=.4*speed+.6*(lastTop-top)*1000/dt
      lastTop=top
      lastTime=event.timeStamp
    }
    const controller=new AbortController()
    const options={passive:true,signal:controller.signal}
    port.addEventListener("wheel",wheel,options)
    port.addEventListener("touchstart",start,options)
    port.addEventListener("touchmove",move,options)
    port.addEventListener("touchend",end,options)
    port.addEventListener("touchcancel",reset,options)
    port.addEventListener("scroll",scroll,options)
    motion.addEventListener("change",reset,options)
    document.addEventListener("visibilitychange",reset,options)
    window.addEventListener("blur",reset,options)
    window.addEventListener("orientationchange",reset,options)
    return ()=>{controller.abort();reset()}
  },[tab,paused])
  return ref
}
