'use strict';
// Exercise the real browser round controller without a browser, a sound card,
// a real clock, or local storage. No code in this harness loads a music file.
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const assert=require('node:assert/strict');
const Charts=require('../ui/charts');
const Battle=require('../ui/battle');
const src=readFileSync(path.join(__dirname,'..','ui','round.js'),'utf8');
const arrows=['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'];
const keys=['KeyD','KeyF','KeyJ','KeyK'];
const songs=Object.fromEntries(Charts.list.map(s=>[s.id,s]));
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function harness(options={}) {
  const audio=[], pickups=[], listeners={}, draw=[], reports=[], frames=new Map();
  let now=2500, frameId=0, exits=0, focused=true;
  const prefs={volume:70,level:1,motion:true,keys:arrows,offset:0,...options};
  class Node {
    hidden=false;
    children=[];
    classList={toggle(){}};
    attrs={};
    addEventListener(k,fn){listeners[k]=fn;}
    setAttribute(k,v){this.attrs[k]=v;}
    getContext(){return {clearRect(){}};}
    setPointerCapture(){}
    replaceChildren(){this.children=[];}
    append(n){this.children.push(n);}
    set innerHTML(html){
      this.html=html;
      this.children=[...html.matchAll(/<button type="button">([^<]+)<\/button>/g)]
        .map(m=>({label:m[1]}));
    }
    querySelectorAll(){return this.children;}
  }
  class Track {
    constructor(src){if(src){this.src=src;pickups.push(this);}else audio.push(this);}
    currentTime=0;
    plays=0;
    paused=true;
    pause(){this.paused=true;}
    play(){this.paused=false;this.plays++;return Promise.resolve();}
    removeAttribute(k){delete this[k];}
    load(){}
  }
  const curtain=new Node(),pads=new Node(),window=new Node(),document=new Node();
  const ui={'#curtain':curtain,'.touch-notes':pads,'#pause-round':new Node(),'#play canvas':new Node()};
  document.hasFocus=()=>focused;
  document.hidden=false;
  document.querySelector=k=>ui[k];
  document.createElement=()=>new Node();
  const Round=vm.runInNewContext(src+'\nRound;',{
    window,document,performance:{now:()=>now},Audio:Track,Charts,Battle,
    Stage:{load:async()=>({}),draw(c,images,run){draw.push(run);}},
    Lettering:{ink:s=>s,pixel:s=>s},
    requestAnimationFrame(fn){frames.set(++frameId,fn);return frameId;},
    cancelAnimationFrame(id){frames.delete(id);}
  });
  const last=()=>audio.at(-1);
  const at=(time)=>{
    const song=Charts.list.find(s=>s.src===last().src && s.id===draw.at(-1).chart.id);
    last().currentTime=time+(song.start||0);
  };
  function tick(ms=16){
    now+=ms;
    assert.equal(frames.size,1,'Only one animation should run');
    const [id,fn]=frames.entries().next().value;
    frames.delete(id);fn();
  }
  const key=(code,repeat=false,delay=0)=>Round.key({code,repeat,timeStamp:now-delay,preventDefault(){}});
  const up=(code,delay=0)=>listeners.keyup({code,timeStamp:now-delay});
  return {
    audio,pickups,reports,frames,curtain,document,pads,at,tick,key,up,Round,
    get run(){return draw.at(-1);},
    get track(){return last();},
    get exits(){return exits;},
    get title(){return curtain.attrs['aria-label'];},
    get actions(){return curtain.children.map(n=>n.label);},
    start(...ids){
      Round.begin(ids.map(id=>songs[id]),prefs,['EASY','NORMAL','HARD'][prefs.level],
        (song,...result)=>reports.push([song.id,...result]),()=>exits++);
    },
    async ready(){last().onloadeddata();await flush();},
    play(){tick(2500);assert.equal(last().paused,false);},
    focus(on){focused=on;document.hidden=!on;listeners.visibilitychange();},
    blur(){listeners.blur();},
    finish(){last().onended();},
    click(label){curtain.children.find(n=>n.label===label).onclick();},
    perfect(use=keys){
      const events=this.run.chart.notes.filter(n=>n.side).flatMap(n=>[
        {t:n.t,code:use[n.lane],hit:true},{t:n.end+(n.end===n.t?.042:.006),code:use[n.lane]}
      ]).sort((a,b)=>a.t-b.t);
      for(const {t,code,hit} of events){
        at(t+prefs.offset/1000);
        if(hit)key(code);else up(code);
        tick();
      }
      at(this.run.chart.duration);
      this.finish();
    }
  };
}

