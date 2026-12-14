import{readFile,writeFile,mkdir}from'node:fs/promises';import{createRequire}from'node:module';import{createHash}from'node:crypto';
const sharp=createRequire(import.meta.url)('sharp'),root=process.cwd(),data=JSON.parse(await readFile(root+'/assets/game-data.json'));
const size=1024,pad=40,maxCore=size-pad*2,raw={};const parts=[];
for(const[name,g]of Object.entries(data.resources)){if(!name.endsWith('.raw'))continue;raw[name]=await readFile(root+'/assets/'+name);for(let frame=0;frame<g.frames;frame++){
  const columns=Math.ceil(g.width/maxCore),rows=Math.ceil(g.height/maxCore),cw=Math.ceil(g.width/columns),ch=Math.ceil(g.height/rows);
  for(let y=0;y<g.height;y+=ch)for(let x=0;x<g.width;x+=cw)parts.push({name,frame,x,y,w:Math.min(cw,g.width-x),h:Math.min(ch,g.height-y)});
}}
parts.sort((a,b)=>(b.h+pad*2)*(b.w+pad*2)-(a.h+pad*2)*(a.w+pad*2)||a.name.localeCompare(b.name)||a.frame-b.frame||a.x-b.x);
const atlases=[];
for(const p of parts){const w=p.w+pad*2,h=p.h+pad*2;let pick=null;for(let i=0;i<atlases.length;i++)for(let j=0;j<atlases[i].free.length;j++){const f=atlases[i].free[j];if(w<=f.w&&h<=f.h){const score=Math.min(f.w-w,f.h-h)*1000000+f.w*f.h-w*h;if(!pick||score<pick.score)pick={i,j,score};}}
  if(!pick){atlases.push({free:[{x:0,y:0,w:size,h:size}],parts:[]});pick={i:atlases.length-1,j:0};}
  const a=atlases[pick.i],f=a.free[pick.j];p.atlas=pick.i;p.ax=f.x+pad;p.ay=f.y+pad;a.parts.push(p);const used={x:f.x,y:f.y,w,h},next=[];
  for(const q of a.free){if(used.x>=q.x+q.w||used.x+used.w<=q.x||used.y>=q.y+q.h||used.y+used.h<=q.y){next.push(q);continue;}if(used.x>q.x)next.push({x:q.x,y:q.y,w:used.x-q.x,h:q.h});if(used.x+used.w<q.x+q.w)next.push({x:used.x+used.w,y:q.y,w:q.x+q.w-used.x-used.w,h:q.h});if(used.y>q.y)next.push({x:q.x,y:q.y,w:q.w,h:used.y-q.y});if(used.y+used.h<q.y+q.h)next.push({x:q.x,y:used.y+used.h,w:q.w,h:q.y+q.h-used.y-used.h});}
  a.free=next.filter((q,i)=>!next.some((s,j)=>i!==j&&q.x>=s.x&&q.y>=s.y&&q.x+q.w<=s.x+s.w&&q.y+q.h<=s.y+s.h&&(q.x!==s.x||q.y!==s.y||q.w!==s.w||q.h!==s.h||i>j)));
}
function transparent(name){return['main.raw','score.raw','layer0.raw','mask.raw'].includes(name)?-1:name==='cursors.raw'?0:18;}
// Nearest opaque colour dilation prevents a magenta fringe after AI upscaling.
function rgbFrame(name,frame){const g=data.resources[name],pixels=g.width*g.height,bytes=raw[name].subarray(frame*pixels,(frame+1)*pixels),rgb=Buffer.alloc(pixels*3),known=new Uint8Array(pixels),queue=new Int32Array(pixels);let head=0,tail=0;const key=transparent(name);
  for(let i=0;i<pixels;i++){if(bytes[i]!==key){rgb.set(data.palette[bytes[i]].slice(0,3),i*3);known[i]=1;queue[tail++]=i;}}
  while(head<tail){const i=queue[head++],x=i%g.width,y=Math.floor(i/g.width);for(const n of[x>0?i-1:-1,x<g.width-1?i+1:-1,y>0?i-g.width:-1,y<g.height-1?i+g.width:-1])if(n>=0&&!known[n]){known[n]=1;rgb[n*3]=rgb[i*3];rgb[n*3+1]=rgb[i*3+1];rgb[n*3+2]=rgb[i*3+2];queue[tail++]=n;}}
  return rgb;
}
await mkdir(root+'/hd-source/input',{recursive:true});await mkdir(root+'/hd-source/generated',{recursive:true});let cachedKey,cached;
for(let i=0;i<atlases.length;i++){const rgb=Buffer.alloc(size*size*3);for(const p of atlases[i].parts){const key=p.name+':'+p.frame;if(key!==cachedKey){cached=rgbFrame(p.name,p.frame);cachedKey=key;}const g=data.resources[p.name];for(let y=-pad;y<p.h+pad;y++)for(let x=-pad;x<p.w+pad;x++){const sx=Math.max(0,Math.min(g.width-1,p.x+x)),sy=Math.max(0,Math.min(g.height-1,p.y+y)),from=(sy*g.width+sx)*3,to=((p.ay+y)*size+p.ax+x)*3;rgb[to]=cached[from];rgb[to+1]=cached[from+1];rgb[to+2]=cached[from+2];}}
  const png=await sharp(rgb,{raw:{width:size,height:size,channels:3}}).png().toBuffer(),name='atlas-'+String(i).padStart(2,'0')+'.png';await writeFile(root+'/hd-source/input/'+name,png);atlases[i]={name,width:size,height:size,sha256:createHash('sha256').update(png).digest('hex'),parts:atlases[i].parts};
}
const manifest={schema:1,sourceResources:44,sourceFrames:845,inputSize:size,padding:pad,aiScale:4,deliveryScale:3,atlases};await writeFile(root+'/hd-source/atlas-layout.json',JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify({atlases:atlases.length,parts:parts.length,frames:845}));
