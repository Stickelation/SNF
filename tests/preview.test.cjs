'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Charts=require('../ui/charts');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file));

function wave(pcm){
  assert.equal(pcm.toString('ascii',0,4),'RIFF');
  assert.equal(pcm.toString('ascii',8,12),'WAVE');
  const fmt=pcm.indexOf('fmt '),start=pcm.indexOf('data');
  assert.equal(pcm.readUInt16LE(fmt+8),1);
  const size=pcm.readUInt32LE(start+4);
  return {seconds:size/pcm.readUInt32LE(fmt+16),data:pcm.subarray(start+8,start+8+size)};
}

test('the silent preview covers every game recording and never returns an audible sample',async()=>{
  const {tracks}=await import('../tools/silent-tracks.mjs');
  for (const song of Charts.list) {
    assert.ok(tracks.has(song.src),song.src);
    assert.ok(tracks.has(song.src.replace('.wav','.mp3')));
    assert.ok(tracks.has(song.countIn),song.countIn);
  }
  for (const [src,buffer] of tracks){
    const silent=wave(buffer);
    assert.ok(silent.data.length>0);
    assert.equal(silent.data.some(sample=>sample!==0),false,src);
    if(src.startsWith('music/demos/')){
      assert.equal(silent.seconds,src.includes('Hot-Mic')?32:40);
      assert.ok(read(src).length>100000);
      continue;
    }
    const recording=wave(read(src.replace(/\.mp3$/,'.wav')));
    assert.ok(Math.abs(silent.seconds-recording.seconds)<1/8000,src);
    assert.ok(recording.data.some(sample=>sample!==0),'regular files must stay audible');
  }
});

test('each count-in is exactly four beats and has a pickup on each beat',()=>{
  for(const song of Charts.list){
    const {seconds,data}=wave(read(song.countIn));
    assert.ok(Math.abs(seconds-240/song.bpm)<1/48000);
    for(let beat=0;beat<4;beat++){
      const attack=data.subarray(beat*data.length/4,beat*data.length/4+3840);
      assert.ok(attack.some(v=>v!==0),song.id+' beat '+beat);
    }
    assert.ok(data.subarray(-256).every(v=>v===0));
  }
});

test('listening desk includes only silent WAVs in preview mode',async()=>{
  const {silentParts,tracks}=await import('../tools/silent-tracks.mjs');
  assert.equal(silentParts.size,9);
  for(const song of Charts.list.filter(s=>s.week)){
    const name=song.src.replace('.wav','.parts.js');
    const load=silentParts.get(name);
    assert.ok(load);
    const script=load().toString('utf8'),prefix='Soundcheck.receive("'+song.id+'",';
    assert.ok(script.startsWith(prefix)&&script.endsWith(');\n'));
    const channels=JSON.parse(script.slice(prefix.length,-3));
    assert.equal(channels.length,3);
    for(const data of channels)assert.ok(Buffer.from(data,'base64').equals(tracks.get(song.src)));
  }
});
