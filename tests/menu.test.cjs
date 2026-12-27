'use strict';
// Browser gesture tests with no device or user storage.
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const Charts=require('../ui/charts');
const script=readFileSync(join(__dirname,'../ui/game.js'),'utf8');

function menu({block=false,volume=70,motion=true}={}){
  const timers=[],handlers={},elements={},hits=[];
  let theme,allowed=!block;
  class Element{
    style={};children=[];dataset={};
    classList={toggle(){},add(){},remove(){}};
    addEventListener(type,callback){(handlers[type]??=[]).push(callback);}
    setAttribute(){}
    closest(){return this;}
  }
  class Audio{
    paused=true;attempts=0;
    constructor(url){this.url=url;theme=this;}
    async play(){
      this.attempts++;
      if(!allowed)throw Error('Requires a gesture');
      this.paused=false;
    }
    pause(){this.paused=true;}
  }
  const pages=['title','main','arts'].map(id=>({id}));
  const items=Array.from({length:4},(_,i)=>Object.assign(new Element(),{dataset:{item:String(i)}}));
  const document={
    querySelector:s=>elements[s]??=new Element(),
    querySelectorAll:s=>s==='#game>section'?pages:s==='.sticker'?items:[]
  };
  const Cues={unlock(){},stop(){},select(value){if(value)hits.push(value);}};
  const Saves={open:(w,defaults)=>({data:{...defaults(),motion,volume},save:()=>true})};
  const lettering=()=>'';
  vm.runInNewContext(script,{
    window:new Element(),document,Audio,Cues,Charts,Saves,Arts:{open(){}},
    location:{hash:''},Image:class{},matchMedia:()=>({matches:false}),
    Lettering:{ink:lettering,pixel:lettering,paint:lettering},
    setTimeout:fn=>timers.push(fn),requestAnimationFrame(){}
  });
  function fire(type,extra={}){
    allowed=true;
    for(const fn of handlers[type])fn({preventDefault(){},...extra});
  }
  return {theme,hits,page:()=>pages.find(p=>!p.hidden)?.id,
    key:(code,repeat=false)=>fire('keydown',{code,repeat}),
    tap(i){
      const target=items[i]||new Element();
      fire('pointerdown',{pointerType:'touch',target});
      fire('click',{target});
    },
    finish(){while(timers.length)timers.shift()();}
  };
}
test('the title attempts music immediately and never adds a speaker control',()=>{
  const m=menu();
  assert.equal(m.page(),'title');
  assert.equal(m.theme.paused,false);
  assert.equal(m.theme.volume,.7);
  assert.equal(m.theme.loop,true);
  assert.equal(m.theme.attempts,1);
  assert.doesNotMatch(readFileSync(join(__dirname,'../index.html'),'utf8'),/id="speaker"|data-action="sound"/);
  assert.deepEqual(m.hits,[]);
});

for(const touch of [false,true])for(const motion of [false,true]){
  test('a blocked start unlocks on '+(touch?'touch':'keyboard')+' with motion '+motion,()=>{
    const m=menu({block:true,motion,volume:50});
    assert.equal(m.theme.paused,true);
    if(touch)m.tap();else m.key('Enter');
    if(motion)m.key('Enter');
    m.finish();
    assert.equal(m.page(),'main');assert.equal(m.theme.paused,false);
    assert.equal(m.theme.attempts,2);
    m.key('ArrowDown');m.key('ArrowDown');m.key('Enter',true);
    assert.deepEqual(m.hits,[.5]);
    if(touch)m.tap(2);else m.key('Space');
    if(motion)m.tap(2);
    m.finish();
    assert.equal(m.page(),'arts');
    assert.deepEqual(m.hits,[.5,.5]);
  });
}

test('a saved silent setting is respected until the player turns up the music',()=>{
  const m=menu({volume:0});
  m.key('Enter');m.finish();
  assert.equal(m.theme.attempts,0);assert.deepEqual(m.hits,[]);
  m.key('KeyM');assert.equal(m.theme.paused,false);assert.equal(m.theme.volume,.7);
});
