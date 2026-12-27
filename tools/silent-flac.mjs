// Optional decoder check for Soundcheck. Only zeroes are sent to FFmpeg,
// by stdin. Refuse to serve anything that doesn't decode back to silence.
import {execFileSync} from 'node:child_process';
import Charts from '../ui/charts.js';
import { prepareCues } from './silent-tracks.mjs';

const binary=process.env.FFMPEG||'ffmpeg';
function run(input,args){
  return execFileSync(binary,['-v','error','-nostdin','-n',...args,'pipe:1'],
    {input,maxBuffer:33554432,windowsHide:true});
}
function flac(frames,channels){
  const zeros=Buffer.alloc(frames*2*channels);
  const encoded=run(zeros,['-f','s16le','-ar','48000','-ac',String(channels),'-i','pipe:0',
    '-c:a','flac','-compression_level','5','-f','flac']);
  const mask=(1n<<36n)-1n;
  const header=encoded.readBigUInt64BE(18);
  encoded.writeBigUInt64BE((header&~mask)|BigInt(frames),18);
  const decoded=run(encoded,['-i','pipe:0','-f','s16le']);
  if(!decoded.equals(zeros))throw Error('Not silent. Refusing to serve.');
  return encoded.toString('base64');
}

export function prepare(tracks){
  prepareCues(seconds=>flac(Math.round(48000*seconds),2));
  const cache=new Map();
  for(const song of Charts.list){
    if(!cache.has(song.samples)){
      const mono=flac(song.samples,1);
      cache.set(song.samples,JSON.stringify([flac(song.samples,2),mono,mono]));
    }
    const data=Buffer.from('Soundcheck.receive('+JSON.stringify(song.id)+','+cache.get(song.samples)+');\n');
    tracks.set(song.src.replace('.wav','.parts.js'),()=>data);
  }
}
