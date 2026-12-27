// Self-contained lettering for the LCDs, menus and song selectors.
'use strict';
const Lettering = (() => {
  const font = {
    A:'0e11111f111111', B:'1e11111e11111e', C:'0f10101010100f', D:'1e11111111111e',
    E:'1f10101e10101f', F:'1f10101e101010', G:'0f10101311110f', H:'1111111f111111',
    I:'1f04040404041f', J:'1f02020202120c', K:'11121418141211', L:'1010101010101f',
    M:'111b1515111111', N:'11191515151311', O:'0e11111111110e', P:'1e11111e101010',
    Q:'0e11111115120d', R:'1e11111e141211', S:'0f10100e01011e', T:'1f040404040404',
    U:'1111111111110e', V:'11111111110a04', W:'1111111515150a', X:'11110a040a1111',
    Y:'11110a04040404', Z:'1f01020408101f', '0':'0e11111111110e', '1':'040c040404040e',
    '2':'0e11010204081f', '3':'1e01010e01011e','4':'02060a121f0202','5':'1f101e0101110e',
    '6':'0e10101e11110e','7':'1f010204080808','8':'0e11110e11110e','9':'0e11110f01010e',
    a:'00000e010f110f',b:'10101e1111111e',c:'00000f1010100f',d:'01010f1111110f',
    e:'00000e111f100e',f:'0609081c080808',g:'00000e11110f010e',h:'10101e11111111',
    i:'04000c0404040e',j:'020006020202120c',k:'101011121c1211',l:'0c04040404040e',
    m:'00001a15151515',n:'00001e11111111',o:'00000e1111110e',p:'00001e11111e1010',
    q:'00000f11110f0101',r:'00001619101010',s:'00000f100e011e',t:'08081e08080906',
    u:'0000111111110f',v:'00001111110a04',w:'0000111115150a',x:'0000110a040a11',
    y:'00001111110f010e',z:'00001f0204081f','!':'04040404040004','?':'0e110102040004',
    '%':'19190204081313',':':'00040000040000','[':'0e08080808080e',']':'0e02020202020e',
    '.':'00000000000c0c','-':'0000001f000000','/':'01010204081010', '+':'0004041f040400',
    '#':'0a0a1f0a1f0a0a','♥':'000a151f1f0e04',"'":'04040000000000'
  };
  const glyph = {
    A:'M2 45L16 3 22 2 35 45 M8 30L30 28', B:'M3 46L2 2Q30 -2 30 12Q30 21 4 22Q35 17 34 31Q34 46 3 46',
    C:'M33 8Q22 -2 10 5Q0 12 3 30Q5 50 32 42', D:'M2 46V2Q33 -1 33 23T2 46',
    E:'M31 1L3 3 4 45 33 44 M4 24L26 22', F:'M5 46L3 3 32 1 M5 24L25 22',
    G:'M33 7Q0 -7 2 27Q3 49 33 43V24H21',H:'M3 2V46 M32 1V45 M4 24L32 22',
    I:'M1 3L26 1 M14 2V45 M1 46L27 45', J:'M1 2H32 M23 3L25 33Q25 54 2 40',
    K:'M3 2V45 M32 2L4 26 M15 19L34 45', L:'M3 2L5 46 31 44',
    M:'M0 46L2 2 20 34 35 2 40 45', N:'M2 45V3L34 45V1', O:'M16 2C-4 2 -4 46 17 46C39 46 39 2 16 2Z',
    P:'M4 46L3 3Q33 -3 33 13T5 26', Q:'M16 2C-4 2 -4 46 17 46C39 46 39 2 16 2Z M23 34L36 47',
    R:'M3 45L2 3Q33 -2 33 11Q33 23 5 25 M11 24L34 45', S:'M31 5Q6 -3 3 12Q1 21 19 23T33 36Q27 52 2 42',
    T:'M0 2H34 M17 4L18 46', U:'M2 2L4 31Q4 48 19 46T33 31V1',
    V:'M0 2L17 46 35 2', W:'M0 1L8 46 24 19 36 45 46 1', X:'M1 2L35 46M34 1L1 46',
    Y:'M0 1L17 24 34 1 M17 24L16 45', Z:'M1 1L33 2 1 45 34 45',
    '1':'M3 12L17 2 18 44 M3 45H34', '2':'M2 10Q14 -3 26 4T26 23L3 45H34',
    '3':'M3 4Q31 -2 30 11T12 22Q35 19 32 34T3 43', '0':'M16 2C-4 2 -4 46 17 46C39 46 39 2 16 2Z'
  };
  function svg(w,h,body,cls){
    return '<svg class="'+cls+'" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" aria-hidden="true">'+body+'</svg>';
  }
  function pixel(text) {
    let d='',x=0;
    for(const ch of String(text)){
      const hex=font[ch] || '';
      for(let row=0;row<hex.length/2;row++){
        const mask=parseInt(hex.slice(row*2,row*2+2),16);
        for(let i=0;i<5;i++) if(mask & (16>>i)) d+='M'+(x+i)+' '+row+'h1v1h-1Z';
      }
      x+=ch===' '?4:6;
    }
    return svg(x-1,8,'<path d="'+d+'"/>','pixel');
  }
  function paint(node,text) {
    node.innerHTML=pixel(text);
    node.setAttribute('aria-label',text);
  }
  function ink(text) {
    let x=13, paths='';
    [...text.toUpperCase()].forEach((ch,i)=>{
      const angle=[-4,2,-1,3,-3,2,1][i%7], y=[13,14,11,14,12][i%5];
      if(glyph[ch]) paths+='<path transform="translate('+x+' '+y+') rotate('+angle+' 16 23)" d="'+glyph[ch]+'"/>';
      x+=({W:60,I:42,M:55,' ':21}[ch]||49);
    });
    return svg(x,75,'<g class="edge">'+paths+'</g><g class="core">'+paths+'</g>','ink');
  }
  // Closed, individually outlined shapes keep the gaps and counters legible at game size.
  const block = {
    N:'M2 53L0 1L14 0L28 26L27 2L41 1L42 53L29 52L15 29L16 54Z',
    O:'M4 4Q8 0 21 1Q39 0 40 9L41 43Q41 54 23 54L8 53Q1 53 1 44L0 15Q0 7 4 4ZM16 16L17 38Q26 41 26 33L25 18Q25 13 16 16Z',
    R:'M1 54L0 1L24 0Q41 0 41 15Q42 26 32 31L43 51L26 54L16 35L17 54ZM15 14L15 24Q26 24 25 17Q24 12 15 14Z',
    M:'M1 53L0 1L15 0L23 21L31 2L45 1L47 53L33 54L33 32L23 47L14 32L15 54Z',
    A:'M0 53L12 2L32 0L44 53L28 54L27 44L16 44L15 54ZM18 32L26 31L21 15Z',
    L:'M2 53L0 2L17 1L18 39L37 37L38 54Z',
    E:'M1 54L0 3L37 0L38 15L16 16L16 22L32 21L32 33L16 34L16 40L39 38L40 53Z',
    S:'M37 21Q18 10 16 17Q15 19 29 23Q43 27 41 40Q40 59 2 52L1 36Q23 44 25 38Q26 36 13 32Q0 29 0 16Q1 -3 38 2Z',
    Y:'M13 54L14 31L0 4L17 0L23 18L30 0L45 3L30 31L30 53Z',
    H:'M1 54L0 2L16 1L16 21L26 20L25 1L42 0L43 53L26 54L26 35L16 35L17 53Z',
    D:'M2 54L0 2Q41 -7 41 26Q43 55 2 54ZM16 16L17 40Q27 38 26 26Q26 16 16 16Z',
    W:'M0 2L17 0L23 28L32 11L41 30L46 1L62 3L50 53L36 54L31 40L25 54L11 53Z',
    K:'M1 53L0 1L16 0L16 20L31 0L45 9L28 28L46 46L31 54L16 36L17 53Z',
    '1':'M2 12L14 0L31 1L31 40L41 40L41 54L0 53L1 40L14 40L14 18L6 21Z',
    '2':'M0 10Q8 -1 24 0Q41 0 41 16Q41 27 20 40L41 39L40 54L2 53L1 38Q30 18 23 15Q17 10 7 22Z',
    '3':'M2 5Q15 -2 29 1Q45 4 39 19L34 25Q45 30 41 43Q38 58 1 52L1 37Q24 45 25 36Q26 32 10 33L10 21Q26 21 24 16Q22 12 3 18Z',
    '4':'M11 1L27 0L16 24L24 24L25 13L39 12L39 24L44 24L43 38L39 38L39 53L23 54L23 38L0 39L0 26Z',
    '5':'M2 1L41 0L40 15L17 15L17 21Q43 15 42 37Q41 60 0 52L2 38Q26 44 26 35Q26 29 1 33Z',
    '6':'M40 2L39 16Q19 10 17 22Q43 15 42 37Q42 55 22 55Q-1 55 1 28Q2 -6 40 2ZM17 34Q15 43 22 43Q28 43 27 37Q26 32 17 34Z'
  };
  function label(str){
    let x=4,body='';
    [...str].forEach((ch,i)=>{
      if(ch===' '){x+=15;return;}
      const tilt=[-2,1,-1,2,-2,1][i%6];
      body+='<path transform="translate('+x+' '+[5,6,4,6][i%4]+') rotate('+tilt+' 21 27)" d="'+block[ch]+'"/>';
      x+=({M:47,W:62,K:46,A:44,Y:45,E:40,L:38}[ch]||43)+6;
    });
    return '<svg class="block" viewBox="0 0 '+(x-2)+' 65" preserveAspectRatio="none" aria-hidden="true" fill-rule="evenodd">'+body+'</svg>';
  }
  const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  function digits(score) {
    const shapes=['1,1 39,1 30,10 10,10','40,1 40,30 31,25 31,11','40,32 40,61 31,51 31,37','1,61 39,61 30,52 10,52','0,32 9,37 9,51 0,61','0,1 9,11 9,25 0,30','1,31 10,26 30,26 39,31 30,36 10,36'];
    let art='';
    [...String(score).padStart(7,'0').slice(-7)].forEach((n,i)=>{
      for(const id of segments[n]) art+='<polygon transform="translate('+(i*46+1)+' 0)" points="'+shapes[id.charCodeAt(0)-97]+'"/>';
    });
    return svg(318,63,art,'numbers');
  }
  return { pixel,paint,ink,digits,label };
})();
if(typeof module!=='undefined')module.exports=Lettering;
