'use strict';
const Round = (() => {
  const canvas=document.querySelector('#play canvas'), ctx=canvas.getContext('2d');
  const pads=document.querySelector('.touch-notes'), curtain=document.querySelector('#curtain');
  const pauseButton=document.querySelector('#pause-round');
  const defaults=['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'];
  const extraKeys=['KeyD','KeyF','KeyJ','KeyK'];
  const inputs=new Map();
  let images, generation=0, raf, state='off', suspended;
  let audio,pickup,run,queue,index,settings,difficulty,song,report,close,points;
  let startTime=0,graceUntil=-Infinity,offset=0;

  function view(){
    if(images)Stage.draw(ctx,images,run,settings,song);
  }
  function timeline(){
    // Positive offsets delay chart time for a player who hears the song late.
    // Meet the record at -offset so the countdown and first beat never skip.
    if(state==='intro')return Math.min(-offset,(performance.now()-startTime)/1000);
    return Math.max(0,audio.currentTime)-offset;
  }
  function resetKeys(){
    inputs.clear();run.pressed.fill(false);
  }
  function stopPickup(){
    if(!pickup)return;
    pickup.pause();pickup.removeAttribute('src');pickup.load();pickup=null;
  }
  function silence(){
    cancelAnimationFrame(raf);
    Cues.stop();
    stopPickup();
    if(audio){
      audio.dispose();
      audio=null;
    }
  }
  function panel(title,actions,details='',plain=false){
    pauseButton.hidden=true;curtain.hidden=false;
    curtain.classList.toggle('compact',plain);
    curtain.classList.toggle('lost',state==='lost');
    const label=song.name.toUpperCase()+'  /  '+difficulty;
    curtain.setAttribute('aria-label',title+' · '+label);
    curtain.innerHTML='<article><header aria-label="'+label+'">'+Lettering.pixel(label)+'</header>'+
      '<h2 aria-label="'+title+'">'+Lettering.ink(title)+'</h2>'+details+
      '<nav>'+actions.map(([name])=>'<button type="button">'+name+'</button>').join('')+'</nav></article>';
    [...curtain.querySelectorAll('button')].forEach((b,i)=>b.onclick=actions[i][1]);
  }
  function details(total){
    const r=run.result();
    const bias=r.bias===null?'—':Math.abs(r.bias)<3?'ON BEAT':Math.abs(r.bias)+' ms '+(r.bias>0?'LATE':'EARLY');
    const rows=[
      ['Score',r.score.toLocaleString('en-US')],['Accuracy',r.accuracy.toFixed(2)+'%'],
      ['Best combo',r.combo],['Misses',r.misses],['Timing',bias]
    ];
    if(total!=null)rows.push(['Week score',total.toLocaleString('en-US')]);
    const letter=run.failed?'×':r.rank;
    return '<section class="summary"><strong aria-label="Rank '+letter+'">'+letter+'</strong><dl>'+
      rows.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl></section>';
  }
  function hidePanel(){
    curtain.hidden=true;
    pauseButton.hidden=false;
    // Do not leave a hidden result button as the keyboard activation target.
    curtain.replaceChildren();
  }
  function retry(){
    if(state!=='off')load();
  }
  function advanceSong(){
    if(index===queue.length-1){index=0;points=[];}else index++;
    load();
  }
  function complete(){
    if(state!=='playing')return;
    cancelAnimationFrame(raf);
    run.advance(run.chart.duration+.25);
    if(run.failed)return lose();
    resetKeys();state='done';view();
    Cues.result(true,settings.volume/100);
    points[index]=run.score;
    const last=index===queue.length-1;
    const total=points.slice(0,index+1).reduce((a,b)=>a+b,0);
    const saved=report(song,run.score,run.result().accuracy,last?total:0);
    const actions=[[last?'REPLAY':'NEXT SONG',advanceSong]];
    if(queue.length>1)actions.push(['RETRY',retry]);
    actions.push(['BACK',exit]);
    const status=typeof saved==='string'?'<p class="save-status">'+saved+'</p>':'';
    panel(last?'RESULTS':'TRACK CLEAR',actions,details(last&&queue.length>1?total:null)+status);
  }
  function lose(){
    if(state==='lost')return;
    cancelAnimationFrame(raf);audio.pause(true);resetKeys();state='lost';
    Cues.result(false,settings.volume/100);
    const began=performance.now();
    const fall=()=>{
      if(state!=='lost')return;
      run.defeatTime=settings.motion?(performance.now()-began)/1000:1.3;
      view();
      if(settings.motion)raf=requestAnimationFrame(fall);
    };
    fall();
    panel('OFF AIR',[['RETRY',retry],['BACK',exit]],'<p class="sign-off">Game over</p>'+details());
  }
  function pause(){
    if(!['intro','playing'].includes(state))return;
    suspended=state;state='paused';
    cancelAnimationFrame(raf);pickup?.pause();audio.pause();resetKeys();view();
    const keys=settings.keys.map(k=>k.replace(/^Arrow|^Key|^Digit/,'').toUpperCase()).join('   ');
    panel('PAUSED',[['RESUME',resume],['RESTART SONG',retry],['BACK',exit]],
      '<p class="key-row">'+keys+'</p>',true);
  }
  function resume(){
    if(state==='paused'){
      if(suspended==='intro')intro(run.time);
      else{
        graceUntil=run.time+.17;
        play();
      }
    }else if(state==='done')advanceSong();
    else if(state==='lost'||state==='error')retry();
  }
  function tick(){
    if(state!=='intro' && state!=='playing')return;
    const t=timeline();
    if(state==='intro' && t>=-offset)return play();
    // Re-grab any held notes after a pause. Don't turn key-up while unfocused into a miss.
    if(t>=graceUntil && Number.isFinite(graceUntil)){
      run.held.forEach((n,l)=>{if(n && !run.pressed[l])run.release(l,graceUntil);});
      graceUntil=-Infinity;
    }
    run.advance(t);
    if(run.failed)return lose();
    view();raf=requestAnimationFrame(tick);
  }
  function play(){
    state='playing';hidePanel();cancelAnimationFrame(raf);
    stopPickup();
    const token=generation;
    audio.play().catch(error=>{
      if(token===generation && state==='playing' && error.name!=='AbortError')pause();
    });
    tick();
  }
  function intro(remaining){
    state='intro';hidePanel();
    startTime=performance.now()-remaining*1000;
    if(pickup && !document.hidden && document.hasFocus()){
      // On resume seek to the same fraction of the four-beat pickup. A missing
      // count-in or an autoplay restriction must never block the actual song.
      const elapsed=Math.max(0,4*run.chart.period+remaining+offset);
      if(elapsed>.001)pickup.currentTime=elapsed;
      pickup.play().catch(()=>{});
    }
    cancelAnimationFrame(raf);tick();
  }
  function problem(){
    if(state==='off')return;
    state='error';silence();generation++;
    panel('NO SIGNAL',[['RETRY',retry],['BACK',exit]],'<p class="key-row">Check the art and music folders</p>',true);
  }
  function load(){
    const token=++generation;
    silence();
    state='loading';song=queue[index];graceUntil=-Infinity;images=null;
    run=new Battle.Session(Charts.build(song.id,settings.level));
    points.length=index;resetKeys();
    ctx.clearRect(0,0,1600,900);
    panel('TUNING IN',[], '',true);
    if(song.countIn && settings.volume){
      pickup=new Audio(song.countIn);pickup.volume=settings.volume/100;
    }
    const track=audio=new LiveTrack();
    track.onerror=problem;track.onended=complete;
    run.onMiss=(n,kind)=>track.miss(n,kind);
    const audioReady=track.prepare(song,settings.volume/100);
    Cues.prepare(settings.volume/100);
    Promise.all([Stage.load(song),audioReady]).then(([textures])=>{
      if(generation!==token || state!=='loading')return;
      images=textures;
      intro(-4*run.chart.period-offset);
      if(document.hidden || !document.hasFocus())pause();
    }).catch(()=>{if(generation===token)problem();});
  }
  function exit(){
    if(state==='off')return;
    generation++;state='off';silence();resetKeys();images=null;
    curtain.hidden=pauseButton.hidden=true;close();
  }
  function laneFor(code){
    const index=settings.keys.indexOf(code);
    if(index!==-1)return index;
    return defaults.every((k,i)=>settings.keys[i]===k)?extraKeys.indexOf(code):-1;
  }
  function eventTime(event) {
    // A browser may have queued the key while it was painting a frame.
    const delay=performance.now()-event.timeStamp;
    return timeline()-(delay>0 && delay<80?delay/1000:0);
  }
  function down(source,lane,event){
    if(!['intro','playing'].includes(state) || inputs.has(source))return;
    inputs.set(source,lane);
    run.press(lane,eventTime(event));
    if(run.failed)lose();
  }
  function up(source,event){
    const lane=inputs.get(source);
    if(lane===undefined)return;
    inputs.delete(source);
    if(![...inputs.values()].includes(lane)){
      run.release(lane,eventTime(event));
      if(run.failed)lose();
    }
  }
  function key(event){
    const code=event.code;
    const lane=laneFor(code);
    const action=code==='Enter'||code==='NumpadEnter'||(code==='Space'&&lane<0);
    if(!curtain.hidden && code.startsWith('Arrow')){
      const actions=[...curtain.querySelectorAll('button')];
      if(actions.length){
        event.preventDefault();
        const i=Math.max(0,actions.indexOf(event.target));
        const delta=code==='ArrowLeft'||code==='ArrowUp'?-1:1;
        actions[(i+delta+actions.length)%actions.length].focus();
        return;
      }
    }
    if(event.target?.closest?.('#curtain button') && (action||code==='Space'))return;
    if(lane<0 && !action && !['KeyR','Escape'].includes(code))return;
    event.preventDefault();
    if(event.repeat)return;
    if(code==='Escape')exit();
    else if(lane>=0)down(code,lane,event);
    else if(code==='KeyR')retry();
    else if(action)state==='playing'||state==='intro'?pause():resume();
  }
  ['Left','Down','Up','Right'].forEach((label,lane)=>{
    const button=document.createElement('button');button.setAttribute('aria-label',label);
    button.tabIndex=-1;
    button.onpointerdown=e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);
      down(e.pointerId,lane,e);
    };
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>up(e.pointerId,e);
    pads.append(button);
  });
  pauseButton.onclick=pause;
  window.addEventListener('keyup',e=>up(e.code,e));
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});

  return {
    begin(songs,prefs,level,onResult,onExit){
      queue=songs;settings=prefs;difficulty=level;report=onResult;close=onExit;
      offset=(settings.offset||0)/1000;
      index=0;points=[];load();
    },key,exit
  };
})();
