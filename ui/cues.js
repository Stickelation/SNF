'use strict';
// Menu and result records share the song's unlocked Web Audio device.
// Script packs work on both a website and a double-clicked local copy.
const Cues=(()=>{
  const takes=new Map();
  let device,loading,active;

  function receive(records){
    for(const [key,encoded] of Object.entries(records))takes.set(key,{encoded});
  }
  function decode(key){
    const take=takes.get(key);
    if(!take||!device)return;
    // Optional effects never prevent a song from starting.
    take.ready??=device.decodeAudioData(Mixer.bytes(take.encoded)).catch(()=>null);
    return take.ready;
  }
  function unlock(){
    try{
      device??=LiveTrack.output();
      if(device.state!=='running')device.resume().catch(()=>{});
      decode('Select');
    }catch{ /* The game handles unavailable audio when a round starts. */ }
  }
  function prepare(volume){
    if(!volume)return;
    unlock();
    if(!device)return;
    decode('Snap');decode('Clear');
    if(loading)return;
    // Fetch the long record once, well before a possible loss. A broken
    // download can be retried next round without delaying the count-in.
    loading=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='music/effects/Off-Air.js';
      script.onload=script.onerror=()=>{
        script.remove();
        resolve(decode('Off-Air')||null);
      };
      document.head.append(script);
    });
    loading.then(buffer=>{if(!buffer)loading=null;});
  }
  function stop(){
    if(!active)return;
    const {bus,sources}=active;
    active=null;
    const now=device.currentTime;
    bus.gain.setTargetAtTime(0,now,.004);
    for(const source of sources)source.stop(now+.02);
  }
  function play(key,volume){
    stop();
    if(!volume||!device)return;
    const bus=device.createGain();
    bus.gain.value=volume;
    bus.connect(device.destination);
    const group=active={bus,sources:new Set()};
    const begin=device.currentTime;
    function start(buffer,when,loop=false){
      if(!buffer||active!==group)return;
      const node=device.createBufferSource();
      node.buffer=buffer;node.loop=loop;node.connect(bus);
      group.sources.add(node);
      node.onended=()=>{group.sources.delete(node);node.disconnect();};
      node.start(Math.max(when,device.currentTime));
    }
    decode(key)?.then(buffer=>{
      // Never let a late decode put a button hit on the following screen.
      if(key!=='Select'||device.currentTime-begin<.18)start(buffer,begin);
    });
    // Zip hits the floor 650 ms into Off Air. Only the eight bars loop.
    if(key==='Snap')loading?.then(buffer=>start(buffer,begin+.65,true));
  }
  return {
    receive,unlock,prepare,stop,
    select:volume=>play('Select',volume),
    result:(won,volume)=>play(won?'Clear':'Snap',volume)
  };
})();
