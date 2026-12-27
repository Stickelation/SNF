'use strict';
// The performance is authoritative. Reading sample positions straight from the
// mix keeps swung sixteenths, pickups and sustained vowels on the record.
const Charts = ((takes)=>{
  const rate=48000;
  const artists={air:'Dead Air',flux:'Flux',vox:'Madame Vox',zip:'Zip',
    roxy:'Roxy Roll',jaw:'Ripjaw',luma:'Luma'};
  const list=takes.map(({events,sections,...song})=>({...song,
    sections:sections.map(([frame,name])=>({t:frame/rate,name})),
    duration:song.samples/rate, hits:events.filter(e=>e[2]).length}));
  const order='LDURLRLDURUDLRDL';
  const tonic={hot:5,zero:0,sign:2,turn:4,rail:7,red:10,velvet:9,flash:6,encore:5,
    lace:2,bank:7,overtime:4,salt:4,cut:11,undertow:2,dream:0,moon:5,glow:9};
  const contours=[
    [0,0,1,1,1,2,2,3,2,2,1,0],
    [0,1,1,1,2,2,1,3,0,1,3,1],
    [0,3,2,1,1,3,0,2,1,3,0,2]
  ];
  // Keep the fingering recognizable when a phrase comes back an octave up.
  // A short minimum release gap also applies after a held vowel.
  function laneFor(chart,level,part,n) {
    if(chart.id==='tutorial')return 'LDUR'.indexOf(order[part.length]);
    const last=part.at(-1), prev=part.at(-2);
    const gap=last?n.t-last.t:Infinity;
    const interval=(n.pitch-tonic[chart.id]+12)%12;
    let key=contours[level][interval];
    // Send the high rebound in Bank Shot back to the left hand.
    if(chart.id==='bank' && level===1 && interval===10)key=0;
    if(level===2 && Math.floor(n.tick/32)%2)key=3-key;
    const available=lane=>part.slice(-4).every(p=>p.lane!==lane || n.t-p.end>.158);
    const candidates=[0,1,2,3].filter(available);
    if(!candidates.length)throw Error('Impossible run at '+chart.id+' '+n.t);
    const cost=lane=>{
      let value=Math.abs(lane-key);
      if(!last||gap>chart.period*1.8)return value;
      const step=lane-last.lane, move=Math.abs(step);
      if(move===0)value+=n.pitch===last.pitch && gap>.32?.35:3.65;
      if(level===0){
        // Short runs alternate hands. Long ones walk next door on the keys.
        if(gap<.218 && (lane<2)===(last.lane<2))value+=4;
        value+=.65*Math.max(0,move-1);
      }else if(level===1){
        if((n.pitch-last.pitch)*step<0)value+=.8;
        if(prev && prev.lane===lane && gap<.3)value+=.3;
      }else{
        value+=move===1?.43:0;
        if(prev && prev.lane===lane && gap<.37)value+=1.8;
      }
      return value;
    };
    return candidates.sort((a,b)=>cost(a)-cost(b))[0];
  }
  function framing(chart){
    // Use a half-bar as the minimum shot. This keeps breath gaps still, lets
    // rapid exchanges pan halfway through a bar and centres empty breaks.
    const cues=[];
    let silent=true;
    for(let i=0;i<chart.bars*2;i++){
      const t=i*2*chart.period,limit=t+2*chart.period;
      const active=chart.notes.filter(n=>n.t<limit-.00002 && n.voicedUntil>t+.00002);
      const a=active.some(n=>n.side===0), b=active.some(n=>n.side===1);
      const focus=a===b?'both':a?chart.rival:'zip';
      const previous=cues.at(-1)?.focus||'both';
      if(!cues.length||previous!==focus){
        // Pass through centre on a direct vocal exchange. Give a duet the
        // wide frame at both ends. Instrumental breaks let the pan lead in.
        const swap=previous!=='both'&&focus!=='both';
        const travel=swap ? Math.min(.38,chart.period*.90) : Math.min(.30,chart.period*.72);
        const anticipate=silent||(focus==='both'&&active.length>0);
        const lead=swap ? .5 : anticipate ? .85 : .15;
        cues.push({t,focus,begin:t-lead*travel,travel,swap});
      }
      silent=!active.length;
    }
    return cues;
  }
  // Merge the two recorded parts. A held vowel on either side covers any
  // shorter notes inside it. Only a subsequent note can close a break.
  function breaks(notes) {
    const gaps=[];
    let stop=0;
    for(const n of notes){
      if(stop && n.frame-stop>=2*rate)gaps.push({start:stop/rate,end:n.t});
      stop=Math.max(stop,n.stop);
    }
    return gaps;
  }
  function build(id,level=1){
    const song=list.find(s=>s.id===id);
    if(!song||![0,1,2].includes(level))throw Error('Unknown chart');
    const chart={...song,level,period:60/song.bpm,ppq:4,notes:[]};
    const parts=[[],[]];
    for(const [frame,stop,side,pitch,vowel,tick,hold] of takes.find(s=>s.id===id).events){
      const t=frame/rate,voicedUntil=stop/rate;
      const n={frame,stop,t,voicedUntil,pitch,vowel,tick,side,hold,end:hold?voicedUntil:t};
      n.lane=laneFor(chart,level,parts[side],n);
      parts[side].push(n);chart.notes.push(n);
    }
    chart.cues=framing(chart);
    chart.breaks=breaks(chart.notes);
    return chart;
  }
  return {list,build,rate,artists,breaks};
})(typeof module!=='undefined'?require('./score.js'):Performances);
if (typeof module!=='undefined') module.exports=Charts;
