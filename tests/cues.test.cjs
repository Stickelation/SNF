'use strict';
// Run the real cue scheduler with a simulated device, without loading audible files.
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const code=readFileSync(join(__dirname,'../ui/cues.js'),'utf8');
const flush=()=>new Promise(done=>setImmediate(done));

function rig(){
  const sources=[],scripts=[],decodes=[];
  const device={
    state:'suspended',currentTime:4,
    async resume(){this.state='running';},
    async decodeAudioData(name){decodes.push(name);return {name};},
    createGain(){return {gain:{value:1,setTargetAtTime(...args){this.fade=args;}},connect(){}};},
    createBufferSource(){
      const source={
        connect(bus){this.bus=bus;},disconnect(){this.disconnected=true;},
        start(t){this.at=t;},stop(t){this.stopTime=t;}
      };
      sources.push(source);
      return source;
    }
  };
  const document={head:{append(s){scripts.push(s);}},createElement(){return {remove(){this.removed=true;}};}};
  const cues=vm.runInNewContext(code+'\nCues;',{
    LiveTrack:{output:()=>device},Mixer:{bytes:text=>text},document
  });
  cues.receive({Select:'button',Snap:'brake',Clear:'win'});
  function deliver(){
    cues.receive({'Off-Air':'sad'});
    scripts.at(-1).onload();
  }
  return {device,cues,sources,scripts,decodes,deliver};
}

test('a selection plays once at menu volume, without fetching any songs',async()=>{
  const h=rig();
  h.cues.unlock();h.cues.unlock();h.cues.select(.6);await flush();
  assert.equal(h.device.state,'running');
  assert.deepEqual(h.decodes,['button']);
  assert.equal(h.scripts.length,0);
  assert.equal(h.sources.length,1);
  const first=h.sources[0];
  assert.equal(first.at,4);assert.equal(first.loop,false);assert.equal(first.bus.gain.value,.6);
  h.cues.select(.4);await flush();
  assert.deepEqual(first.bus.gain.fade,[0,4,.004]);
  assert.equal(first.stopTime,4.02);
  assert.equal(h.sources.at(-1).bus.gain.value,.4);
  assert.equal(h.decodes.length,1);
});

test('a game over plays one snap then loops only the music, and a retry retires both',async()=>{
  const h=rig();
  h.cues.prepare(.7);h.cues.prepare(.7);
  assert.equal(h.scripts.length,1);
  assert.equal(h.scripts[0].src,'music/effects/Off-Air.js');
  h.deliver();await flush();
  assert.ok(h.scripts[0].removed);
  assert.equal(h.sources.length,0);
  h.cues.result(false,.7);await flush();
  assert.deepEqual(h.sources.map(s=>[s.buffer.name,s.at,s.loop,s.bus.gain.value]),[
    ['brake',4,false,.7],['sad',4.65,true,.7]
  ]);
  h.device.currentTime=4.2;
  h.cues.stop();h.cues.stop();
  assert.ok(h.sources.every(s=>s.stopTime<4.23));
  h.cues.result(true,.5);await flush();
  assert.deepEqual(h.sources.slice(2).map(s=>[s.buffer.name,s.at,s.loop]),[['win',4.2,false]]);
  h.sources[2].onended();h.cues.stop();
  assert.equal(h.sources[2].disconnected,true);
  assert.equal(h.sources[2].stopTime,undefined);
});

test('leaving or changing tracks prevents a slow loop from playing over the next screen',async()=>{
  for(const exit of ['back','win','retry']){
    const h=rig();
    h.cues.prepare(.6);h.cues.result(false,.6);await flush();
    h.device.currentTime=8;
    h.cues.stop();
    if(exit==='win')h.cues.result(true,.6);
    if(exit==='retry')h.cues.prepare(.6);
    h.deliver();await flush();
    assert.deepEqual(h.sources.map(s=>s.buffer.name),exit==='win'?['brake','win']:['brake']);
  }
});

test('an optional missing track never silences the snap and can be retried',async()=>{
  const h=rig();
  h.cues.prepare(.6);h.scripts[0].onerror();await flush();
  h.cues.result(false,.6);await flush();
  assert.deepEqual(h.sources.map(s=>s.buffer.name),['brake']);
  h.cues.stop();h.cues.prepare(.6);
  assert.equal(h.scripts.length,2);
  h.deliver();await flush();h.cues.result(false,.6);await flush();
  assert.deepEqual(h.sources.map(s=>s.buffer.name),['brake','brake','sad']);
});

test('zero volume never opens a device, fetches the loop or starts a sound',async()=>{
  const h=rig();
  h.cues.select(0);h.cues.prepare(0);h.cues.result(false,0);h.cues.result(true,0);
  await flush();
  assert.equal(h.device.state,'suspended');
  assert.deepEqual([h.scripts.length,h.decodes.length,h.sources.length],[0,0,0]);
});

test('a stale button decode cannot sound over another page',async()=>{
  const h=rig();
  let done;
  h.device.decodeAudioData=()=>new Promise(resolve=>{done=resolve;});
  h.cues.unlock();h.cues.select(.7);h.device.currentTime+=.32;
  done({name:'button'});await flush();
  assert.equal(h.sources.length,0);
});
