import {test} from 'node:test'
import assert from 'node:assert/strict'
import {excess,rubberBand,springAt} from '../lib/elastic.ts'

test('Drag only beyond the first and last scroll positions, including short views',()=>{
  assert.equal(excess(120,500,40),0)
  assert.equal(excess(120,500,-40),0)
  assert.equal(excess(120,500,130),10)
  assert.equal(excess(420,500,-130),-50)
  assert.equal(excess(0,0,85),85)
  assert.equal(excess(0,0,-85),-85)
})
test('Resistance grows with distance, is symmetric and limited by screen size',()=>{
  for(const height of [568,667,852,932,1024,1440]){
    const distance=n=>rubberBand(n,height)
    assert.equal(distance(0),0)
    assert(distance(20)>9&&distance(20)<11)
    assert(distance(200)-distance(180)<distance(20))
    for(const n of [10,100,250,700,4000]){
      assert.equal(distance(n),-distance(-n))
      assert(distance(n)<Math.min(250,.29*height))
    }
  }
})
test('On release, movement eases past zero once and settles at 60 and 120 Hz',()=>{
  for(const fps of [60,120]){
    for(const y of [-100,100]){
      const positions=Array.from({length:Math.ceil(.56*fps)+1},(_,i)=>springAt(y,0,i/fps))
      assert.equal(positions[0],y)
      assert(Math.abs(positions[1])<Math.abs(y))
      const crossed=positions.filter(p=>Math.sign(p)!==Math.sign(y))
      assert(crossed.length>0&&crossed.every(p=>Math.abs(p)<2))
      assert(Math.abs(positions.at(-1))<.07)
    }
  }
})
test('Fling momentum carries the content beyond either edge, then damps out',()=>{
  for(const v of [-2200,2200]){
    assert.equal(springAt(0,v,0),0)
    const peak=springAt(0,v,.06)
    assert(Math.sign(peak)===Math.sign(v)&&Math.abs(peak)>45&&Math.abs(peak)<60)
    assert(Math.abs(springAt(0,v,.56))<.08)
  }
})
