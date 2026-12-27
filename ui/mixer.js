'use strict';
// One 48 kHz transport, one clock, three synchronous sources. The vocal takes
// are mono. Reproduce the same subtle L/R placement as the stereo master.
const Mixer=(()=>{
  const rate=48000;
  const pan=[[1,1],[1,.823],[.823,1]];
  const presets={mix:[1,1,1],voices:[0,1,1],a:[0,1,0],b:[0,0,1],band:[1,0,0]};
  const bytes=s=>{
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s).buffer;
    const raw=atob(s),out=new Uint8Array(raw.length);
    for(let i=0;i<out.length;i++)out[i]=raw.charCodeAt(i);
    return out.buffer;
  };

  // Re-encode losslessly to a portable PCM file. The optional split pair
  // is deliberately hard left and hard right for editing the conversation.
  function wave(left,right){
    const channels=right?2:1;
    const length=left.length*channels;
    const buf=new ArrayBuffer(44+2*length),dv=new DataView(buf);
    function tag(pos,str){for(let i=0;i<str.length;i++)dv.setUint8(pos+i,str.charCodeAt(i));}
    const word=(pos,val)=>dv.setUint16(pos,val,true);
    const dword=(pos,val)=>dv.setUint32(pos,val,true);
    tag(0,'RIFF');dword(4,36+length*2);tag(8,'WAVEfmt ');dword(16,16);
    word(20,1);word(22,channels);dword(24,rate);dword(28,rate*channels*2);
    word(32,2*channels);word(34,16);tag(36,'data');dword(40,length*2);
    const sample=x=>Math.min(32767,Math.max(-32768,Math.round(x*32768)));
    for(let i=0,w=44;i<left.length;i++){
      dv.setInt16(w,sample(left[i]),true);w+=2;
      if(right){dv.setInt16(w,sample(right[i]),true);w+=2;}
    }
    return buf;
  }

  class Desk{
    constructor(context,volume=.7){
      if(context.sampleRate!==rate)throw Error('This desk needs a 48 kHz audio context.');
      this.context=context;
      this.nodes=[];
      this.offset=0;
      this.time=0;
      this.master=context.createGain();
      this.master.gain.value=volume;
      this.master.connect(context.destination);
      this.channels=pan.map(()=>{
        const gain=context.createGain();
        gain.connect(this.master);
        return gain;
      });
      this.levels=presets.mix.slice();
      this.revision=0;
    }
    get playing(){return this.nodes.length>0;}
    get ready(){return !!this.buffers;}
    get position(){
      if(!this.playing)return this.offset;
      // Where supported, follow the output sample being heard, including
      // hardware buffering. Otherwise use the Web Audio render clock.
      const stamp=this.context.getOutputTimestamp?.();
      const clock=stamp?.performanceTime>0 ? stamp.contextTime+Math.min(.05,Math.max(0,(performance.now()-stamp.performanceTime)/1000)) : this.context.currentTime;
      return Math.min(this.duration,this.offset+Math.max(0,clock-this.time));
    }
    clear(){
      this.pause();
      this.revision++;
      this.buffers=null;
      this.offset=0;
    }
    async decode(encoded,samples){
      const rev=++this.revision;
      const ctx=this.context;
      const tracks=await Promise.all(encoded.map(s=>ctx.decodeAudioData(bytes(s))));
      if(rev!==this.revision)return false;
      if(tracks.length!==3||tracks.some(x=>Math.abs(x.length-samples)>6))throw Error('Audio length does not match the score');
      this.pause();
      this.duration=samples/rate;
      this.buffers=tracks;
      return true;
    }
    set(i,value){
      this.levels[i]=value;
      this.channels[i].gain.setTargetAtTime(value,this.context.currentTime,.006);
    }
    preset(name){
      presets[name].forEach((v,i)=>this.set(i,v));
    }
    volume(value){
      this.master.gain.setTargetAtTime(value,this.context.currentTime,.006);
    }
    // A live note and a continuous part use the same stereo placement.
    connect(node,i){
      const fader=this.channels[i];
      if(!i){node.connect(fader);return;}
      const stereo=this.context.createChannelMerger(2);
      pan[i].forEach((level,k)=>{
        const gain=this.context.createGain();
        gain.gain.value=level;
        node.connect(gain);gain.connect(stereo,0,k);
      });
      stereo.connect(fader);
    }
    play(count=3){
      if(this.playing||!this.ready)return;
      if(this.offset>=this.duration)this.offset=0;
      const ctx=this.context;
      this.nodes=this.buffers.slice(0,count).map((buffer,i)=>{
        const source=ctx.createBufferSource();
        source.buffer=buffer;
        this.connect(source,i);
        return source;
      });
      // Schedule only after all three graphs exist.
      this.time=ctx.currentTime+.025;
      for(const source of this.nodes)source.start(this.time,this.offset);
    }
    pause(){
      if(!this.playing)return;
      this.offset=this.position;
      for(const node of this.nodes){node.stop();node.disconnect();}
      this.nodes=[];
    }
    seek(seconds){
      const resume=this.playing;
      this.pause();
      this.offset=Math.max(0,Math.min(seconds,this.duration));
      if(resume&&this.offset<this.duration)this.play();
    }
    export(key){
      const data=(i,channel=0)=>this.buffers[i].getChannelData(channel);
      switch(key){
        case 'a':return wave(data(1));
        case 'b':return wave(data(2));
        case 'split':return wave(data(1),data(2));
        case 'band':return wave(data(0),data(0,this.buffers[0].numberOfChannels-1));
        default:throw Error('Unknown stem');
      }
    }
  }
  return {Desk,rate,presets,wave,bytes};
})();
if(typeof module!=='undefined')module.exports=Mixer;
