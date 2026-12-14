import {IndexedRenderer} from './renderer.mjs';
// HD is composed from newly authored remaster assets. No completed-frame filter.
export const SOURCE_WIDTH=640,SOURCE_HEIGHT=480,HD_SCALE=3;
export const HD_WIDTH=1920,HD_HEIGHT=1440;

export async function loadHDAssets(progress=()=>{},originalAssets=null){
  const manifest=globalThis.__HD_MANIFEST__??await fetch('hd/manifest.json').then(r=>{if(!r.ok)throw Error('Missing HD manifest');return r.json();});
  if(manifest.schema!==3||manifest.method!=='newly-authored-remaster'||manifest.scale!==3||manifest.sourceResources!==44||manifest.sourceFrames!==845)throw Error('Invalid HD asset coverage');
  const files=[...Object.values(manifest.resources).flatMap(r=>r.images),manifest.derived.scoreRecolor,...manifest.derived.maskPhases],images=new Map();let next=0,done=0;
  await Promise.all(Array.from({length:6},async()=>{while(next<files.length){const file=files[next++],image=new Image();image.src='hd/'+file.src;await image.decode();if(image.naturalWidth!==file.width||image.naturalHeight!==file.height)throw Error('HD dimensions changed: '+file.src);images.set(file.src,image);progress(++done,files.length);}}));
  const hit=manifest.hitData;if(!hit)throw Error('Missing remaster hit data');
  const packed=globalThis.__REMASTER_HIT__?Uint8Array.from(atob(globalThis.__REMASTER_HIT__),c=>c.charCodeAt(0)):new Uint8Array(await fetch('hd/'+hit.src).then(r=>{if(!r.ok)throw Error('Missing remaster silhouettes');return r.arrayBuffer();}));
  if(packed.length!==hit.bytes)throw Error('Remaster silhouette package size changed');
  const raw=new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());if(raw.length!==hit.rawBytes)throw Error('Invalid remaster silhouette size');const hitRaw={};
  for(const[name,row]of Object.entries(hit.offsets)){const g=manifest.resources[name];if(!g||!Number.isSafeInteger(row.offset)||!Number.isSafeInteger(row.length)||row.offset<0||row.length!==g.width*g.height*g.frames||row.offset+row.length>raw.length)throw Error('Invalid remaster silhouette '+name);hitRaw[name]=raw.subarray(row.offset,row.offset+row.length);}
  if(Object.keys(hitRaw).length!==44)throw Error('Incomplete remaster silhouettes');
  return{manifest,images,hitRaw,originalAssets};
}

