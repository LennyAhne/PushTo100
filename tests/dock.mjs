import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dockTarget,glassTone,rimPoint,screenGravity,reflectedTone} from '../lib/dock.ts'
import {readFileSync} from "node:fs"

test('Tap and release use the same horizontal limits, even close to a seam',()=>{
  for(const step of [105,112.5,124.25,126]){
    const left=21.5
    for(let i=0;i<3;i++){
      for(const fraction of [.001,.25,.5,.75,.999]){
        const x=left+(i+fraction)*step
        const {slot,position}=dockTarget(x,left,step)
        assert.equal(slot,i)
        assert.equal(Math.floor(position+.5),i)
      }
    }
  }
})
test('Dragging forward or back selects the tab directly under the horizontal release point',()=>{
  for(const dir of [1,-1]){
    let before=dir===1?-1:3
    for(let i=-150;i<=350;i++){
      const at=dir===1?i/100:2-i/100
      const {slot,position}=dockTarget(12+(at+.5)*112,12,112)
      assert((position-before)*dir>=-1e-10&&position>=-.043&&position<=2.043)
      assert.equal(slot,at<.5?0:at<1.5?1:2)
      before=position
    }
  }
})
test('Reflected warm and contrasting pixels cannot form pink streaks',()=>{
  for(const r of [0,64,127,255])for(const g of [0,128,255])for(const b of [0,128,255]){
    for(const light of [0,.16,.47]){
      const [red,green,blue]=glassTone(r,g,b,light)
      assert(0<=red&&red<=green&&green<=blue&&blue<=255)
    }
  }
  assert(glassTone(220,220,220,0)[1]>glassTone(20,20,20,0)[1])
})
test('Web-app name is consistent, preserving the existing installation identity',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../public/manifest.webmanifest',import.meta.url)))
  assert.equal(manifest.name,'PushTo100')
  assert.equal(manifest.short_name,manifest.name)
  assert.equal(manifest.id,'./')
})
test('Top and bottom rims reflect the opposite pixel order, leaving the middle untouched',()=>{
  const point=(x,y)=>rimPoint(x,y,344,60,8)
  assert.equal(point(172,30),null)
  assert.equal(point(1,1),null)
  assert(point(172,1).y>point(172,6).y)
  assert(point(172,59).y<point(172,54).y)
  for(const x of [3,20,54,170]){
    const a=point(x,29),b=point(344-x,29)
    if(!a)continue
    assert(Math.abs(344-a.x-b.x)<1e-6)
    assert.equal(a.strength,b.strength)
  }
})

test('Reflections follow device rotation without a horizontal flip when held upright',()=>{
  const [x,y]=screenGravity(30,0,0)
  const [a,b]=screenGravity(30,0,90)
  assert(Math.abs(y-.5)<1e-6&&Math.abs(x)<1e-6)
  assert(Math.abs(a-y)<1e-6&&Math.abs(b)<1e-6)
  const left=screenGravity(89,75,0),right=screenGravity(91,-75,0)
  assert(Math.abs(left[0]-right[0])<.001)
})

test('Curved rims bend the background and reflect more at a grazing angle',()=>{
  const edge=rimPoint(110,.25,220,60,9),inner=rimPoint(110,8,220,60,9)
  assert(edge.fresnel>inner.fresnel&&edge.y>inner.y)
  assert(Math.abs(edge.sinI**2+edge.cosI**2-1)<1e-8)
  const [red,green,blue]=reflectedTone(255,32,8,.12)
  assert(red>green&&green>blue)
  const [r,g]=reflectedTone(240,15,250,.1)
  assert(r-g<15)
})
