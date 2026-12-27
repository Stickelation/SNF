'use strict';
// These tests never construct a real AudioContext or use an output device.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {existsSync,readFileSync}=require('node:fs');
const {join}=require('node:path');
const Mixer=require('../ui/mixer');
const Charts=require('../ui/charts');
const Replay=require('../ui/replay');

class Context{
  sampleRate=48000;
  currentTime=1;
  destination={};
  starts=[];
  createGain(){return {connect(){},gain:{setTargetAtTime(value){this.value=value;}}};}
  createChannelMerger(){return {connect(){}};}
  createBufferSource(){
    const src={started:false,stop(){this.stopped=true;},disconnect(){},connect(){},
      start:(when,offset)=>{src.started=true;this.starts.push([when,offset]);}};
    return src;
  }
  async decodeAudioData(){return {length:48000};}
}
test('one start time survives seeking, mute, solo, pause, resume and track changes',async()=>{
  const ctx=new Context(),desk=new Mixer.Desk(ctx);
  assert.equal(desk.master.gain.value,.7);
  assert.equal(await desk.decode(['AQ==','Ag==','Aw=='],48000),true);
  desk.play();desk.play();
  assert.deepEqual(ctx.starts,Array(3).fill([1.025,0]));
  const first=desk.nodes;
  ctx.currentTime=1.325;
  assert.ok(Math.abs(desk.position-.3)<1e-8);
  desk.preset('voices');assert.deepEqual(desk.levels,[0,1,1]);
  desk.preset('a');assert.deepEqual(desk.channels.map(v=>v.gain.value),[0,1,0]);
  desk.preset('b');assert.deepEqual(desk.channels.map(v=>v.gain.value),[0,0,1]);
  desk.volume(.33);assert.equal(desk.master.gain.value,.33);
  desk.seek(.7);assert.ok(first.every(n=>n.stopped));
  assert.equal(ctx.starts.length,6);
  assert.ok(ctx.starts.slice(-3).every(([t,s])=>Math.abs(t-1.35)<1e-8&&s===.7));
  ctx.currentTime=1.51;desk.pause();ctx.currentTime=3;
  assert.ok(Math.abs(desk.position-.86)<1e-8);
  assert.equal(desk.playing,false);
  desk.play();assert.equal(ctx.starts.length,9);
  ctx.currentTime=4;assert.equal(desk.position,1);
  desk.pause();desk.play();assert.equal(desk.offset,0);
  desk.clear();
  assert.equal(desk.ready,false);
  const pending=desk.decode(['AQ==','Ag==','Aw=='],48000);
  desk.clear();assert.equal(await pending,false);
  await assert.rejects(desk.decode(['AQ==','Ag==','Aw=='],96000),/length/);
});

for(const song of Charts.list.filter(s=>s.week)){
  test('lossless '+song.name+' channels have the right label, layout, depth, clock and length',()=>{
    const src=readFileSync(join(__dirname,'..',song.src.replace('.wav','.parts.js')),'ascii');
    const begin='Soundcheck.receive("'+song.id+'",';
    assert.ok(src.startsWith(begin)&&src.endsWith(');\n'));
    const parts=JSON.parse(src.slice(begin.length,-3));
    assert.equal(parts.length,3);
    for(const [i,b64] of parts.entries()){
      const buf=Buffer.from(b64,'base64');
      assert.equal(buf.toString('ascii',0,4),'fLaC');
      const format=buf.readBigUInt64BE(18);
      assert.equal(Number(format>>44n),48000);
      assert.equal(Number((format>>41n)&7n)+1,i===0?2:1);
      assert.equal(Number((format>>36n)&31n)+1,16);
      assert.equal(Number(format&0xfffffffffn),song.samples);
    }
  });
  test(song.name+' can scrub across a vowel and back without scoring twice',()=>{
    const chart=Charts.build(song.id),seek=Replay.performance(chart);
    const held=chart.notes.find(n=>n.side&&n.end>n.t);
    assert.equal(seek(0).score,0);
    assert.equal(seek(song.duration).best,song.hits);
    assert.equal(seek((held.end+held.t)*.5).held[held.lane].frame,held.frame);
    assert.equal(seek(held.t-.01).held[held.lane],null);
    const r=seek(song.duration);
    assert.equal(r.misses,0);assert.equal(r.strays,0);assert.equal(r.hits,song.hits);
    assert.equal(r.accuracy,100);
  });
}

test('the A/B export preserves every signed 16-bit sample in L and R, including silence',()=>{
  const desk=new Mixer.Desk(new Context());
  for(const {id,samples,src} of Charts.list.filter(s=>s.week)){
    // The public build has the stereo master. The studio also has isolated takes.
    const folder=join(__dirname,'..','source','mixes',id);
    const master=existsSync(folder)?null:readFileSync(join(__dirname,'..',src));
    const takes=['A','B'].map((key,side)=>{
      let pcm;
      if(master){
        pcm=new Int16Array(samples);
        const start=master.indexOf('data')+8;
        for(let i=0;i<samples;i++)pcm[i]=master.readInt16LE(start+4*i+2*side);
      }else{
        const wav=readFileSync(join(folder,key+'.wav'));
        pcm=new Int16Array(wav.buffer,wav.byteOffset+44,samples);
      }
      const data=new Float32Array(samples);
      for(let i=0;i<samples;i++)data[i]=pcm[i]/32768;
      return {pcm,getChannelData:()=>data};
    });
    desk.buffers=[null,...takes];
    const out=Buffer.from(desk.export('split'));
    assert.equal(out.readUInt32LE(24),48000);
    assert.equal(out.readUInt16LE(22),2);
    assert.equal(out.length,44+4*samples);
    const stereo=new Int16Array(out.buffer,out.byteOffset+44,samples*2);
    for(let i=0;i<samples;i++){
      if(stereo[2*i]!==takes[0].pcm[i]||stereo[2*i+1]!==takes[1].pcm[i])assert.fail(id+' at '+i);
    }
    if(id==='hot')for(const [i,key] of ['a','b'].entries()){
      const raw=Buffer.from(takes[i].pcm.buffer,takes[i].pcm.byteOffset,samples*2);
      const encoded=Buffer.from(desk.export(key));
      assert.equal(encoded.readUInt16LE(22),1);
      assert.ok(encoded.subarray(44).equals(raw));
    }
  }
});

for(const song of Charts.list){
  test(song.name+' steps across each vocal onset once and solo follows one side',()=>{
    const chart=Charts.build(song.id);
    const cue=Replay.syllables(chart);
    assert.deepEqual(cue.singing(0),[null,null]);
    assert.deepEqual(cue.singing(song.duration),[null,null]);
    for(const n of chart.notes){
      assert.equal(cue.singing(n.t)[n.side],n);
      assert.notEqual(cue.singing((n.frame-1)/Charts.rate)[n.side],n);
      assert.equal(cue.singing((n.stop-1)/Charts.rate)[n.side],n);
      assert.notEqual(cue.singing(n.voicedUntil)[n.side],n);
    }
    for(const side of [-1,0,1]){
      const times=[...new Set(chart.notes.filter(n=>side<0||side===n.side).map(n=>n.t))].sort((a,b)=>a-b);
      let pos=0;
      for(const expected of times){
        pos=cue.step(pos,1,side);
        assert.equal(pos,expected);
      }
      pos=cue.step(pos,1,side);
      assert.equal(pos,song.duration);
      for(const expected of times.reverse()){
        pos=cue.step(pos,-1,side);
        assert.equal(pos,expected);
      }
      assert.equal(cue.step(pos,-1,side),0);
    }
  });
}
