'use strict';
// Make a standalone GitHub Pages tree. All public assets come from the same
// allowlist as the offline ZIP. Never copy a working directory wholesale.
const {resolve,dirname,join}=require('node:path');
const {mkdirSync,readFileSync,writeFileSync,copyFileSync,readdirSync,statSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const source=resolve(__dirname,'..');
const output=resolve(process.argv[2]||'build/site');
const home='https://stickelation.github.io/SNF/';
const pages=['index.html','soundcheck.html','portraits.html'];
const pageURL=file=>home+(file==='index.html'?'':file);

function metadata(html,file){
  // Put the policy before the first resource. Keep it out of the offline
  // edition, where browsers give local files different origin semantics.
  const policy="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; worker-src 'none'";
  html=html.replace('<meta charset="utf-8">','<meta charset="utf-8">\n  <meta http-equiv="Content-Security-Policy" content="'+policy+'">\n  <meta name="referrer" content="no-referrer">');
  assert.ok(html.includes('http-equiv="Content-Security-Policy"'),file+' needs an early content policy');
  if(!pages.includes(file))return html.replace('</head>','<meta name="robots" content="noindex,follow">\n</head>');
  const url=pageURL(file);
  const title=html.match(/<title>([^<]+)<\/title>/)[1];
  const description=html.match(/<meta name="description" content="([^"]+)"/)[1];
  const poster=home+'art/concepts/00-cast.png';
  const tags=[
    '<link rel="canonical" href="'+url+'">',
    '<meta name="robots" content="index,follow,max-image-preview:large">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Saturday Night Frequency">',
    '<meta property="og:url" content="'+url+'">',
    '<meta property="og:title" content="'+title+'">',
    '<meta property="og:description" content="'+description+'">',
    '<meta property="og:image" content="'+poster+'">',
    '<meta property="og:image:alt" content="Dead Air and Zip face off as Vee sits on the speakers">',
    '<meta name="twitter:card" content="summary_large_image">'
  ];
  if(file==='index.html'){
    const game={
      '@context':'https://schema.org','@type':'VideoGame',
      name:'Saturday Night Frequency',alternateName:'SNF',url,description,image:poster,
      genre:'Rhythm game',gamePlatform:'Web browser',playMode:'https://schema.org/SinglePlayer',
      inLanguage:'en',isAccessibleForFree:true,
      offers:{'@type':'Offer',price:'0',priceCurrency:'USD',url}
    };
    tags.push('<script type="application/ld+json">'+JSON.stringify(game)+'</script>');
  }
  return html.replace('</head>','  '+tags.join('\n  ')+'\n</head>');
}

async function build(){
  const {createCanvas,loadImage}=require('@napi-rs/canvas');
  mkdirSync(output,{recursive:true});
  assert.deepEqual(readdirSync(output).filter(f=>f!=='.git'),[],'Choose an empty site directory');
  const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
  const manifest=execFileSync(python,['-c',
    'from tools.package import game_files,ROOT;print("\\n".join(p.relative_to(ROOT).as_posix() for p in game_files()))'
  ],{cwd:source,encoding:'utf8',windowsHide:true}).trim().split(/\r?\n/);
  const sizes=new Map();
  const write=(file,data)=>{
    const dest=join(output,file);
    mkdirSync(dirname(dest),{recursive:true});
    if(data==null)copyFileSync(join(source,file),dest);
    else writeFileSync(dest,data);
    sizes.set(file,statSync(dest).size);
  };
  for(const file of manifest){
    // Browsers stream the menu MP3. Gameplay still uses all three original
    // lossless parts on demand. Only Soundcheck links to full stereo masters.
    if(['music/menu/On-the-Dial.wav','music/set1/Tutorial.wav','music/set1/Tutorial.mp3'].includes(file))continue;
    if(/^art\/(menu|stage)\/.+\.png$/.test(file)){
      const image=await loadImage(join(source,file));
      const canvas=createCanvas(image.width,image.height);
      canvas.getContext('2d').drawImage(image,0,0);
      const bytes=await canvas.encode('webp',94);
      const check=await loadImage(bytes);
      assert.equal(check.width,image.width);assert.equal(check.height,image.height);
      write(file.replace('.png','.webp'),bytes);
      // Keep original PNGs accessible from Arts, including stills of each stage.
    }
    if(file.endsWith('.html')||['ui/game.css','ui/game.js','ui/stage.js'].includes(file)){
      let text=readFileSync(join(source,file),'utf8');
      if(file.endsWith('.html'))text=metadata(text,file);
      if(['index.html','ui/game.css','ui/game.js','ui/stage.js'].includes(file)){
        text=text.replaceAll(/(art\/(?:menu|stage)\/[\w-]+)\.png/g,'$1.webp');
        text=text.replaceAll("+'.png'","+'.webp'");
      }
      if(file==='ui/game.js')text=text.replace('music/menu/On-the-Dial.wav','music/menu/On-the-Dial.mp3');
      write(file,text);
    }else write(file);
  }
  write('.nojekyll','');
  write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    pages.map(f=>'  <url><loc>'+pageURL(f)+'</loc></url>').join('\n')+'\n</urlset>\n');
  const total=[...sizes.values()].reduce((a,b)=>a+b,0);
  assert.ok(total<1_000_000_000,'Site exceeds the GitHub Pages size limit');
  console.log(sizes.size+' published assets, '+(total/1e6).toFixed(1)+' MB');
  const boot=[...sizes.keys()].filter(f=>['index.html','ui/game.css','ui/arts.css','music/menu/On-the-Dial.mp3',
    'music/effects/Hits.js','art/menu/speakers.webp','art/menu/frequency.webp','art/menu/dial.svg','art/portraits/reel.js'].includes(f)||
    (f.startsWith('ui/')&&f.endsWith('.js')&&!['ui/replay.js','ui/soundcheck.js'].includes(f)));
  console.log('Title files including the entire menu track / '+(boot.reduce((sum,key)=>sum+sizes.get(key),0)/1e6).toFixed(2)+' MB');
}
if(require.main===module)build().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={metadata};
