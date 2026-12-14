export async function resourceBytes(name){
  if(globalThis.__EMBEDDED_ASSETS__){const b=atob(globalThis.__EMBEDDED_ASSETS__[name]);return Uint8Array.from(b,c=>c.charCodeAt(0));}
  const response=await fetch('assets/'+name);if(!response.ok)throw new Error('Cannot load '+name);return new Uint8Array(await response.arrayBuffer());
}
export async function loadAssets(progress=()=>{}){
  const data=JSON.parse(new TextDecoder().decode(await resourceBytes('game-data.json'))),raw={};let count=0;
  await Promise.all(Object.keys(data.resources).map(async name=>{raw[name]=await resourceBytes(name);progress(++count,61);}));
  return {data,raw};
}
export class IndexedRenderer {
  constructor(assets){this.assets=assets;this.data=assets.data;this.raw=assets.raw;this.pixels=new Uint8Array(640*480);this.rgba=new Uint8ClampedArray(640*480*4);this.colors=new Uint32Array(256);this.rgba32=new Uint32Array(this.rgba.buffer);this.cache=new Map();
    this.data.palette.forEach(([r,g,b],i)=>this.colors[i]=(255<<24)|(b<<16)|(g<<8)|r);
  }
  spans(name,frame=0,transparent=18,width=null,height=null){const g=this.data.resources[name],w=width??g.width,h=height??g.height;const key=name+':'+frame+':'+transparent+':'+w+':'+h;if(this.cache.has(key))return this.cache.get(key);
    const bytes=this.raw[name],base=frame*w*h,rows=[];
    for(let y=0;y<h;y++){const row=[];let x=0;while(x<w){while(x<w&&bytes[base+y*w+x]===transparent)x++;const start=x;while(x<w&&bytes[base+y*w+x]!==transparent)x++;if(start<x)row.push(start,x);}rows.push(row);}
    const result={w,h,rows,base,bytes};this.cache.set(key,result);return result;
  }
  blit(name,x,y,frame=0,transparent=18,width=null,height=null){if(!this.raw[name])return;x=Math.trunc(x);y=Math.trunc(y);const s=this.spans(name,frame,transparent,width,height);if(x>=640||y>=480||x+s.w<=0||y+s.h<=0)return;
    this.hd?.blit(name,x,y,frame,transparent,width,height);
    const y0=Math.max(0,-y),y1=Math.min(s.h,480-y);
    for(let sy=y0;sy<y1;sy++){const row=s.rows[sy],src=s.base+sy*s.w,dst=(sy+y)*640+x;for(let j=0;j<row.length;j+=2){const lo=Math.max(row[j],-x),hi=Math.min(row[j+1],640-x);if(hi>lo)this.pixels.set(s.bytes.subarray(src+lo,src+hi),dst+lo);}}
  }
  actor(a){if(a?.active&&(a.state<=15||a.state>=20&&a.state<=36||[50,51,53,54,55,56,57].includes(a.state)))this.blit(a.asset,a.x,a.y,a.frame,18,a.width,a.height);}
  pixel(a,x,y){const sx=x-Math.trunc(a.x),sy=y-Math.trunc(a.y);if(sx<0||sy<0||sx>=a.width||sy>=a.height)return 18;return this.raw[a.asset]?.[a.frame*a.width*a.height+sy*a.width+sx]??18;}
  select(model){if(this.hd?.hitRenderer&&this.hd.mode==='hd')return this.hd.select(model);const x=model.aim.x+16,y=model.aim.y+16;model.selected=-1;if(model.aim.y>463||x<0||x>=640||y<0||y>=480)return;
    const screen=this.pixels[y*640+x];for(let i=0;i<32;i++){const a=model.actors[i];if(!a?.active||(a.state>=20&&!(a.state===56&&a.asset==='chickie.raw')))continue;const ax=Math.trunc(a.x),ay=Math.trunc(a.y);if(x>ax&&x<ax+a.width&&y>ay&&y<ay+a.height){const p=this.pixel(a,x,y);if(p!==18&&p===screen){model.selected=i;return;}}}
  }
  background(name,sourceX=0){this.hd?.background(name,sourceX);const bytes=this.raw[name],g=this.data.resources[name];const h=Math.min(480,g.height);sourceX=Math.trunc(sourceX);for(let y=0;y<h;y++)this.pixels.set(bytes.subarray(y*g.width+sourceX,y*g.width+sourceX+640),y*640);}
  layer(number,camera,recoil,shieldBank){this.hd?.layer(number,camera,recoil,shieldBank);const factor=[0,Math.fround(1.3),Math.fround(1.6),1.9,Math.fround(2.2),2.5][number],dy=Math.trunc(recoil*[0,Math.fround(.2),Math.fround(.4),Math.fround(.6),Math.fround(.8),1][number]+(number===5?-8:0)),sourceX=Math.trunc(camera*factor),name='layer'+number+'.raw';const s=this.spans(name),start=Math.max(0,-dy),end=Math.min(s.h,480-dy);
    // Two physical copies of the 1920px strip bank. Shield substitution applies ONLY to the first.
    for(let sy=start;sy<end;sy++){const dest=(sy+dy)*640,src=sy*1920;for(let x=0;x<640;x++){const absolute=sourceX+x;let p;if(number===5&&absolute>=1536&&absolute<1792)p=this.raw['shield.raw'][sy*768+shieldBank*256+absolute-1536];else p=s.bytes[src+(absolute%1920)];if(p!==18&&p!==undefined)this.pixels[dest+x]=p;}}
  }
  glyph(frame,x,y){this.blit('bigfont.raw',x,y,frame,18,24,40);}
  hud(model){const score=String(model.score).padStart(4,' ').slice(0,4);for(let i=0;i<4;i++)this.glyph(score.charCodeAt(i)+77,544+24*i,8);
    if(model.remaining>9999||(model.elapsed&511)<256){const ms=Math.max(0,model.remaining),minutes=Math.trunc(ms/60000),seconds=Math.trunc((ms-minutes*60000)/1000),m=String(minutes).padStart(2,'0'),s=String(seconds).padStart(2,'0');for(let i=0;i<2;i++)this.glyph(m.charCodeAt(i)+77,i*24,8);this.glyph(123,48,8);for(let i=0;i<2;i++)this.glyph(s.charCodeAt(i)+77,72+i*24,8);}
  }
  popup(p){const digits={'-25':[124,127,130],'-5':[124,130],'5':[130],'10':[126,125],'25':[127,130],'50':[130,125]}[p.score];if(digits)digits.forEach((f,i)=>this.glyph(f,p.x+24*i,p.y));}
  round(model){this.hd?.clear();this.pixels.fill(0);this.background('layer0.raw',model.camera);
    const actors=d=>{for(const a of model.actors)if(a?.active&&a.depth===d)this.actor(a);};
    const popups=d=>{for(const p of model.popups)if(p.depth===d)this.popup(p);};
    actors(5);popups(5);for(let l=1;l<=5;l++){this.layer(l,model.camera,model.recoil,model.shieldBank);const depth=5-l;if(depth>0){actors(depth);popups(depth);}}
    for(const hole of model.holes)this.blit('hole2.raw',hole.wx-model.camera*2.5,hole.wy+model.recoil,0);
    actors(0);popups(0);this.select(model);
    for(let i=0;i<8;i++){const shell=model.shells.find(s=>s.slot===i);if(!shell)this.blit('huls.raw',370+30*i,400,8);else if(!shell.hidden)this.blit('huls.raw',shell.x,shell.y,shell.frame);}
    this.hud(model);this.cursor(model.aim);
  }
  cursor(aim,frame=0){if(aim.visible===false)return;this.blit('cursors.raw',aim.x,aim.y,frame,0,32,32);}
  screen(name){this.hd?.screen(name);this.pixels.set(this.raw[name]);}
  recolor(source,x0,y0,x1,y1){this.hd?.recolor(source,x0,y0,x1,y1);const bytes=this.raw[source],lut=this.raw['ClutTrns.dat']??this.raw['cluttrns.dat'];if(!lut)return;for(let y=Math.max(0,Math.trunc(y0));y<Math.min(480,y1);y++)for(let x=Math.max(0,Math.trunc(x0));x<Math.min(640,x1);x++)this.pixels[y*640+x]=lut[bytes[y*640+x]];}
  present(context){for(let i=0;i<this.pixels.length;i++)this.rgba32[i]=this.colors[this.pixels[i]];context.putImageData(new ImageData(this.rgba,640,480),0,0);}
}
export class SoundBank {
  constructor(assets){this.assets=assets;this.buffers=[];this.channels=new Map();this.muted=false;}
  async unlock(){if(this.context){await this.context.resume();return;}const Audio=globalThis.AudioContext??globalThis.webkitAudioContext;if(!Audio)return;this.context=new Audio();this.master=this.context.createGain();this.master.connect(this.context.destination);this.master.gain.value=this.muted?0:1;await this.context.resume();await Promise.all(this.assets.data.audioSlots.map(async(name,i)=>{const bytes=this.assets.raw[name];this.buffers[i]=await this.context.decodeAudioData(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));}));}
  mute(value){this.muted=value;if(this.master)this.master.gain.value=value?0:1;}
  play(id,volume=0,loop=false){if(!this.context||!this.buffers[id])return;this.stop(id);const source=this.context.createBufferSource(),gain=this.context.createGain();source.buffer=this.buffers[id];source.loop=loop;gain.gain.value=10**(Math.max(-10000,Math.min(0,volume))/2000);source.connect(gain);gain.connect(this.master);source.start();this.channels.set(id,source);source.onended=()=>{if(this.channels.get(id)===source)this.channels.delete(id);};}
  stop(id){const s=this.channels.get(id);if(s){try{s.stop();}catch{}this.channels.delete(id);}}
  allStop(){for(const id of [...this.channels.keys()])this.stop(id);}
  events(events){for(const e of events)if(e.stop)this.stop(e.id);else this.play(e.id,e.volume,e.loop);}
}
