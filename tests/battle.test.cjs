'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Charts=require('../ui/charts.js');
const takes=require('../ui/score.js');
const {Session,pose,camera}=require('../ui/battle.js');

function inputs(chart) {
  return chart.notes.filter(n=>n.side).flatMap(n=>[
    {t:n.t,lane:n.lane,action:'press'},
    {t:n.end+(n.end>n.t?.01:.049),lane:n.lane,action:'release'}
  ]).sort((a,b)=>a.t-b.t);
}

function play(chart,fps) {
  const run=new Session(chart);
  let frame=0;
  for (const e of inputs(chart)) {
    while (frame/fps<e.t) run.advance(frame++/fps);
    run[e.action](e.lane,e.t);
  }
  run.advance(chart.duration);
  return run;
}

for (const song of Charts.list) {
  test(song.name+' has a full-length, 48 kHz stereo recording',()=>{
    const pcm=fs.readFileSync(path.join(__dirname,'..',song.src));
    const fmt=pcm.indexOf('fmt '), data=pcm.indexOf('data');
    const rate=pcm.readUInt32LE(fmt+12), channels=pcm.readUInt16LE(fmt+10);
    assert.equal(rate,48000);assert.equal(channels,2);
    const bytes=pcm.readUInt32LE(data+4), seconds=bytes/pcm.readUInt32LE(fmt+16);
    assert.equal(data+8+bytes,pcm.length);
    assert.equal(seconds,song.duration);
    assert.ok(Math.abs(seconds-240*song.bars/song.bpm)<1/rate);
  });
  for(let level=0;level<3;level++) {
    const chart=Charts.build(song.id,level);
    const mine=chart.notes.filter(n=>n.side);
    const label=song.name+' '+['Easy','Normal','Hard'][level];
    test(label+' permits every release and has no duplicate inputs',()=>{
      const prev=new Map();
      let last;
      for(const n of mine) {
        assert.ok(n.lane>=0 && n.lane<4 && n.end>=n.t && n.end<chart.duration);
        if(last)assert.ok(n.t>=last.voicedUntil && n.t-last.t>.075);
        if(prev.has(n.lane)) assert.ok(n.t-prev.get(n.lane)>.15,'lane '+n.lane+' too tight at '+n.t);
        prev.set(n.lane,n.end);last=n;
      }
      const events=takes.find(s=>s.id===song.id).events;
      assert.equal(mine.length,song.hits);
      assert.equal(chart.notes.length,events.length);
      chart.notes.forEach((n,i)=>{
        const [start,stop,side,pitch,vowel,tick,hold]=events[i];
        assert.deepEqual([n.frame,n.stop,n.side,n.pitch,n.vowel,n.tick,n.hold],events[i]);
        assert.equal(n.t,start/48000);
        assert.equal(n.end,(hold?stop:start)/48000);
        assert.equal(n.voicedUntil,stop/48000);
        assert.ok(stop>start&&stop<song.samples);
      });
      if(song.week){
        assert.ok(mine.length>100);
        assert.ok(mine.some(n=>n.end-n.t>.3));
        assert.equal(new Set(mine.map(n=>n.lane)).size,4);
        if(level) {
          const lower=Charts.build(song.id,level-1).notes.filter(n=>n.side);
          assert.equal(lower.length,mine.length);
          assert.ok(lower.some((n,i)=>mine[i].lane!==n.lane));
          if(level===1)for(let lane=0;lane<4;lane++){
            const ratio=mine.filter(n=>n.lane===lane).length/mine.length;
            assert.ok(ratio>=.17&&ratio<=.34,'unbalanced Normal lane '+lane);
          }
        }
        assert.deepEqual(new Set(chart.cues.map(c=>c.focus)),new Set([song.rival,'zip','both']));
      }
    });
    test(label+' has the same perfect playthrough at 30, 60 and 144 FPS',()=>{
      const possible=mine.reduce((points,n)=>points+350+(n.t<n.end?100:0),0);
      for(const hz of [30,60,144]) {
        const run=play(chart,hz);
        assert.equal(run.failed,false);assert.equal(run.accuracy,100);
        assert.equal(run.score,possible);assert.equal(run.best,mine.length);
        assert.equal(run.misses,0);assert.equal(run.strays,0);
        assert.ok(run.notes.every(n=>n.state==='hit'));
        assert.ok(run.held.every(n=>!n));
      }
    });
  }
}

