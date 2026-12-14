import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';
const root=new URL('../',import.meta.url),digest=b=>createHash('sha256').update(b).digest('hex');
export function imageSize(bytes){
 if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
 if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')throw Error('Unsupported HD image');
 for(let offset=12;offset+8<=bytes.length;){const kind=bytes.toString('ascii',offset,offset+4),length=bytes.readUInt32LE(offset+4),p=offset+8;if(kind==='VP8X')return[1+bytes.readUIntLE(p+4,3),1+bytes.readUIntLE(p+7,3)];if(kind==='VP8 ')return[bytes.readUInt16LE(p+6)&16383,bytes.readUInt16LE(p+8)&16383];if(kind==='VP8L'){const n=bytes.readUInt32LE(p+1);return[1+(n&16383),1+((n>>>14)&16383)];}offset+=8+length+(length&1);}
 throw Error('Missing WebP dimensions');
}
export async function verifyHD(){
 const data=JSON.parse(await readFile(new URL('assets/game-data.json',root))),manifest=JSON.parse(await readFile(new URL('hd/manifest.json',root))),keys=Object.keys(data.resources).filter(n=>n.endsWith('.raw')).sort(),seen=new Set();let frames=0;
 if(manifest.schema!==2||manifest.scale!==3||manifest.method!=='offline-real-esrgan-general-x4v3'||manifest.sourceResources!==44||manifest.sourceFrames!==845)throw Error('Invalid HD coverage');
 if(JSON.stringify(keys)!==JSON.stringify(Object.keys(manifest.resources).sort()))throw Error('Missing HD resource bank');
 async function check(row,w,h){if(!/^(?:frames\/[a-z0-9]+-\d{3}|score-recolor|mask-\d+)\.(png|webp)$/.test(row.src)||seen.has(row.src))throw Error('Unsafe/duplicate HD image '+row.src);seen.add(row.src);const bytes=await readFile(new URL('hd/'+row.src,root));if(bytes.length!==row.bytes||digest(bytes)!==row.sha256||imageSize(bytes).join(',')!==[w,h].join(',')||row.width!==w||row.height!==h)throw Error('HD frame mismatch '+row.src);}
 for(const name of keys){const source=data.resources[name],r=manifest.resources[name];if(r.width!==source.width||r.height!==source.height||r.frames!==source.frames||r.images.length!==source.frames||r.sourceSHA256!==source.sha256)throw Error('HD source mapping '+name);for(const row of r.images){await check(row,source.width*3,source.height*3);frames++;}}
 if(frames!==845||manifest.derived.maskPhases.length!==15)throw Error('Incomplete HD animation/transition frames');
 await check(manifest.derived.scoreRecolor,1920,1440);for(const row of manifest.derived.maskPhases)await check(row,96,96);
 const model=await readFile(new URL('hd-source/model/realesr-general-x4v3.pth',root));if(digest(model)!==manifest.modelSHA256||manifest.modelSHA256!=='8dc7edb9ac80ccdc30c3a5dca6616509367f05fbc184ad95b731f05bece96292')throw Error('Unverified AI weights');
 const layout=JSON.parse(await readFile(new URL('hd-source/atlas-layout.json',root))),runs=[...JSON.parse(await readFile(new URL('hd-source/inference-0.json',root))).atlases,...JSON.parse(await readFile(new URL('hd-source/inference-1.json',root))).atlases];
 if(runs.length!==layout.atlases.length||layout.padding<34)throw Error('Incomplete inference evidence');
 for(const a of layout.atlases){const r=runs.find(r=>r.atlas===a.name);if(!r||r.inputSHA256!==a.sha256||!/^[a-f0-9]{64}$/.test(r.outputSHA256))throw Error('Missing inference atlas '+a.name);}
 for(const name of keys)for(let f=0;f<data.resources[name].frames;f++){const parts=layout.atlases.flatMap(a=>a.parts).filter(p=>p.name===name&&p.frame===f);if(parts.reduce((n,p)=>n+p.w*p.h,0)!==data.resources[name].width*data.resources[name].height)throw Error('Unprocessed source frame '+name+':'+f);}
 return{resources:keys.length,frames,derived:16,files:seen.size};
}
