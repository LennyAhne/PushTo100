// Closed-form damped oscillator. Time is in seconds so the trajectory stays
// the same on 60/120 Hz screens and across dropped frames.
function spring(distance:number,velocity:number,time:number,decay:number,frequency:number){
  const k=Math.exp(-decay*time),c=Math.cos(frequency*time),s=Math.sin(frequency*time)
  const b=(velocity+decay*distance)/frequency
  const x=k*(distance*c+b*s)
  return {x,v:k*(velocity*c-(frequency*distance+decay*b)*s)}
}

// Units are tab widths. A large tap across the entire bar needs more
// damping than releasing a few pixels short of a tab's centre.
export const settleTime=.54
export function dockSpring(from:number,target:number,speed:number,t:number){
  if(t>=settleTime)return {position:target,speed:0}
  const distance=from-target
  const damping=13.7+4*Math.max(0,Math.abs(distance)-.5)
  const {x,v}=spring(distance,Math.max(-4.2,Math.min(4.2,speed)),Math.max(0,t),damping,15.2)
  return {position:target+x,speed:v}
}

export type Box=Pick<DOMRect,'left'|'top'|'width'|'height'>
export function center(box:Box){
  return {x:box.left+box.width/2,y:box.top+box.height/2}
}

// Move the centre and expand the surface independently. The content is
// counter-scaled by the caller so letters and icons keep their proportions.
export function sheetPose(source:Box,end:Box,t:number,closing:boolean){
  const a=center(source),b=center(end)
  const fraction=Math.min(1,Math.max(0,t))
  const progress=closing
    ? 1-fraction*fraction*(3-2*fraction)
    : fraction===1?1:1-spring(1,0,fraction*.52,15.8,11.8).x
  const rest=1-progress
  const sx=progress+rest*source.width/end.width,sy=progress+rest*source.height/end.height
  return {dx:(a.x-b.x)*rest,dy:(a.y-b.y)*rest,sx,sy,progress}
}
