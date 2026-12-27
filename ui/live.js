'use strict';
// The game uses the very same local, lossless song packs as Soundcheck.
// Deliver to the requesting script, even if a restart selected the same song.
const Soundcheck={receive(id,parts){document.currentScript?.accept?.(id,parts);}};

const LiveTrack=((Mixer)=>{
  let context,cache;
  function recordings(song,ctx){
    if(cache?.id===song.id)return cache.data;
    const entry={id:song.id};
    cache=entry;
    entry.data=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=song.src.replace(/\.wav$/,'.parts.js');
      script.accept=(id,parts)=>{
        if(id!==song.id||!Array.isArray(parts)||parts.length!==3){
          reject(Error('Wrong recording'));return;
        }
        // The decodes can finish in any order. Start them only once on retry.
        resolve(Promise.all(parts.map(data=>ctx.decodeAudioData(Mixer.bytes(data)))).then(tracks=>{
          if(tracks.some(b=>Math.abs(b.length-song.samples)>6))throw Error('Recording length mismatch');
          return tracks;
        }));
      };
      script.onload=script.onerror=()=>{
        script.remove();script.accept=null;
        // Has no effect when the correct take was already delivered.
        reject(Error('Recording unavailable'));
      };
      document.head.append(script);
    }).catch(error=>{if(cache===entry)cache=null;throw error;});
    return entry.data;
  }
  class Track {
    static output(){
      return context??=new AudioContext({sampleRate:Mixer.rate,latencyHint:'interactive'});
    }
    constructor(){
      this.playId=0;
      this.cuts=[];
      this.seq=0;
    }
    async prepare(song,volume){
      const desk=this.desk=new Mixer.Desk(Track.output(),volume);
      // Unlock on the input that launched the round, before the count-in.
      if(context.state==='suspended')context.resume().catch(()=>{});
      if(volume){
        this.fx=new Audio('music/effects/Needle.wav');
        this.fx.preload='auto';
        this.fx.volume=volume*.86;
        this.fx.preservesPitch=false;
      }
      const buffers=await recordings(song,context);
      if(this.closed)return;
      desk.buffers=buffers;
      desk.duration=song.samples/Mixer.rate;
    }
    get currentTime(){return this.desk.position;}
    async play(){
      if(this.closed||this.desk.playing)return;
      const rev=++this.playId,desk=this.desk;
      if(desk.context.state!=='running'){
        this.starting=true;
        try{await desk.context.resume();}
        finally{if(rev===this.playId)this.starting=false;}
      }
      if(rev!==this.playId||this.closed||desk.playing)return;
      // All three recordings share Soundcheck's clock. Inputs only affect
      // judgement and animation unless a note actually fails.
      desk.play();
      desk.nodes[0].onended=()=>{
        if(rev===this.playId&&desk.playing)this.onended?.();
      };
      for(const cut of this.cuts)this.interrupt(cut);
    }
    interrupt({from,to}){
      const {channels,context,time,offset}=this.desk;
      // The output clock can trail the audio being rendered. Never move a
      // late interruption into the next syllable to make up for that delay.
      const start=Math.max(context.currentTime,time+Math.max(0,from-offset));
      const end=time+(to-offset);
      // A nearly finished syllable may have as little as one sample left.
      // Leave at least 1 ms for each ramp and the silence between them.
      if(end-start<.003)return;
      const gain=channels[2].gain;
      const fade=Math.min(.004,(end-start)/3);
      if(from<=offset){
        // Resuming inside a muted vowel must not replay its attack.
        gain.setValueAtTime(0,start);
      }else{
        // Hold full volume through the gap from any previous interruption.
        gain.linearRampToValueAtTime(1,start);
        gain.linearRampToValueAtTime(0,start+fade);
      }
      gain.linearRampToValueAtTime(0,end-fade);
      gain.linearRampToValueAtTime(1,end);
    }
    miss(n,kind){
      if(this.closed||(!this.desk.playing&&!this.starting)||(kind!=='late'&&kind!=='drop'))return;
      // Keep the bounds in song time across pauses. Some fast notes have
      // already finished by the time their hit window closes.
      const from=Math.max(this.currentTime,n.frame/Mixer.rate),to=n.stop/Mixer.rate;
      if(from<to){
        const cut={from,to};
        this.cuts.push(cut);
        // The first frame after a pause can expire a note while the device
        // is still waking up. play() applies the cut once its clock is set.
        if(this.desk.playing)this.interrupt(cut);
      }
      // A missed head scratches once. Dropping a hold only cuts its tail.
      if(kind!=='late'||!this.fx)return;
      this.fx.currentTime=0;
      this.fx.playbackRate=[1.09,1,1.16,.98][this.seq++%4];
      this.fx.play().catch(()=>{});
    }
    pause(failed=false){
      this.playId++;
      this.starting=false;
      if(!failed)this.fx?.pause();
      this.desk?.pause();
      if(this.cuts.length){
        const {channels,offset,context}=this.desk;
        const gain=channels[2].gain;
        gain.cancelScheduledValues(0);
        gain.setValueAtTime(1,context.currentTime);
        this.cuts=this.cuts.filter(cut=>cut.to>offset);
      }
    }
    dispose(){
      this.closed=true;this.pause();
      this.cuts.length=0;
      this.onended=this.onerror=null;
      if(this.desk){
        this.desk.clear();this.desk.master.disconnect();
      }
      if(this.fx){this.fx.removeAttribute('src');this.fx.load();this.fx=null;}
    }
  }
  return Track;
})(typeof module!=='undefined'?require('./mixer.js'):Mixer);
if(typeof module!=='undefined')module.exports=LiveTrack;
