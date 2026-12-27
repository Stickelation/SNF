'use strict';
// Small moving pieces in the skating hall. Coordinates are in the backdrop's space.
const Rink = (() => {
  const ink='#280c28';
  function machine(c,at=0){
    c.save();
    c.translate(118,662);
    c.lineJoin=c.lineCap='round';
    const ellipse=(x,y,rx,ry,fill,stroke=0,rotation=0)=>{
      c.beginPath();c.ellipse(x,y,rx,ry,rotation,0,2*Math.PI);
      paint(fill,stroke);
    };
    const paint=(fill,width)=>{
      if(fill){c.fillStyle=fill;c.fill();}
      if(width){c.strokeStyle=ink;c.lineWidth=width;c.stroke();}
    };
    const box=(x,y,w,h,r,fill,width=0)=>{
      c.beginPath();c.roundRect(x,y,w,h,r);paint(fill,width);
    };
    const rail=(x,width,stops)=>{
      const gradient=c.createLinearGradient(x,0,x+width,0);
      for(const [v,col] of stops)gradient.addColorStop(v,col);
      return gradient;
    };
    const enamel=rail(-66,132,[[0,'#6b1034'],[.2,'#a71d23'],[.23,'#d12818'],[.6,'#f44215'],[.9,'#ef3618'],[1,'#ae1425']]);
    const rim=rail(-67,134,[[0,'#a63824'],[.18,'#fc9417'],[.42,'#ffdf66'],[.57,'#ffb428'],[1,'#dd4920']]);
    ellipse(5,-3,88,11,'#54103e75');
    ellipse(-1,0,75,7,'#27091d85');
    // Red enamel pedestal with a cast iron foot and rolled brass trim.
    c.beginPath();c.moveTo(-45,-126);c.lineTo(-63,-17);c.lineTo(63,-17);c.lineTo(45,-126);c.closePath();
    paint(enamel,6);
    c.beginPath();c.moveTo(37,-103);c.lineTo(48,-36);c.strokeStyle='#ffb260';c.lineWidth=5;c.stroke();
    box(-71,-24,142,22,7,'#73102d',6);
    box(-68,-25,136,14,5,rim,4);
    // A glass bowl and a stack of separate, equally sized round candies.
    const bowl=c.createLinearGradient(0,-252,0,-111);
    bowl.addColorStop(0,'#ffe090');bowl.addColorStop(.48,'#b45031');bowl.addColorStop(1,'#48132a');
    ellipse(0,-187,75,75,bowl,7);
    c.save();c.beginPath();c.arc(0,-187,71,0,2*Math.PI);c.clip();
    const candy=[['#ed4021','#a01522'],['#ffba19','#d8650c'],['#159a92','#155969'],['#ff7d13','#c03819'],['#e53750','#9b193c']];
    const rows=[[-211,[[-26,1],[0,0],[26,2]]],[-188,[[-65,3],[-39,2],[-13,4],[13,1],[39,0],[65,4]]],
      [-165,[[-52,0],[-26,1],[0,3],[26,2],[52,1]]],[-142,[[-39,3],[-13,2],[13,0],[39,4]]],[-119,[[-26,4],[0,1],[26,3]]]];
    for(const [y,row] of rows)for(const [x,i] of row){
      const [light,dark]=candy[i];
      ellipse(x,y,13.1,13.1,dark,2.2);
      ellipse(x+1,y-2,11.5,10,light);
      ellipse(x+5,y-6,3.6,2.2,'#ffeb9fce',0,.65);
    }
    c.beginPath();c.arc(0,-187,62,3.32,4.14);c.strokeStyle='#ffe794b8';c.lineWidth=7;c.stroke();
    ellipse(41,-224,8,16,'#fff1b4db',0,-.74);
    ellipse(55,-201,3.6,5,'#fff1b4');
    ellipse(-62,-192,2.5,3.2,'#ffe794ab');
    c.restore();
    ellipse(0,-187,75,75,null,6);
    ellipse(0,-274,10,8,rim,4);
    ellipse(0,-254,43,17,enamel,5);
    box(-48,-257,96,12,5,rim,4);
    box(-52,-132,104,16,6,rim,5);
    // Coin slot, rotating handle, and hinged return door all have distinct shapes.
    box(-31,-111,62,60,8,rim,5);
    box(-22,-104,44,13,5,'#f59625',2.8);
    box(-15,-100,30,5,2,ink);
    ellipse(0,-72,16,16,'#8a342e',3.5);
    c.save();c.translate(0,-72);c.rotate(at);
    box(-22,-6,44,12,5,'#fff6a0',4);
    ellipse(0,0,4,4,'#d45121',2);c.restore();
    box(-24,-47,48,21,6,ink);
    box(-20,-46,40,11,4,rim,2);
    c.restore();
  }
  // The rails, ties, support caps and car axles use the same track.
  // Travel is measured along the curve to keep the cars coupled on slopes.
  const height=x=>315-46*Math.cos((x-1544)*Math.PI/102)-.073*(x-1544);
  const path=[{x:1410,y:height(1410),d:0}];
  for(let x=1411;x<=1792;x++){
    const y=height(x),prev=path.at(-1);
    path.push({x,y,d:prev.d+Math.hypot(1,y-prev.y)});
  }
  function point(d){
    const i=path.findIndex(v=>v.d>d);
    if(i<1)return;
    const a=path[i-1],b=path[i],t=(d-a.d)/(b.d-a.d);
    return {x:a.x+t,y:a.y+(b.y-a.y)*t};
  }
  function coaster(c,seconds){
    c.save();
    // Clip the ride behind the arch, both panes and the foreground palms.
    c.beginPath();
    c.moveTo(1475,270);c.lineTo(1575,232);c.quadraticCurveTo(1596,278,1601,321);c.lineTo(1495,348);c.quadraticCurveTo(1491,311,1475,270);c.closePath();
    c.moveTo(1496,357);c.lineTo(1602,329);c.lineTo(1606,378);
    c.quadraticCurveTo(1584,380,1580,390);c.quadraticCurveTo(1550,395,1541,420);
    c.lineTo(1531,427);c.quadraticCurveTo(1512,408,1499,412);c.closePath();
    c.moveTo(1613,241);c.lineTo(1670,212);c.lineTo(1699,222);c.quadraticCurveTo(1714,247,1725,284);
    c.quadraticCurveTo(1672,254,1649,289);c.quadraticCurveTo(1677,287,1710,322);
    c.bezierCurveTo(1682,315,1654,323,1645,352);c.lineTo(1679,349);
    c.quadraticCurveTo(1667,355,1666,361);c.lineTo(1636,365);c.quadraticCurveTo(1631,284,1613,241);c.closePath();
    c.clip();
    c.lineCap=c.lineJoin='round';
    const line=(x,y,a,b,color,width)=>{
      c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    };
    const post='#bc5340',edge='#8a3544';
    for(let x=1460;x<1755;x+=28){
      const y=height(x)+10,z=height(x+28)+10;
      line(x,y,x,438,post,5);
      line(x-1,y,x-1,438,'#ee8335',2);
      line(x,y+2,x+28,z+39,'#cc5532',2.6);
      line(x+28,z+2,x,y+39,'#cc5532',2.6);
      line(x,y+39,x+28,z+39,post,2.8);
      line(x,y+39,x+28,z+85,post,2);
      line(x+28,z+39,x,y+85,post,2);
    }
    let tie=0;
    for(const p of path)if(p.d>=tie){
      line(p.x,p.y,p.x,p.y+10,'#a23638',2.8);tie+=10;
    }
    for(const [dy,color,width] of [[10,edge,4],[0,edge,7],[0,'#ff7130',4],[-1,'#ffef90',1.7]]){
      c.beginPath();
      for(const p of path)c.lineTo(p.x,p.y+dy);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    const lead=((seconds*72+184)%510+510)%510;
    for(let i=1;i<=2;i++){
      const a=point(lead-i*23),b=point(lead-(i-1)*23);
      if(a&&b){
        const hub=p=>{
          const angle=Math.atan2(height(p.x+1)-height(p.x-1),2);
          return [p.x+8*Math.sin(angle),p.y-8*Math.cos(angle)];
        };
        line(...hub(a),...hub(b),'#502042',3);
      }
    }
    for(let i=2;i>=0;i--){
      const d=lead-i*23,a=point(d-6),b=point(d+6);
      if(!a||!b)continue;
      const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
      c.save();c.translate(x,y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
      c.fillStyle='#502042';c.fillRect(-10,-9,20,3);
      c.beginPath();c.roundRect(-10,-20,6,13,2);c.fill();
      c.beginPath();c.roundRect(-10,-16,21,10,[2,4,5,4]);
      c.fillStyle=['#ff3456','#00c3c5','#ff9828'][i];c.fill();
      c.strokeStyle='#5a203b';c.lineWidth=2.1;c.stroke();
      line(-7,-13,7,-13,'#ffec73',2);
      for(const p of [-6,6]){
        c.beginPath();c.arc(p,-5.5,3,0,2*Math.PI);c.fillStyle='#35143c';c.fill();
        c.beginPath();c.arc(p,-5.5,1.25,0,2*Math.PI);c.fillStyle='#fff5b3';c.fill();
      }
      c.restore();
    }
    c.restore();
  }
  function draw(c,seconds=0){
    coaster(c,seconds);
    const turn=Math.max(0,Math.min(1,((seconds%8+8)%8-4)/.8));
    machine(c,Math.PI*(.5-.5*Math.cos(turn*Math.PI)));
  }
  return {draw,coaster,machine};
})();
if(typeof module!=='undefined')module.exports=Rink;
