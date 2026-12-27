'use strict';
// Settings and the scorebook have separate lifetimes. Older installs stored both
// in snf.radio.1. Keep that profile readable by Soundcheck and import its records.
const Saves=(()=>{
  const profile='snf.radio.1',book='snf.records.1';
  const value=n=>Number.isFinite(n)&&n>=0?n:0;
  const songKey=(id,level)=>'live-'+id+'-'+level;
  const weekKey=(index,level)=>'live-'+index+'-'+level;
  function merge(target,source){
    for(const [key,r] of Object.entries(source?.best||{})){
      if(!/^[a-z0-9_-]+$/i.test(key)||!r||typeof r!=='object')continue;
      const old=target.best[key];
      target.best[key]={score:Math.max(value(old?.score),value(r.score)),
        accuracy:Math.min(100,Math.max(value(old?.accuracy),value(r.accuracy)))};
    }
    for(const [key,score] of Object.entries(source?.weeks||{})){
      if(/^[a-z0-9_-]+$/i.test(key))target.weeks[key]=Math.max(value(target.weeks[key]),value(score));
    }
  }
  function open(env,defaults){
    const data=defaults();
    const read=key=>{try{return JSON.parse(env.localStorage.getItem(key));}catch{return null;}};
    const write=(key,entry)=>{try{env.localStorage.setItem(key,JSON.stringify(entry));return true;}catch{return false;}};
    const old=read(profile);
    if(old){
      for(const key of ['volume','lastVolume','offset','level','dj'])if(Number.isFinite(old[key]))data[key]=old[key];
      if(![0,1,2].includes(data.level))data.level=1;
      data.volume=Math.min(100,Math.max(0,data.volume));
      if(typeof old.motion==='boolean')data.motion=old.motion;
      if(typeof old.name==='string')data.name=old.name;
      if(Array.isArray(old.stars))data.stars=old.stars.filter(s=>typeof s==='string');
      if(Array.isArray(old.keys)&&old.keys.length===4&&old.keys.every(k=>typeof k==='string'))data.keys=old.keys;
    }
    const refresh=()=>merge(data,read(book));
    // The scorebook is authoritative after the first migration. Settings
    // writes from older tabs can no longer erase a high score on exit.
    const current=read(book);
    merge(data,current||old);
    const snapshot=()=>({best:data.best,weeks:data.weeks});
    if(!current&&old)write(book,snapshot());
    function save(){
      const {best,weeks,...settings}=data;
      return write(profile,settings);
    }
    function record(id,level,score,accuracy,week,total){
      refresh();
      const key=songKey(id,level);
      const improved=score>(data.best[key]?.score||0);
      const weeks=Number.isInteger(week)&&total?{[weekKey(week,level)]:total}:{};
      merge(data,{best:{[key]:{score,accuracy}},weeks});
      // Commit now, before the result is shown, even between story songs.
      const stored=write(book,snapshot());
      return {improved,stored};
    }
    function clear(){
      for(const k of Object.keys(data))delete data[k];
      Object.assign(data,defaults());
      const saved=save();
      return write(book,snapshot())&&saved;
    }
    function sync(event){
      if(event.key!==book)return false;
      const incoming=read(book);
      if(!incoming||(!Object.keys(incoming.best||{}).length&&!Object.keys(incoming.weeks||{}).length)){
        data.best={};data.weeks={};
      }
      merge(data,incoming);
      return true;
    }
    return {data,save,record,clear,sync};
  }
  return {open,songKey,weekKey};
})();
if(typeof module!=='undefined')module.exports=Saves;
