'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {existsSync}=require('node:fs');
const {join}=require('node:path');
const Stage=require('../ui/stage');
const Poses=require('../ui/poses');

test('Poses covers the complete stage cast with offline art and working download targets',()=>{
  assert.deepEqual(Poses.cast.map(s=>s.key),['air','flux','vox','roxy','jaw','luma','zip','vee']);
  for(const item of Poses.cast){
    assert.equal(item.titles.length,item.labels.length);
    assert.equal(item.src,Stage.files[item.key+'-bop']);
    assert.ok(Stage.files[item.scene]);
    for(const [label,url] of item.links)assert.ok(existsSync(join(__dirname,'..',url)),item.key+' '+label);
  }
});

for(const item of Poses.cast)test(item.name+' can freeze each pose, loop and rewind using only the loaded sheets',()=>{
  const loop=Poses.rehearsal(item),seen=new Set();
  for(let i=0;i<item.labels.length;i++){
    const key=loop.seek(i),frame=loop.at(key);
    assert.equal(frame.index,i);
    if(!i)assert.equal(frame.pose[0],item.key+'-bop');
    else if(item.side===2)assert.equal(frame.pose[0],'vee-break');
    else if(item.key==='vox')assert.deepEqual(frame.pose,['vox-'+item.labels[i].toLowerCase(),2]);
    else assert.deepEqual(frame.pose,[item.key+(item.side===1?'-sustain':'-notes'),i-1]);
    assert.deepEqual(loop.at(key+loop.duration).pose,frame.pose);
    assert.deepEqual(loop.at(key),frame);
  }
  for(let step=0;step<loop.duration*60;step++){
    const {pose:[sheet,index],slide,lift}=loop.at(step/60);
    seen.add(sheet);
    const [l,t,r,b,anchor,z]=Stage.cels[sheet][index];
    const x=640+slide,y=646-lift;
    assert.ok(x+(l-anchor)*z>=0 && x+(r-anchor)*z<=1280);
    assert.ok(y-(b-t-5)*z>=0 && y+5*z<=720);
  }
  assert.deepEqual(seen,new Set(item.sheets));
  assert.deepEqual(loop.at(0),loop.at(loop.duration));
});
