// Distances are CSS pixels. Positive pull reveals the upper edge of the page.
export function excess(top:number,range:number,pull:number){
  const next=top-pull
  return next<0?-next:next>range?range-next:0
}

// Small pulls track the finger closely, then become progressively harder.
export function rubberBand(distance:number,height:number){
  const limit=Math.min(250,Math.max(60,height*.29))
  return distance*.55/(1+Math.abs(distance)*.55/limit)
}

// Analytic damped spring, sampled in real time, independent of display refresh rate.
// x in px, v in px/s. Avoid accumulating numerical errors after a dropped frame.
export function springAt(x:number,v:number,seconds:number){
  const decay=14, frequency=11
  return Math.exp(-decay*seconds)*(x*Math.cos(frequency*seconds)
    +(v+decay*x)/frequency*Math.sin(frequency*seconds))
}
