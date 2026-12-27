// A print of the six rivals using the real stage cuts, spacing and menu lettering.
// node tools/render-poses.cjs Signature-Poses.png (requires @napi-rs/canvas)
'use strict';
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const Poses=require('../ui/poses'),Stage=require('../ui/stage'),Type=require('../ui/type');
const root=join(__dirname,'..');
const ink='#150d25',paper='#fff6e4';
const width=2000,height=2174,left=320,step=332,top=166,row=332;
const board=createCanvas(width,height),c=board.getContext('2d');
function fill(x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h);
}
function band(points,color){
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();c.fillStyle=color;c.fill();
}
async function label(str,x,y,maxW,h,tint,pixel=false){
  let svg=pixel?Type.pixel(str):Type.ink(str);
  const [w,ht]=svg.match(/viewBox="0 0 ([0-9]+) ([0-9]+)"/).slice(1).map(Number);
  svg=svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" fill="'+(pixel?tint:'none')+'" stroke-linecap="round" stroke-linejoin="round" ')
    .replace('class="edge"','stroke="'+ink+'" stroke-width="23"')
    .replace('class="core"','stroke="'+tint+'" stroke-width="13"')
    .replace('width="'+w+'" height="'+ht+'"','width="'+w*5+'" height="'+ht*5+'"');
  const pic=await loadImage(Buffer.from(svg)),sw=Math.min(maxW,h*w/ht);
  c.drawImage(pic,x-sw/2,y-h/2,sw,h);
}
async function print(file){
  fill(0,0,width,height,ink);
  c.save();c.translate(176,81);c.rotate(-.063);
  await label('SNF',0,-14,216,94,'#ffe459');
  await label('RIVALS',0,42,162,31,paper,true);c.restore();
  const mid=i=>left+step*(i+.5);
  await label('IDLE',mid(0),87,185,68,paper);
  for(let i=0;i<4;i++)Stage.arrow(c,mid(i+1),83,i,'note',1.04);
  for(const [j,item] of Poses.cast.filter(s=>!s.side).entries()){
    const y=top+j*row,color=item.color;
    const imgs={};
    await Promise.all(item.sheets.map(async s=>{imgs[s]=await loadImage(join(root,Stage.files[s]));}));
    fill(20,y,width-40,row-11,paper);
    fill(20,y,width-40,row-11,color+'75');
    band([[300,y+row-42],[width-20,y+row-93],[width-20,y+row-11],[285,y+row-11]],color+'a5');
    c.fillStyle=ink+'24';c.beginPath();
    for(let k=0;k<6;k++)for(let x=320+k%2*7;x<width-24;x+=14){
      c.moveTo(x+3,y+row-17-k*12);
      c.arc(x,y+row-17-k*12,3-k*.47,0,Math.PI*2);
    }
    c.fill();
    band([[20,y],[left+28,y],[left-37,y+row-11],[20,y+row-11]],color);
    band([[20,y],[left+9,y],[left-56,y+row-11],[20,y+row-11]],ink);
    const lines=item.name.toUpperCase().split(' ');
    c.save();c.translate(151,y+row*.5);c.rotate(-.085);
    const weekY=lines.length>1?-82:-56;
    fill(-84,weekY-21,168,40,color);
    await label('WEEK 0'+(j+1),0,weekY+1,143,27,ink,true);
    for(const [i,line] of lines.entries())await label(line,0,(lines.length>1?-11:19)+i*64,246,80,paper);
    c.restore();
    const loop=Poses.rehearsal(item),z=.474;
    for(let i=0;i<5;i++){
      const {pose,lift}=loop.at(loop.seek(i));
      const [l,,r,,pivot,scale]=Stage.cels[pose[0]][pose[1]];
      const center=(pivot-(l+r)/2)*scale;
      c.save();c.translate(mid(i),y+row-37);c.scale(z,z);
      c.fillStyle=ink+'31';c.beginPath();
      c.ellipse(0,1,178-lift*.6,19,0,0,Math.PI*2);c.fill();
      Stage.drawCel(c,imgs,pose,center,-lift);c.restore();
    }
  }
  writeFileSync(file,board.toBuffer('image/png'),{flag:'wx'});
}
print(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1;});
