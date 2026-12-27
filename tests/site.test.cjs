'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readdirSync,readFileSync}=require('node:fs');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const python=process.platform==='win32'?'python':'python3';
const {metadata}=require('../tools/site.cjs');
const root=join(__dirname,'..');

for(const file of readdirSync(root).filter(name=>name.endsWith('.html'))){
  test(file+' limits the web edition to local game assets',()=>{
    const source=readFileSync(join(root,file),'utf8');
    const html=metadata(source,file);
    const page=JSON.parse(execFileSync(python,['-I',join(__dirname,'inspect-page.py')],{input:html,encoding:'utf8',windowsHide:true}));
    const rules=page.policy.split(';').map(rule=>rule.trim()).sort();
    assert.deepEqual(rules,[
      "default-src 'none'","base-uri 'none'","form-action 'none'","worker-src 'none'",
      "script-src 'self'","style-src 'self'","img-src 'self'","media-src 'self'"
    ].sort());
    assert.equal(page.referrer,'no-referrer');
  });
}
