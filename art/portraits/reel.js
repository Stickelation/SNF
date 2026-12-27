// Cut-in animation player. No game code, audio, or network dependencies.
'use strict';
const CutIns=(()=>{
  // Native-pixel anchor at the bottom of each drawing. Corrections keep the
  // planted shoe, seat or knee in place without squashing the artwork.
  const sheets=[
    {file:'zip-victory',who:'Zip',name:'Victory lap',scale:1.005,x:[299,922,302,927],base:[622,622,1249,1249],color:'#ff9727'},
    {file:'zip-static',who:'Zip',name:'Dead signal',scale:1.09,x:[321,925,305,932],base:[614,616,1244,1244],color:'#ae98fe'},
    {file:'zip-solo',who:'Zip',name:'Mic check',scale:1.03,x:[318,944,321,944],base:[627,627,1254,1254],color:'#eff836'},
    {file:'vee-cool',who:'Vee',name:'Side eye',scale:1.03,x:[321,949,321,949],base:[616,616,1242,1242],color:'#ff71c8'},
    {file:'vee-hearts',who:'Vee',name:'Air kisses',scale:1.04,x:[310,942,309,942],base:[605,605,1235,1235],split:614,color:'#ff638c'},
    {file:'dead-air',who:'Dead Air',name:'Hot seat',scale:.965,x:[306,929,306,929],base:[623,623,1253,1253],color:'#b279ff'},
    {file:'madame-vox',who:'Madame Vox',name:'Power trip',scale:1.037,x:[320,901,312,898],base:[625,624,1263,1257],split:638,color:'#ff5c86'},
    {file:'flux',who:'Flux',name:'Hats off',scale:1.02,x:[318,904,318,904],base:[605,605,1246,1246],split:615,color:'#4bffdc'},
    {file:'roxy',who:'Roxy Roll',name:'One wheel',scale:1.005,x:[314,914,327,921],base:[624,624,1248,1248],split:625,color:'#ff9527'},
    {file:'jaw',who:'Ripjaw',name:'All teeth',scale:1,x:[310,927,310,927],base:[613,613,1250,1250],split:624,color:'#649fff'},
    {file:'luma',who:'Luma',name:'Wishing star',scale:1.028,x:[312,899,312,913],base:[608,608,1239,1239],split:617,color:'#d6a6ff'}
  ];
  const order=[
    [0,0,1,1,2,2,2,2,2,1,1,0, 0,0,1,1,2,2,2,3,3,3,3,0],
    [0,0,0,0,1,1,1,1,1,3,3,0, 0,0,1,1,2,2,2,2,3,3,3,0],
    [0,0,1,1,2,2,2,2,1,1,1,0, 0,0,1,1,2,2,2,2,1,3,3,0],
    [0,0,1,1,2,2,2,2,2,1,1,0, 0,0,1,1,2,2,2,1,1,3,3,0],
    [0,0,1,1,2,2,2,2,2,3,3,3, 0,0,1,1,2,2,2,2,3,3,3,0],
    [0,0,1,1,2,2,2,2,1,1,3,3, 0,0,1,1,2,2,2,2,2,3,3,3],
    [0,0,1,1,2,2,2,2,1,1,3,3, 0,0,1,1,2,2,2,2,2,1,3,3],
    [0,0,1,1,2,2,2,2,2,1,1,0, 0,0,1,1,2,2,2,3,3,3,3,0],
    [0,0,0,1,1,2,2,2,2,3,3,3, 0,0,0,1,1,2,2,2,2,3,3,3],
    [0,0,1,1,1,1,1,1,1,1,0,3, 0,0,3,3,2,2,2,2,2,2,3,3],
    [0,0,0,0,1,1,1,1,1,2,2,2, 2,2,2,3,3,3,3,3,0,0,0,0]
  ];
  const phase=t=>((t%1)+1)%1;
  const index=(id,t)=>order[id][Math.floor(phase(t/2)*24+1e-8)%24];
  const cue=(id,pose)=>(order[id].indexOf(pose)+.5)/12;
  function star(ctx,x,y,r,angle,color){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.beginPath();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,s=i%2?r*.26:r;
      ctx.lineTo(Math.cos(a)*s,Math.sin(a)*s*1.18);
    }
    ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.restore();
  }
  function heart(ctx,x,y,r,angle){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r/30,r/30);
    ctx.beginPath();ctx.moveTo(-2,28);ctx.lineTo(-28,-2);
    ctx.bezierCurveTo(-40,-23,-15,-40,0,-19);
    ctx.bezierCurveTo(16,-43,42,-22,26,-1);ctx.closePath();
    ctx.fillStyle='#ff658b';ctx.strokeStyle='#110921';ctx.lineWidth=5;ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(-22,-9);ctx.quadraticCurveTo(-21,-22,-12,-17);
    ctx.strokeStyle='#fff5fa';ctx.lineWidth=6;ctx.stroke();ctx.restore();
  }
  function character(ctx,img,id,pose){
    const item=sheets[id], w=Math.floor(img.width/2),h=Math.floor(img.height/2);
    const x0=(pose%2)*w, y0=pose>1?(item.split||h):0, y1=item.base[pose];
    ctx.save();ctx.translate(300,678);ctx.scale(item.scale,item.scale);
    ctx.drawImage(img,x0,y0,w,y1-y0,x0-item.x[pose],y0-y1,w,y1-y0);
    ctx.restore();
  }
  function draw(ctx,bg,img,id,beat,pose=index(id,beat)){
    const p=phase(beat),u=phase(beat/2),b=Math.pow(1-p,4);
    ctx.save();ctx.scale(ctx.canvas.width/600,ctx.canvas.height/720);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    const zoom=1.015+.021*b;
    if(id===6){
      ctx.fillStyle='#a5a5a5';ctx.fillRect(0,0,600,720);
    }else ctx.drawImage(bg,300-300*zoom,360-375*zoom,600*zoom,750*zoom);
    if(id===1||id===5){
      ctx.fillStyle=id===1?'#070624ac':'#4301394a';ctx.fillRect(0,0,600,720);
    }
    if(id>=7){
      ctx.fillStyle=['#1720566b','#ff7a1568','#141e70a0','#371667a6'][id-7];
      ctx.fillRect(0,0,600,720);
    }
    if(id===1){
      ctx.fillStyle='#2b327f7c';
      for(let x=0;x<600;x+=6)ctx.fillRect(x,0,2,115+55*Math.cos(x*.045+u*6.283));
    }
    character(ctx,img,id,pose);
    if(id===4){
      for(const [x,y,r,delay,rot] of [[105,477,24,0,-.47],[395,227,33,.35,.24],[501,420,21,.62,.35],[68,330,15,.21,-.3]]){
        const dt=phase(u+delay),life=Math.sin(dt*Math.PI);
        heart(ctx,x+Math.sin(dt*Math.PI*2)*10,y-dt*137,r*Math.sqrt(life),rot-.34*dt);
      }
    }
    if(id!==1 && id!==6){
      const shine=[[25,336,23],[523,133,17],[548,494,18],[78,599,22],[406,49,16],[97,102,14]];
      shine.forEach(([x,y,r],i)=>{
        const dt=phase(u*2+i*.37),life=Math.pow(Math.sin(Math.PI*dt),3);
        star(ctx,x,y-dt*32+16,r*life,-.36+dt*.43,i%2?'#fff676':'white');
      });
    }
    ctx.restore();
  }
  return {sheets,index,cue,draw,character};
})();
if(typeof module!=='undefined')module.exports=CutIns;
