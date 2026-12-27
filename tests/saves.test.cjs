'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Saves=require('../ui/saves');
const Charts=require('../ui/charts');

const defaults=()=>({best:{},weeks:{},level:1,volume:70,stars:[],keys:[],motion:true});
function browser(){
  const disk=new Map();
  return {localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)}};
}

test('every song and week is restored after closing, including different difficulties',()=>{
  const env=browser(),a=Saves.open(env,defaults);
  for(const song of Charts.list)for(const level of [0,1,2]){
    const score=song.hits*100+level;
    const first=a.record(song.id,level,score,85,song.week-1,song.week?score*3:0);
    assert.deepEqual(first,{improved:true,stored:true});
    const worse=a.record(song.id,level,score-50,89,null,0);
    assert.deepEqual(worse,{improved:false,stored:true});
  }
  const b=Saves.open(env,defaults);
  assert.equal(Object.keys(b.data.weeks).length,18);
  assert.equal(Object.keys(b.data.best).length,57);
  for(const s of Charts.list)for(const l of [0,1,2]){
    assert.deepEqual(b.data.best[Saves.songKey(s.id,l)],{score:s.hits*100+l,accuracy:89});
    if(s.week)assert.ok(b.data.weeks[Saves.weekKey(s.week-1,l)]>=(s.hits*100+l)*3);
  }
});

test('old scores migrate before settings change and stale tabs cannot erase records',()=>{
  const env=browser();
  env.localStorage.setItem('snf.radio.1',JSON.stringify({best:{'live-hot-0':{score:530,accuracy:77}},
    weeks:{'live-2-1':4567},volume:40,stars:['hot'],motion:false}));
  const a=Saves.open(env,defaults),other=Saves.open(env,defaults);
  assert.equal(a.data.motion,false);
  assert.equal(a.data.volume,40);
  a.record('lace',2,58000,98,3,176000);
  other.data.level=0;other.save();
  other.record('lace',2,200,14,3,201);
  const b=Saves.open(env,defaults);
  assert.equal(b.data.level,0);
  assert.deepEqual(b.data.stars,['hot']);
  assert.equal(b.data.best['live-hot-0'].score,530);
  assert.equal(b.data.best['live-lace-2'].score,58000);
  assert.deepEqual(b.data.weeks,{'live-2-1':4567,'live-3-2':176000});
  assert.ok(a.clear());
  other.sync({key:'snf.records.1'});
  assert.deepEqual(other.data.best,{});
  assert.deepEqual(Saves.open(env,defaults).data,defaults());
});

test('an unreadable preference save leaves the scorebook intact',()=>{
  const env=browser();
  Saves.open(env,defaults).record('cut',0,13500,90,null);
  env.localStorage.setItem('snf.radio.1','{');
  const b=Saves.open(env,defaults);
  assert.equal(b.data.best['live-cut-0'].score,13500);
  assert.equal(b.data.level,1);
});

test('blocked browser storage keeps session bests without claiming a permanent save',()=>{
  const a=Saves.open({get localStorage(){throw Error('denied');}},defaults);
  assert.deepEqual(a.record('lace',1,2500,99,null),{improved:true,stored:false});
  assert.equal(a.data.best['live-lace-1'].score,2500);
  assert.equal(a.save(),false);
  assert.equal(a.clear(),false);
});

test('only valid settings and score keys survive a damaged local save',()=>{
  const env=browser();
  const bindings=['KeyD','KeyF','KeyJ','KeyK'];
  const standard=()=>({...defaults(),keys:bindings,offset:0,dj:0,name:'PLAYER'});
  env.localStorage.setItem('snf.radio.1',JSON.stringify({
    keys:['KeyF','KeyF','ArrowDown','unrecognized" key'],name:' Zip #1! ',
    level:4,offset:1e7,lastVolume:200,dj:-1
  }));
  const invalid={['__proto__']:{score:99},constructor:{},unrelated:{}};
  env.localStorage.setItem('snf.records.1',JSON.stringify({
    best:{...invalid,'live-hot-1':{score:950,accuracy:95.25},'live-sign-0':{score:1.5}},
    weeks:{...invalid,'live-0-1':4200}
  }));
  const a=Saves.open(env,standard);
  assert.deepEqual(a.data.keys,bindings);
  assert.equal(a.data.name,'ZIP 1');
  assert.equal(a.data.level,1);
  assert.equal(a.data.dj,0);
  assert.equal(a.data.offset,200);
  assert.equal(a.data.lastVolume,100);
  assert.deepEqual(a.data.best,{'live-hot-1':{score:950,accuracy:95.25},'live-sign-0':{score:0,accuracy:0}});
  assert.deepEqual(a.data.weeks,{'live-0-1':4200});
  assert.equal(Object.getPrototypeOf(a.data.best),Object.prototype);
  env.localStorage.setItem('snf.records.1',JSON.stringify({best:invalid,weeks:invalid}));
  a.sync({key:'snf.records.1'});
  assert.equal(Object.getPrototypeOf(a.data.best),Object.prototype);
  assert.equal(a.data.best['live-hot-1'].score,950);
});

test('rebinding and restoring controls accept the same four distinct keys',()=>{
  const env=browser(),read=keys=>{
    env.localStorage.setItem('snf.radio.1',JSON.stringify({keys}));
    return Saves.open(env,defaults).data.keys;
  };
  for(const keys of [['Digit4','ArrowRight','Space','KeyA'],['Period','Slash','Comma','Semicolon']]){
    assert.ok(keys.every(Saves.isBinding));
    assert.deepEqual(read(keys),keys);
  }
  assert.deepEqual(read(['KeyA','KeyB','KeyC','KeyC']),[]);
  assert.deepEqual(read(['KeyD','KeyF','KeyJ','unknown"']),[]);
  assert.deepEqual(read(['KeyD','KeyF','KeyJ',['KeyK']]),[]);
});
