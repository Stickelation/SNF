'use strict';
// A silent rehearsal in Arts. Sample the same attacks, returns and idle
// choreography as the stage, at a slower speed so the drawings are visible.
const Poses=((battle,stage,charts)=>{
  const cast=[
    ['air','hot','#ffde49',['Tuning in','Aerial check','Sign off','High voltage','On the air']],
    ['flux','turn','#4cfddd',['Cap salute','Heel slide','One-hand freeze','High kick','Knee pop']],
    ['vox','velvet','#ff80b4',['Chin lift','Stage left','Low belt','High note','Lean in']],
    ['roxy','lace','#ffad41',['Heel-toe','Spiral','Shoot the duck','Toe spin','Crossover']],
    ['jaw','salt','#70caff',['Collar brush','Shoulder check','Ground pound','Two-fist roar','Shaka']],
    ['luma','glow','#bc9dff',['Wingbeat','Half turn','Tuck','Passé','Arabesque']],
    ['zip','rail','#ffe448',['On beat','Headphones','Beatbox','Heart and soul','Peace sign']],
    ['vee','encore','#ff91bd',['Radio sway','Break time']]
  ].map(([key,id,color,titles])=>{
    const song=charts.list.find(s=>s.id===id);
    const side=key==='vee'?2:key==='zip'?1:0;
    const labels=side===2?['Sway','Break']:['Idle','Left','Down','Up','Right'];
    const sheets=side===2?['bop','break']:side===1?['bop','wind','notes','sustain']:
      key==='vox'?['bop','left','down','up','right']:['bop','wind','notes'];
    const src=stage.files[key+'-bop'];
    const notes=key==='vox'?'art/concepts/05-vox-notes.png':
      stage.files[key+(side===2?'-break':side===1?'-sustain':'-notes')];
    return {key,name:charts.artists[key]||'Vee',side,color,titles,labels,src,cell:true,
      scene:song.scene,bpm:song.bpm,caption:titles[0],sheets:sheets.map(s=>key+'-'+s),
      links:[['Idle sheet',src,true],[side===2?'Break sheet':side===1?'Hold sheet':'Note sheet',notes,true]]};
  });

  function rehearsal(item){
    const chart={rival:item.key,period:60/item.bpm,notes:[],level:1};
    const run=new battle.Session(chart);
    const step=2*battle.groovePeriod(chart);
    const seconds=1.8;
    const seek=index=>(index+(index===0?.30:.42))*seconds;
    function at(elapsed){
      const turn=elapsed/seconds%item.labels.length;
      const index=Math.floor(turn),time=turn*step;
      if(item.side!==2){
        const start=index*step,end=start+step*.78;
        run.singer[item.side]={lane:index-1,at:start,until:end,sustain:item.side===1};
      }
      const pose=battle.pose(run,item.side,time,true,index===1);
      return {index,time,pose,...stage.placement(chart,time)};
    }
    return {at,seek,duration:seconds*item.labels.length};
  }

  function draw(ctx,images,item,frame,elapsed){
    const {slide,lift,pose}=frame;
    const bg=images[item.scene],w=ctx.canvas.width,h=ctx.canvas.height;
    const scale=Math.max(w/bg.width,h/bg.height);
    ctx.save();
    ctx.translate((w-bg.width*scale)/2,(h-bg.height*scale)/2);
    ctx.scale(scale,scale);
    // The coaster and star trails keep moving across a character loop.
    stage.backdrop(ctx,images,item.scene,elapsed);
    ctx.restore();
    const shade=ctx.createRadialGradient(w/2,h*.51,0,w/2,h*.5,w*.6);
    shade.addColorStop(0,'#16092817');
    shade.addColorStop(.54,'#18083252');
    shade.addColorStop(1,'#0d001bc9');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    ctx.save();
    ctx.scale(w/1280,h/720);
    const x=640+slide,y=646;
    ctx.fillStyle='#16072668';ctx.beginPath();
    ctx.ellipse(x,y+3,197-lift*.7,21,0,0,Math.PI*2);ctx.fill();
    stage.drawCel(ctx,images,pose,x,y-lift);
    ctx.restore();
  }
  return {cast,rehearsal,draw};
})(typeof module!=='undefined'?require('./battle.js'):Battle,
   typeof module!=='undefined'?require('./stage.js'):Stage,
   typeof module!=='undefined'?require('./charts.js'):Charts);
if(typeof module!=='undefined')module.exports=Poses;
