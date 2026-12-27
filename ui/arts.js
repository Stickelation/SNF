'use strict';
// All gallery paths are relative to the game, including when opened from disk.
const Arts=(()=>{
  const section=document.querySelector('#arts');
  const $=sel=>section.querySelector(sel);
  const pane=$('#enlarge'),strip=$('#art-roll'),nav=$('nav'),play=$('#art-motion');
  const number=n=>String(n).padStart(2,'0');
  const portraits=CutIns.sheets.map((p,i)=>({
    name:p.who,caption:p.name,src:'art/portraits/'+p.file+'.png',id:i,color:p.color,
    links:[['Save GIF','art/portraits/loops/'+p.file+'.gif',true],['Pose sheet','art/portraits/'+p.file+'.png',true],
      ['Animation viewer','portraits.html#'+p.file]]
  }));
  const concept=(name,caption,src,cell=false)=>({name,caption,src:'art/'+src+'.png',cell});
  const concepts=[
    concept('The cast','Original poster','concepts/00-cast'),
    concept('All rivals','Pose chart','showcase/Signature-Poses'),
    concept('Zip','Character study','concepts/01-zip'),
    concept('Dead Air','Character study','concepts/02-dead-air'),
    concept('Vee','Character study','concepts/03-vee'),
    concept('Madame Vox','Character study','concepts/04-madame-vox'),
    concept('Madame Vox','Idle poses','stage/vox-bop',true),
    concept('Madame Vox','Vocal poses','concepts/05-vox-notes'),
    ...['air','flux','roxy','jaw','luma'].flatMap(key=>[
      concept(Charts.artists[key],'Idle poses','stage/'+key+'-bop',true),
      concept(Charts.artists[key],'Vocal poses','stage/'+key+'-notes',true)
    ]),
    concept('Zip','Vocal poses','stage/zip-notes',true),
    concept('Zip','Held notes','stage/zip-sustain',true),
    concept('Vee','On the beat','stage/vee-bop',true),
    concept('Vee','Break time','stage/vee-break',true),
    concept('Zip','Off air','stage/zip-down',true),
    concept('Vee','Off air','stage/vee-sad',true)
  ];
  const stages=Charts.list.filter(s=>s.week).map(s=>{
    const poster={rink:'Roller-Rink',eclipse:'Afterglow'}[s.scene];
    return {name:s.name,caption:'Week '+s.week+'  /  '+s.opponent,scene:s.scene,
      src:Stage.files[s.scene],poster:poster?'art/showcase/'+poster+'.png':null,
      links:[['Soundcheck','soundcheck.html#'+s.id]]};
  });
  const extras=[
    {...concept('On the Dial','Menu music','menu/frequency'),links:[['Save theme','music/menu/On-the-Dial.mp3',true],['Soundcheck','soundcheck.html']]},
    {...concept('First lineup','Ink drawings','menu/lineup'),links:[['Pose Lab','pose-lab.html']]},
    concept('Guest stars','Ink drawings','menu/guest-lineup'),
    concept('Second tour','Ink drawings','menu/tour-lineup'),
    concept('Face off','Sticker sheet','menu/faces',true),
    concept('Night shift','Sticker sheet','stage/guest-faces',true),
    concept('Rink to reef','Sticker sheet','stage/tour-faces',true),
    concept('Stargazers','Sticker sheet','stage/moon-faces',true)
  ];
  const albums=[['Portraits',portraits],['Poses',Poses.cast],['Concepts',concepts],['Stages',stages],['Extras',extras]];
  const positions=albums.map(()=>0),selectors=$('#pose-select');
  // Compare the same direction across singers. Vee has her own two moves.
  const pausedPose={singer:0,vee:0};
  let tab=0,token=0,playing=false,frame=0,paint,elapsed=0,last=0,notice;
  const entries=()=>albums[tab][1];
  const wrap=(i,n)=>(i%n+n)%n;
  const img=src=>{
    const image=new Image();
    image.src=src;
    return image.decode().then(()=>image);
  };
  function motion(){
    cancelAnimationFrame(frame);
    play.hidden=!paint;
    play.textContent=playing?'Ⅱ':'▶';
    play.setAttribute('aria-label',playing?'Pause animation':'Play animation');
    if(!paint)return;
    last=performance.now();
    const loop=now=>{
      elapsed+=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
      paint(elapsed);
      if(playing)frame=requestAnimationFrame(loop);
    };
    loop(last);
  }
  function thumbnails(){
    const items=entries(),current=positions[tab];
    const count=items===Poses.cast?items.length:7;
    const start=Math.max(0,Math.min(current-3,items.length-count));
    strip.replaceChildren();
    items.slice(start,start+count).forEach((item,i)=>{
      const b=document.createElement('button');
      b.setAttribute('aria-pressed',String(start+i===current));
      b.title=item.name+' · '+item.caption;
      b.setAttribute('aria-label',b.title);
      b.style.setProperty('--tone',item.color||'#ffebc9');
      const image=new Image();
      image.alt='';
      image.src=item.poster||item.src;
      if(item.id!=null||item.cell)b.className='art-cell';
      b.append(image);
      b.onclick=()=>show(start+i);
      strip.append(b);
    });
  }
  function canvas(w,h){
    const el=document.createElement('canvas');
    el.width=w;el.height=h;
    return el;
  }
  function rehearsal(item,images){
    const art=canvas(1280,720),ctx=art.getContext('2d'),loop=Poses.rehearsal(item);
    const group=item.side===2?'vee':'singer';
    if(!playing)elapsed=loop.seek(pausedPose[group]);
    let selected=-1;
    pane.append(art);
    selectors.hidden=false;
    item.labels.forEach((name,i)=>{
      const button=document.createElement('button');
      button.title=name+' · '+item.titles[i];
      button.setAttribute('aria-label',name);
      if(item.side===2||i===0)button.textContent=name;
      else{
        const icon=canvas(128,128);
        Stage.arrow(icon.getContext('2d'),64,64,i-1,'note');
        button.append(icon);
      }
      button.onclick=()=>{
        playing=false;
        elapsed=loop.seek(i);
        motion();
      };
      selectors.append(button);
    });
    paint=t=>{
      const frame=loop.at(t);
      if(selected!==frame.index){
        selected=frame.index;
        pausedPose[group]=selected;
        $('#art-sub').textContent=item.titles[selected];
        [...selectors.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
      }
      Poses.draw(ctx,images,item,frame,t);
    };
  }
  async function show(index){
    const rev=++token;
    const items=entries(),i=positions[tab]=wrap(index,items.length);
    const item=items[i],badge=number(i+1)+' / '+number(items.length);
    cancelAnimationFrame(frame);
    elapsed=0;paint=null;play.hidden=true;
    selectors.replaceChildren();selectors.hidden=true;
    pane.replaceChildren();
    pane.setAttribute('aria-busy','true');
    pane.classList.toggle('art-print',item.id!=null);
    section.style.setProperty('--accent',item.color||['#ffd051','#ff8abd','#65f5ee','#ff8abd','#ffdf48'][tab]);
    $('#art-count').textContent=badge;
    $('#art-name').textContent=item.name;
    $('#art-sub').textContent=item.caption;
    $('#art-actions').replaceChildren();
    const links=[...(item.links||[])];
    if(item.id==null && !item.sheets)links.unshift(['Save PNG',item.poster||item.src,true]);
    for(const [name,url,save] of links){
      const a=document.createElement('a');
      // The site displays lighter sheets but retains the original downloads.
      a.href=save?url.replace(/\.webp$/,'.png'):url;a.textContent=name;
      if(save)a.download='';
      $('#art-actions').append(a);
    }
    thumbnails();
    try{
      if(item.sheets){
        const pairs=await Promise.all([item.scene,...item.sheets].map(async key=>[key,await img(Stage.files[key])]));
        if(rev!==token)return;
        rehearsal(item,Object.fromEntries(pairs));
        pane.setAttribute('aria-busy','false');motion();
        return;
      }
      const [image,bg]=await Promise.all([img(item.src),item.id!=null?img('art/portraits/cutin-sky.png'):null]);
      if(rev!==token)return;
      if(item.id!=null){
        const art=canvas(600,720),ctx=art.getContext('2d');
        // Two still drawings flank the animated print.
        for(const [pose,side] of [[0,'left'],[2,'right']]){
          const still=canvas(600,720);
          still.className='study '+side;
          CutIns.character(still.getContext('2d'),image,item.id,pose);
          pane.append(still);
        }
        art.className='print';pane.append(art);
        paint=t=>CutIns.draw(ctx,bg,image,item.id,t);
      }else if(item.poster){
        const art=canvas(image.width,image.height),ctx=art.getContext('2d');
        const imgs={[item.scene]:image};
        pane.append(art);
        paint=t=>Stage.backdrop(ctx,imgs,item.scene,t);
      }else{
        image.alt=item.name+' · '+item.caption;pane.append(image);
      }
      pane.setAttribute('aria-busy','false');motion();
    }catch{
      if(rev===token){pane.setAttribute('aria-busy','false');notice('Could not open this artwork.');}
    }
  }
  function collection(next){
    tab=wrap(next,albums.length);
    [...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
    show(positions[tab]);
  }
  albums.forEach(([name],i)=>{
    const button=document.createElement('button');
    button.textContent=name;button.onclick=()=>collection(i);
    nav.append(button);
  });
  function move(dir){show(positions[tab]+dir);}
  function zoom(){
    const large=section.classList.toggle('expanded');
    pane.setAttribute('aria-expanded',String(large));
    pane.setAttribute('aria-label',large?'Return to Arts':'View artwork full size');
  }
  function shrink(){
    if(!section.classList.contains('expanded'))return false;
    zoom();return true;
  }
  function key(e){
    const k=e.code;
    if(['Enter','NumpadEnter','Space'].includes(k)&&e.target.closest?.('button,a'))return true;
    if(['ArrowRight','ArrowLeft','KeyA','KeyD'].includes(k))move(['ArrowLeft','KeyA'].includes(k)?-1:1);
    else if(['ArrowUp','ArrowDown','KeyW','KeyS'].includes(k)){
      shrink();collection(tab+(['ArrowUp','KeyW'].includes(k)?-1:1));
    }else if(k==='Space'&&paint){if(!e.repeat)play.click();}
    else return false;
    e.preventDefault();return true;
  }
  pane.onclick=zoom;
  play.onclick=()=>{playing=!playing;motion();};
  $('#art-prev').onclick=()=>move(-1);
  $('#art-next').onclick=()=>move(1);
  function close(){
    token++;cancelAnimationFrame(frame);paint=null;shrink();
    pane.replaceChildren();strip.replaceChildren();selectors.replaceChildren();
  }
  function open(motionEnabled,send,poseKey){
    playing=motionEnabled;notice=send;
    if(poseKey){
      tab=albums.findIndex(([,items])=>items===Poses.cast);
      positions[tab]=Math.max(0,Poses.cast.findIndex(item=>item.key===poseKey));
    }
    collection(tab);
  }
  return {open,close,zoom,shrink,move,key};
})();
