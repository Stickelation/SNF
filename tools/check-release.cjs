// Read an extracted package in isolation. No browser, network or audio device.
'use strict';
const {resolve,dirname,join,sep}=require('node:path');
const {readFileSync,readdirSync,existsSync,realpathSync}=require('node:fs');
const assert=require('node:assert/strict');
const root=realpathSync(process.argv[2]||join(__dirname,'..'));
const website=existsSync(join(root,'.nojekyll'));
const home='https://stickelation.github.io/SNF/';
const read=file=>readFileSync(join(root,file),'utf8');
const Charts=require(join(root,'ui/charts.js'));
const Stage=require(join(root,'ui/stage.js'));
const Poses=require(join(root,'ui/poses.js'));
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
  let text=read(file);
  if(website&&file.endsWith('.html')){
    const policy=text.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(policy&&policy.index<text.search(/<(?:script|link)\b/),file+' policy must precede resources');
    assert.ok(policy[1].includes("default-src 'none'")&&policy[1].includes("script-src 'self'"),file);
    assert.doesNotMatch(policy[1],/unsafe-|\*|https?:|data:|blob:/);
    assert.ok(text.includes('<meta name="referrer" content="no-referrer">'),file);
  }
  if(website&&file.endsWith('.html')&&file!=='pose-lab.html'){
    const url=home+(file==='index.html'?'':file);
    const canonical='<link rel="canonical" href="'+url+'">';
    assert.ok(text.includes(canonical),file+' canonical link');
    assert.ok(read('sitemap.xml').includes('<loc>'+url+'</loc>'),file+' sitemap');
    assert.ok(text.includes('property="og:url" content="'+url+'"'),file+' share URL');
    text=text.replace(canonical,'');
  }
  for(const match of text.matchAll(/(?:src=|href=|url\()["']?([^#"'\s)]+)/g)){
    const ref=match[1];
    assert.ok(!ref.includes('://'),ref+' should be local');
    asset(join(dirname(file),ref));
  }
}
for(const entry of readdirSync(root).filter(s=>s.endsWith('.html')))links(entry);
for(const file of ['ui/game.css','ui/arts.css','ui/soundcheck.css','preview/style.css','art/portraits/reel.css'])links(file);
const {sheets}=require(join(root,'art/portraits/reel.js'));
assert.equal(sheets.length,11);
for(const sheet of sheets){
  asset('art/portraits/'+sheet.file+'.png');asset('art/portraits/loops/'+sheet.file+'.gif');
}
if(!website)asset('music/menu/On-the-Dial.wav');
for(const name of ['effects/Needle.wav','effects/Hits.js','effects/Off-Air.js','menu/On-the-Dial.mp3','demos/01-Hot-Mic.mp3','demos/02-Channel-Zero.mp3'])asset('music/'+name);
if(website){
  asset('sitemap.xml');
  const schema=JSON.parse(read('index.html').match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(schema.url,home);assert.equal(schema.isAccessibleForFree,true);
  assert.equal(schema['@type'],'VideoGame');
  assert.ok(schema.image.startsWith(home));asset(schema.image.slice(home.length));
  assert.ok(read('ui/game.js').includes('music/menu/On-the-Dial.mp3'));
  for(const name of Object.values(Stage.files)){
    assert.ok(name.endsWith('.webp'),name);
    asset(name.replace('.webp','.png'));
  }
}
for(const file of Object.values(Stage.files))asset(file);
assert.equal(Poses.cast.length,8);
for(const item of Poses.cast){
  for(const [,url] of item.links)asset(url);
  const loop=Poses.rehearsal(item);
  for(let i=0;i<item.labels.length;i++){
    const {pose:[key,cel]}=loop.at(loop.seek(i));
    assert.ok(item.sheets.includes(key) && Stage.cels[key][cel],item.name+' '+item.labels[i]);
  }
}
for(const name of ['pencil','stickers','lineup','guest-lineup','tour-lineup','arts','broadcast','decks','faces','frequency','speakers']){
  asset('art/menu/'+name+'.png');
  if(website)asset('art/menu/'+name+'.webp');
}
for(const name of ['00-cast','01-zip','02-dead-air','03-vee','04-madame-vox','05-vox-notes'])asset('art/concepts/'+name+'.png');
for(const name of ['Roller-Rink','Afterglow','Signature-Poses'])asset('art/showcase/'+name+'.png');
assert.equal(Charts.list.length,19);
assert.deepEqual(Array.from({length:7},(_,i)=>Charts.list.filter(s=>s.week===i).length),[1,3,3,3,3,3,3]);
assert.equal(new Set(Charts.list.map(song=>song.id)).size,19);
let runs=0;
for(const song of Charts.list){
  asset(song.countIn);
  if(!website||song.week){asset(song.src);asset(song.src.replace('.wav','.mp3'));}
  const part=song.src.replace('.wav','.parts.js');
  asset(part);
  const script=read(part);
  assert.ok(script.startsWith('Soundcheck.receive("'+song.id+'",["ZkxhQ'),part);
  assert.equal(script.split('"ZkxhQ').length,4,part+' must contain three lossless parts');
  for(let level=0;level<3;level++){
    const chart=Charts.build(song.id,level);
    const sample=Replay.performance(chart);
    const result=sample(song.duration);
    assert.equal(result.hits,song.hits);
    assert.equal(result.misses+result.drops+result.strays,0);
    assert.equal(result.accuracy,100);
    runs++;
  }
}
console.log(checked.size+' local paths, '+runs+' full runs, all callers and players accounted for');
