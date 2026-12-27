'use strict';
(async()=>{
  const $=s=>document.querySelector(s);
  const {sheets,index,cue,draw}=CutIns;
  const root='art/portraits/';
  function load(file){
    const i=new Image();
    i.src=root+file+'.png';
    return i.decode().then(()=>i);
  }
  const [plate,...images]=await Promise.all([load('cutin-sky'),...sheets.map(s=>load(s.file))]);
  const canvas=$('figure canvas'), ctx=canvas.getContext('2d');
  const nav=$('nav');
  let id=0, running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let beat=0,last=performance.now(),lastDraw=-1,still=0,bpm=120;
  $('#cells').innerHTML='<i></i>'.repeat(4);
  const dots=[...$('#cells').children];
  const entries=sheets.map((s,i)=>{
    const b=document.createElement('button');
    b.title=s.who+' • '+s.name;
    b.setAttribute('aria-label',b.title);
    const thumb=document.createElement('canvas');
    thumb.width=180;thumb.height=216;
    draw(thumb.getContext('2d'),plate,images[i],i,0,i===1?0:2);
    b.append(thumb);
    b.onclick=()=>select(i);nav.append(b);return b;
  });
  function select(n){
    id=(n+sheets.length)%sheets.length;
    const s=sheets[id];
    if(!running)beat=cue(id,still);
    $('#artist').textContent=s.who;$('#title').textContent=s.name;
    document.documentElement.style.setProperty('--accent',s.color);
    $('#counter').textContent=[id+1,sheets.length].map(n=>String(n).padStart(2,'0')).join(' / ');
    const vox=s.file==='madame-vox';
    $('#all').href=vox?'art/concepts/04-madame-vox.png':root+'loops/cast.gif';
    $('#all').textContent=vox?'Original concept ↗':'Six cut-ins ↗';
    $('#notes').hidden=!vox;
    $('#gif').href=root+'loops/'+s.file+'.gif';
    $('#sheet').href=root+s.file+'.png';
    canvas.setAttribute('aria-label',s.who+' • '+s.name);
    entries.forEach((b,i)=>b.setAttribute('aria-pressed',id===i));
    lastDraw=-1;paint();
  }
  function paint(){
    const pose=running?index(id,beat):still;
    draw(ctx,plate,images[id],id,beat,pose);
    dots.forEach((d,i)=>d.classList.toggle('on',i===pose));
    $('#cells').setAttribute('aria-label','Cel '+(pose+1)+' of 4');
    $('#play').textContent=running?'Pause':'Play';
  }
  function toggle(){
    if(running)still=index(id,beat);
    running=!running;
    paint();
  }
  function step(){
    if(running)toggle();
    still=(still+1)%4;beat=cue(id,still);paint();
  }
  $('#play').onclick=toggle;
  $('#step').onclick=step;
  $('#speed').oninput=e=>{bpm=Number(e.target.value);$('output').value=bpm+' BPM';};
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle();}
    if(e.target.tagName==='INPUT')return;
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();select(id+(e.code==='ArrowRight'?1:-1));}
    if(e.code==='Period')step();
  });
  function tick(t){
    if(running){
      beat=(beat+Math.max(0,t-last)*bpm/60000)%2;
      if(Math.floor(beat*24)!==lastDraw){paint();lastDraw=Math.floor(beat*24);}
    }
    last=t;requestAnimationFrame(tick);
  }
  select(Math.max(0,sheets.findIndex(s=>s.file===location.hash.slice(1))));
  requestAnimationFrame(tick);
})().catch(()=>document.querySelector('h1').textContent='Keep the art folder next to this page.');
