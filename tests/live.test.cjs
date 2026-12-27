'use strict';
// Use the real mixer and track controller, with no audio device or files.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Charts=require('../ui/charts');
const Battle=require('../ui/battle');
const Mixer=require('../ui/mixer');
const source=readFileSync(join(__dirname,'../ui/live.js'),'utf8');

function rig(id='overtime'){
  const chart=Charts.build(id),scripts=[],sounds=[],sources=[];
  const node=()=>({connect(){},disconnect(){this.disconnected=true;}});
  let ctx;
  class Context{
    constructor(){
      ctx=this;
      this.state='running';this.sampleRate=48000;this.currentTime=10;
    }
    createGain(){
      return {...node(),gain:{
        value:1,events:[],
        setValueAtTime(v,t){this.events.push(['set',v,t]);},
        linearRampToValueAtTime(v,t){this.events.push(['ramp',v,t]);},
        cancelScheduledValues(t){this.events=this.events.filter(e=>e[2]<t);},
        setTargetAtTime(v,t){this.events.push(['target',v,t]);}
      }};
    }
    createChannelMerger(){return node();}
    createBufferSource(){
      const n={...node(),start(...args){this.args=args;},stop(...args){this.stopArgs=args;}};
      sources.push(n);return n;
    }
    async decodeAudioData(buffer){return {id:new Uint8Array(buffer)[0],length:chart.samples};}
  }
  class Fx{
    plays=0;
    constructor(path){this.path=path;sounds.push(this);}
    async play(){this.plays++;this.paused=false;}
    pause(){this.paused=true;}
    removeAttribute(){}
    load(){}
  }
  const document={createElement(){return {remove(){this.removed=true;}};},head:{append(s){scripts.push(s);}}};
  const {LiveTrack,Soundcheck}=vm.runInNewContext(source+'\n;({LiveTrack,Soundcheck})',
    {Mixer,document,AudioContext:Context,Audio:Fx});
  function deliver(name=id){
    const script=scripts.at(-1);
    document.currentScript=script;
    Soundcheck.receive(name,['AA==','AQ==','Ag==']);
    document.currentScript=null;
    script.onload();
  }
  async function start(volume=.7){
    const track=new LiveTrack(),ready=track.prepare(chart,volume);
    deliver();await ready;await track.play();
    return track;
  }
  return {chart,LiveTrack,sources,scripts,sounds,deliver,start,get ctx(){return ctx;}};
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

function uninterrupted(h,track){
  assert.deepEqual(h.sources.map(s=>s.buffer.id),[0,1,2]);
  for(const src of h.sources){
    assert.deepEqual(src.args,[track.desk.time,0]);
    assert.equal(src.stopArgs,undefined);
  }
  for(const node of track.desk.channels){
    assert.equal(node.gain.value,1);
    assert.deepEqual(node.gain.events,[]);
  }
}

test('perfect play leaves all three recordings untouched even when keys arrive off the exact sample',async()=>{
  for(const song of Charts.list)for(let level=0;level<3;level++){
    const h=rig(song.id),track=await h.start();
    const run=new Battle.Session(Charts.build(song.id,level));
    run.onMiss=(n,why)=>track.miss(n,why);
    const events=run.notes.filter(n=>n.side).flatMap((n,i)=>{
      const t=n.t+[-.034,.021,.039,-.017][i%4];
      return [{t,lane:n.lane,type:'press'},{t:n.hold?n.end+.005:t+.036,lane:n.lane,type:'release'}];
    }).sort((a,b)=>a.t-b.t);
    for(const e of events){
      h.ctx.currentTime=track.desk.time+e.t+.032;
      run[e.type](e.lane,e.t);
    }
    run.advance(run.chart.duration);
    assert.equal(run.accuracy,100,song.name);
    assert.equal(run.hits,song.hits);
    assert.equal(h.sounds[0].plays,0);
    uninterrupted(h,track);
    track.dispose();
  }
});

test('an expired sixteenth scratches once without muting the next syllable already being sung',async()=>{
  const h=rig(),track=await h.start(),voice=h.sounds[0],all=h.chart.notes.filter(n=>n.side);
  const i=all.findIndex((n,j)=>n.voicedUntil-n.t<.115 && all[j+1]?.t<n.t+.14);
  assert.ok(i>0);
  const [short,next]=all.slice(i,i+2);
  const run=new Battle.Session({...h.chart,notes:[short,next]});
  run.onMiss=(n,why)=>track.miss(n,why);
  assert.equal(voice.path,'music/effects/Needle.wav');
  h.ctx.currentTime=track.desk.time+next.t;
  assert.ok(run.press(next.lane,next.t));
  const expired=short.t+run.window+.001;
  h.ctx.currentTime=track.desk.time+expired;
  run.advance(expired);run.advance(expired+.001);
  assert.equal(run.misses,1);
  assert.equal(voice.plays,1);
  assert.equal(Battle.pose(run,1,run.time)[0],'zip-flub');
  uninterrupted(h,track);
  track.dispose();
});

test('a confirmed miss fades only Zip and restores full gain by the recorded note boundary',async()=>{
  const h=rig('lace'),track=await h.start();
  const note=h.chart.notes.find(n=>n.side && n.voicedUntil-n.t>.45);
  const run=new Battle.Session({...h.chart,notes:[note]});
  run.onMiss=(n,why)=>track.miss(n,why);
  const deadline=note.t+run.window;
  h.ctx.currentTime=track.desk.time+deadline;
  run.advance(deadline);
  uninterrupted(h,track);
  h.ctx.currentTime+=.012;
  run.advance(deadline+.012);
  const [band,rival,zip]=track.desk.channels;
  assert.equal(h.sounds[0].plays,1);
  assert.deepEqual(band.gain.events,[]);
  assert.deepEqual(rival.gain.events,[]);
  const now=h.ctx.currentTime,end=track.desk.time+note.stop/Mixer.rate;
  const events=zip.gain.events;
  assert.deepEqual(events.map(e=>e.slice(0,2)),[['ramp',1],['ramp',0],['ramp',0],['ramp',1]]);
  for(const [i,when] of [now,now+.004,end-.004,end].entries())close(events[i][2],when);
  assert.equal(h.sources.length,3);
  assert.ok(h.sources.every(s=>!s.stopArgs));
  track.dispose();
});

test('late but valid inputs and stray taps never retrigger or duck the recording',async()=>{
  const h=rig('sign'),track=await h.start();
  const note=h.chart.notes.find(n=>n.side && n.voicedUntil-n.t<.1);
  const run=new Battle.Session({...h.chart,notes:[note]});
  run.onMiss=(n,why)=>track.miss(n,why);
  run.press((note.lane+1)%4,note.t);
  assert.equal(run.strays,1);
  h.ctx.currentTime=track.desk.time+note.t+.112;
  assert.ok(run.press(note.lane,note.t+.112));
  assert.equal(h.sounds[0].plays,0);
  uninterrupted(h,track);
  track.dispose();
});

test('pausing a dropped hold retimes the mute and resumes all three parts at one offset',async()=>{
  const h=rig('lace'),track=await h.start();
  const n=h.chart.notes.find(x=>x.side && x.end-x.t>.58);
  const run=new Battle.Session({...h.chart,notes:[n]});
  run.onMiss=(note,why)=>track.miss(note,why);
  run.press(n.lane,n.t);
  h.ctx.currentTime=track.desk.time+n.t+.15;
  run.release(n.lane,n.t+.15);
  assert.equal(run.drops,1);
  assert.equal(h.sounds[0].plays,0);
  const gain=track.desk.channels[2].gain;
  close(gain.events.at(-1)[2],track.desk.time+n.voicedUntil);
  h.ctx.currentTime+=.05;
  track.pause();
  assert.ok(h.sources.every(s=>s.disconnected));
  assert.equal(h.sounds[0].paused,true);
  assert.deepEqual(gain.events,[['set',1,h.ctx.currentTime]]);
  h.ctx.currentTime+=12;await track.play();
  for(const src of h.sources.slice(3)){
    close(src.args[0],track.desk.time);
    close(src.args[1],n.t+.2);
  }
  assert.deepEqual(h.sources.slice(-3).map(s=>s.buffer.id),[0,1,2]);
  const first=gain.events[1];
  assert.deepEqual(first,['set',0,track.desk.time]);
  close(gain.events.at(-1)[2],track.desk.time+n.voicedUntil-n.t-.2);
  h.ctx.currentTime+=1.5;
  track.pause();h.ctx.currentTime+=2;await track.play();
  assert.equal(gain.events.length,1);
  assert.equal(gain.events[0][1],1);
  track.dispose();
});

test('an immediate pause at the miss boundary cannot replay part of a missed vowel',async()=>{
  const h=rig('velvet'),track=await h.start();
  const n=h.chart.notes.find(x=>x.side && x.hold && x.end-x.t>.5);
  h.ctx.currentTime=track.desk.time+n.t+.19;
  track.miss(n,'late');
  track.pause();
  const offset=track.desk.offset;
  h.ctx.currentTime+=2;
  await track.play();
  const events=track.desk.channels[2].gain.events;
  assert.deepEqual(events[1],['set',0,track.desk.time]);
  close(events.at(-1)[2],track.desk.time+n.voicedUntil-offset);
  assert.equal(h.sounds[0].plays,1);
  track.dispose();
});

test('a note expiring as the audio device wakes up scratches once and stays cut on resume',async()=>{
  const h=rig('velvet'),track=await h.start();
  const n=h.chart.notes.find(x=>x.side && x.hold && x.end-x.t>.5);
  const run=new Battle.Session({...h.chart,notes:[n]});
  run.onMiss=(note,why)=>track.miss(note,why);
  const expiry=n.t+run.window;
  run.advance(expiry-.005);
  h.ctx.currentTime=track.desk.time+expiry+.005;
  track.pause();
  h.ctx.state='suspended';
  let wake;
  h.ctx.resume=()=>new Promise(resolve=>{wake=()=>{h.ctx.state='running';resolve();};});
  const ready=track.play();
  run.advance(track.currentTime);
  assert.equal(run.misses,1);
  const gain=track.desk.channels[2].gain;
  assert.deepEqual(gain.events,[]);
  h.ctx.currentTime+=.12;
  wake();await ready;
  assert.deepEqual(gain.events[0],['set',0,track.desk.time]);
  close(gain.events.at(-1)[2],track.desk.time+n.voicedUntil-expiry-.005);
  assert.equal(h.sounds[0].plays,1);
  track.dispose();
});

test('a miss with a single sample left scratches without squeezing ramps into one frame',async()=>{
  const h=rig('red'),track=await h.start();
  const n=h.chart.notes.find(x=>x.side && x.voicedUntil-x.t>.15);
  h.ctx.currentTime=track.desk.time+(n.stop-1)/Mixer.rate;
  track.miss(n,'late');
  assert.equal(h.sounds[0].plays,1);
  uninterrupted(h,track);
  track.dispose();
});

test('output latency and calibration cannot push the mute outside the failed note',async()=>{
  const h=rig('sign'),track=await h.start();
  const n=h.chart.notes.find(x=>x.side && x.voicedUntil-x.t<.1);
  const origin=track.desk.time;
  const gain=track.desk.channels[2].gain;
  h.ctx.currentTime=origin+n.t-.04;
  track.miss(n,'late');
  close(gain.events[0][2],origin+n.t);
  close(gain.events.at(-1)[2],origin+n.voicedUntil);
  const next=h.chart.notes.find(x=>x.side && x.t>n.voicedUntil);
  h.ctx.getOutputTimestamp=()=>({contextTime:origin+next.t+.01,performanceTime:performance.now()+1});
  h.ctx.currentTime=origin+next.voicedUntil+.004;
  track.miss(next,'late');
  assert.equal(gain.events.length,4);
  assert.equal(h.sounds[0].plays,2);
  track.dispose();
});

test('restarting during loading shares one decode, and a stale completion cannot end a new run',async()=>{
  const h=rig('tutorial'),first=new h.LiveTrack(),second=new h.LiveTrack();
  const a=first.prepare(h.chart,.7);first.dispose();
  const b=second.prepare(h.chart,0);
  assert.equal(h.scripts.length,1);assert.equal(h.sounds.length,1);
  h.deliver();await Promise.all([a,b]);
  assert.ok(h.scripts[0].removed);
  assert.ok(!first.desk.ready);
  let done=0;second.onended=()=>done++;
  await second.play();second.pause();await second.play();h.sources[0].onended();
  assert.equal(done,0);
  h.sources[3].onended();assert.equal(done,1);
  second.miss(h.chart.notes.find(n=>n.side),'late');assert.equal(h.sounds[0].plays,0);
  second.dispose();h.sources[3].onended();assert.equal(done,1);
});

test('a broken recording can be retried, and a missed head on zero HP can finish its scratch',async()=>{
  const h=rig(),bad=new h.LiveTrack();
  const ready=bad.prepare(h.chart,1);
  h.deliver('wrong');
  await assert.rejects(ready,/Wrong recording/);bad.dispose();
  const t=await h.start();
  assert.equal(h.scripts.length,2);
  t.miss(h.chart.notes.find(n=>n.side),'late');t.pause(true);
  assert.equal(h.sounds.at(-1).paused,false);
  t.dispose();assert.equal(h.sounds.at(-1).paused,true);
});