function isolated(end=1) {
  return new Session({period:.5,id:'hot',level:1,notes:[{side:1,t:1,end,lane:2}]});
}
test('timing windows are inclusive and repeat keydown cannot farm points',()=>{
  for(const [error,points] of [[0,350],[.045,350],[.046,200],[.091,200],[.092,100],[.145,100],[.146,0]]) {
    for(const sign of [-1,1]){
      const s=isolated(),t=1+error*sign;
      s.press(2,t);s.press(2,t);s.release(2,t+.02);s.advance(2);
      assert.equal(s.score,points);assert.equal(s.misses,points?0:1);
      if(points)assert.equal(s.result().bias,sign===-1&&error===0?0:Math.round(error*sign*1000));
    }
  }
});
test('a hold can break only once, and can finish at the edge of release grace',()=>{
  const s=isolated(2);s.press(2,1);s.release(2,1.5);s.release(2,1.7);s.advance(4);
  assert.equal(s.misses,1);assert.equal(s.drops,1);assert.equal(s.combo,0);
  assert.equal(s.accuracy,40);
  const tail=isolated(2);tail.press(2,1);tail.release(2,2-tail.tail);tail.advance(4);
  assert.equal(tail.misses,0);assert.equal(tail.score,450);
});
test('duets and solos use the expected framing with stationary HUD coordinates',()=>{
  const chart=Charts.build('hot',1);
  for (const [t,focus] of [[.6,'both'],[5.25,'air'],[7.25,'zip'],[35.5,'both'],[37.4,'air'],[39.6,'zip']]) {
    const cam=camera(chart,t);assert.equal(cam.focus,focus);
    assert.equal(cam.pan,({both:0,air:320,zip:-224})[focus]);
    if(focus==='both')assert.ok(cam.zoom>=.927 && cam.zoom<.95);
    else assert.ok(cam.zoom>=1.155 && cam.zoom<1.18);
  }
  assert.deepEqual(camera(chart,6.5,false),{focus:'both',pan:0,zoom:1,pulse:0});
});
test('all idle loops are animated, and each direction has an attack and recovery',()=>{
  const s=new Session(Charts.build('hot',1));
  for (const side of [0,1,2]) {
    const cels=Array.from({length:16},(_,i)=>pose(s,side,i/16)[1]);
    assert.equal(new Set(cels).size,4);
  }
  for (const [side,who] of ['air','zip'].entries()) for (let lane=0;lane<4;lane++){
    s.perform({side,lane,t:1,end:2},1);
    assert.deepEqual(pose(s,side,1.018),[who+'-wind',lane]);
    assert.deepEqual(pose(s,side,1.68),[who+'-notes',lane]);
    assert.deepEqual(pose(s,side,2.025),[who+'-wind',lane]);
    assert.equal(pose(s,side,2.11)[0],who+'-bop');
  }
});
test('missing everything ends a battle and never charges the player for Dead Air',()=>{
  const s=new Session(Charts.build('hot',1));s.advance(6);
  assert.equal(s.misses,0);assert.equal(s.score,0);
  s.advance(95);assert.equal(s.failed,true);assert.equal(s.health,0);
  assert.deepEqual(pose(s,1,95),['zip-flub',3]);
  const tut=new Session(Charts.build('tutorial',1));tut.advance(tut.chart.duration);
  assert.equal(tut.failed,false);assert.equal(tut.misses,tut.total);
});
test('a short accent on another lane returns to the ongoing hold before resting',()=>{
  for(const [side,who] of ['air','zip'].entries()){
    const s=new Session({period:.5,id:'zero',level:2,notes:[]});
    s.perform({side,lane:0,t:1,end:2},1);
    s.perform({side,lane:3,t:1.3,end:1.3},1.3);
    assert.deepEqual(pose(s,side,1.4),[who+'-notes',3]);
    assert.deepEqual(pose(s,side,1.6),[who+'-notes',0]);
    assert.deepEqual(pose(s,side,2.04),[who+'-wind',0]);
    assert.equal(pose(s,side,2.07)[0],who+'-bop');
  }
});

test('three acts, three distinct songs per rival and one player voice',()=>{
  const weeks=new Set(Charts.list.map(s=>s.week));
  assert.deepEqual(weeks,new Set([0,1,2,3]));
  for(const week of [1,2,3]){
    const set=Charts.list.filter(s=>s.week===week);
    assert.equal(set.length,3);
    assert.deepEqual(new Set(set.map(s=>s.rival)),new Set([['air','flux','vox'][week-1]]));
    assert.equal(new Set(set.map(s=>s.src)).size,3);
    assert.ok(set[0].bpm<set[1].bpm&&set[1].bpm<set[2].bpm);
    for(const s of set){
      const notes=Charts.build(s.id).notes;
      assert.ok(notes.some(n=>!n.side && notes.some(m=>m.side&&m.voicedUntil>n.t&&m.t<n.voicedUntil)));
      assert.ok(notes[0].t>1 && notes.at(-1).voicedUntil<s.duration);
    }
  }
});

test('every Vox direction uses two pickup cels, a peak and a dedicated return',()=>{
  const s=new Session(Charts.build('velvet'));
  for(const [lane,dir] of ['left','down','up','right'].entries()){
    s.perform({side:0,lane,t:1,end:2,voicedUntil:2},1);
    for(const [i,t] of [1.005,1.06,1.09,2.033].entries()){
      assert.deepEqual(pose(s,0,t),['vox-'+dir,i]);
    }
    assert.equal(pose(s,0,2.08)[0],'vox-bop');
    assert.deepEqual(pose(s,0,1.05,false),['vox-'+dir,2]);
  }
  for(const id of ['turn','encore']){
    const r=new Session(Charts.build(id));
    const states=Array.from({length:8},(_,i)=>pose(r,0,i*r.chart.period/8)[1]);
    assert.equal(new Set(states).size,4);
  }
});
