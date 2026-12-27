'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Gallery=require('../art/portraits/reel.js');
const Stage=require('../ui/stage.js');
const Battle=require('../ui/battle.js');
const Charts=require('../ui/charts.js');
function contents(file){
  return fs.readFileSync(path.join(__dirname,'..',file));
}
function dims(file){
  const png=contents(file);
  assert.equal(png.toString('ascii',1,4),'PNG',file);
  return [png.readUInt32BE(16),png.readUInt32BE(20)];
}

test('the eleven concept loops step through four drawings, wrap, and resume from each cel',()=>{
  assert.equal(Gallery.sheets.length,11);
  for(const [i,s] of Gallery.sheets.entries()){
    const frames=Array.from({length:24},(_,f)=>Gallery.index(i,f/12));
    assert.equal(new Set(frames).size,4);
    assert.ok(new Set(frames.slice(0,12)).size>=3);
    assert.ok(new Set(frames.slice(12)).size>=3);
    for(let f=0;f<24;f++)assert.equal(Gallery.index(i,f/12+2),frames[f]);
    for(let j=0;j<4;j++)assert.equal(Gallery.index(i,Gallery.cue(i,j)),j);
    const [w,h]=dims('art/portraits/'+s.file+'.png');
    for(const [j,y] of s.base.entries()){
      assert.ok(s.x[j]<w && s.x[j]>0);
      assert.ok(y>(j>1?s.split||h/2:0) && y<=(j>1?h:s.split||h/2));
    }
    const gif=contents('art/portraits/loops/'+s.file+'.gif');
    assert.equal(gif.toString('ascii',0,6),'GIF89a');
    assert.equal(gif.readUInt16LE(6),500);assert.equal(gif.readUInt16LE(8),600);
    assert.ok(gif.includes('NETSCAPE2.0'));
  }
});

test('the stage uses independent four-cel sheets and every crop fits its atlas',()=>{
  for(const [sheet,file] of Object.entries(Stage.files)){
    const [width,height]=dims(file);
    assert.ok(file.startsWith('art/stage/') || file==='art/menu/faces.png');
    if(!Stage.cels[sheet])continue;
    assert.equal(Stage.cels[sheet].length,4);
    for(const [l,t,r,b,x,z] of Stage.cels[sheet]){
      assert.ok(l>=0 && r>l && r<=width && t>=0 && b>t && b<=height,sheet);
      if(x!==undefined)assert.ok(x>=l && x<=r && z>0);
    }
  }
  assert.doesNotMatch(contents('index.html').toString(),/portraits\/.*\.png|madame-vox/i);
});

test('every camera phrase follows the side actually singing on each difficulty',()=>{
  for(const song of Charts.list)for(let level=0;level<3;level++){
    const chart=Charts.build(song.id,level);
    for(const [i,cue] of chart.cues.entries()){
      const end=chart.cues[i+1]?.t??chart.duration;
      const active=chart.notes.filter(n=>n.voicedUntil>cue.t+.00002 && n.t<end-.00002);
      const cast=new Set(active.map(n=>n.side));
      const expected=cast.size===1?(cast.has(1)?'zip':chart.rival):'both';
      assert.equal(cue.focus,expected,song.name+' at '+cue.t);
      assert.equal(Battle.camera(chart,(cue.t+end)/2).focus,expected);
      assert.ok(end-cue.t>=chart.period*2-.00002,'avoid flickering during rapid notes');
    }
  }
});

test('handoffs fit both performers on the beat and keep each active singer in frame',()=>{
  // Use the full extent of every cel, so a wider hand or taller hair in a
  // different lane is protected on Easy and Hard as well as Normal.
  for(const song of Charts.list){
    const chart=Charts.build(song.id);
    const bounds=[song.rival,'zip'].map((id,side)=>{
      const [x,y]=Stage.marks[side];
      const sheets=Object.keys(Stage.cels).filter(k=>k.startsWith(id+'-'));
      const boxes=sheets.flatMap(k=>Stage.cels[k]).map(([l,t,r,b,anchor,z])=>
        [x+(l-anchor)*z-800,x+(r-anchor)*z-800,y-(b-t-5)*z-494,y+5*z-494]);
      return [Math.min(...boxes.map(b=>b[0])),Math.max(...boxes.map(b=>b[1])),
        Math.min(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
    });
    function fits(side,t){
      const {pan,zoom}=Battle.camera(chart,t);
      const [left,right,top,bottom]=bounds[side];
      const {slide,lift}=side?{slide:0,lift:0}:Stage.placement(chart,t);
      const gap=Math.min(800+pan+(left+slide)*zoom,800-pan-(right+slide)*zoom,
        494+(top-lift)*zoom,406-(bottom-lift)*zoom);
      assert.ok(gap>=24,song.name+' side '+side+' at '+t+' margin '+gap);
    }
    let end=-Infinity;
    for(const c of chart.cues){
      assert.ok(c.begin>=end,'camera moves must finish before the next one begins');
      end=c.begin+c.travel;
      if(c.swap){
        assert.ok(Math.abs(Battle.camera(chart,c.t).pan)<.01);
        fits(0,c.t);fits(1,c.t);
      }
    }
    for(const n of chart.notes){
      for(let t=n.t;t<n.voicedUntil;t+=1/60)fits(n.side,t);
      fits(n.side,n.voicedUntil);
    }
  }
});

test('stage lanes remain separated with game motion reduced or enabled',()=>{
  const positions=[];
  for(let side=0;side<2;side++)for(let lane=0;lane<4;lane++)positions.push(Stage.laneX(side,lane));
  assert.deepEqual(positions,[157,311,465,619,981,1135,1289,1443]);
  const run=new Battle.Session(Charts.build('hot',1));
  for(let side=0;side<3;side++){
    assert.deepEqual(Battle.pose(run,side,.07,false),Battle.pose(run,side,.27,false));
  }
  const lead=run.notes.find(n=>n.side);
  run.press(lead.lane,lead.t);
  assert.deepEqual(Battle.pose(run,1,lead.t+.005,false),['zip-notes',lead.lane]);
});

test('each level can render with just its own backdrop, current cast, and HUD',()=>{
  const scene=new Set();
  const all=new Set();
  for(const song of Charts.list){
    const files=Stage.needed(song);
    for(const sheet of files){
      assert.ok(Stage.files[sheet],song.id+' '+sheet);
      all.add(sheet);
    }
    assert.equal(files.filter(key=>!Stage.cels[key]).length,1);
    assert.ok(files.includes(song.scene));
    assert.ok(files.includes(song.rival+'-bop'));
    if(song.week)scene.add(song.scene);
    if(song.rival==='vox'){
      for(const lane of ['left','down','up','right'])assert.ok(files.includes('vox-'+lane));
      assert.ok(!files.includes('vox-wind')&&!files.includes('vox-notes'));
    }
  }
  assert.equal(scene.size,18);
  assert.deepEqual(new Set(Object.keys(Stage.files)),all);
});
