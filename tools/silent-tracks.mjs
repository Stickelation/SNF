import Charts from '../ui/charts.js';
// The preview never opens a real recording. Test this module without binding a port.
function silence(seconds) {
  const rate = 8000, size = Math.round(rate*seconds)*2;
  const wave = Buffer.alloc(44+size);
  wave.write('RIFF',0);
  wave.writeUInt32LE(36+size,4);
  wave.write('WAVEfmt ',8);
  wave.writeUInt32LE(16,16);
  wave.writeUInt16LE(1,20);
  wave.writeUInt16LE(1,22);
  wave.writeUInt32LE(rate,24);
  wave.writeUInt32LE(rate*2,28);
  wave.writeUInt16LE(2,32);
  wave.writeUInt16LE(16,34);
  wave.write('data',36);
  wave.writeUInt32LE(size,40);
  return wave;
}

const short = silence(32);
// The original effects are bundled as FLAC in script packs for file playback.
// These packs carry only zero samples, with matching lengths for scheduling.
export const cueLengths = new Map([
  ['music/effects/Hits.js', {Select:.4, Snap:.65, Clear:1.9}],
  ['music/effects/Off-Air.js', {'Off-Air':24}]
]);
export const silentCues = new Map();
export function prepareCues(encode){
  for(const [name,lengths] of cueLengths){
    const takes=Object.fromEntries(Object.entries(lengths).map(([k,t])=>[k,encode(t)]));
    silentCues.set(name,Buffer.from('Cues.receive('+JSON.stringify(takes)+');\n'));
  }
}
prepareCues(t=>silence(t).toString('base64'));
export const tracks = new Map([
  ['music/effects/Needle.wav', silence(.156)],
  ['music/menu/On-the-Dial.wav', short], ['music/menu/On-the-Dial.mp3', short],
  ['music/demos/01-Hot-Mic.mp3', short], ['music/demos/02-Channel-Zero.mp3', silence(40)]
]);
// Keep up with the game's manifest automatically. The only audio data
// this process creates is zero PCM, including the three-fader desk.
export const silentParts = new Map();
for(const song of Charts.list) {
  const zero=silence(song.duration);
  tracks.set(song.src,zero);
  tracks.set(song.src.replace('.wav','.mp3'),zero);
  tracks.set(song.countIn,silence(240/song.bpm));
  silentParts.set(song.src.replace('.wav','.parts.js'),{id:song.id,wave:zero});
}
// A request can select data only. Encode the large WAV scripts lazily so
// the preview does not keep three base64 copies of every song in memory.
export function readParts(name){
  const part=silentParts.get(name);
  if(!part||Buffer.isBuffer(part))return part;
  const wav=part.wave.toString('base64');
  return Buffer.from('Soundcheck.receive('+JSON.stringify(part.id)+','+JSON.stringify([wav,wav,wav])+');\n');
}
for (const wave of tracks.values()) {
  if (wave.subarray(44).some(byte=>byte!==0)) throw new Error('Refusing to serve audible samples');
}
