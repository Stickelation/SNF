// Optional export tool, run with Node, @napi-rs/canvas and FFmpeg.
// The viewer and the game use the local sheets directly.
const {loadImage,createCanvas}=require('@napi-rs/canvas');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const {join}=require('node:path');
const root=join(__dirname,'..','art','portraits');
const {draw,sheets}=require(join(root,'reel.js'));
const out=join(root,'loops');
fs.mkdirSync(out,{recursive:true});
async function gif(name,canvas,render){
  const args=['-nostdin','-y','-loglevel','error','-f','rawvideo','-pixel_format','rgba',
    '-video_size',canvas.width+'x'+canvas.height,'-framerate','24','-i','pipe:0',
    '-filter_complex','split[u][v];[u]palettegen=reserve_transparent=1[p];[v][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    '-loop','0',join(out,name+'.gif')];
  const ff=spawn(process.env.FFMPEG||'ffmpeg',args,{stdio:['pipe','inherit','inherit'],windowsHide:true});
  const complete=once(ff,'close');
  const ctx=canvas.getContext('2d');
  for(let i=0;i<24;i++){
    render(ctx,i/12);
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height);
    if(!ff.stdin.write(Buffer.from(rgba.data.buffer)))await once(ff.stdin,'drain');
  }
  ff.stdin.end();
  const [exit]=await complete;
  if(exit)throw Error('GIF export failed for '+name);
  console.log('Rendered '+name);
}
(async()=>{
  const bg=await loadImage(join(root,'cutin-sky.png'));
  const images=await Promise.all(sheets.map(item=>loadImage(join(root,item.file+'.png'))));
  for(const [id,sheet] of sheets.entries()){
    if(process.argv[2]&&process.argv[2]!==sheet.file) continue;
    await gif(sheet.file,createCanvas(500,600),(c,t)=>draw(c,bg,images[id],id,t));
  }
  if(process.argv[2])return;
  const w=320,h=384,gap=6,tile=createCanvas(w,h);
  await gif('cast',createCanvas(3*w+gap*2,2*h+gap),(c,t)=>{
    c.fillStyle='#100921';c.fillRect(0,0,c.canvas.width,c.canvas.height);
    for(let i=0;i<6;i++){
      draw(tile.getContext('2d'),bg,images[i],i,t);
      c.drawImage(tile,(i%3)*(w+gap),Math.floor(i/3)*(h+gap));
    }
  });
})().catch(e=>{console.error(e);process.exitCode=1;});
