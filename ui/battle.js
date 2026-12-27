'use strict';
// Times are seconds on the song timeline, including the negative count-in.
// All deadlines are absolute so a slow draw cannot move a note or tick a hold twice.
const Battle = (() => {
  const late = [.172,.145,.114], tail = [.115,.092,.072], eps=1e-7;
  const worth = [350,200,100], credit = [1,.75,.4];
  const idle = () => ({lane:-1, at:-Infinity, until:-Infinity});
  const clamp = x => Math.max(0,Math.min(1,x));

  class Session {
    constructor(chart) {
      this.chart=chart;
      this.notes=chart.notes.map(n=>({...n,state:'open'}));
      this.window=late[chart.level];
      this.tail=tail[chart.level];
      this.mine=Array.from({length:4},()=>[]);
      this.pressed=[false,false,false,false];
      this.held=Array(4).fill(null);
      this.singer=[idle(),idle()];
      this.lights=Array.from({length:2},()=>Array.from({length:4},idle));
      this.queue=[];
      this.index=0;
      this.time=-4*chart.period;
      this.health=.55;
      this.score=this.hits=this.combo=this.best=this.misses=this.drops=this.strays=0;
      this.earned=this.total=this.timing=0;
      this.grades=[0,0,0];
      this.verdict=null;
      this.missAt=-Infinity;
      this.failed=false;
      for (const n of this.notes) {
        if (n.side) {
          this.mine[n.lane].push(n);
          this.total++;
          this.queue.push({at:n.t+this.window,n,kind:'expire'});
          if (n.t<n.end) this.queue.push({at:n.end,n,kind:'tail'});
        } else this.queue.push({at:n.t,n,kind:'call'});
      }
      this.queue.sort((a,b)=>a.at-b.at);
    }

    get accuracy() {
      const attempts=this.hits+this.misses-this.drops+this.strays;
      return attempts ? Math.min(100,100*this.earned/attempts) : 0;
    }

    result() {
      const acc=this.accuracy;
      return {score:this.score,accuracy:Math.round(acc*100)/100,hits:this.hits,
        combo:this.best,misses:this.misses+this.strays,broken:this.drops,
        grades:this.grades.slice(),total:this.total,
        bias:this.hits ? Math.round(this.timing*1000/this.hits) : null,
        rank:acc>99.999?'S+':acc>=95?'S':acc>=90?'A':acc>=80?'B':acc>=70?'C':'D'};
    }

    perform(n,at,grade=0) {
      const until=n.voicedUntil ? Math.max(at+.074,n.voicedUntil) : Math.max(at+this.chart.period*.48,n.end);
      // A sixteenth at 180 BPM is only 83 ms. On fast runs show the
      // direction immediately instead of flashing through three pickups.
      const quick=n.voicedUntil-n.t<.14;
      const cue={at,until,lane:n.lane,grade,quick};
      this.singer[n.side]=cue;
      this.lights[n.side][n.lane]={...cue,until:Math.max(n.end,at+.108)};
    }

    miss(n,at,kind) {
      if (kind==='stray') this.strays++;
      else {
        this.misses++;
        n.state='miss';
        if (kind==='drop') {
          this.drops++;
          this.held[n.lane]=null;
          this.lights[1][n.lane].until=at;
          // Keep the head's points and partial credit, lose the tail and streak.
          this.earned-=credit[n.grade]*.6;
        }
      }
      this.combo=0;
      this.health=Math.max(0,this.health-(kind==='stray'?.025:[.036,.052,.06][this.chart.level]));
      this.verdict={at,grade:3,kind};
      this.missAt=at;
      this.onMiss?.(n,kind);
      this.singer[1]={at,until:at+.225,lane:n.lane,miss:true,cel:(this.misses+this.strays-1)%3};
      if (this.chart.id!=='tutorial' && this.health<eps) this.failed=true;
    }

    finishHold(n) {
      this.held[n.lane]=null;
      n.state='hit';
      this.score+=100;
      this.health=clamp(this.health+.012);
    }

    advance(t) {
      if (this.failed) return;
      this.time=t;
      while (this.index<this.queue.length) {
        const {at,n,kind}=this.queue[this.index];
        if (kind==='expire' ? at+eps>=t : at>t+eps) break;
        this.index++;
        if (kind==='call') {
          n.state='hit';
          this.perform(n,at);
        } else if (kind==='tail' && n.state==='held') this.finishHold(n);
        else if (kind==='expire' && n.state==='open') this.miss(n,at,'late');
        if (this.failed) break;
      }
    }

    press(lane,t) {
      if (lane<0 || lane>3 || this.pressed[lane] || this.failed) return;
      this.advance(t);
      if (this.failed) return;
      this.pressed[lane]=true;
      if (this.held[lane]) return; // re-grab after pause
      let note, gap=Infinity;
      for (const n of this.mine[lane]) {
        if (n.t>t+this.window+eps) break;
        const delta=Math.abs(n.t-t);
        if (n.state==='open' && delta<=this.window+eps && delta<gap) {note=n;gap=delta;}
      }
      if (!note) {
        // Free tapping on rests, but do not reward mashing all four keys over a phrase.
        if (this.mine.some(row=>row.some(n=>Math.abs(n.t-t)<.086))) this.miss({lane},t,'stray');
        return;
      }
      const grade=gap<=.045+eps ? 0 : gap<=.091+eps ? 1 : 2;
      this.hits++;
      this.combo++;
      this.best=Math.max(this.combo,this.best);
      this.score+=worth[grade];
      this.earned+=credit[grade];
      this.timing+=t-note.t;
      this.grades[grade]++;
      this.health=clamp(this.health+[.022,.015,.006][grade]);
      note.grade=grade;
      note.state=note.end>note.t ? 'held' : 'hit';
      if (note.state==='held') this.held[lane]=note;
      this.perform(note,t,grade);
      this.verdict={at:t,grade,ms:Math.round((t-note.t)*1000),combo:this.combo};
      return note;
    }

    release(lane,t) {
      if (lane<0 || lane>3 || this.failed) return;
      this.advance(t);
      this.pressed[lane]=false;
      const n=this.held[lane];
      if (!n || this.failed) return;
      if (t+this.tail+eps>=n.end) this.finishHold(n);
      else this.miss(n,t,'drop');
    }
  }

  // At faster tempos, nod on the backbeat. Measure from the song clock so
  // seeking or dropping a frame never restarts the dance or changes a note.
  const groovePeriod=chart=>chart.period*(chart.period<.5?2:1);
  const lag=[0,.038,.065];
  function idleFrame(chart,side,t) {
    const step=groovePeriod(chart);
    const beat=(t-lag[side])/step;
    const cycle=Math.floor(beat), phase=beat-cycle;
    if(side===2){
      // Reach each side once, then settle through the middle on the next dip.
      return cycle%2 ? (phase<.32?0:3) : (phase<.32?2:1);
    }
    // Hold the upright drawing across the offbeat. The first drawing on
    // these sheets is a deep squat, well below a resting nod. Use the
    // nearest in-between on either side of a shallow accent instead.
    const air=!side && chart.rival==='air';
    const shoulder=air?3:1, dip=air?1:3;
    const distance=Math.min(phase,1-phase);
    if(distance>.23)return 2;
    if(distance<.077 && (Math.round(beat)+side)%2===0)return dip;
    return shoulder;
  }
  function pose(session,side,t,motion=true) {
    if(session.failed && session.defeatTime!=null && side){
      const age=session.defeatTime;
      if(side===2){
        const wipe=age>.98 && (age-.98)%2.1<.62;
        return ['vee-sad',!motion?2:age<.31?0:age<.68?1:wipe?3:2];
      }
      const slump=age>=.64 && (age-.64)%2.1<1.62;
      return ['zip-down',!motion?3:age<.17?0:age<.37?1:slump?3:2];
    }
    if (side===2)return ['vee-bop',motion?idleFrame(session.chart,side,t):0];
    const who=side?'zip':session.chart.rival||'air';
    let cue=session.singer[side];
    if (side && session.failed) return ['zip-flub',3];
    // A short accent can be sung partway through a longer hold. Return to
    // the long vowel (including its release drawing) when the accent ends.
    if(t>=cue.until){
      for(const light of session.lights[side]){
        if(light.until>cue.until && t>=light.at && t<light.until+.064)cue=light;
      }
    }
    // Vox has a dedicated four-drawing action per lane. Keep the microphone
    // on screen right throughout, with a shorter pickup on fast sixteenths.
    if (who==='vox' && cue.lane>=0 && t>=cue.at && t<cue.until+(motion?.064:0)){
      const attack=Math.min(.082,(cue.until-cue.at)*.42);
      const age=t-cue.at;
      const index=!motion||cue.quick?2:t>=cue.until?3:age<attack*.42?0:age<attack?1:2;
      return ['vox-'+['left','down','up','right'][cue.lane],index];
    }
    if (cue.lane>=0 && t>=cue.at && t<cue.until) {
      if (cue.miss) return ['zip-flub',cue.cel];
      const wind=motion && !cue.quick && t-cue.at<.038;
      return [who+(wind?'-wind':'-notes'),cue.lane];
    }
    if (motion && !cue.miss && cue.lane>=0 && t>=cue.until && t<cue.until+.064)
      return [who+(cue.quick?'-notes':'-wind'),cue.lane];
    return [who+'-bop',motion?idleFrame(session.chart,side,t):1];
  }

  function camera(chart,t,motion=true) {
    const pulse=1-((t/chart.period%1+1)%1);
    if (!motion) return {focus:'both',pan:0,zoom:1,pulse:0};
    const center={air:320,flux:308,vox:310,roxy:305,jaw:293,luma:304,zip:-224,both:0};
    const punch={air:1.155,flux:1.15,vox:1.14,roxy:1.14,jaw:1.12,luma:1.135,zip:1.155,both:.927};
    let from='both',to=from,move;
    for (const cue of chart.cues) {
      if (cue.begin>t) break;
      from=to;to=cue.focus;move=cue;
    }
    const u=move?clamp((t-move.begin)/move.travel):1;
    const ease=u*u*(3-2*u);
    // At a solo handoff both singers must fit on the exact downbeat.
    // This curve has zero slope at either end without stalling mid-pan.
    const wide=move?.swap?16*u*u*(1-u)*(1-u):0;
    const pan=center[from]+(center[to]-center[from])*ease-(center[from]+center[to])*.5*wide;
    // Smooth out the camera's downbeat instead of snapping the whole cast
    // forward every time an arrow flashes.
    const accent=.012*((1+Math.cos(Math.PI*t/(2*chart.period)))/2)**6;
    const zoom=punch[from]+(punch[to]-punch[from])*ease-.15*wide+accent;
    const focus=move&&t+1/48000<move.t?from:to;
    return {focus,pan,zoom,pulse};
  }
  return {Session,pose,camera,groovePeriod};
})();
if (typeof module!=='undefined') module.exports=Battle;
