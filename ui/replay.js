'use strict';
// A rehearsal uses the normal input and judgement path. Seeking backwards
// creates a fresh run, so a held note still has a head after a seek.
const Replay = ((battle)=>{
  function performance(chart) {
    const events=chart.notes.filter(n=>n.side).flatMap(n=>[
      {at:n.t,lane:n.lane,key:'press'},
      {at:n.end+(n.end===n.t?.065:.005),lane:n.lane,key:'release'}
    ]).sort((a,b)=>a.at-b.at);
    let session,i;
    return time=>{
      if(!session||time<session.time){session=new battle.Session(chart);i=0;}
      while(i<events.length&&events[i].at<=time){
        const {key,lane,at}=events[i++];
        session[key](lane,at);
      }
      session.advance(time);
      return session;
    };
  }
  // Work in the same integer frames as the take. In a duet both singers can
  // start together. Stepping crosses that instant only once.
  function syllables(chart){
    const rate=48000,notes=chart.notes;
    const frame=t=>Math.floor(t*rate+1e-6);
    function step(time,dir,side=-1){
      const at=frame(time);
      const match=n=>(side<0||n.side===side)&&dir*(n.frame-at)>0;
      const next=dir===1?notes.find(match):notes.findLast(match);
      return next?next.t:dir===1?chart.duration:0;
    }
    function singing(time){
      const i=frame(time),duet=[null,null];
      for(const n of notes){
        if(n.frame>i)break;
        if(i<n.stop)duet[n.side]=n;
      }
      return duet;
    }
    return {step,singing};
  }
  // Track lists scroll independently on desktop, and expand below the
  // player on phones. A rotation should keep the active song in view.
  function follow(list){
    let selected;
    const reveal=()=>{
      if(!selected||list.scrollHeight<=list.clientHeight)return;
      const group=selected.parentElement;
      const top=group.getBoundingClientRect().top-list.getBoundingClientRect().top;
      if(top<0||top+group.offsetHeight>list.clientHeight)list.scrollTop+=top-12;
    };
    new ResizeObserver(reveal).observe(list);
    return button=>{selected=button;reveal();};
  }
  return {performance,syllables,follow};
})(typeof module!=='undefined'?require('./battle.js'):Battle);
if(typeof module!=='undefined')module.exports=Replay;
