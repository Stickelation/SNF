// Offline concept viewer. Each performance key is an illustration from the original PNG.
'use strict';
const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
ctx.scale(2, 2);
ctx.imageSmoothingQuality = 'high';
const songs = [
  { file: '01-Hot-Mic', bpm: 120, length: 32, intro: 2, end: 15.5 },
  { file: '02-Channel-Zero', bpm: 144, length: 40, intro: 4, end: 23.5 }
];
const audio = new Audio('music/demos/' + songs[0].file + '.mp3');
audio.preload = 'auto';
let song = songs[0], ready = false, auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const {art, air, zip, vee} = Cast;
function draw(...args) { Cast.draw(ctx, ...args); }
const directions = ['Left', 'Down', 'Up', 'Right'];
const pads = [$('#opponent'), $('#player')];
const keys = [['KeyA','KeyS','KeyW','KeyD'], directions.map(d => 'Arrow' + d)];
const held = [new Map(), new Map()];
const recent = [{until:0},{until:0}];
const play = $('#play'), seek = $('#seek'), toggle = $('#auto');
let reaction = 0, reactionUntil = 0, lastFrame = '', raf = 0;
function highlight(side, input, pose) {
  held[side].set(input, pose);
  recent[side] = {pose, until:performance.now()+200};
  update();
}
function release(side, input) {
  held[side].delete(input);
  update();
}
pads.forEach((pad,side) => directions.forEach((dir,pose) => {
  const button = document.createElement('button');
  const shortcut = keys[side][pose].replace('Key','');
  button.title = pad.ariaLabel + ' • ' + dir + ' (' + shortcut + ')';
  button.setAttribute('aria-label',button.title);
  button.innerHTML = '<svg viewBox="0 0 72 72" aria-hidden="true"><path transform="rotate(' +
    [-90,180,0,90][pose] + ' 36 36)" d="M36 5 67 36 48 36 48 64 24 64 24 36 5 36Z" fill="currentColor" stroke="#100d19" stroke-linejoin="round" stroke-width="5"/></svg>';
  button.onpointerdown = e => {
    if(e.button !== 0) return;
    button.setPointerCapture(e.pointerId);
    highlight(side,e.pointerId,pose);
  };
  button.onlostpointercapture = e => release(side,e.pointerId);
  button.onclick = e => {
    if(e.detail === 0) { highlight(side,'tap',pose); release(side,'tap'); }
  };
  pad.append(button);
}));
function react() {
  reaction = reaction === 3 ? 2 : 3;
  reactionUntil = performance.now()+1100;
  update();
}
$('#react').onclick = react;
function setAuto(on) {
  auto = on;
  toggle.setAttribute('aria-pressed',String(on));
  update();
}
toggle.onclick = () => setAuto(!auto);
window.onkeydown = e => {
  if (e.ctrlKey || e.altKey || e.metaKey || $('details').open) return;
  const side = keys.findIndex(row => row.includes(e.code));
  if(e.target === seek && e.code.startsWith('Arrow')) return;
  if(side >= 0) {
    e.preventDefault();
    if(!e.repeat) highlight(side,e.code,keys[side].indexOf(e.code));
  } else if(e.code === 'KeyV' && !e.repeat) react();
  else if(e.code === 'Space' && !e.target.matches('button:focus-visible, summary')) {
    e.preventDefault();
    if(!e.repeat) play.click();
  }
};
window.onkeyup = e => held.forEach((map,i) => { if(map.has(e.code)) release(i,e.code); });
window.onblur = () => { held.forEach(map => map.clear()); update(); };
document.addEventListener('click',e => { if (!e.target.closest('details')) $('details').open=false; });
window.addEventListener('keydown',e => { if(e.key === 'Escape') $('details').open=false; });

// Musical blocking for the two demos. These cues illustrate phrasing, with no scoring.
const patterns = [
  [0,1,3,2], [3,2,0,1], [2,2,1,0], [1,0,3,2],
  [0,1,2,3,2,1,3,0], [3,1,0,2,0,3,1,2]
];
function automaticPose(side, beat) {
  const bar = Math.floor(beat / 4);
  if (!auto || audio.paused || bar < song.intro || beat >= song.end*4) return 4;
  const duet = bar >= (song === songs[0] ? 14 : 20);
  if (!duet && (bar - song.intro) % 2 !== side) return 4;
  const fast = bar >= (song === songs[0] ? 10 : 16);
  const pattern = patterns[fast ? 4 + (bar+side)%2 : (bar+Math.floor(bar/4))%4];
  const pulse = beat * pattern.length / 4;
  return pulse % 1 < .83 ? pattern[Math.floor(pulse)%pattern.length] : 4;
}
function timeLabel(seconds) {
  return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
}
function update() {
  cancelAnimationFrame(raf);
  if(!ready) return;
  const now = performance.now(), t = audio.currentTime, beat = t*song.bpm/60;
  const poses = held.map((map,i) => map.size ? [...map.values()].at(-1) :
    recent[i].until > now ? recent[i].pose : automaticPose(i,beat));
  const v = now < reactionUntil ? reaction : !auto ? 0 :
    audio.ended ? 3 : audio.paused ? 0 : beat >= song.end*4 ? 3 : Math.floor(beat)%2;
  const frame = poses.join() + ',' + v;
  if (frame !== lastFrame) {
    lastFrame = frame;
    ctx.clearRect(0,0,1200,450);
    draw(air[poses[0]],210,444);
    // Anchor the speaker cabinet as Vee shifts her weight and kicks.
    draw(vee[v],600 + [12,23,10,1][v],437);
    draw(zip[poses[1]],990,444);
    pads.forEach((pad,i) => [...pad.children].forEach((b,j) => b.classList.toggle('on',j === poses[i])));
  }
  seek.value = t;
  const clock = timeLabel(t) + ' / ' + timeLabel(song.length);
  if ($('#clock').textContent !== clock) $('#clock').textContent = clock;
  if(!audio.paused || now < reactionUntil || recent.some(x => x.until > now)) raf = requestAnimationFrame(update);
}
function playbackChanged() {
  const paused = audio.paused;
  play.ariaLabel = paused ? 'Play' : 'Pause';
  play.querySelector('path').setAttribute('d',paused ? 'M7 3 29 16 7 29Z' : 'M6 4H13V28H6Z M19 4H26V28H19Z');
  update();
}
function error(message) {
  $('[role=alert]').textContent = message;
  $('[role=alert]').hidden = false;
}
async function start() {
  if(!ready) return;
  try { await audio.play(); }
  catch(e) { if(e.name !== 'AbortError') error('Open this preview beside the music and art folders to play the demos.'); }
}
play.onclick = () => audio.paused ? start() : audio.pause();
audio.onplay = audio.onpause = audio.onended = playbackChanged;
audio.onseeked = update;
seek.oninput = () => { audio.currentTime = Number(seek.value); update(); };
const tracks = [...document.querySelectorAll('[data-song]')];
tracks.forEach((button,i) => button.onclick = () => {
  if(song === songs[i]) { audio.currentTime = 0; start(); return; }
  song = songs[i];
  tracks.forEach(b => b.setAttribute('aria-pressed',String(b === button)));
  $('#tempo').textContent = song.bpm+' BPM';
  seek.max = song.length;
  audio.src = 'music/demos/'+song.file+'.mp3';
  start();
  update();
});
Promise.all(art.map(image => image.decode())).then(() => {
  ready = true;
  play.disabled = false;
  setAuto(auto);
}).catch(() => error('The character sheets could not load. Keep the art folder next to index.html.'));
