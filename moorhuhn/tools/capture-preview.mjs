// Deterministic preview rendered by the remake, without executing the original game.
import {readFile,writeFile} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {GameModel} from '../src/model.mjs';
import {IndexedRenderer} from '../src/renderer.mjs';
const root=new URL('../',import.meta.url),data=JSON.parse(await readFile(new URL('assets/game-data.json',root))),raw={};
for(const name of Object.keys(data.resources))raw[name]=new Uint8Array(await readFile(new URL('assets/'+name,root)));
const model=new GameModel(data);model.reset(42);model.camera=1040;
for(let i=0;i<180;i++)model.step(16);
const renderer=new IndexedRenderer({data,raw});renderer.round(model);
const rows=Buffer.alloc(480*(640*4+1));
for(let y=0;y<480;y++)for(let x=0;x<640;x++){const i=y*(640*4+1)+1+x*4,[r,g,b]=data.palette[renderer.pixels[y*640+x]];rows.set([r,g,b,255],i);}
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,bytes){const body=Buffer.concat([Buffer.from(type),bytes]),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(bytes.length);crc.writeUInt32BE(crc32(body));return Buffer.concat([length,body,crc]);}
const header=Buffer.alloc(13);header.writeUInt32BE(640);header.writeUInt32BE(480,4);header[8]=8;header[9]=6;
await writeFile(new URL('../portal/dist/assets/moorhuhn.png',root),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]));