export class HDPresenter{
  constructor(canvas,source,button,storage,assets,makeCanvas=()=>document.createElement('canvas')){
    this.canvas=canvas;this.button=button;this.storage=storage;this.assets=assets;this.mode='hd';this.backend=assets?'remaster-canvas2d':'original';this.hitRenderer=assets?.hitRaw&&assets.originalAssets?new IndexedRenderer({data:assets.originalAssets.data,raw:{...assets.originalAssets.raw,...assets.hitRaw}}):null;
    try{if(storage?.getItem('moorhuhn.remaster.graphics')==='original')this.mode='original';}catch{}
    canvas.width=HD_WIDTH;canvas.height=HD_HEIGHT;this.context=assets?canvas.getContext('2d',{alpha:false}):null;
    if(!this.context)this.backend='original';
    if(this.context){this.context.imageSmoothingEnabled=false;this.maskCanvas=makeCanvas();this.maskCanvas.width=this.maskCanvas.height=96;this.maskContext=this.maskCanvas.getContext('2d');}
    button.addEventListener('click',()=>this.setMode(this.mode==='hd'?'original':'hd'));this.sync();
  }
  setMode(mode){if(!['hd','original'].includes(mode))throw new RangeError('Unknown graphics mode');this.mode=mode;try{this.storage?.setItem('moorhuhn.remaster.graphics',mode);}catch{}this.sync();}
  sync(){this.canvas.hidden=true;const active=this.mode==='hd'&&this.backend!=='original';this.button.textContent=active?'Remaster · 1920 × 1440':this.mode==='hd'?'Original · Remaster unavailable':'Original · 640 × 480';this.button.setAttribute('aria-pressed',String(active));this.button.title=this.backend==='original'?'Remaster assets unavailable; original graphics remain playable':active?'Switch to original assets':'Switch to the new remaster artwork';this.canvas.dataset.backend=this.backend;}
  present(){this.canvas.hidden=this.mode!=='hd'||this.backend==='original';}
  clear(){if(this.hitRenderer)this.hitRenderer.pixels.fill(0);if(this.context){this.context.fillStyle='#000';this.context.fillRect(0,0,HD_WIDTH,HD_HEIGHT);}}
  image(name,frame=0){const row=this.assets?.manifest.resources[name]?.images[frame];if(!row)throw Error('Missing HD frame '+name+':'+frame);const image=this.assets.images.get(row.src);if(!image)throw Error('Undecoded HD frame '+row.src);return image;}
  blit(name,x,y,frame=0,transparent=18,width=null,height=null){this.hitRenderer?.blit(name,x,y,frame,transparent,width,height);if(!this.context)return;this.context.drawImage(this.image(name,frame),Math.trunc(x)*3,Math.trunc(y)*3);}
  screen(name){if(!this.context)return;this.clear();this.hitRenderer?.screen(name);this.context.drawImage(this.image(name),0,0);}
  background(name,sourceX){this.hitRenderer?.background(name,sourceX);if(!this.context)return;const g=this.assets.manifest.resources[name],h=Math.min(480,g.height);this.context.drawImage(this.image(name),Math.trunc(sourceX)*3,0,1920,h*3,0,0,1920,h*3);}
  layer(number,camera,recoil,shieldBank){
    this.hitRenderer?.layer(number,camera,recoil,shieldBank);if(!this.context)return;const factors=[0,Math.fround(1.3),Math.fround(1.6),1.9,Math.fround(2.2),2.5],ys=[0,Math.fround(.2),Math.fround(.4),Math.fround(.6),Math.fround(.8),1],dy=Math.trunc(recoil*ys[number]+(number===5?-8:0)),sourceX=Math.trunc(camera*factors[number]),name='layer'+number+'.raw',height=this.assets.manifest.resources[name].height;
    let start=sourceX;const end=sourceX+640;
    while(start<end){let limit=Math.min(end,(Math.floor(start/1920)+1)*1920),asset=name,sx=start%1920;
      // Substitute before compositing: transparent shield pixels must expose
      // deeper layers, not a copy of the original foreground underneath.
      if(number===5&&start<1536)limit=Math.min(limit,1536);
      else if(number===5&&start<1792){limit=Math.min(limit,1792);asset='shield.raw';sx=shieldBank*256+start-1536;}
      const width=limit-start;this.context.drawImage(this.image(asset),sx*3,0,width*3,height*3,(start-sourceX)*3,dy*3,width*3,height*3);start=limit;
    }
  }
  recolor(source,x0,y0,x1,y1){this.hitRenderer?.recolor(source,x0,y0,x1,y1);if(!this.context)return;const l=Math.max(0,Math.trunc(x0)),t=Math.max(0,Math.trunc(y0)),r=Math.min(640,Math.ceil(x1)),b=Math.min(480,Math.ceil(y1));if(r<=l||b<=t)return;const image=this.assets.images.get(this.assets.manifest.derived.scoreRecolor.src);this.context.drawImage(image,l*3,t*3,(r-l)*3,(b-t)*3,l*3,t*3,(r-l)*3,(b-t)*3);}
  select(model){if(!this.hitRenderer)throw Error('Remaster hit renderer unavailable');this.hitRenderer.select(model);}
  mask(source,phases,positions){if(!this.context)return;const c=this.maskContext;for(let i=0;i<32;i++){const phase=phases[i];if(phase<0)continue;const[x,y]=positions[i];c.clearRect(0,0,96,96);c.globalCompositeOperation='source-over';if(source)c.drawImage(this.image(source),x*3,y*3,96,96,0,0,96,96);else{c.fillStyle='#000';c.fillRect(0,0,96,96);}c.globalCompositeOperation='destination-in';c.drawImage(this.assets.images.get(this.assets.manifest.derived.maskPhases[phase].src),0,0);c.globalCompositeOperation='source-over';this.context.drawImage(this.maskCanvas,x*3,y*3);}}
}
