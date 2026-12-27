'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Charts=require('../ui/charts');
const Battle=require('../ui/battle');
const Stage=require('../ui/stage');
const Replay=require('../ui/replay');

test('breaks require two full seconds between voices, never intros, overlaps or endings',()=>{
  const note=(frame,stop)=>({frame,stop,t:frame/48000});
  assert.deepEqual(Charts.breaks([]),[]);
  assert.deepEqual(Charts.breaks([
    note(110000,380000),note(112000,115000),note(240000,250000),
    note(475999,480000),note(576000,580000)
  ]),[{start:10,end:12}]);
});

test('weeks four through six keep a steady tempo and leave room only for one middle break',()=>{
  for(const song of Charts.list.filter(s=>s.week>=4)){
    const chart=Charts.build(song.id);
    assert.ok(chart.breaks.length<=1);
    let stop=0;
    for(const n of chart.notes){
      assert.ok(Math.abs(n.frame-48000*n.tick*15/song.bpm)<=.5001);
      if(stop && n.t-stop>.35){
        const center=(stop+n.t)/2/song.duration;
        assert.ok(center>.4&&center<.6);
        assert.ok(Math.abs(n.t-stop-chart.period*8)<.001);
      }
      stop=Math.max(stop,n.voicedUntil);
    }
    assert.ok(song.duration-stop<song.duration/song.bars);
  }
});

test('the break sign clears by the first visible arrow on each difficulty, even on a seek',()=>{
  const expected={tutorial:[],hot:[54.57],zero:[29.97,74.77],sign:[39.5],turn:[47.65],
    rail:[52.92,66.75],red:[],velvet:[60],flash:[44.97],encore:[35.98],
    lace:[42.86],bank:[],overtime:[],salt:[],cut:[45.88],undertow:[],dream:[],moon:[56.36],glow:[]};
  for(const song of Charts.list)for(const level of [0,1,2]){
    const chart=Charts.build(song.id,level);
    const replay=Replay.performance(chart);
    const step=1/48000, approach=(844-107)/Stage.scrollSpeed(chart);
    assert.deepEqual(chart.breaks.map(g=>Math.round(g.start*100)/100),expected[song.id]);
    assert.equal(Stage.breakAt(chart,-chart.period),null);
    assert.equal(Stage.breakAt(chart,song.duration-step),null);
    assert.equal(Stage.breakAt(chart,chart.notes[0].t/2),null);
    for(const gap of chart.breaks){
      assert.ok(!chart.notes.some(n=>n.t<gap.end && n.voicedUntil>gap.start));
      const last=gap.end-approach;
      assert.equal(Stage.breakAt(chart,gap.start),null);
      assert.equal(Stage.breakAt(chart,last),null);
      assert.equal(Stage.breakAt(chart,last+step),null);
      const cue=Stage.breakAt(chart,last-step);
      if(level===0 && ((song.id==='zero' && gap.start>70)||(song.id==='rail' && gap.start<60))){
        assert.equal(cue,null,'skip windows too short to read');
        continue;
      }
      assert.ok(cue && cue.end-cue.start>=.6,song.id);
      assert.equal(Stage.breakAt(chart,cue.start-step),null);
      assert.deepEqual(Stage.breakAt(chart,cue.start),cue);
      replay(gap.end);
      const run=replay((cue.start+cue.end)*.5);
      assert.ok(!run.held.some(Boolean));
      for(const side of [0,1,2])assert.match(Battle.pose(run,side,run.time)[0],/-bop$/);
      assert.deepEqual(Stage.breakAt(chart,run.time),cue);
    }
  }
});

test('idle timing stays musical at 105–180 BPM regardless of refresh, seeks and motion preference',()=>{
  for(const song of Charts.list){
    const chart=Charts.build(song.id),session=new Battle.Session(chart);
    const period=Battle.groovePeriod(chart);
    assert.ok(period>=.49 && period<1);
    assert.equal(period/chart.period,song.bpm>120?2:1);
    for(const side of [0,1,2]){
      const frames=new Set();
      let tall=0;
      const frame=t=>Battle.pose(session,side,t);
      for(let j=0;j<600;j++){
        const t=(j+.37)*period/300;
        const [key,i]=frame(t);
        frames.add(i);
        if(side<2 && i===2)tall++;
        assert.match(key,/-bop$/);
        assert.deepEqual(frame(t-2*period),[key,i]);
        assert.deepEqual(Battle.pose(session,side,t,false),[key,side===2?0:1]);
      }
      assert.deepEqual(frames,side===2?new Set([0,1,2,3]):new Set([1,2,3]));
      if(side<2)assert.ok(tall>=300,'hold the upright drawing at least half the cycle');
      for(const hz of [30,60,144]){
        let prev=frame(0)[1],last=null;
        for(let i=1;i<hz*period*4;i++){
          const next=frame(i/hz)[1];
          if(next===prev)continue;
          if(last!=null)assert.ok((i-last+1)/hz>=period*.15,'no flicker');
          prev=next;last=i;
        }
      }
    }
  }
});

test('very short syllables hold the direction instead of strobing through pickups',()=>{
  for(const id of ['sign','red','encore']){
    const chart=Charts.build(id,2);
    for(const side of [0,1]){
      const note=chart.notes.find(n=>n.side===side && n.voicedUntil-n.t<.14);
      const session=new Battle.Session(chart);
      session.perform(note,note.t);
      const peak=Battle.pose(session,side,note.t,false);
      for(let t=note.t;t<note.voicedUntil;t+=1/144)
        assert.deepEqual(Battle.pose(session,side,t),peak);
    }
  }
});
