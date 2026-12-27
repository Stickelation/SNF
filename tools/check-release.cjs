// Read an extracted package in isolation. No browser, network or audio device.
'use strict';
const {resolve,dirname,join,sep}=require('node:path');
const {readFileSync,readdirSync,existsSync,realpathSync}=require('node:fs');
const assert=require('node:assert/strict');
const root=realpathSync(process.argv[2]||join(__dirname,'..'));
const read=file=>readFileSync(join(root,file),'utf8');
const Charts=require(join(root,'ui/charts.js'));
const Stage=require(join(root,'ui/stage.js'));
const Replay=require(join(root,'ui/replay.js'));
const checked=new Set();
function asset(ref){
  const full=resolve(root,ref);
  if(checked.has(full))return;
  assert.ok(full.startsWith(root+sep),ref);
  assert.ok(existsSync(full),ref);
  checked.add(full);
}
function links(file){
  asset(file);
  const text=read(file);
  for(const match of text.matchAll(/(?:src=|href=|url\()["']?([^#"'\s)]+)/g)){
    const ref=match[1];
    assert.ok(!ref.includes('://'),ref+' should be local');
    asset(join(dirname(file),ref));
  }
}
for(const entry of readdirSync(root).filter(s=>s.endsWith('.html')))links(entry);
for(const file of ['ui/game.css','ui/soundcheck.css','preview/style.css','art/portraits/reel.css'])links(file);
for(const sheet of require(join(root,'art/portraits/reel.js')).sheets){
  asset('art/portraits/'+sheet.file+'.png');asset('art/portraits/loops/'+sheet.file+'.gif');
}
for(const name of ['menu/On-the-Dial.wav','menu/On-the-Dial.mp3','demos/01-Hot-Mic.mp3','demos/02-Channel-Zero.mp3'])asset('music/'+name);
for(const file of Object.values(Stage.files))asset(file);
for(const name of ['pencil','stickers','lineup','guest-lineup','broadcast','decks','faces'])asset('art/menu/'+name+'.png');
assert.equal(Charts.list.length,10);
for(const song of Charts.list){
  asset(song.src);asset(song.countIn);asset(song.src.replace('.wav','.mp3'));
  if(song.week){
    const part=song.src.replace('.wav','.parts.js');
    asset(part);
    const script=read(part);
    assert.ok(script.startsWith('Soundcheck.receive("'+song.id+'",["ZkxhQ'));
  }
  for(let level=0;level<3;level++){
    const chart=Charts.build(song.id,level);
    const sample=Replay.performance(chart);
    const result=sample(song.duration);
    assert.equal(result.hits,song.hits);
    assert.equal(result.misses+result.drops+result.strays,0);
    assert.equal(result.accuracy,100);
  }
}
console.log(checked.size+' local paths, 30 full runs, all callers and players accounted for');