for(const week of [1,2,3])for(const [level,offset] of [[0,-125],[1,0],[2,185]]){
  const ids=Charts.list.filter(s=>s.week===week).map(s=>s.id);
  test('Week '+week+' Story Mode level '+level+' carries the correct score between songs at '+offset+' ms',async()=>{
    const h=harness({level,offset});
    assert.equal(ids.length,3);
    h.start(...ids);
    const max=[];
    for(const [i,id] of ids.entries()){
      assert.match(h.title,/TUNING IN/);
      assert.equal(h.track.src,songs[id].src);assert.equal(h.track.volume,.7);
      await h.ready();
      assert.equal(h.run.chart.id,id);
      assert.ok(Math.abs(h.run.time+4*h.run.chart.period+offset/1000)<1e-9);
      assert.equal(h.pickups.at(-1).src,songs[id].countIn);
      assert.equal(h.pickups.at(-1).paused,false);
      assert.equal(h.track.paused,true);
      h.play();
      assert.equal(h.pickups.at(-1).paused,true);
      assert.equal(h.pickups.at(-1).src,undefined);
      assert.ok(Math.abs(h.run.time+offset/1000)<1e-9);
      max.push(h.run.chart.notes.filter(n=>n.side).reduce((score,n)=>score+350+(n.end>n.t?100:0),0));
      h.perfect(i?arrows:keys);
      assert.equal(h.run.misses,0);
      assert.equal(h.run.score,max[i]);assert.equal(h.run.accuracy,100);
      assert.equal(h.frames.size,0);
      h.finish(); // a duplicate ended event cannot write a second score
      assert.equal(h.reports.length,i+1);
      assert.deepEqual(h.reports.at(-1),[id,max[i],100,i===2?max[0]+max[1]+max[2]:0]);
      if(i<2){
        assert.deepEqual(h.actions,['NEXT SONG','RETRY','BACK']);
        assert.match(h.title,/TRACK CLEAR/);h.key('Enter');
      }
    }
    assert.match(h.title,/RESULTS/);
    assert.match(h.curtain.html,/Week score/);
    h.click('REPLAY');
    assert.equal(h.track.src,songs[ids[0]].src);
    assert.ok(h.audio.slice(0,-1).every(t=>!t.src && t.paused));
    h.key('Escape');assert.equal(h.exits,1);assert.equal(h.frames.size,0);
    assert.equal(h.track.src,undefined);
  });
}

test('lost focus freezes countdown and track without resuming in the background',async()=>{
  const h=harness({offset:80});
  h.start('hot');await h.ready();
  h.tick(420);const time=h.run.time;
  h.focus(false);h.blur();
  assert.match(h.title,/PAUSED/);assert.equal(h.frames.size,0);
  assert.equal(h.pickups[0].paused,true);
  h.focus(true);assert.equal(h.frames.size,0);assert.equal(h.track.plays,0);
  h.click('RESUME');assert.equal(h.run.time,time);
  assert.ok(Math.abs(h.pickups[0].currentTime-.42)<1e-8);
  h.play();h.at(3.075);h.tick();
  h.blur();assert.equal(h.track.paused,true);
  h.key('Enter');assert.equal(h.track.plays,2);
  assert.ok(Math.abs(h.run.time-2.995)<1e-9);
  h.key('Escape');h.key('Escape');
  assert.equal(h.exits,1);assert.deepEqual(h.reports,[]);
});

test('entering a hidden tab during load cannot leak playback',async()=>{
  const h=harness();h.start('hot');h.focus(false);await h.ready();
  assert.match(h.title,/PAUSED/);
  assert.equal(h.track.plays,0);assert.equal(h.frames.size,0);
  assert.equal(h.pickups[0].plays,0);
  h.key('Escape');
});

test('a ten-retry failure run never overlaps audio or keeps old key-down state',async()=>{
  const h=harness();h.start('hot');
  for(let i=0;i<10;i++){
    await h.ready();h.play();
    assert.equal(h.audio.filter(track=>!track.paused).length,1);
    assert.ok(h.pickups.every(track=>track.paused && !track.src));
    assert.deepEqual(h.run.pressed,[false,false,false,false]);
    h.key('KeyK');h.at(30);h.tick();
    assert.match(h.title,/OFF AIR/);assert.ok(h.track.paused);assert.equal(h.frames.size,0);
    if(i%2)h.click('RETRY');else h.key('Enter');
  }
  assert.equal(h.audio.length,11);
  assert.ok(h.audio.slice(0,-1).every(t=>!t.src && t.onended===null && t.onerror===null && !t.onloadeddata));
  assert.deepEqual(h.reports,[]);
  h.key('Escape');assert.equal(h.exits,1);
});

