import {test} from "node:test"
import assert from "node:assert/strict"
import {trajectory,topFace,END,contacts,faces} from "../lib/die.ts"
import {renderDie} from "../lib/crystal.ts"
import {readFileSync} from "node:fs"
test("All 300 throws settle with the chosen face up, facing the raised camera",()=>{
  for(const value of [1,2,3])for(let i=0;i<100;i++){
    const seed=i/100
    const pose=trajectory(END,value,seed)
    assert.equal(topFace(pose.rotation),value)
    const face=faces[value-1]
    assert.ok(pose.orientation[face.axis][2]*face.sign>.88)
    assert.equal(Math.abs(pose.travel),0)
    assert.equal(pose.lift,0)
    for(const t of contacts) assert.equal(trajectory(t,value,seed).lift,0)
    let prev=1
    for(const [k,t] of contacts.entries()){
      const lift=trajectory(((contacts[k-1]??0)+t)/2,value,seed).lift
      assert(lift>0&&lift<prev)
      prev=lift
    }
  }
})
test("Rendered pips at their expected positions on all three results",()=>{
  for(const value of [1,2,3]){
    const {orientation:m}=trajectory(END,value,.2)
    const size=280, raw=new Uint8ClampedArray(size*size*4)
    renderDie(raw,size,m,.284)
    const {axis,sign,pips}=faces[value-1], base=m[axis]
    const [a,b]=m.filter((v,k)=>k!==axis)
    for(const [u,v] of pips){
      const xy=[0,1].map(k=>base[k]*sign+a[k]*u+b[k]*v)
      const x=Math.floor(size*(.5+xy[0]/3.44)), y=Math.floor(size*(.5-xy[1]/3.44))
      assert.ok(raw[(y*size+x)*4+1]>210)
    }
  }
})
test("Standalone Web App has matching icon sizes and starts at home",()=>{
  const read=file=>readFileSync(new URL('../public/'+file,import.meta.url))
  const manifest=JSON.parse(read('manifest.webmanifest'))
  assert.equal(manifest.display,'standalone')
  assert.equal(manifest.start_url,'./')
  for(const icon of [...manifest.icons,{src:'./apple-touch-icon.png',sizes:'180x180'}]){
    const file=read(icon.src.slice(2))
    assert.equal(file.readUInt32BE(16)+'x'+file.readUInt32BE(20),icon.sizes)
  }
})
