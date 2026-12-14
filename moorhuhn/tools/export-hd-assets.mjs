import{readFile,writeFile,mkdir}from'node:fs/promises';import{createRequire}from'node:module';import{createHash}from'node:crypto';
const sharp=createRequire(import.meta.url)('sharp'),root=process.cwd(),data=JSON.parse(await readFile(root+'/assets/game-data.json')),layout=JSON.parse(await readFile(root+'/hd-source/atlas-layout.json')),scale=3;
const hash=b=>createHash('sha256').update(b).digest('hex'),manifest={schema:2,scale,width:1920,height:1440,method:'offline-real-esrgan-general-x4v3',modelSHA256:hash(await readFile(root+'/hd-source/model/realesr-general-x4v3.pth')),sourceResources:44,sourceFrames:845,resources:{},derived:{}};
const atlasCache=new Map();async function atlas(n){if(!atlasCache.has(n)){const file=root+'/hd-source/generated/'+layout.atlases[n].name;const {data:bytes,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});if(info.width!==4096||info.height!==4096)throw Error('Wrong generated atlas size');atlasCache.set(n,{bytes,info});if(atlasCache.size>3)atlasCache.delete(atlasCache.keys().next().value);}return atlasCache.get(n);}
const transparency=name=>['main.raw','score.raw','layer0.raw','mask.raw'].includes(name)?-1:name==='cursors.raw'?0:18;
await mkdir(root+'/hd/frames',{recursive:true});
async function save(name,bytes){const file=root+'/hd/'+name;await writeFile(file,bytes);const meta=await sharp(bytes).metadata();return{src:name,width:meta.width,height:meta.height,bytes:bytes.length,sha256:hash(bytes)};}
const allParts=layout.atlases.flatMap(a=>a.parts);
for(const[name,g]of Object.entries(data.resources)){if(!name.endsWith('.raw'))continue;const bytes=await readFile(root+'/assets/'+name),key=transparency(name),resource={sourceSHA256:hash(bytes),width:g.width,height:g.height,frames:g.frames,transparentIndex:key,images:[]};
 for(let frame=0;frame<g.frames;frame++){
  const rgb=Buffer.alloc(g.width*g.height*16*3),parts=allParts.filter(p=>p.name===name&&p.frame===frame);
  for(const p of parts){const a=await atlas(p.atlas),stride=4096*3,dw=g.width*4*3;for(let y=0;y<p.h*4;y++)a.bytes.copy(rgb,(p.y*4+y)*dw+p.x*4*3,(p.ay*4+y)*stride+p.ax*4*3,(p.ay*4+y)*stride+(p.ax+p.w)*4*3);}
  const color=await sharp(rgb,{raw:{width:g.width*4,height:g.height*4,channels:3}}).resize(g.width*3,g.height*3,{kernel:'lanczos3'}).raw().toBuffer();
  const alpha=Buffer.alloc(g.width*g.height);for(let i=0;i<alpha.length;i++)alpha[i]=bytes[frame*alpha.length+i]===key?0:255;
  const hdAlpha=await sharp(alpha,{raw:{width:g.width,height:g.height,channels:1}}).resize(g.width*3,g.height*3,{kernel:'lanczos3'}).greyscale().raw().toBuffer();
  const rgba=Buffer.alloc(g.width*g.height*9*4);for(let i=0;i<hdAlpha.length;i++){rgba[i*4]=color[i*3];rgba[i*4+1]=color[i*3+1];rgba[i*4+2]=color[i*3+2];rgba[i*4+3]=hdAlpha[i];}
  const png=await sharp(rgba,{raw:{width:g.width*3,height:g.height*3,channels:4}}).png({compressionLevel:9}).toBuffer();resource.images.push(await save('frames/'+name.replace('.raw','')+'-'+String(frame).padStart(3,'0')+'.png',png));
 }
 manifest.resources[name]=resource;console.log(name,g.frames);
}
// Derived results tint uses the recovered palette LUT while retaining AI detail.
const score=manifest.resources['score.raw'].images[0],source=await readFile(root+'/assets/score.raw'),lut=await readFile(root+'/assets/ClutTrns.dat'),rgba=await sharp(root+'/hd/'+score.src).raw().toBuffer();
for(let y=0;y<1440;y++)for(let x=0;x<1920;x++){const i=(y*1920+x)*4,index=source[Math.floor(y/3)*640+Math.floor(x/3)],from=data.palette[index],to=data.palette[lut[index]];for(let c=0;c<3;c++)rgba[i+c]=Math.max(0,Math.min(255,Math.round(rgba[i+c]+to[c]-from[c])));}
manifest.derived.scoreRecolor=await save('score-recolor.png',await sharp(rgba,{raw:{width:1920,height:1440,channels:4}}).png().toBuffer());
// All fifteen transition phases, including the recovered terminal row-overread.
const mask=await readFile(root+'/assets/mask.raw');manifest.derived.maskPhases=[];
for(let phase=0;phase<15;phase++){const alpha=Buffer.alloc(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;alpha[i]=alpha[i+1]=alpha[i+2]=255;alpha[i+3]=mask[y*448+phase*32+x]===50?255:0;}const png=await sharp(alpha,{raw:{width:32,height:32,channels:4}}).resize(96,96,{kernel:'lanczos3'}).png().toBuffer();manifest.derived.maskPhases.push(await save('mask-'+phase+'.png',png));}
await writeFile(root+'/hd/manifest.json',JSON.stringify(manifest,null,2)+'\n');console.log('Saved 845 AI-upscaled frame PNGs + 16 derived tint/mask images');
