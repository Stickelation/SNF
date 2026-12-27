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
    constructor(){
      this.playId=0;
      this.notes=new Map();
      this.sounding=new Set();
      this.seq=0;
    }
    async prepare(song,volume){
      context??=new AudioContext({sampleRate:Mixer.rate,latencyHint:'interactive'});
      const desk=this.desk=new Mixer.Desk(context,volume);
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
      const rev=++this.playId,desk=this.desk;
      if(desk.context.state!=='running')await desk.context.resume();
      if(rev!==this.playId||this.closed||desk.playing)return;
      // Only the band and rival run continuously. A short note can finish
      // before the hit window closes, so muting Zip on expiry would be too late.
      desk.play(2);
      desk.nodes[0].onended=()=>{
        if(rev===this.playId&&desk.playing)this.onended?.();
      };
      for(const [n,cue] of this.notes)this.schedule(n,cue);
    }
    schedule(n,cue){
      const desk=this.desk,ctx=desk.context;
      const start=desk.time+cue.begin-desk.offset;
      const elapsed=Math.max(0,desk.offset-cue.begin);
      const length=(n.stop-n.frame)/Mixer.rate-elapsed;
      if(length<=0){this.notes.delete(n);return;}
      const src=ctx.createBufferSource();
      src.buffer=desk.buffers[2];
      const fader=ctx.createGain();
      src.connect(fader);desk.connect(fader,2);
      cue.src=src;cue.fader=fader;
      this.sounding.add(src);
      src.onended=()=>{
        this.sounding.delete(src);
        src.disconnect();fader.disconnect();
        if(this.notes.get(n)?.src===src)this.notes.delete(n);
      };
      // Never read through a boundary into a different syllable, even when
      // a late but valid tap arrives after a fast sixteenth has ended.
      const when=Math.max(ctx.currentTime,start,desk.time);
      if(elapsed>0){
        fader.gain.setValueAtTime(0,when);
        fader.gain.linearRampToValueAtTime(1,when+.003);
      }
      src.start(when,n.frame/Mixer.rate+elapsed,length);
    }
    hit(n){
      const desk=this.desk;
      if(!n?.side||this.notes.has(n)||this.closed||!desk.playing)return;
      const now=desk.context.currentTime;
      const begin=Math.max(n.frame/Mixer.rate,desk.offset+now-desk.time);
      // If two close inputs bunch up, give the next syllable a clean onset.
      for(const [prior,cue] of this.notes){
        if(prior.frame<n.frame && cue.begin+(prior.stop-prior.frame)/Mixer.rate>begin)
          this.fade(prior,desk.time+begin-desk.offset);
      }
      const cue={begin};
      this.notes.set(n,cue);this.schedule(n,cue);
    }
    fade(n,at){
      const cue=this.notes.get(n);
      if(!cue)return;
      this.notes.delete(n);
      if(!cue.src)return;
      const gain=cue.fader.gain;
      gain.cancelScheduledValues(at);
      gain.setTargetAtTime(0,at,.002);
      cue.src.stop(at+.01);
    }
    miss(n,kind){
      if(kind==='drop')this.fade(n,this.desk.context.currentTime);
      if(kind!=='late'||!this.fx||this.closed)return;
      // One short scratch for an expired head. A stray tap doesn't consume
      // the real note. A broken hold only cuts the remaining vowel.
      this.fx.currentTime=0;
      this.fx.playbackRate=[1.09,1,1.16,.98][this.seq++%4];
      this.fx.play().catch(()=>{});
    }
    pause(failed=false){
      this.playId++;
      if(!failed)this.fx?.pause();
      this.desk?.pause();
      // A fading cue can already have left the note map. Stop it too.
      for(const cue of this.notes.values())cue.src=null;
      for(const src of this.sounding){src.stop();src.disconnect();}
      this.sounding.clear();
    }
    dispose(){
      this.closed=true;this.pause();
      this.notes.clear();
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
