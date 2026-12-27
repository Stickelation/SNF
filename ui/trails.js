'use strict';
// Cubic handles reflect across each join. Beads and sparks use the same
// parametrisation as the single ink stroke, so they always sit on its path.
const Trails=(()=>{
  const right=[[1376,217],[1411,142],[1569,119],[1548,74],[1527,29],[1388,82],[1309,143],
               [1230.8,203.4],[1266,226],[1322,192]];
  const left=[[239,125],[290,69],[450,53],[427,98],[403,145],[302,134],[338,106],
              [374,78],[436,145],[510,149]];
  function point(points,t){
    const j=Math.min(Math.floor(t),2),u=t-j,v=1-u;
    const [a,b,c,d]=points.slice(3*j,3*j+4);
    return [0,1].map(k=>v**3*a[k]+3*v*v*u*b[k]+3*v*u*u*c[k]+u**3*d[k]);
  }
  function draw(c,time=0){
    c.save();c.lineCap='round';c.lineJoin='round';
    for(const points of [right,left]){
      c.beginPath();c.moveTo(...points[0]);
      for(let i=1;i<points.length;i+=3)c.bezierCurveTo(...points[i],...points[i+1],...points[i+2]);
      c.strokeStyle='#ff9f2380';c.lineWidth=2.6;c.stroke();
      c.strokeStyle='#ffe273';c.lineWidth=1.55;c.stroke();
      for(const [k,t] of [0,.32,.61,.87,1.18,1.49,1.71,2.02,2.35,2.68,3].entries()){
        const [x,y]=point(points,t);
        const sparkle=k===0||k===5;
        const radius=(sparkle?4:k%3===1?4.6:2.4)+.54*Math.sin(time*2-k);
        if(sparkle){
          c.save();c.translate(x,y);
          const r=radius*(k?5.5:3.5);
          const glow=c.createRadialGradient(0,0,0,0,0,r);
          glow.addColorStop(0,'#fffde7');glow.addColorStop(.16,'#ffb636a0');glow.addColorStop(1,'#ff492600');
          c.fillStyle=glow;c.fillRect(-r,-r,2*r,2*r);
          c.fillStyle='#ffe26a';c.beginPath();c.moveTo(0,-r*1.35);
          for(let n=0;n<4;n++){
            c.quadraticCurveTo(r*.06,-r*.07,r*(n%2?1.35:1),0);
            c.rotate(Math.PI/2);
          }
          c.fill();c.restore();
        }
        c.beginPath();c.arc(x,y,radius,0,Math.PI*2);c.fillStyle='#ffbc29';c.fill();
        c.beginPath();c.arc(x,y,.61*radius,0,Math.PI*2);c.fillStyle='#ffffda';c.fill();
      }
    }
    c.restore();
  }
  return {draw,point,right,left};
})();
if(typeof module!=='undefined')module.exports=Trails;
