// Render a deterministic Normal difficulty run through the real game code.
// node tools/render-week.cjs quick out.gif    (silent, abbreviated)
// node tools/render-week.cjs tour out.gif     (silent, weeks four to six)
// node tools/render-week.cjs spotlight out.mp4 (one performance per rival)
// node tools/render-week.cjs reel out.mp4     (highlights from all six weeks)
// node tools/render-week.cjs posters          (still frames for Arts)
// node tools/render-week.cjs songID out.mp4 (one complete performance)
// Requires @napi-rs/canvas, FFmpeg and a fresh output path. No audio device.
'use strict';
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {join,resolve}=require('node:path');
const Charts=require('../ui/charts'),Stage=require('../ui/stage'),Replay=require('../ui/replay');
const root=join(__dirname,'..');
// Bar cuts are zero-based, and the end is exclusive. Quantize each edit
// to both a video frame and a 48 kHz sample. There is no cumulative drift.
const selections={
  quick:[['hot',4,5],['turn',8,10],['velvet',2,3]],
  tour:[['lace',8,10],['undertow',1,2],['glow',16,18]],
  spotlight:[['hot',4,8],['turn',34,38],['velvet',26,36],['lace',16,20],['salt',2,6],['glow',58,64]],
  reel:[['hot',2,6],['zero',12,16],['sign',48,54],['turn',8,12],
        ['rail',12,16],['red',48,54],['velvet',2,6],['flash',36,40],['encore',58,66],
        ['lace',8,12],['bank',12,16],['overtime',8,12],['salt',8,12],['cut',8,12],
        ['undertow',38,42],['dream',8,12],['moon',36,40],['glow',56,64]]
};
function cuts(mode,fps){
  const single=Charts.list.find(s=>s.id===mode);
  if(single)return [[mode,0,single.duration]];
  return selections[mode]?.map(([id,a,b])=>{
    const bar=240/Charts.list.find(s=>s.id===id).bpm;
    return [id,Math.round(a*bar*fps)/fps,Math.round(b*bar*fps)/fps];
  });
}

function replay(id,images,ctx){
  const song=Charts.list.find(s=>s.id===id);
  const run=Replay.performance(Charts.build(id,1));
  const prefs={keys:['ArrowLeft','ArrowDown','ArrowUp','ArrowRight'],motion:true};
  return t=>{
    const state=run(t);
    if(state.failed||state.misses||state.strays)throw Error('Playback lost sync at '+t);
    Stage.draw(ctx,images,state,prefs,song);
  };
}

async function render(mode,destination) {
  if(mode==='posters'){
    for(const [scene,name] of [['rink','Roller-Rink'],['eclipse','Afterglow']]){
      const plate=await loadImage(join(root,Stage.files[scene]));
      const canvas=createCanvas(plate.width,plate.height);
      Stage.backdrop(canvas.getContext('2d'),{[scene]:plate},scene,0);
      require('node:fs').writeFileSync(join(root,'art','showcase',name+'.png'),canvas.toBuffer('image/png'));
    }
    return;
  }
  const silent=mode==='quick'||mode==='tour',fps=silent?20:60,w=silent?640:1280,h=w*9/16;
  const clips=cuts(mode,fps);
  if(!clips || !destination)throw Error('Choose quick, tour, spotlight, reel or a song ID and a new output filename');
  const images={};
  const keys=new Set(clips.flatMap(([id])=>Stage.needed(Charts.list.find(s=>s.id===id))));
  await Promise.all([...keys].map(async key=>{
    images[key]=await loadImage(join(root,Stage.files[key]));
  }));
  const c=createCanvas(w,h).getContext('2d');c.scale(w/1600,h/900);
  const args=['-n','-nostdin','-v','error','-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,
    '-framerate',String(fps),'-i','pipe:0'];
  if (silent){
    args.push('-filter_complex','split[s][t];[s]palettegen=reserve_transparent=0[p];[t][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0');
  }else{
    const audio=[];
    clips.forEach(([id,a,b],i)=>{
      args.push('-i',join(root,Charts.list.find(s=>s.id===id).src));
      audio.push('['+(i+1)+':a]atrim=start_sample='+Math.round(a*48000)+':end_sample='+Math.round(b*48000)+',asetpts=PTS-STARTPTS,afade=t=in:d=0.003,afade=t=out:st='+(b-a-.026)+':d=0.026[part'+i+']');
    });
    const labels=clips.map((_,i)=>'[part'+i+']').join('');
    args.push('-filter_complex',audio.join(';')+';'+labels+'concat=n='+clips.length+':v=0:a=1[a]',
      '-map','0:v','-map','[a]','-c:v','libx264','-threads','4','-pix_fmt','yuv420p','-crf','18','-preset','veryfast',
      '-c:a','aac','-b:a','224k','-movflags','+faststart');
  }
  if(require('node:fs').existsSync(destination))throw Error('Choose a new output file');
  const ff=spawn(process.env.FFMPEG||'ffmpeg',args.concat(resolve(destination)),{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const closed=once(ff,'close');
  for(const [id,a,b] of clips){
    const step=replay(id,images,c),frames=Math.round((b-a)*fps);
    for(let i=0;i<frames;i++){
      step(a+i/fps);
      const rgba=c.getImageData(0,0,w,h).data;
      if(!ff.stdin.write(Buffer.from(rgba.buffer)))await once(ff.stdin,'drain');
    }
    console.log(id,frames,'frames');
  }
  ff.stdin.end();
  const [exit]=await closed;
  if(exit!==0)throw Error('Encoding failed');
}
render(...process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1;});
