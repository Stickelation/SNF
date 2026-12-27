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
      return {...node(),gain:{setValueAtTime(){},linearRampToValueAtTime(){},
        cancelScheduledValues(){},setTargetAtTime(v,t){this.fadeAt=t;}}};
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

test('a missed sixteenth has no vocal, scratches once, and the next hit plays only its own samples',async()=>{
  const h=rig(),track=await h.start(),voice=h.sounds[0],all=h.chart.notes.filter(n=>n.side);
  const i=all.findIndex(n=>n.voicedUntil-n.t<.115);
  assert.ok(i>0);
  const notes=all.slice(i-1,i+2),run=new Battle.Session({...h.chart,notes});
  run.onMiss=(n,why)=>track.miss(n,why);
  assert.equal(voice.path,'music/effects/Needle.wav');
  assert.deepEqual(h.sources.map(s=>s.buffer.id),[0,1]);
  const play=n=>{
    h.ctx.currentTime=track.desk.time+n.t;
    track.hit(run.press(n.lane,n.t));run.release(n.lane,n.end);
  };
  play(notes[0]);
  run.advance(notes[1].t+run.window+.001);
  assert.equal(run.misses,1);
  assert.equal(voice.plays,1);
  assert.equal(h.sources.length,3);
  assert.equal(Battle.pose(run,1,run.time)[0],'zip-flub');
  play(notes[2]);run.advance(notes[2].end+2);
  assert.equal(voice.plays,1);
  assert.deepEqual(h.sources.map(s=>s.buffer.id),[0,1,2,2]);
  for(const [j,n] of [notes[0],notes[2]].entries()){
    const [when,off,dur]=h.sources[j+2].args;
    close(when,track.desk.time+n.t);
    close(off*48000,n.frame);close((off+dur)*48000,n.stop);
  }
  track.dispose();
});

test('a valid late hit after a short sample ends plays the exact syllable, an early tap waits',async()=>{
  const h=rig('sign'),track=await h.start();
  const n=h.chart.notes.find(n=>n.side&&n.voicedUntil-n.t<.1);
  h.ctx.currentTime=track.desk.time+n.t+.112;
  track.hit(n);track.hit(n);
  assert.equal(h.sources.length,3);
  const [t,off,length]=h.sources[2].args;
  close(t,h.ctx.currentTime);close(off,n.t);close(off+length,n.voicedUntil);
  const next=h.chart.notes.find(x=>x.side&&x.t>n.t+.5);
  h.ctx.currentTime=track.desk.time+next.t-.09;
  track.hit(next);
  close(h.sources.at(-1).args[0],track.desk.time+next.t);
  track.miss({lane:1},'stray');
  assert.equal(h.sounds[0].plays,0);
  track.dispose();
});

test('pause and resume keep the sung fraction of a hold and cancel an early release',async()=>{
  const h=rig('lace'),track=await h.start();
  const n=h.chart.notes.find(x=>x.side&&x.hold>=5);
  h.ctx.currentTime=track.desk.time+n.t;
  track.hit(n);
  h.ctx.currentTime+=.2;track.pause();
  assert.ok(h.sources.every(s=>s.disconnected));assert.equal(h.sounds[0].paused,true);
  h.ctx.currentTime+=12;await track.play();
  const resumed=h.sources.at(-1);
  close(resumed.args[0],track.desk.time);
  close(resumed.args[1],n.t+.2);close(resumed.args[1]+resumed.args[2],n.voicedUntil);
  h.sources[2].onended();
  h.ctx.currentTime+=.1;track.miss(n,'drop');
  close(resumed.stopArgs[0],h.ctx.currentTime+.01);
  assert.equal(h.sounds[0].plays,0);track.pause();
  assert.ok(resumed.disconnected);
  await track.play();
  assert.deepEqual(h.sources.slice(-2).map(s=>s.buffer.id),[0,1]);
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
  h.sources[2].onended();assert.equal(done,1);
  second.miss({},'late');assert.equal(h.sounds[0].plays,0);
  second.dispose();h.sources[2].onended();assert.equal(done,1);
});

test('a broken recording can be retried, and a missed head on zero HP can finish its scratch',async()=>{
  const h=rig(),bad=new h.LiveTrack();
  const ready=bad.prepare(h.chart,1);
  h.deliver('wrong');
  await assert.rejects(ready,/Wrong recording/);bad.dispose();
  const t=await h.start();
  assert.equal(h.scripts.length,2);
  t.miss({},'late');t.pause(true);
  assert.equal(h.sounds.at(-1).paused,false);
  t.dispose();assert.equal(h.sounds.at(-1).paused,true);
});
