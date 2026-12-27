// Development only. Keep the audio clock and seek behavior without ever reading a song.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tracks, silentParts } from './silent-tracks.mjs';

if(process.argv.includes('--lossless')){
  const {prepare}=await import('./silent-flac.mjs');
  prepare(silentParts);
}

const root = new URL('../', import.meta.url);
const types = { html:'text/html; charset=utf-8', css:'text/css', js:'text/javascript', png:'image/png',gif:'image/gif' };
const portraits = ['zip-victory','zip-static','zip-solo','vee-cool','vee-hearts','dead-air','madame-vox','flux','roxy','jaw','luma'];
const files = new Set([
  'ui/arts.css','ui/poses.js','ui/arts.js','ui/saves.js',
  'art/showcase/Roller-Rink.png','art/showcase/Afterglow.png','art/showcase/Signature-Poses.png',
  'index.html', 'pose-lab.html', 'ui/game.css', 'ui/game.js', 'ui/type.js', 'ui/round.js','ui/live.js','ui/rink.js','ui/trails.js',
  'ui/score.js','ui/charts.js','ui/battle.js','soundcheck.html','ui/soundcheck.js','ui/soundcheck.css','ui/replay.js','ui/mixer.js','ui/stage.js',
  ...['zip-bop','zip-wind','zip-notes','zip-sustain','zip-flub','vee-break','air-bop','air-wind','air-notes',
    'flux-bop','flux-wind','flux-notes','vox-bop','vox-left','vox-down','vox-up','vox-right','guest-faces',
    'tower','platform','carriage','tunnel','marquee','runway','arena','zip-down','vee-sad',
    'rink','boardwalk','derby','jetty','arcade','wreck','garden','orbits','eclipse','tour-faces','moon-faces',
    ...['roxy','jaw','luma'].flatMap(id=>['-bop','-wind','-notes'].map(type=>id+type)),
    'vee-bop','rooftop','transmission','count','grades'].map(name=>'art/stage/'+name+'.png'),
  'preview/style.css', 'preview/cast.js', 'preview/stage.js',
  'portraits.html','art/showcase/Madame-Vox.gif','art/portraits/reel.css','art/portraits/reel.js','art/portraits/view.js',
  ...[...portraits,'cutin-sky'].map(name=>'art/portraits/'+name+'.png'),
  ...[...portraits,'cast'].map(name=>'art/portraits/loops/'+name+'.gif'),
  ...['00-cast','01-zip','02-dead-air','03-vee','04-madame-vox','05-vox-notes'].map(name=>'art/concepts/'+name+'.png'),
  ...['frequency','speakers','pencil','stickers','decks','broadcast','lineup','guest-lineup','tour-lineup','arts','faces'].map(name=>'art/menu/'+name+'.png')
]);
const read = name => readFileSync(fileURLToPath(new URL(name,root)));

const snapshot = process.argv.includes('--compare') && new Map([...files].map(name=>[name,read(name)]));
const server = createServer((req,res)=>{
  const url = req.url.split('?')[0];
  const frozen = snapshot && url.startsWith('/pear/');
  const name = (frozen || (snapshot && url.startsWith('/plum/')) ? url.slice(6) : url.slice(1)) || 'index.html';
  const track = tracks.get(name);
  const pack=silentParts.get(name);
  if (!track && !pack && !files.has(name)) { res.writeHead(404); res.end(); return; }
  const data = track || pack?.() || (frozen ? snapshot.get(name) : read(name));
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = Number(range?.[1]||0), end = Math.min(Number(range?.[2]||(data.length-1)),data.length-1);
  if (start>end) { res.writeHead(416,{'Content-Range':'bytes */'+data.length}); res.end(); return; }
  res.setHeader('Content-Type', track?'audio/wav':types[name.split('.').pop()]);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Accept-Ranges','bytes');
  if (range) {
    res.statusCode=206;
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+data.length);
  }
  res.setHeader('Content-Length',end-start+1);
  res.end(data.subarray(start,end+1));
});
server.listen(0,'127.0.0.1',()=>console.log('Silent preview at http://127.0.0.1:'+server.address().port+'/  (Enter to stop)'));
if (process.stdin.isTTY) process.stdin.once('data',()=>process.exit());
setTimeout(()=>process.exit(),1800000).unref();
