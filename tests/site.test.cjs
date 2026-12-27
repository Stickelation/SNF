'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readdirSync,readFileSync}=require('node:fs');
const {join}=require('node:path');
const {metadata}=require('../tools/site.cjs');
const root=join(__dirname,'..');

for(const file of readdirSync(root).filter(name=>name.endsWith('.html'))){
  test(file+' limits the web edition to local game assets',()=>{
    const source=readFileSync(join(root,file),'utf8');
    const html=metadata(source,file);
    const match=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(match&&match.index<html.search(/<(?:link|script|style|img)\b/i));
    const rules=match[1].split(';').map(rule=>rule.trim()).sort();
    assert.deepEqual(rules,[
      "default-src 'none'","base-uri 'none'","form-action 'none'","worker-src 'none'",
      "script-src 'self'","style-src 'self'","img-src 'self'","media-src 'self'"
    ].sort());
    assert.ok(html.includes('<meta name="referrer" content="no-referrer">'));
    assert.doesNotMatch(html,/<(?:style|base|iframe)\b|\son[a-z]+\s*=|\sstyle\s*=/i);
    for(const [,tag,body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
      if(tag.includes('type="application/ld+json"')){
        assert.equal(JSON.parse(body)['@type'],'VideoGame');
      }else{
        assert.match(tag,/\bsrc="(?:ui|music|preview|art)\/[\w./-]+\.js"/);
        assert.equal(body.trim(),'');
      }
    }
  });
}
