'use strict';
const Soundcheck=(()=>{
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const songs=Charts.list.filter(s=>s.week);
  const seek=$('#seek'), cover=$('#start'), volume=$('#volume');
  const canvas=$('#live'),view=canvas.getContext('2d');
  view.scale(canvas.width/1600,canvas.height/900);
  const settings={motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,
    keys:['ArrowLeft','ArrowDown','ArrowUp','ArrowRight']};
  try{
    const prefs=JSON.parse(localStorage.getItem('snf.radio.1')||'{}');
    if(typeof prefs.motion==='boolean')settings.motion=prefs.motion;
    if(Number.isFinite(prefs.volume))volume.value=prefs.volume;
  }catch{}
  const faders=$$('.fader'), badges=$$('.tracks b');
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const levels=Mixer.presets.mix.slice(),old=[1,1,1];
  let song,chart,images,replay,syllables,desk,pending,lastVolume=70;
  let pos=0,request=0,intent=false,drag=false,resume=false,revision=0;
  let animation;
  const answer=$('#message');
  const follow=Replay.follow($('#list'));
  function message(s=''){answer.hidden=!s;answer.textContent=s;}
  function trackList(){
    $('h1').innerHTML=Lettering.ink('SOUNDCHECK');
    for(const week of new Set(songs.map(s=>s.week))){
      const group=document.createElement('div');
      group.className='group';
      const items=songs.filter(s=>s.week===week);
      group.innerHTML='<h3>0'+week+' / '+Charts.artists[items[0].rival]+'</h3>';
      for(const [i,s] of items.entries()){
        const button=document.createElement('button');
        button.dataset.id=s.id;button.setAttribute('aria-label','Play '+s.name);
        button.innerHTML='<b>0'+(i+1)+'</b>'+s.name+'<time>'+clock(Math.round(s.duration))+'</time>';
        button.onclick=()=>{
          if(s===song){toggle();return;}
          if(location.hash!=='#'+s.id)location.hash=s.id;
          select(s);start();
        };
        group.append(button);
      }
      $('#list').append(group);
    }
  }

  // Solid bars represent only the actual vocal intervals in the rendered take.
  // Their height and position make the melody visible even when its fader is down.
  function score(){
    const el=$('#score'),c=el.getContext('2d'),w=el.width,h=el.height;
    c.fillStyle='#241e37';c.fillRect(0,0,w,h);
    c.fillStyle='#1d182f';c.fillRect(0,h/2,w,h/2);
    for(let bar=0;bar<song.bars;bar++){
      c.fillStyle=bar%4?'#ada1dc21':'#a794dc55';
      c.fillRect(Math.floor(bar*w/song.bars),0,bar%4?1:2,h);
    }
    for(let side=0;side<2;side++){
      const part=chart.notes.filter(n=>n.side===side);
      const pitches=part.map(n=>n.pitch),lo=Math.min(...pitches),hi=Math.max(...pitches);
      c.fillStyle=side?'#58eef3':'#ff61af';
      for(const n of part){
        const y=side*h/2+47-32*((n.pitch-lo)/(hi-lo||1)-.5);
        const x=n.frame*w/song.samples,dx=(n.stop-n.frame)*w/song.samples;
        const r=n.hold?22:14;
        c.fillRect(x,y-r,Math.max(.9,dx-.25),2*r);
      }
    }
    c.fillStyle='#0d0a16';c.fillRect(0,h/2-2,w,4);
    for(const {t} of song.sections){
      c.fillStyle='#fbe8ad';c.fillRect(t/song.duration*w,0,3,11);
    }
  }
  function setButton(){
    $('#play').setAttribute('aria-label',intent?'Pause':'Play');
    $('#play path').setAttribute('d',intent?'M5 4H12V26H5Z M18 4H25V26H18Z':'M7 3L27 15 7 27Z');
    cover.hidden=intent||pos>0&&pos<song.duration;
  }
  function paint(){
    if(!drag)seek.value=pos;
    $('#head').style.left=(pos/song.duration*100)+'%';
    const ms=Math.round(pos*1000);
    const display=clock(ms/1000)+'.'+String(ms%1000).padStart(3,'0');
    $('#time').textContent=display;
    const sounding=syllables.singing(pos);
    for(const [i,n] of sounding.entries()){
      const active=!!n&&!!levels[i+1];
      badges[i].classList.toggle('on',active);
      faders[i].classList.toggle('on',active);
    }
    const label=song.sections.filter(s=>s.t<=pos+.00001).at(-1)?.name||'Intro';
    $('#section').textContent=label;
    const who=sounding.map((n,i)=>n?Charts.artists[i?'zip':song.rival]:'').filter(Boolean).join(' and ');
    seek.setAttribute('aria-valuetext',display+' · '+label+' · '+(who||'Rest'));
    if(images)Stage.draw(view,images,replay(pos),settings,song);
  }
  function tick(){
    if(!intent||!desk?.playing)return;
    pos=desk.position;
    if(pos>=song.duration){
      pause();
      pos=song.duration;setButton();paint();
      return;
    }
    paint();
    animation=requestAnimationFrame(tick);
  }
  function select(s){
    pause();revision++;
    song=s;chart=Charts.build(s.id);pos=0;
    images=null;desk?.clear();pending?.cancel();
    drag=resume=false;
    replay=Replay.performance(chart);
    syllables=Replay.syllables(chart);
    view.clearRect(0,0,1600,900);
    const rival=Charts.artists[s.rival];
    document.title=s.name+' · Soundcheck';
    $('#title').textContent=s.name;
    $('#artist').textContent='Week '+s.week+' / '+rival+' × Zip';
    $('#meta').innerHTML=s.bpm+' BPM<br>'+s.hits+' player notes';
    $('#back').href='index.html#free-'+s.id;
    $('#wav').href=s.src;
    $('#mp3').href=s.src.replace('.wav','.mp3');
    $('#end').textContent='/ '+clock(Math.round(s.duration));
    seek.max=s.duration;
    $('.a .toggle span').textContent=rival;
    $('#part option[value="a"]').textContent='A · '+rival;
    $$('#list button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.id===s.id)));
    follow($('#list [aria-current="true"]'));
    const token=revision;
    Stage.load(song).then(textures=>{
      if(revision!==token)return;
      images=textures;paint();
    }).catch(()=>{if(revision===token)message('Could not load the stage art.');});
    message();mixUI();score();setButton();paint();
  }
  function prepare(){
    if(!desk){
      desk=new Mixer.Desk(new AudioContext({sampleRate:Mixer.rate}),volume.value/100);
      levels.forEach((v,i)=>desk.set(i,v));
    }
    if(desk.ready)return Promise.resolve(true);
    if(pending)return pending.promise;
    const script=document.createElement('script'),item={id:song.id,script};
    item.promise=new Promise((resolve,reject)=>{
      item.resolve=resolve;item.reject=reject;
    }).finally(()=>{
      if(pending===item){pending=null;message();}
      script.remove();
    });
    item.cancel=()=>{pending=null;item.resolve(false);script.remove();};
    pending=item;
    script.src=song.src.replace('.wav','.parts.js');
    script.onerror=()=>item.reject(new Error('No audio pack'));
    script.onload=()=>{if(!item.received)item.reject(new Error('Invalid audio pack'));};
    message('Loading three tracks…');
    document.head.append(script);
    return item.promise;
  }
  // File-mode pages can load a neighbouring script even where fetch(file:) is blocked.
  function receive(id,channels){
    const item=pending;
    if(!item||id!==item.id||item.script!==document.currentScript||item.received)return;
    item.received=true;
    desk.decode(channels,song.samples).then(item.resolve,item.reject);
  }
  function pause(){
    intent=false;request++;cancelAnimationFrame(animation);
    if(desk?.playing){desk.pause();pos=desk.position;}
    if(song){setButton();paint();}
  }
  async function start(){
    if(intent)return;
    const stamp=++request;
    intent=true;setButton();
    try{
      const ready=prepare();
      const [ok]=await Promise.all([ready,desk.context.resume()]);
      if(!ok||stamp!==request)return;
      if(document.hidden){pause();return;}
      message();
      if(pos>=song.duration)pos=0;
      desk.seek(pos);desk.play();tick();
    }catch{
      if(stamp!==request)return;
      pause();message('Could not decode the tracks. Open the WAV or check the music folder.');
    }
  }
  function toggle(){if(intent)pause();else start();}
  function move(t){
    pos=Math.min(song.duration,Math.max(0,t));
    if(desk?.ready)desk.seek(pos);
    if(pos>=song.duration)pause();
    setButton();paint();
  }
  function step(dir){
    resume=false;pause();
    const [,a,b]=levels;
    const side=!!a===!!b?-1:a?0:1;
    move(syllables.step(pos,dir,side));
  }
  $('#prev').onclick=()=>step(-1);
  $('#next').onclick=()=>step(1);
  function update(level,i){
    levels[i]=level;
    if(level)old[i]=level;
    desk?.set(i,level);
  }
  function mixUI(){
    for(const strip of faders){
      const i=Number(strip.dataset.index),amount=Math.round(levels[i]*100);
      strip.querySelector('input').value=amount;
      strip.querySelector('output').textContent=amount;
      const toggle=strip.querySelector('.toggle');
      toggle.setAttribute('aria-pressed',String(amount>0));
      toggle.title=(amount?'Mute ':'Unmute ')+toggle.querySelector('span').textContent;
    }
    for(const b of $$('[data-mix]')){
      const same=Mixer.presets[b.dataset.mix].every((v,i)=>v===levels[i]);
      b.setAttribute('aria-pressed',String(same));
    }
    $('#mute').setAttribute('aria-pressed',String(!Number(volume.value)));
    $('#mute').setAttribute('aria-label',Number(volume.value)?'Mute':'Unmute');
    if(song&&!intent)paint();
  }
  for(const b of $$('[data-mix]'))b.onclick=()=>{
    Mixer.presets[b.dataset.mix].forEach(update);
    mixUI();
  };
  for(const strip of faders){
    const i=Number(strip.dataset.index);
    strip.querySelector('.toggle').onclick=()=>{update(levels[i]?0:old[i],i);mixUI();};
    strip.querySelector('input').oninput=e=>{update(e.target.value/100,i);mixUI();};
  }
  volume.oninput=()=>{
    if(Number(volume.value))lastVolume=Number(volume.value);
    desk?.volume(volume.value/100);mixUI();
  };
  $('#mute').onclick=()=>{
    if(Number(volume.value)){lastVolume=volume.value;volume.value=0;}
    else volume.value=lastVolume;
    volume.oninput();
  };
  $('#play').onclick=cover.onclick=toggle;
  canvas.onclick=toggle;
  seek.onpointerdown=e=>{
    resume=intent;pause();drag=true;
    seek.setPointerCapture(e.pointerId);
  };
  seek.oninput=()=>move(seek.valueAsNumber);
  seek.onlostpointercapture=()=>{
    if(!drag)return;
    drag=false;if(resume&&pos<song.duration)start();
  };
  $('#download').onclick=async()=>{
    const generation=revision;
    try{
      if(!await prepare()||generation!==revision)return;
      message();
      const key=$('#part').value;
      const name={a:'A-'+Charts.artists[song.rival],b:'B-Zip',split:'AB-Vocals',band:'Instrumental'}[key];
      const blob=new Blob([desk.export(key)],{type:'audio/wav'});
      const href=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=href;link.download=(song.name+'-'+name+'.wav').replaceAll(' ','-');
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(href),60000);
    }catch{if(generation===revision)message('Could not save the WAV. Check the music folder.');}
  };
  function byHash(){return songs.find(s=>s.id===location.hash.slice(1))||songs[0];}
  window.addEventListener('hashchange',()=>{if(song!==byHash())select(byHash());});
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('select'))return;
    if(e.code==='Escape'){pause();$('#back').click();return;}
    if(e.code==='BracketLeft'||e.code==='BracketRight'){
      e.preventDefault();step(e.code==='BracketLeft'?-1:1);return;
    }
    if(e.code==='Space'){
      e.preventDefault();if(!e.repeat)toggle();return;
    }
    if(e.target.matches('input')||!e.code.startsWith('Arrow'))return;
    e.preventDefault();
    if(e.code==='ArrowLeft'||e.code==='ArrowRight')move(pos+(e.code==='ArrowLeft'?-5:5));
    else{
      const i=songs.indexOf(song)+(e.code==='ArrowUp'?-1:1);
      $$('#list button')[(i+songs.length)%songs.length].click();
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){resume=false;pause();}});
  window.addEventListener('pagehide',pause);
  trackList();select(byHash());
  return {receive};
})();
