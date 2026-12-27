'use strict';
// Canvas and the offline frame exporter share the very same stage renderer.
const Stage = ((battle) => {
  const rink=typeof module!=='undefined'?require('./rink.js'):Rink;
  const trails=typeof module!=='undefined'?require('./trails.js'):Trails;
  const shared=['zip-bop','zip-wind','zip-notes','zip-flub','vee-bop','count','grades','faces','zip-down','vee-sad','moon-faces'];
  const rivals={
    air:['air-bop','air-wind','air-notes'],
    flux:['flux-bop','flux-wind','flux-notes','guest-faces'],
    vox:['vox-bop','vox-left','vox-down','vox-up','vox-right','guest-faces'],
    roxy:['roxy-bop','roxy-wind','roxy-notes','tour-faces'],
    jaw:['jaw-bop','jaw-wind','jaw-notes','tour-faces'],
    luma:['luma-bop','luma-wind','luma-notes']
  };
  const plates=['rooftop','transmission','tower','platform','carriage','tunnel','marquee','runway','arena',
    'rink','boardwalk','derby','jetty','arcade','wreck','garden','orbits','eclipse'];
  const names=[...shared,...Object.values(rivals).flat(),...plates];
  function needed(song){
    return [...shared,...rivals[song.rival],song.scene];
  }
  // Keep only the current cast and backdrop resident. A failed or superseded
  // load cannot mutate another scene while it is drawing.
  const cache=new Map();
  function load(song){
    const keys=needed(song);
    for(const key of cache.keys())if(!keys.includes(key))cache.delete(key);
    return Promise.all(keys.map(async key=>{
      if(!cache.has(key)){
        const img=new Image();
        img.src=files[key];
        const task=img.decode().then(()=>img).catch(error=>{
          if(cache.get(key)===task)cache.delete(key);
          throw error;
        });
        cache.set(key,task);
      }
      return [key,await cache.get(key)];
    })).then(Object.fromEntries);
  }
  const files=Object.fromEntries(names.map(s=>[s,(s==='faces'?'art/menu/':'art/stage/')+s+'.png']));
  // Left, top, right, bottom, anchor between feet, display scale. Drawings
  // cross the middle of several sheets. These cuts preserve every antenna and hand.
  const cels={
    'roxy-bop':[[92,34,527,630,325,.772],[681,5,1128,629,907,.767],[79,631,516,1254,306,.79],[666,651,1109,1254,892,.764]],
    'roxy-wind':[[59,10,541,629,335,.78],[678,18,1153,629,908,.75],[40,630,544,1254,327,.804],[667,659,1220,1254,919,.77]],
    'roxy-notes':[[4,3,568,613,367,.80],[687,29,1187,613,899,.74],[24,622,552,1251,339,.846],[626,670,1254,1251,875,.773]],
    'jaw-bop':[[18,21,589,616,328,.813],[635,5,1186,617,935,.82],[40,625,585,1254,326,.825],[626,661,1188,1254,933,.823]],
    'jaw-wind':[[19,5,601,617,352,.823],[627,35,1226,617,929,.829],[54,630,588,1253,346,.86],[620,659,1241,1254,926,.81]],
    'jaw-notes':[[0,11,600,608,356,.87],[649,69,1226,609,942,.831],[68,625,573,1253,330,.88],[603,714,1254,1253,874,.84]],
    'luma-bop':[[116,33,526,610,343,.831],[675,5,1091,609,916,.823],[103,629,510,1241,331,.832],[679,662,1095,1241,921,.812]],
    'luma-wind':[[78,2,517,622,325,.798],[701,46,1138,622,931,.793],[90,629,529,1249,318,.838],[650,653,1173,1249,911,.806]],
    'luma-notes':[[13,10,590,604,374,.854],[713,88,1158,605,908,.813],[80,630,501,1249,312,.862],[569,703,1227,1248,852,.81]],
    'zip-down':[[69,12,617,624,303,.725],[631,42,1208,621,944,.66],[33,670,594,1231,371,.622],[658,701,1219,1239,999,.617]],
    'vee-sad':[[90,3,568,622,320,.736],[664,3,1145,622,914,.736],[81,624,569,1243,319,.736],[665,631,1143,1243,915,.736]],
    'zip-bop':[[59,114,604,611,340,.718],[667,33,1193,611,937,.718],[71,632,571,1240,317,.725],[649,685,1198,1238,930,.711]],
    'zip-wind':[[76,42,571,613,339,.732],[706,65,1184,613,944,.699],[114,640,551,1225,330,.764],[670,655,1178,1223,902,.741]],
    'zip-notes':[[20,58,626,582,384,.748],[662,101,1204,585,937,.695],[54,617,558,1235,280,.776],[587,678,1236,1234,847,.724]],
    'zip-flub':[[64,39,571,635,302,.718],[704,21,1176,636,954,.7],[65,662,581,1246,322,.704],[678,697,1198,1243,940,.684]],
    'air-bop':[[150,59,506,593,314,.886],[735,3,1065,596,917,.886],[167,597,465,1241,311,.881],[752,628,1061,1242,913,.884]],
    'air-wind':[[101,10,492,606,354,.876],[713,121,1086,607,902,.925],[143,639,498,1233,345,.948],[707,684,1166,1233,869,.923]],
    'air-notes':[[19,1,539,605,324,.874],[694,80,1166,604,938,.813],[39,619,499,1241,344,.959],[647,681,1200,1232,881,.898]],
    'vee-bop':[[102,11,561,616,313,.745],[696,1,1179,616,912,.732],[83,644,561,1231,317,.746],[675,629,1146,1231,928,.723]],
    'flux-bop':[[105,68,566,610,325,.778],[672,7,1123,610,901,.78],[92,617,544,1251,327,.777],[678,669,1125,1251,902,.78]],
    'flux-wind':[[97,9,571,614,333,.775],[682,28,1147,614,917,.753],[81,629,551,1251,317,.795],[632,666,1201,1250,863,.775]],
    'flux-notes':[[34,44,563,613,326,.802],[653,118,1188,613,923,.77],[89,640,565,1240,325,.874],[619,722,1234,1240,862,.813]],
    'vox-bop':[[130,43,544,608,329,.92],[714,13,1082,608,905,.92],[121,621,496,1235,319,.927],[701,647,1091,1235,906,.922]],
    'vox-left':[[111,6,521,618,346,.89],[694,8,1118,618,949,.881],[37,654,597,1247,363,.885],[738,637,1133,1248,928,.895]],
    'vox-down':[[140,14,534,607,324,.904],[710,84,1129,607,891,.909],[112,773,551,1238,335,.897],[703,691,1105,1238,895,.899]],
    'vox-up':[[131,14,516,605,338,.918],[706,2,1090,606,902,.949],[44,629,475,1235,338,.996],[708,651,1097,1236,915,.953]],
    'vox-right':[[135,30,519,614,350,.906],[707,47,1172,608,915,.928],[73,714,655,1231,294,.946],[748,645,1184,1230,921,.908]],
    'guest-faces':[[22,72,610,592],[633,44,1236,609],[22,672,610,1197],[633,643,1236,1210]],
    'tour-faces':[[9,63,641,605],[643,94,1241,609],[9,665,641,1211],[643,693,1242,1211]],
    'moon-faces':[[49,71,600,613],[637,100,1209,613],[49,646,600,1187],[637,674,1209,1187]],
    'count':[[8,29,759,506],[776,27,1532,515],[8,528,719,1024],[751,535,1536,1024]],
    'grades':[[8,20,754,521],[755,26,1531,521],[5,524,735,1024],[736,523,1536,1024]],
    'faces':[[25,139,643,677],[659,62,1222,656],[29,725,622,1207],[663,798,1217,1172]]
  };
  const floor=746,target=107,left=157,step=154,shift=824;
  const entry=844;
  const scrollSpeed=chart=>[426,558,690][chart.level]*Math.min(1.23,Math.sqrt(chart.bpm/110));
  // Stage positions and shadow radii by side. Camera tests share these marks.
  const marks=[[343,floor,175],[1257,floor,205],[800,697,188]];
  const laneX=(side,lane)=>left+shift*side+step*lane;
  const color=['#cf72ec','#13defb','#2bec79','#ff4c69'];
  const dark=['#8749b9','#2696de','#16a25b','#cc2751'];
  const rotate=[-Math.PI/2,Math.PI,0,Math.PI/2];
  const cap=(x,hi=1)=>Math.max(0,Math.min(hi,x));
  const path=(c,p)=>{
    c.beginPath();
    for(let i=0;i<p.length;i+=2)i?c.lineTo(p[i],p[i+1]):c.moveTo(p[i],p[i+1]);
    c.closePath();
  };
  function poly(c,p,fill,border,line=1) {
    path(c,p);
    if(fill){c.fillStyle=fill;c.fill();}
    if(border){c.lineWidth=line;c.strokeStyle=border;c.stroke();}
  }
  function oval(c,x,y,w,h,fill) {
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function text(c,str,x,y,size,fill='#fff',align='center',font='Arial Black, sans-serif') {
    c.textAlign=align;c.font='900 '+size+'px '+font;c.lineJoin='round';
    c.lineWidth=Math.max(4.5,size*.18);c.strokeStyle='#100919';c.strokeText(str,x,y);
    c.fillStyle=fill;c.fillText(str,x,y);
  }
  function sticker(c,imgs,sheet,index,x,y,w,angle=0) {
    const [l,t,r,b]=cels[sheet][index],h=w*(b-t)/(r-l);
    c.save();c.translate(x,y);if(angle)c.rotate(angle);
    c.drawImage(imgs[sheet],l,t,r-l,b-t,-w/2,-h/2,w,h);c.restore();
  }
  function performer(c,imgs,session,side,x,y,motion) {
    const [sheet,i]=battle.pose(session,side,session.time,motion);
    const [l,t,r,b,anchor,z]=cels[sheet][i];
    c.drawImage(imgs[sheet],l,t,r-l,b-t,x+(l-anchor)*z,y-(b-t-5)*z,(r-l)*z,(b-t)*z);
  }

  // Coordinates for lights and reflections live in the plate's own pixel space.
  function skyline(c,t,p) {
    c.save();c.globalCompositeOperation='screen';
    const r=33+p*29;
    const light=c.createRadialGradient(1407,62,1,1407,62,r);
    light.addColorStop(0,'#fff497');light.addColorStop(.3,'#ff5a46c0');light.addColorStop(1,'#f63a1500');
    oval(c,1407,62,r,r,light);
    for(let i=0;i<3;i++){
      const cycle=(t*.63+i/3+3)%1;
      c.lineWidth=4;c.strokeStyle='rgba(255,229,141,'+(1-cycle)*.73+')';
      for(let a of [0,Math.PI]){
        c.beginPath();c.arc(1407,64,58+cycle*158,a-.4,a+.4);c.stroke();
      }
    }
    c.restore();
    // Drifting confetti in the backlight, looping independent of framerate.
    for(let i=0;i<18;i++){
      const x=(3000+i*713-t*(21+i*1.2))%2200;
      const y=132+((i*271+Math.cos(t*.86+i*2.2)*38+340)%470);
      c.save();c.translate(x,y);c.rotate(t*1.45+i*.9);
      c.fillStyle=i%3?'#ffe995c7':'#e52068bd';c.fillRect(-5,-2,11,4);c.restore();
    }
  }

  function studio(c,beat,p) {
    c.save();c.globalCompositeOperation='screen';
    for(const [x,y,a,w,h] of [[1186,399,-.22,110,96],[1444,555,-.26,102,83],[365,583,.15,77,74],[1012,246,-.29,50,46],[340,311,.13,53,51]]) {
      c.save();c.translate(x,y);c.rotate(a);
      for(let j=0;j<6;j++){
        const d=cap(.48+.28*Math.sin(x+j*2.8+beat*1.57)+.21*p);
        for(let k=0;k<d*7;k++){
          c.fillStyle=k>4?'#ff69f3ba':'#26fafaaf';c.fillRect(w*(-.43+j*.15),h*(.35-k*.115),w*.108,-h*.077);
        }
      }
      c.restore();
    }
    c.beginPath();c.roundRect(556,307,349,255,58);c.clip();
    c.fillStyle='#5af6fe42';
    const y=295+((beat+32)*90)%284;c.fillRect(545,y,383,10);
    for(let i=0;i<20;i++)c.fillRect(545,300+i*14,383,1);
    c.restore();
  }

  function gleam(c,x,y,r,ink){
    if(r<1)return;
    c.save();c.translate(x,y);c.rotate(.23);c.scale(r,r);
    poly(c,[0,-1,.12,-.16,.82,0,.12,.16,0,1,-.12,.16,-.82,0,-.12,-.16],ink);
    c.restore();
  }
  function lights(c,scene,t,beat,p){
    c.save();c.globalCompositeOperation='screen';
    if(scene==='tower'){
      // A furnace glow behind the clouds. The antenna fires on the downbeat.
      const power=Math.pow(1-((beat/4%1+1)%1),10);
      const sky=c.createRadialGradient(1038,42,1,1038,42,540);
      sky.addColorStop(0,'rgba(255,148,96,'+power*.47+')');sky.addColorStop(1,'#cc181e00');
      c.fillStyle=sky;c.fillRect(490,0,1100,590);
      gleam(c,1396,82,24+39*p,'#ffd655');
      for(let j=0;j<2;j++)gleam(c,j?1704:90,689,19+19*(1-p),'#fe9225');
    }else if(scene==='platform'){
      // An arriving train throws a chain of lit windows across the tiles.
      const drift=(t*.137+5)%1;
      c.save();c.beginPath();c.rect(425,271,966,340);c.clip();
      for(let j=0;j<7;j++){
        const x=1610-drift*2890+225*j;
        poly(c,[x,245,x+175,245,x+96,606,x-80,606],'#13dbdb2a');
      }
      c.restore();
      c.fillStyle='rgba(255,247,80,'+p*.37+')';c.fillRect(478,119,660,32);
      gleam(c,1696,326,22+21*p,'#ff60df');
    }else if(scene==='carriage'){
      // Windows use the angle of each door frame as a mask.
      for(const quad of [[135,243,397,243,352,432,129,432],[447,244,693,244,689,434,394,434],
        [775,251,850,251,850,425,775,425],[946,251,1022,251,1022,424,946,424],
        [1127,244,1420,244,1363,426,1114,425],[1469,244,1682,244,1682,426,1418,425]]){
        c.save();path(c,quad);c.clip();
        for(let j=0;j<12;j++){
          const x=1835-((t*1180+50000+j*204)%2220);
          c.fillStyle=j%2?'#12d9ff5e':'#ffe378a8';
          c.fillRect(x,288+j*37%93,138,8);c.fillRect(x+15,306+j*37%93,89,4);
        }
        c.restore();
      }
    }else if(scene==='tunnel'){
      for(let j=0;j<27;j++){
        const x=160+(j*514%1440)+28*Math.sin(t*1.63+j);
        const y=570-(t*(29+(j*97%29))+j*103+290)%630;
        const r=3+(j*11%13);
        c.strokeStyle='#bcfcff8c';c.lineWidth=2;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
        oval(c,x-r*.4,y-r*.4,r*.21,r*.21,'#fff9');
      }
      gleam(c,181,442,32+p*21,'#ff4888');
    }else if(scene==='rink'){
      // Slow reflections from the mirror ball, above the booth.
      for(let j=0;j<9;j++){
        const a=t*.72+j*2.47,x=886+Math.sin(a)*84,y=87+Math.cos(a*.65)*62;
        gleam(c,x,y,15*Math.max(0,Math.sin(a*2))**3,'#fff5be');
      }
    }else if(['garden','orbits','eclipse'].includes(scene)){
      for(let j=0;j<15;j++){
        const x=100+j*347%1574,y=45+j*131%300;
        gleam(c,x,y,14*Math.max(0,Math.sin(t*1.38+j*1.9))**3,'#fffad7');
      }
    }else if(['jetty','wreck','boardwalk'].includes(scene)){
      for(let j=0;j<14;j++){
        const x=120+j*253%1500,y=719+j*43%149;
        oval(c,x+8*Math.sin(t+j),y,10+8*Math.sin(t*2+j),1.6,'#fffbcc57');
      }
    }else if(scene==='arcade'||scene==='derby'){
      for(const x of [180,1594]){
        const glow=c.createRadialGradient(x,165,1,x,165,320);
        glow.addColorStop(0,'rgba(255,82,201,'+(.14+.06*Math.sin(t*3.1+x))+')');
        glow.addColorStop(1,'#f34db600');c.fillStyle=glow;c.fillRect(x-320,0,640,490);
      }
    }else{
      const amber=scene==='marquee';
      if(scene==='arena'||amber){
        for(const k of [-1,1]){
          const x=886+580*k, y=amber?97:84, dx=x-k*(516+230*Math.sin(t*1.53));
          const beam=c.createLinearGradient(x,y,x,671);
          beam.addColorStop(0,amber?'#ffda4f59':'#fa4db993');beam.addColorStop(1,'#ffa42500');
          poly(c,[x-10,y,x+10,y,dx+184,716,dx-184,716],beam);
        }
      }
      if(amber){
        for(let j=0;j<2;j++){
          gleam(c,j?1645:135,497,20+27*p,'#ffeb77');
          gleam(c,j?1368:403,328,21+23*(1-p),'#ffeb77');
        }
      }else{
        const points=scene==='arena' ? [[672,127],[904,97],[971,41],[801,44],[886,197],[578,122],[1028,155]]
          : [[804,45],[879,175],[968,80],[450,256],[1122,236],[78,95],[1695,117]];
        for(const [k,[x,y]] of points.entries())gleam(c,x,y,47*Math.max(0,Math.cos(t*3.8+k*2.34))**6,'#fff');
        if(scene==='arena'){
          for(let j=0;j<50;j++){
            const x=328+j*197%1114, y=336+j*47%241;
            const r=3+3*Math.cos(j+beat*1.57);
            oval(c,x,y,r,r,'#ffd456cd');
          }
        }else{
          const r=(Math.floor(beat+4)%4===0?p:0)*110;
          if(r)gleam(c,294,406,r,'#fff');
        }
      }
    }
    c.restore();
  }

  function backdrop(c,imgs,scene,t) {
    c.drawImage(imgs[scene],0,0);
    if(scene==='rink')rink.draw(c,t);
    if(scene==='eclipse')trails.draw(c,t);
  }
  function scenery(c,imgs,run,cam,motion) {
    const t=run.time,beat=t/run.chart.period;
    const {scene,drop}=run.chart, night=scene==='transmission';
    const bg=imgs[scene];
    const s=(night?1770:1836)/bg.width;
    const z=1+Math.max(0,cam.zoom-1)*.69;
    c.save();c.translate(800+cam.pan*.5,480);
    c.scale(s*z,s*z);c.translate(-bg.width/2,-(night?560:464));
    backdrop(c,imgs,scene,motion?t:0);
    if(motion){
      if(night)studio(c,beat,cam.pulse**2);
      else if(scene==='rooftop')skyline(c,t,cam.pulse**3);
      else lights(c,scene,t,beat,cam.pulse**2);
    }
    c.restore();
    // Lights fall as the mix drops out for the break.
    let shade={rooftop:.085,transmission:.23,tower:.17,platform:.12,carriage:.19,
      tunnel:.20,marquee:.22,runway:.23,arena:.20,rink:.21,boardwalk:.17,derby:.20,
      jetty:.18,arcade:.19,wreck:.18,garden:.16,orbits:.19,eclipse:.19}[scene];
    if(motion){
      const bar=beat/4;
      if(bar>=drop[0] && bar<drop[1])shade+=.12*(1-cam.pulse);
      shade-=.034*cam.pulse**4;
    }
    c.fillStyle='rgba(20,4,36,'+shade+')';c.fillRect(0,0,1600,900);
    c.save();c.translate(800+cam.pan,494);
    c.scale(cam.zoom,cam.zoom);c.translate(-800,-494);
    for(const [x,y,w] of marks){
      oval(c,x,y+1,w,21,night?'#08031cad':'#42183a73');
      oval(c,x,y+1,w*.84,13,'#230b2b5c');
    }
    for(const side of [2,0,1]){
      const [x,y]=marks[side];
      performer(c,imgs,run,side,x,y,motion);
    }
    c.restore();
    const tint=c.createLinearGradient(0,0,0,900);
    tint.addColorStop(0,'#08041787');tint.addColorStop(.26,'#10021b00');
    tint.addColorStop(.79,'#09061200');tint.addColorStop(1,'#0b0119bb');
    c.fillStyle=tint;c.fillRect(0,0,1600,900);
  }
  const arrowShape=[0,-54,54,0,34,20,21,7,21,49,-21,49,-21,7,-34,20,-54,0];
  function arrow(c,x,y,lane,kind,z=1) {
    const grey=kind==='pad',pressed=kind==='pressed',hit=kind==='hit';
    const face=grey?'#94acbc':pressed?'#536579':hit?'#fff':color[lane];
    const bevel=grey?'#59627b':pressed?'#303047':dark[lane];
    c.save();c.translate(x,y);c.rotate(rotate[lane]);c.scale(z,z);
    c.lineJoin='round';
    if(hit)poly(c,arrowShape,null,color[lane],18);
    poly(c,arrowShape,face,'#100d1e',8);
    poly(c,[-48,-1,0,-48,48,-1,34,13,0,-22,-34,13],grey?'#c0d5dc':pressed?'#8196a8':hit?color[lane]:'#ffffff5a');
    poly(c,[-47,1,-34,13,0,-22,34,13,47,1,34,-1,0,-36,-34,-1],grey?'#a3b8c6':'#ffffff39');
    poly(c,[-17,45,-8,35,9,35,9,-5,17,3,17,45],bevel);
    poly(c,[-17,0,-10,-7,-10,34,-17,43],grey?'#adc9cf':'#ffffff5b');
    if(grey||pressed){
      poly(c,[-32,-1,0,-33,32,-1,29,2,0,-24,-29,2],'#424c65');
      poly(c,[-10,-3,0,-13,10,-3,10,33,-10,33],pressed?'#44425a':'#758aa0');
    }else{
      poly(c,[-42,-4,-4,-41,-13,-27,-39,-2],'#fff8');
      poly(c,[-9,34,8,34,15,43,-16,43],'#03011732');
    }
    c.restore();
  }

  function trail(c,x,y,end,lane,active,dim,player) {
    const top=Math.max(target,y),h=end-top;
    if(h<=0 || top>920)return;
    // Keep the player's input cues bright over the studio floor. The opponent's
    // holds can stay translucent so his expression shows through a long note.
    c.save();c.globalAlpha*=dim?.24:player?(active?.91:.86):(active?.63:.57);
    const band=c.createLinearGradient(x-19,0,x+19,0);
    const core=active?'#fff':color[lane];
    for(const [p,ink] of [[0,dark[lane]],[.14,dark[lane]],[.15,'#fff'],[.26,core],[.8,core],[.81,dark[lane]],[1,dark[lane]]])band.addColorStop(p,ink);
    c.fillStyle=band;c.strokeStyle='#10091a';c.lineWidth=7;
    c.beginPath();c.roundRect(x-19,top-3,38,h+14,[1,1,18,18]);c.fill();c.stroke();
    c.restore();
  }

  function sparks(c,x,y,lane,d) {
    const r=45+d*71;
    c.save();c.translate(x,y);c.globalAlpha=cap(1-d*d);
    for(let i=0;i<7;i++){
      c.save();c.rotate(i*2*Math.PI/7+lane*.56+d*.32);
      const h=r*(i%2?.9:1),w=10*(1-d)+2;
      poly(c,[0,-h-w*2.2,w,-h,0,-h+w*2,-w,-h],i%3?color[lane]:'#fff','#211231',3);
      c.restore();
    }
    c.restore();
  }

  const keyName=k=>({Comma:',',Period:'.',Semicolon:';',Slash:'/'}[k]||k.replace(/^Key|^Digit|^Arrow/,'').toUpperCase());
  function pads(c,run,prefs) {
    const t=run.time;
    const speed=scrollSpeed(run.chart);
    const help=t<0 || run.chart.id==='tutorial';
    const standard=prefs.keys.every((k,i)=>k===['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'][i]);
    c.save();c.beginPath();c.rect(0,0,1600,784);c.clip();
    if(t<0 || (run.chart.id==='tutorial' && t<4)){
      c.save();c.translate(807,106);c.rotate(-.065);
      poly(c,[-73,-31,28,-31,28,-51,85,1,28,49,28,29,-73,29], '#ffda37','#0d0816',9);
      text(c,'YOU',-12,13,36,'#fff');c.restore();
    }
    // Every visible tail sits under its head, including partially completed holds.
    for(const n of run.notes) {
      if(n.t>t+825/speed)break;
      if(n.end<=n.t || n.end<=t)continue;
      const y=target+(n.t-t)*speed;
      trail(c,laneX(n.side,n.lane),y,target+(n.end-t)*speed,n.lane,n.state==='held'||n.state==='hit',n.state==='miss',n.side);
    }
    for(let side=0;side<2;side++)for(let lane=0;lane<4;lane++){
      const x=laneX(side,lane),light=run.lights[side][lane],age=t-light.at;
      const held=t<light.until && age>=0;
      const pressed=side && run.pressed[lane];
      const z=held ? 1+(prefs.motion?.18*cap(1-age/.13):0):pressed?.9:1;
      arrow(c,x,target,lane,held?'hit':pressed?'pressed':'pad',z);
      if (side && age>=0 && age<.236 && !light.grade && prefs.motion) sparks(c,x,target,lane,age/.236);
      if (side && (help || !standard)){
        const key=keyName(prefs.keys[lane])+(standard?' / '+'DFJK'[lane]:'');
        text(c,key,x,31,22,'#fff','center','Consolas,monospace');
      }
    }
    for(const n of run.notes){
      const y=target+(n.t-t)*speed;
      if(y>=entry)break;
      if(y< -62 || n.state==='hit' || n.state==='held') continue;
      c.globalAlpha=cap((828-y)/115)*(n.state==='miss'?.25:1);
      arrow(c,laneX(n.side,n.lane),y,n.lane,'note');
      c.globalAlpha=1;
    }
    c.restore();
  }

  // Give the last singer time to settle. Clear the sign before an arrow
  // can appear, including the longer approach on Easy. Skip brief flashes.
  function breakAt(chart,t) {
    const gap=chart.breaks.find(b=>t>=b.start && t<b.end);
    if(!gap)return null;
    const start=gap.start+.16,end=gap.end-(entry-target)/scrollSpeed(chart);
    if(end-start<.6 || t<start || t>=end)return null;
    return {start,end};
  }

  // Hand-cut lettering in the same ink and offset shadow as the count-in.
  // Each counter is a separate shape so the silhouette stays crisp at any scale.
  const sign=[
    [[-4,7,35,-4,49,6,45,24,36,31,50,36,44,57,2,75,6,23],
      [18,17,32,12,31,20,17,28],[16,41,33,35,30,46,15,54]],
    [[46,10,82,0,97,12,89,32,76,39,94,59,76,70,62,47,59,64,44,72,51,25],
      [68,17,82,13,77,25,65,32]],
    [[96,13,135,1,132,19,112,24,110,31,129,26,126,41,108,47,107,54,131,45,128,61,88,74]],
    [[124,73,151,12,169,-5,183,61,166,71,164,55,146,61,142,69],
      [151,46,160,23,162,41]],
    [[179,11,199,3,195,27,221,0,235,10,205,35,227,61,207,73,191,47,187,65,171,73,183,24]],
    [[222,48,237,-6,257,0,235,46]],[[218,70,221,55,236,51,233,67,221,74]]
  ];
  function breakSign(c,cue,t,motion) {
    // Stay between the inner arrows and above Vee, including the tall
    // side pose during the camera move on Third Rail.
    const ink='#0c0816', scale=.88;
    c.save();c.translate(797,151);c.rotate(-.044);
    if(motion){
      const enter=cap((t-cue.start)/.115);
      c.globalAlpha=Math.min(enter,cap((cue.end-t)/.14));
      const pop=1+.045*(1-enter)**2;c.scale(pop,pop);
    }
    c.scale(scale,scale);c.transform(1,0,-.06,1,-123,-33);
    const paint=c.createLinearGradient(0,0,0,66);
    paint.addColorStop(0,'#fff');paint.addColorStop(.5,'#fff');
    paint.addColorStop(.51,'#acfcff');paint.addColorStop(1,'#26e9ff');
    for(const [dy,face,width] of [[9,ink,14],[0,ink,13],[8,'#fe3496',4],[0,paint,4]]){
      c.save();c.translate(0,dy);
      for(const [outline,...holes] of sign){
        poly(c,outline,face,ink,width);
        for(const hole of holes)poly(c,hole,ink);
      }
      c.restore();
    }
    c.restore();
  }
  function feedback(c,imgs,run,prefs) {
    const t=run.time, beat=t/run.chart.period;
    if (t<0) {
      const phase=beat-Math.floor(beat);
      const index=Math.floor(beat)+3;
      if(index>=0){
        const size=([570,500,454][index])*(prefs.motion?1+.12*(1-phase)**5:1);
        c.save();c.globalAlpha=cap((1-phase)*4);
        sticker(c,imgs,'count',index,800,414,size);c.restore();
      }
      return;
    }
    const cue=breakAt(run.chart,t);
    if(cue && !run.failed){
      breakSign(c,cue,t,prefs.motion);
      return;
    }
    const v=run.verdict;
    if(!v || t<v.at || t-v.at>.55)return;
    const age=t-v.at, miss=v.grade===3;
    const amount=prefs.motion?cap(1-age/.13):0;
    // Use the open space between the two receptors. Faces move under
    // the camera, so anchoring to the rival can hide an entire gesture.
    const x=800,y=164+(prefs.motion?amount*17-age*45:0);
    c.save();c.globalAlpha=cap((.55-age)*6);
    sticker(c,imgs,'grades',v.grade,x,y,(miss?188:178)*(1+.13*amount),-.09);
    if(!miss && v.combo>=2){
      const digits=String(v.combo).padStart(3,'0');
      c.save();c.translate(x+10,y+78);c.rotate(-.07);
      for(let i=0;i<digits.length;i++){
        c.save();c.translate(34*(i-1),i===1?4:0);c.rotate([-.08,.05,.12][i]);
        c.transform(1,0,-.09,1,0,0);
        text(c,digits[i],0,9,54,'white','center','Impact, Arial Black, sans-serif');c.restore();
      }
      c.restore();
    }
    if (!miss && Math.abs(v.ms)>45)text(c,(v.ms>0?'LATE ':'EARLY ')+Math.abs(v.ms)+'ms',x,y+134,22,'#fff5a8');
    if (v.kind==='drop')text(c,'HOLD TO THE END',x,y+84,22,'#fff5a8');
    c.restore();
  }

  function status(c,imgs,run,prefs,song,cam) {
    const health=run.health,plate=815;
    const mark=800+(0.5-health)*794;
    c.fillStyle='#0b0715';c.fillRect(374,plate-17,852,34);
    c.fillStyle='#ff2846';c.fillRect(380,plate-11,840,22);
    c.fillStyle='#4cfa4a';c.fillRect(mark,plate-11,1220-mark,22);
    c.fillStyle='#ffffff35';c.fillRect(380,plate-11,840,5);
    const bump=cam.pulse**4;
    c.imageSmoothingEnabled=false;
    const foe=run.chart.rival;
    const [sheet,cell]={air:['faces',1],flux:['guest-faces',0],vox:['guest-faces',1],
      roxy:['tour-faces',0],jaw:['tour-faces',1],luma:['moon-faces',0]}[foe];
    sticker(c,imgs,sheet,cell+(foe!=='air'&&health>.85?2:0),mark-49,plate-19,93+13*bump,-.06*bump);
    const upset=run.time-run.missAt<.34 || health<.19;
    sticker(c,imgs,upset?'moon-faces':'faces',upset?3:2,mark+53,plate-17,106+16*bump,.08*bump);
    c.imageSmoothingEnabled=true;
    const acc=run.hits+run.misses+run.strays?run.accuracy.toFixed(1)+'%':'--';
    const line='Score: '+run.score+'   |   Misses: '+(run.misses+run.strays)+'   |   Accuracy: '+acc;
    text(c,line,800,880,25,'#fff','center','Consolas,monospace');
    text(c,song.name.toUpperCase(),94,847,27,'white','left','Impact,Arial Black,sans-serif');
    const rest=Math.ceil(cap(run.chart.duration-run.time,run.chart.duration));
    const clock=Math.floor(rest/60)+':'+String(rest%60).padStart(2,'0');
    text(c,clock+'   '+['EASY','NORMAL','HARD'][run.chart.level],1516,847,26,'#fff','right','Consolas,monospace');
    c.fillStyle='#1b1027';c.fillRect(95,861,207,10);
    c.fillStyle='#ffe94d';c.fillRect(96,862,205*cap(run.time/run.chart.duration),8);
  }

  function defeat(c,imgs,run,prefs){
    const t=run.defeatTime;
    const fall=cap(t/.55);
    c.fillStyle='#130c24';c.fillRect(0,0,1600,900);
    const bg=imgs[run.chart.scene];
    c.save();c.globalAlpha=.38-.20*fall;
    c.scale(1600/bg.width,900/bg.height);
    backdrop(c,imgs,run.chart.scene,prefs.motion?run.time:0);c.restore();
    const light=c.createRadialGradient(1145,560,0,1145,560,664);
    light.addColorStop(0,'#b34b9130');light.addColorStop(.72,'#15062399');light.addColorStop(1,'#09051aeb');
    c.fillStyle=light;c.fillRect(0,0,1600,900);
    poly(c,[1130,0,1280,0,1590,746,759,746],'#e2c5ff1c');
    oval(c,1175,746,415,53,'#966eaa55');
    oval(c,971,693,159,21,'#0e0929ae');
    oval(c,1337,752,180,22,'#0e0929ae');
    performer(c,imgs,run,2,972,694,prefs.motion);
    performer(c,imgs,run,1,1339,752,prefs.motion);
    if(prefs.motion && t<.78){
      const pop=cap((t-.22)/.5);
      for(const dir of [-1,1])for(let i=0;i<3;i++){
        const x=1337+dir*(115+i*35+pop*45),y=735-(i+1)*27*Math.sin(Math.PI*pop);
        gleam(c,x,y,(20-i*3)*Math.sin(Math.PI*pop),i===0?'#ff9d21':'#ffea75');
      }
    }
  }
  function draw(c,imgs,run,prefs,song) {
    c.save();c.lineJoin='round';c.lineCap='round';c.imageSmoothingEnabled=true;
    if(run.failed && run.defeatTime!=null){defeat(c,imgs,run,prefs);c.restore();return;}
    const cam=battle.camera(run.chart,run.time,prefs.motion);
    scenery(c,imgs,run,cam,prefs.motion);
    if(run.time>=0)feedback(c,imgs,run,prefs);
    pads(c,run,prefs);
    if(run.time<0)feedback(c,imgs,run,prefs);
    status(c,imgs,run,prefs,song,cam);
    c.restore();
  }
  return {files,cels,marks,draw,backdrop,performer,laneX,sticker,needed,load,breakAt,scrollSpeed};
})(typeof module!=='undefined'?require('./battle.js'):Battle);
if(typeof module!=='undefined') module.exports=Stage;
