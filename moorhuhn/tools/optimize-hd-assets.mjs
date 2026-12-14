import{readFile,writeFile,mkdir,copyFile,unlink}from'node:fs/promises';import{createRequire}from'node:module';import{createHash}from'node:crypto';
const sharp=createRequire(import.meta.url)('sharp'),manifest=JSON.parse(await readFile('hd/manifest.json'));
await mkdir('hd-source/masters',{recursive:true});let sourceBytes=0,deliveryBytes=0;
for(const r of Object.values(manifest.resources))for(const image of r.images){const input=await readFile('hd/'+image.src);sourceBytes+=input.length;const master=image.src.replace('frames/','');await copyFile('hd/'+image.src,'hd-source/masters/'+master);image.master={src:'hd-source/masters/'+master,sha256:image.sha256,bytes:image.bytes};
 if(image.width*image.height>100000){const bytes=await sharp(input).webp({quality:96,alphaQuality:100,effort:5}).toBuffer();const name=image.src.replace('.png','.webp');await writeFile('hd/'+name,bytes);await unlink('hd/'+image.src);image.src=name;image.bytes=bytes.length;image.sha256=createHash('sha256').update(bytes).digest('hex');}deliveryBytes+=image.bytes;}
manifest.delivery='PNG for small sprites/fonts; WebP quality96/alpha100 for large frames; lossless PNG masters retained locally';
await writeFile('hd/manifest.json',JSON.stringify(manifest,null,2)+'\n');console.log({sourceBytes,deliveryBytes});
