'use strict';
(() => {
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const {pixel,paint,ink,digits,label} = Lettering;
const game = $('#game');
const theme = new Audio('music/menu/On-the-Dial.wav');
theme.loop = true;
theme.preload = 'auto';
const songs = [
  {id:'random', name:'Random', icon:3},
  ...Charts.list
];
const weeks = [...new Set(Charts.list.filter(s=>s.week).map(s=>Charts.artists[s.rival].toUpperCase()))];
const levels = ['EASY','NORMAL','HARD'];
const modes = ['Story Mode','Freeplay','Merch','Options'];
const choices = ['story','free','merch','options'];
const groups = ['#','♥','ALL','A-G','H-M','N-Z'];
const defaults = () => ({keys:['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'],volume:70,offset:0,
  motion:!matchMedia('(prefers-reduced-motion: reduce)').matches, best:{},weeks:{},stars:[],name:'PLAYER',level:1,dj:0});
const saveKey='snf.radio.1';
let data = defaults();
try { Object.assign(data,JSON.parse(localStorage.getItem(saveKey))); } catch {}
let screen='title', cursor=0, mode=0, week=0, sub='root', binding=-1, pending=false;
let group=2, songIndex=1, filtered=songs.slice(), notifyTimer;
let wheelAt=0, started=false;
const send = (message) => {
  const note=$('.message');
  note.textContent=message;
  note.hidden=false;
  clearTimeout(notifyTimer);
  notifyTimer=setTimeout(()=>note.hidden=true,1650);
};
function save(){
  try{localStorage.setItem(saveKey,JSON.stringify(data));}
  catch{send('Settings are available for this session only.');}
}
const mod=(n,m)=>(n%m+m)%m;
// Old demo records stay in the save, separate from this performance.
const bestKey=s=>'live-'+s.id+'-'+data.level;
const weekKey=()=>'live-'+week+'-'+data.level;
function speaker(){
  const audible=!theme.paused && data.volume>0;
  $('#speaker').classList.toggle('audible',audible);
  $('#speaker').setAttribute('aria-label',audible?'Mute music':'Enable music');
}
function music(){
  theme.volume=data.volume/100;
  if(screen==='play'||!data.volume)theme.pause();
  else if(theme.paused)theme.play().then(()=>started=true).catch(speaker);
  speaker();
}
theme.onplaying=theme.onpause=speaker;
function mute(){
  if(!theme.paused && data.volume){data.lastVolume=data.volume;data.volume=0;}
  else if(!data.volume)data.volume=data.lastVolume||70;
  music();save();
}
function enterPage(id){
  const previous=screen;
  screen=id;
  pending=false;
  binding=-1;
  sub='root';
  cursor=0;
  $$('#game>section').forEach(node=>node.hidden=node.id!==id);
  $('#back').hidden=['title','main'].includes(id);
  $('#speaker').hidden=!['title','main','options','merch'].includes(id);
  $('#expand').hidden=id==='title';
  $('.message').hidden=true;
  game.classList.toggle('still',!data.motion);
  document.title=({main:'Menu',options:'Options',free:'Freeplay',story:'Story Mode',merch:'Merch',play:'On air'}[id]||'SNF')+' • Saturday Night Frequency';
  if(previous!=='title'||id!=='title') music();
  if(choices.includes(id))mode=choices.indexOf(id);
  if(id==='main') mainMenu();
  if(id==='story') story();
  if(id==='free') free();
  if(id==='options') settings();
  if(id==='merch') merch();
  if(id!=='play')lastBeat=-1;
}
function confirmChoice(button,done){
  if(pending)return;
  if(!button||!data.motion){done();return;}
  pending=true;
  button.classList.add('flashing');
  setTimeout(()=>{button.classList.remove('flashing');pending=false;done();},345);
}
function bounce(node){
  if(!node||!data.motion)return;
  node.classList.remove('pop');void node.offsetWidth;node.classList.add('pop');
}
function setDifficulty(dir){
  data.level=mod(data.level+dir,levels.length);save();
  if(screen==='free') free();else story();
  bounce($('#'+screen+' .label'));
}
function difficulty(){
  const box=$('#'+screen+' .difficulty');
  const arrow='<svg viewBox="0 0 52 90" class="chev"><path d="M6 6L46 45 6 84Z"/></svg>';
  box.innerHTML='<button class="prev" aria-label="Previous difficulty" data-action="easier">'+arrow+'</button>'+
    '<button class="label" aria-label="Difficulty '+levels[data.level]+'" data-action="harder">'+
    label(screen==='free'&&data.level===1?'NORM':levels[data.level])+'</button>'+
    '<button class="next" aria-label="Next difficulty" data-action="harder">'+arrow+'</button>';
}
// The original four lettering stickers have different baselines and widths.
const crops=['8 38 1240 332','137 390 951 252','208 660 825 284','114 968 1024 257'];
function mainMenu(){
  if(!$('#primary').children.length) $('#primary').innerHTML=modes.map((name,i)=>
    '<button class="sticker" data-item="'+i+'" aria-label="'+name+'"><svg viewBox="'+crops[i]+'" preserveAspectRatio="none" aria-hidden="true">'+
    '<image href="art/menu/stickers.png" width="1254" height="1254"/></svg></button>').join('');
  cursor=mode;
  const base=[.515,.382,.303,.393];
  $$('.sticker').forEach((node,i)=>{
    const selected=i===cursor;
    const w=selected?[.64,.536,.436,.55][i]:base[i];
    node.style.width=w*100+'%';
    node.style.height=(selected?26.8:18.5)+'%';
    node.style.top=([22.9,45.6,67.8,89.3][i]-(mode*2.65)+(i<mode?-2:0))+'%';
    node.classList.toggle('chosen',selected);
    node.setAttribute('aria-current',String(selected));
  });
}
function story(){
  cursor=week;
  paint($('#week-score'),'LEVEL SCORE: '+(data.weeks[weekKey()]||0));
  paint($('#chapter'),weeks[week]);
  $('#tracklist').innerHTML=pixel('TRACKS')+songs.filter(s=>s.week===week+1).map(s=>pixel(s.name)).join('');
  $('#week-list').innerHTML=weeks.map((name,i)=>
    '<button class="week '+(i===week?'chosen':'')+'" data-item="'+i+'" aria-label="Week '+(i+1)+' '+name+'">'+label('WEEK '+(i+1))+'</button>').join('');
  const cast=$('.billboard');
  cast.dataset.week=week+1;
  cast.setAttribute('aria-label',weeks[week]+', Zip and Vee');
  cast.style.backgroundColor=['#f9d154','#66ead4','#ff99c2'][week];
  difficulty();
}
function swap(){
  data.dj=1-data.dj;
  $('.decks').style.backgroundPositionY=data.dj?'100%':'0%';
  save();bounce($('.decks'));
}
function filterGroup(next){
  group=mod(next,groups.length);
  const tests=[s=>!s.week,s=>data.stars.includes(s.id),()=>true,s=>s.week&&/^[A-G]/i.test(s.name),
    s=>s.week&&/^[H-M]/i.test(s.name),s=>s.week&&/^[N-Z]/i.test(s.name)];
  const newSongs=songs.filter(tests[group]);
  if(!newSongs.length){group=2;filtered=songs.slice();songIndex=1;send('Press F on a song to save a favorite.');}
  else {filtered=newSongs;songIndex=group===2?1:0;}
  free();
}
function favorite(){
  const song=filtered[songIndex];
  if(!song.bpm)return;
  const i=data.stars.indexOf(song.id);
  if(i===-1)data.stars.push(song.id);else data.stars.splice(i,1);
  save();
  if(group===1)filterGroup(1);else free();
  bounce($('.heart'));
}
function free(){
  difficulty();
  $('.decks').style.backgroundPositionY=data.dj?'100%':'0%';
  $('.filters').innerHTML=groups.map((name,i)=>
    '<button class="'+(group===i?'chosen':'')+'" aria-label="Filter '+name+'" data-filter="'+i+'">'+name+'</button>').join('<i></i>');
  const list=$('#song-list');
  if(list.dataset.group!==group+':'+filtered.map(s=>s.id).join()){
    list.dataset.group=group+':'+filtered.map(s=>s.id).join();
    list.innerHTML=filtered.map((s,i)=>'<button class="cassette '+(s.bpm?'':'random')+'" data-item="'+i+'" aria-label="'+s.name+'">'+
      (s.bpm?'<span class="icon i'+s.icon+'"></span>':'')+
      '<span class="display">'+pixel(s.name)+'</span>'+
      (s.bpm?'<b>'+String(songs.indexOf(s)-1).padStart(2,'0')+'</b><small>'+pixel('BPM '+s.bpm)+pixel('....')+pixel(s.week?'WEEK '+s.week:'TUTORIAL')+pixel('DIFFICULTY')+'</small>':'')+'</button>').join('');
  }
  cursor=songIndex;
  [...list.children].forEach((node,i)=>{
    let d=i-songIndex;
    // Wrap the long catalogue around the selected tape.
    if(filtered.length>4){
      if(d< -1)d+=filtered.length;
      if(d===filtered.length-1)d=-1;
    }
    const visible=d>=-1 && d<=3;
    node.tabIndex=visible?0:-1;
    node.setAttribute('aria-hidden',String(!visible));
    node.style.top=35+d*16.55+'%';
    node.style.left=32.8-(d===-1?4.2:d<2?0:(d-1)*4.2)+'%';
    node.style.opacity=visible?1:0;
    node.style.pointerEvents=visible?'auto':'none';
    node.classList.toggle('chosen',!d);
    node.setAttribute('aria-current',String(!d));
  });
  const s=filtered[songIndex], best=data.best[bestKey(s)]||{};
  const album=s.week?s:Charts.list.find(track=>track.week);
  const cover=$('.jacket');
  cover.href='soundcheck.html#'+album.id;
  cover.setAttribute('aria-label','Soundcheck · '+album.name+' (V)');
  $('#digits').innerHTML=digits(best.score||0);
  $('#digits').setAttribute('aria-label','High score '+(best.score||0));
  $('#cleared').innerHTML=pixel('CLEARED')+pixel(Math.floor(best.accuracy||0)+'%');
  $('.heart').hidden=!s.bpm;
  $('.heart').setAttribute('aria-pressed',String(data.stars.includes(s.id)));
}
const settingsNames=['Preferences','Controls','Player Name','Clear Save Data','Exit'];
const direction=['Left','Down','Up','Right'];
const keyText=k=>k.replace(/^Key|^Digit|^Arrow/,'').toUpperCase();
const prefsHint=()=>cursor===2?'EARLY? PRESS LEFT   /   LATE? PRESS RIGHT':'LEFT AND RIGHT TO ADJUST';
function settings(){
  const box=$('.settings');
  let items=settingsNames,heading='',hint='';
  if(sub==='controls'){
    items=[...direction,'Reset Keys','Back'];heading='CONTROLS';
    hint=binding===-1?'ENTER TO REBIND   /   ESC TO GO BACK':'PRESS A KEY   /   ESC TO CANCEL';
  }else if(sub==='prefs'){
    items=['Music','Motion','Timing','Back'];heading='PREFERENCES';
    hint=prefsHint();
  }else if(sub==='reset'){
    heading='CLEAR LOCAL SCORES AND SETTINGS?';items=['Cancel','Clear'];
  }else if(sub==='name'){
    box.innerHTML='<h2>'+pixel('PLAYER NAME')+'</h2><input aria-label="Player name" maxlength="12" autocomplete="off"><button class="chosen" data-action="saveName">'+ink('SAVE')+'</button>';
    const field=box.querySelector('input');field.value=data.name;field.focus();field.select();return;
  }
  box.innerHTML=(heading?'<h2>'+pixel(heading)+'</h2>':'')+items.map((item,i)=>{
    const key=sub==='controls'&&i<4?(binding===i?'?':keyText(data.keys[i])):
      sub==='prefs'?[data.volume+'%',data.motion?'ON':'OFF',(data.offset>0?'+':'')+data.offset+' MS',''][i]:'';
    return '<button class="'+(cursor===i?'chosen ':'')+(key?'binding':'')+'" aria-label="'+item+' '+key+'" data-item="'+i+'">'+ink(item)+(key?pixel(key):'')+'</button>';
  }).join('')+(hint?'<div class="note">'+pixel(hint)+'</div>':'');
}
function setSub(name,i=0){sub=name;cursor=i;binding=-1;settings();}
function preference(dir){
  if(cursor>2)return;
  if(cursor===0){data.volume=mod(data.volume/10+dir,11)*10;music();}
  if(cursor===1){data.motion=!data.motion;game.classList.toggle('still',!data.motion);}
  if(cursor===2)data.offset=Math.max(-200,Math.min(200,data.offset+dir*5));
  save();settings();bounce($('.settings .chosen'));
}
function setName(){
  data.name=$('.settings input').value.replace(/[^a-zA-Z0-9 _-]/g,'').trim().toUpperCase()||'PLAYER';
  save();setSub('root',2);
}
function option(){
  if(sub==='root'){
    if(cursor===4)return enterPage('main');
    return setSub(['prefs','controls','name','reset'][cursor]);
  }
  if(sub==='controls'){
    if(cursor===5)return setSub('root',1);
    if(cursor===4){data.keys=defaults().keys;save();send('Default keys restored.');}
    else binding=cursor;
    settings();
  }else if(sub==='prefs'){
    if(cursor===3)setSub('root');else preference(1);
  }else if(sub==='name') setName();
  else if(sub==='reset'){
    if(cursor){data=defaults();save();group=2;filtered=songs.slice();songIndex=1;music();game.classList.toggle('still',!data.motion);send('Local SNF save cleared.');}
    setSub('root',3);
  }
}
function bind(code){
  if(code==='Escape'){binding=-1;settings();return;}
  if(!/^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|Space|Semicolon|Comma|Period|Slash)$/.test(code)){
    send('Choose a letter, digit, arrow or Space.');return;
  }
  const used=data.keys.indexOf(code);
  if(used>=0)data.keys[used]=data.keys[binding];
  data.keys[binding]=code;
  binding=-1;save();settings();
}
function merch(){
  const entries=[['CAST POSTER','art/concepts/00-cast.png'],['STICKERS','art/menu/faces.png'],['THEME SONG','music/menu/On-the-Dial.mp3'],['SOUNDCHECK','soundcheck.html'],['PORTRAITS','portraits.html'],['POSE LAB','pose-lab.html']];
  $('#goodies').innerHTML='<div class="merch-art"><img src="art/concepts/00-cast.png" alt="SNF cast"></div>'+
    entries.map(([label,href],i)=>'<a aria-label="'+label+'" href="'+href+'" '+(i<3?'download':'')+' class="'+(i===cursor?'chosen':'')+'">'+ink(label)+'</a>').join('');
}
function move(i){
  if(pending||binding!==-1)return;
  if(screen==='main'){mode=i;mainMenu();}
  if(screen==='story'){week=i;story();}
  if(screen==='free'){songIndex=i;free();}
  if(screen==='options'||screen==='merch'){
    cursor=i;
    $$('#'+screen+' [data-item],#'+screen+' a').forEach((b,n)=>b.classList.toggle('chosen',i===n));
    if(screen==='options' && sub==='prefs')paint($('.settings .note'),prefsHint());
  }
}
function step(dir){
  const count=screen==='free'?filtered.length:screen==='main'?4:screen==='story'?weeks.length:
    screen==='merch'?$('#goodies a').length:screen==='options'?$$('.settings [data-item]').length:0;
  if(!count)return;
  move(mod(cursor+dir,count));
  bounce(selectedItem());
}
function selectedItem(){
  return $(screen==='free'?'.cassette.chosen':'#'+screen+' .chosen');
}
function select(){
  if(screen==='title')return confirmChoice($('.begin'),()=>enterPage('main'));
  if(screen==='merch')return $('#merch a.chosen').click();
  if(screen==='options'&&sub==='name')return setName();
  const id=screen, node=selectedItem();
  confirmChoice(node,()=>{
    if(id==='main')enterPage(choices[mode]);
    if(id==='options')option();
    if(id==='story'||id==='free')perform();
  });
}
function back(){
  if(pending)return;
  if(screen==='play')return Round.exit();
  if(screen==='options'&&binding!==-1){binding=-1;settings();return;}
  if(screen==='options'&&sub!=='root')return setSub('root',['prefs','controls','name','reset'].indexOf(sub));
  if(screen==='main')return enterPage('title');
  if(screen!=='title')enterPage('main');
}
function perform(){
  const origin=screen;
  const song=filtered[songIndex];
  const playlist=origin==='story'?songs.filter(s=>s.week===week+1):
    [song.bpm?song:songs[1+Math.floor(Math.random()*(songs.length-1))]];
  enterPage('play');
  Round.begin(playlist,data,levels[data.level],(s,score,accuracy,total)=>{
    const k=bestKey(s), previous=data.best[k]||{};
    data.best[k]={score:Math.max(score,previous.score||0),accuracy:Math.max(accuracy,previous.accuracy||0)};
    const w=weekKey();
    if(total && origin==='story')data.weeks[w]=Math.max(total,data.weeks[w]||0);
    save();
  },()=>enterPage(origin));
}
function action(what){
  switch(what){
    case 'back':back();break;
    case 'harder':setDifficulty(1);break;
    case 'easier':setDifficulty(-1);break;
    case 'favorite':favorite();break;
    case 'dj':swap();break;
    case 'sound':mute();break;
    case 'saveName':setName();break;
    case 'fullscreen':(document.fullscreenElement?document.exitFullscreen():game.requestFullscreen()).catch(()=>send('Use your browser full-screen shortcut.'));break;
  }
}
game.addEventListener('click',e=>{
  if(pending)return;
  const button=e.target.closest('button,[data-filter]');
  if(button?.dataset.action)return action(button.dataset.action);
  if(screen==='play')return;
  if(!started&&data.volume)music();
  if(screen==='title')return select();
  if(binding!==-1)return;
  if(button?.dataset.filter!==undefined)return filterGroup(Number(button.dataset.filter));
  if(button?.dataset.item!==undefined){
    move(Number(button.dataset.item));
    if(screen==='options' && sub==='prefs' && cursor===2){
      const bounds=button.getBoundingClientRect();
      return preference(e.clientX<bounds.left+bounds.width/2?-1:1);
    }
    select();
  }
});
// A newly revealed or animated option passing under a still cursor must not steal keyboard focus.
game.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!['main','options','merch'].includes(screen))return;
  const b=e.target.closest('[data-item], a');
  if(!b||b.classList.contains('chosen')||(!e.movementX&&!e.movementY))return;
  if(b.tagName==='A')move($$('#goodies a').indexOf(b));
  else move(Number(b.dataset.item));
});
let touch;
game.addEventListener('pointerdown',e=>{
  if(screen==='free' && e.pointerType==='touch')touch={y:e.clientY,id:e.pointerId};
});
game.addEventListener('pointerup',e=>{
  if(screen!=='free'||touch?.id!==e.pointerId)return;
  const dy=e.clientY-touch.y;touch=null;
  if(Math.abs(dy)<game.clientHeight*.065)return;
  step(dy>0?-1:1);
  // Suppress the synthetic tap generated at the end of a swipe.
  game.addEventListener('click',cancelTap,{capture:true,once:true});
  setTimeout(()=>game.removeEventListener('click',cancelTap,true),375);
});
function cancelTap(e){e.preventDefault();e.stopImmediatePropagation();}
game.addEventListener('wheel',e=>{
  if(performance.now()-wheelAt>145 && e.deltaY){step(Math.sign(e.deltaY));wheelAt=performance.now();}
},{passive:true});
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||pending)return;
  const k=e.code;
  if(screen==='play')return Round.key(e);
  if(binding!==-1){e.preventDefault();if(!e.repeat)bind(k);return;}
  if(screen==='options'&&sub==='name'){
    if(k==='Escape')back();else if(k==='Enter')setName();
    return;
  }
  if(k==='Tab'&&screen!=='free')return;
  if(screen==='free' && k==='KeyV'){e.preventDefault();if(!e.repeat)$('.jacket').click();return;}
  if(!['Enter','NumpadEnter','Space','Escape','Backspace','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','KeyM','KeyF','Tab','KeyA','KeyD','KeyS','KeyW','BracketLeft','BracketRight'].includes(k))return;
  e.preventDefault();
  if(e.repeat&&!k.startsWith('Arrow'))return;
  if(k==='KeyM')return mute();
  if(!started&&data.volume)music();
  if(k==='Escape'||k==='Backspace')return back();
  if(k==='Enter'||k==='NumpadEnter'||k==='Space')return select();
  if(k==='ArrowUp'||k==='KeyW')step(-1);
  if(k==='ArrowDown'||k==='KeyS')step(1);
  if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(k)){
    const d=k==='ArrowLeft'||k==='KeyA'?-1:1;
    if(screen==='free'||screen==='story')setDifficulty(d);
    if(screen==='options'&&sub==='prefs')preference(d);
  }
  if(screen==='free'){
    if(k==='Tab')swap();if(k==='KeyF')favorite();
    if(k==='BracketLeft'||k==='BracketRight')filterGroup(group+(k==='BracketLeft'?-1:1));
  }
});
// Independently drawn animation cels advance to the actual record, even after a seek.
let lastBeat=-1;
function animate(t){
  const time=theme.paused?t/1000:theme.currentTime;
  const beat=data.motion?Math.floor(time*4):0;
  if(beat!==lastBeat && screen!=='play'){
    lastBeat=beat;
    const pos=['0% 0%','100% 0%','0% 100%','100% 100%'];
    if(screen==='title')$('.speakers').style.backgroundPosition=pos[[0,0,2,3,2,2,0,1][beat%8]];
    if(screen==='story')$$('.drawing').forEach((el,i)=>el.style.backgroundPositionY=(Math.floor(beat/2)+(i===1?1:0))%2?'100%':'0%');
    if(screen==='free')$('.decks').style.backgroundPositionX=Math.floor(beat/2)%2?'100%':'0%';
  }
  requestAnimationFrame(animate);
}
$$('[data-pixel]').forEach(n=>paint(n,n.dataset.pixel));
paint($('.begin'),'Press Enter to Begin');
$('.album-label').innerHTML=ink('SOUND')+ink('CHECK');
$('#marquee').innerHTML=Array.from({length:7},(_,i)=>'<div>'+pixel((['STAY ON THE AIR   ','ZIP AND VEE   ','DEAD AIR ON THE MIC   '][i%3]).repeat(4)).repeat(2)+'</div>').join('');
const page=location.hash.slice(1);
const requested=page.startsWith('free-')?songs.findIndex(s=>s.id===page.slice(5)):-1;
if(requested>=0)songIndex=requested;
enterPage(requested>=0?'free':choices.includes(page)?page:'title');
music();
requestAnimationFrame(animate);
// Let the title paint first, then decode the sheets used by later screens.
const sheets=['pencil','stickers','lineup','guest-lineup','broadcast','decks','faces'].map(name=>{
  const image=new Image();
  image.fetchPriority='low';
  image.src='art/menu/'+name+'.png';
  return image;
});
requestAnimationFrame(()=>sheets.forEach(image=>image.decode?.().catch(()=>{})));
})();
