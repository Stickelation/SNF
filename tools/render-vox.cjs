// Export Madame Vox's performance drawings with the same anchors as the game.
// node tools/render-vox.cjs art/showcase/Madame-Vox.gif
'use strict';
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {join,resolve}=require('node:path');
const Charts=require('../ui/charts'),Stage=require('../ui/stage'),Battle=require('../ui/battle');
const root=join(__dirname,'..');

async function render(destination){
  const run=new Battle.Session(Charts.build('velvet',1));
  const sheets=Object.keys(Stage.files).filter(key=>key.startsWith('vox-'));
  const imgs=Object.fromEntries(await Promise.all(sheets.map(async key=>[key,await loadImage(join(root,Stage.files[key]))])));
  const w=576,h=624;
  const c=createCanvas(w,h).getContext('2d');
  const bg=createCanvas(w,h),plate=bg.getContext('2d');
  const shade=plate.createRadialGradient(288,305,0,288,305,420);
  shade.addColorStop(0,'#ffbd93');shade.addColorStop(.59,'#f17096');shade.addColorStop(1,'#b62c68');
  plate.fillStyle=shade;plate.fillRect(0,0,w,h);
  plate.fillStyle='#73094456';
  for(let i=0;i<44;i++)for(let j=0;j<49;j++){
    const x=i*14+7*(j%2),y=j*13;
    const r=Math.max(0,(Math.hypot(x-288,y-290)-140)*.021);
    plate.beginPath();plate.arc(x,y,r,0,Math.PI*2);plate.fill();
  }
  plate.fillStyle='#6b043b';plate.beginPath();plate.moveTo(0,503);plate.lineTo(w,460);
  plate.lineTo(w,h);plate.lineTo(0,h);plate.fill();
  plate.fillStyle='#390929';plate.beginPath();plate.ellipse(285,540,197,24,-.012,0,Math.PI*2);plate.fill();
  const writeSheet='--sheet'===process.argv[3],sheet=writeSheet?createCanvas(1320,1320):null;
  const args=['-n','-nostdin','-v','error','-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,
    '-framerate','24','-i','pipe:0','-filter_complex','split[s][t];[s]palettegen=reserve_transparent=0[p];[t][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle','-loop','0'];
  const ff=spawn(process.env.FFMPEG||'ffmpeg',args.concat(resolve(destination)),{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const done=once(ff,'close');
  for(let lane=0;lane<4;lane++){
    const start=run.chart.period*(lane*2+1);
    run.singer[0]={lane,at:start,until:start+run.chart.period*.71};
    // Stretch the timing for inspection. These are the game's exact pose frames.
    for(let frame=0;frame<40;frame++){
      run.time=start+run.chart.period*((frame+.25)/20-1);
      c.drawImage(bg,0,0);
      c.save();c.translate(287,539);c.scale(.846,.846);
      Stage.performer(c,imgs,run,0,0,0,true);
      c.restore();
      for(let k=0;k<4;k++){
        const active=k===lane && frame>=20 && frame<36;
        c.save();c.translate(181+71*k,590);
        c.rotate([-Math.PI/2,Math.PI,0,Math.PI/2][k]);
        c.fillStyle=active?['#e390ff','#5bf5ff','#5dffae','#ff527e'][k]:'#ae5071';
        c.strokeStyle='#22071d';c.lineWidth=4;c.lineJoin='round';c.beginPath();
        for(const [x,y] of [[0,-24],[24,0],[15,9],[9,3],[9,21],[-9,21],[-9,3],[-15,9],[-24,0]])c.lineTo(x,y);
        c.closePath();c.stroke();c.fill();c.restore();
      }
      if(sheet && frame===27){
        const x=(lane%2)*660+(lane===3?251:lane===0?359:327),y=(lane>>1)*660+635;
        Stage.performer(sheet.getContext('2d'),imgs,run,0,x,y,true);
      }
      const rgba=c.getImageData(0,0,w,h).data;
      if(!ff.stdin.write(Buffer.from(rgba.buffer)))await once(ff.stdin,'drain');
    }
  }
  ff.stdin.end();
  const [code]=await done;
  if(code)throw Error('GIF export failed');
  if(sheet)require('node:fs').writeFileSync(join(root,'art/concepts/05-vox-notes.png'),sheet.toBuffer('image/png'),{flag:'wx'});
}
render(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
