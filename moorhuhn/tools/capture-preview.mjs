// Deterministic preview rendered by the remake, without executing the original game.
import {readFile,writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {GameModel} from '../src/model.mjs';
import {upscaleRgba} from '../src/hd.mjs';
import {IndexedRenderer} from '../src/renderer.mjs';
const root=new URL('../',import.meta.url),data=JSON.parse(await readFile(new URL('assets/game-data.json',root))),raw={};
for(const name of Object.keys(data.resources))raw[name]=new Uint8Array(await readFile(new URL('assets/'+name,root)));
const model=new GameModel(data);model.reset(42);model.camera=1040;
for(let i=0;i<180;i++)model.step(16);
const renderer=new IndexedRenderer({data,raw});renderer.round(model);
const rgba=new Uint8ClampedArray(640*480*4);
for(let i=0;i<renderer.pixels.length;i++){const[r,g,b]=data.palette[renderer.pixels[i]];rgba.set([r,g,b,255],i*4);}
const width=1920,height=1440,hd=upscaleRgba(rgba,640,480),rows=Buffer.alloc(height*(width*4+1));
for(let y=0;y<height;y++)rows.set(hd.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,bytes){const body=Buffer.concat([Buffer.from(type),bytes]),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([length,body,crc]);}
const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
await writeFile(new URL('../portal/dist/assets/moorhuhn.png',root),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]));
