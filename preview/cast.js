'use strict';
const Cast = (() => {
  const art = ['00-cast', '01-zip', '02-dead-air', '03-vee'].map(name => {
    const image = new Image();
    image.src = 'art/concepts/' + name + '.png';
    return image;
  });
  
  // Sheet, source rectangle, stage height, and optional corners to exclude.
  // Independent bounds protect the overhanging feet, antennae and fingers.
  const air = [
    [2, 62, 3, 561, 613, 395, [[62,3,79,111]]],
    [2, 688, 65, 486, 548, 339, [[688,65,82,69]]],
    [2, 49, 631, 489, 616, 433, [[49,631,71,122]]],
    [2, 657, 637, 586, 610, 395, [[657,637,110,117]]],
    [0, 0, 0, 480, 1020, 435, [[410,632,70,388]]]
  ];
  const zip = [
    [1, 15, 43, 621, 536, 276, [[15,43,121,47],[15,90,80,26]]],
    [1, 670, 92, 540, 493, 242, [[670,92,106,55]]],
    [1, 96, 603, 477, 638, 334, [[96,603,20,117],[560,1125,13,116]]],
    [1, 562, 673, 671, 556, 270, [[562,673,224,70],[562,743,25,205]]],
    [0, 992, 478, 544, 545, 290, [[992,478,102,82]]]
  ];
  const vee = [
    [3, 79, 0, 498, 605, 342],
    [3, 665, 0, 551, 605, 342],
    [3, 55, 628, 532, 607, 342],
    [3, 662, 628, 524, 607, 342]
  ];
  function draw(ctx, frame, center, foot) {
    const [i,x,y,w,h,height,omit = []] = frame;
    const scale = height / h;
    ctx.save();
    ctx.translate(center - w*scale/2, foot - height);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0,0,w,h);
    for (const [a,b,c,d] of omit) ctx.rect(a-x,b-y,c,d);
    ctx.clip('evenodd');
    ctx.drawImage(art[i],x,y,w,h,0,0,w,h);
    ctx.restore();
  }
  return { art, air, zip, vee, draw };
})();