test('retrying the second song keeps the first score, and exiting stops pending loads',async()=>{
  const h=harness();h.start('hot','zero');await h.ready();h.play();h.perfect();
  const carried=h.run.score;
  h.click('NEXT SONG');await h.ready();h.play();
  h.at(25);h.tick();assert.equal(h.run.failed,true);
  h.key('KeyR');assert.equal(h.track.src,songs.zero.src);
  await h.ready();h.play();h.perfect();
  assert.equal(h.reports.length,2);assert.equal(h.reports[1][3],h.run.score+carried);
  h.key('Enter');h.track.onloadeddata();h.key('Escape');await flush();
  assert.equal(h.exits,1);assert.ok(h.track.paused);assert.equal(h.frames.size,0);
});

test('Tutorial retry plays its own recording from the top and honours custom bindings',async()=>{
  const h=harness({keys:['KeyQ','KeyW','KeyE','KeyR']});
  h.start('tutorial');await h.ready();h.play();
  assert.equal(h.track.currentTime,0);
  const intro=h.run.notes.filter(n=>n.side);
  assert.deepEqual(intro.slice(0,4).map(n=>n.lane),[0,1,2,3]);
  h.at(intro[0].t);h.tick();
  h.key('KeyD');h.key('ArrowLeft');assert.equal(h.run.hits,0);
  h.key('KeyQ');h.key('KeyQ',true);h.up('KeyQ');
  assert.equal(h.run.score,350);
  h.at(intro[1].t);h.key('KeyW');h.up('KeyW');
  assert.equal(h.run.hits,2);
  h.at(intro[3].t);h.key('KeyR');h.up('KeyR');
  assert.equal(h.audio.length,1);assert.equal(h.run.hits,3);
  h.finish();assert.deepEqual(h.actions,['REPLAY','BACK']);
  h.key('Enter');await h.ready();h.play();assert.equal(h.track.currentTime,0);
  assert.equal(h.run.score,0);h.key('Escape');
});


test('overlapping sources, pause, focus loss, regrab and early release on a hold',async()=>{
  const h=harness();h.start('tutorial');await h.ready();h.play();
  const hold=h.run.notes.find(n=>n.side && n.end>n.t);
  h.at(hold.t);h.tick();
  h.key('ArrowLeft');h.key('KeyD');h.up('ArrowLeft');
  assert.equal(hold.state,'held');
  assert.equal(h.run.pressed[0],true);
  h.at(hold.t+.2);h.tick();h.blur();h.up('KeyD');
  assert.equal(h.run.drops,0);
  h.key('Enter');h.at(hold.t+.31);h.key('KeyD');
  h.at(hold.end+.07);h.tick();h.up('KeyD');
  assert.equal(hold.state,'hit');assert.equal(h.run.score,450);
  const right=h.run.notes.find(n=>n.side && n.lane===3 && n.end>n.t);
  h.at(right.t);h.tick();h.key('KeyK');h.key('Enter');h.key('Space');
  h.at(right.t+.19);h.tick();assert.equal(h.run.drops,1);
  h.at(right.end);h.tick();assert.equal(h.run.drops,1);
  h.key('Escape');
});

test('touch cancellation releases the correct input and corrected event time scores a queued hit',async()=>{
  const h=harness();h.start('hot');await h.ready();h.play();
  const note=h.run.chart.notes.find(n=>n.side);
  h.at(note.t+.062);h.tick();
  const button=h.pads.children[note.lane];
  button.onpointerdown({pointerId:18,timeStamp:0,preventDefault(){}});
  assert.equal(h.run.score,200);assert.ok(h.run.pressed[note.lane]);
  button.onpointercancel({pointerId:18,timeStamp:0});
  assert.equal(h.run.pressed[note.lane],false);
  const next=h.run.chart.notes.find(n=>n.side && n.t>note.t);
  h.at(next.t+.062);h.tick();h.key(arrows[next.lane],false,62);
  assert.equal(h.run.score,550);assert.equal(h.run.verdict.ms,0);
  h.key('Escape');
});

test('audio errors show a recoverable panel and never double-start a round',async()=>{
  const h=harness();h.start('zero');
  const old=h.track;old.onerror();
  assert.match(h.title,/NO SIGNAL/);assert.equal(old.src,undefined);
  h.key('Enter');await h.ready();h.play();
  assert.equal(h.run.chart.id,'zero');assert.ok(old.paused);
  h.track.onerror();assert.equal(h.frames.size,0);assert.ok(h.track.paused);
  h.click('BACK');assert.equal(h.exits,1);
});
