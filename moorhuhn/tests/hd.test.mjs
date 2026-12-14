import test from 'node:test';
import assert from 'node:assert/strict';
import {HD_WIDTH,HD_HEIGHT,cubicWeights,upscaleRgba,HDPresenter} from '../src/hd.mjs';

test('HD preserves the original 4:3 aspect at exactly three times each axis',()=>{
  assert.equal(HD_WIDTH,1920);assert.equal(HD_HEIGHT,1440);assert.equal(HD_WIDTH/HD_HEIGHT,4/3);
});
test('reconstruction weights preserve constant colour and interpolate source centres',()=>{
  assert.deepEqual(cubicWeights(0),[0,1,0,0]);
  assert.deepEqual(cubicWeights(.5),[-.0625,.5625,.5625,-.0625]);
  for(let n=0;n<=100;n++)assert(Math.abs(cubicWeights(n/100).reduce((a,b)=>a+b,0)-1)<1e-12);
  const image=new Uint8ClampedArray(3*2*4);for(let i=0;i<image.length;i+=4)image.set([31,127,241,255],i);
  const before=image.slice(),hd=upscaleRgba(image,3,2);
  for(let i=0;i<hd.length;i+=4)assert.deepEqual([...hd.subarray(i,i+4)],[31,127,241,255]);
  assert.deepEqual(image,before);
});
test('each 3x block centre retains its original pixel, with correct top/bottom orientation',()=>{
  const source=Uint8ClampedArray.from([255,0,0,255,0,255,0,255,0,0,255,255,23,59,101,255]),output=upscaleRgba(source,2,2);
  for(let y=0;y<2;y++)for(let x=0;x<2;x++)assert.deepEqual(output.slice(((y*3+1)*6+x*3+1)*4,((y*3+1)*6+x*3+1)*4+4),source.slice((y*2+x)*4,(y*2+x)*4+4));
});
test('single-pixel images clamp all edges and interpolation never rings beyond nearest colours',()=>{
  assert.deepEqual([...upscaleRgba(Uint8ClampedArray.from([7,13,211,255]),1,1)],Array.from({length:9},()=>[7,13,211,255]).flat());
  const image=Uint8ClampedArray.from([40,40,40,255,180,180,180,255]),hd=upscaleRgba(image,2,1);
  for(let i=0;i<hd.length;i+=4){assert(hd[i]>=40&&hd[i]<=180);assert.equal(hd[i+3],255);}
  assert(hd.some((v,i)=>i%4===0&&v>40&&v<180),'real reconstructed subpixels, not nearest-neighbour repetition');
});
test('invalid input cannot allocate a wrong-sized or unbounded HD framebuffer',()=>{
  for(const args of[[new Uint8Array(4),0,1],[new Uint8Array(4),1,1,0],[new Uint8Array(4),1,1,5],[new Uint8Array(3),1,1]])assert.throws(()=>upscaleRgba(...args),RangeError);
});

function fixture({unavailable=false,storageThrows=false}={}){
  const handlers={},attrs={},calls=[];
  const context={drawImage(...args){calls.push(args);}};
  const canvas={hidden:true,dataset:{},addEventListener(name,fn){handlers[name]=fn;},getContext(type){return type==='2d'&&!unavailable?context:null;}};
  const button={addEventListener(name,fn){handlers['button:'+name]=fn;},setAttribute(name,value){attrs[name]=value;}};
  const values=new Map(),storage={getItem(key){if(storageThrows)throw Error('Storage blocked');return values.get(key);},setItem(key,value){if(storageThrows)throw Error('Storage blocked');values.set(key,value);}};
  return{canvas,button,storage,handlers,attrs,calls,context,source:{width:640,height:480},values};
}
test('Canvas compatibility mode covers the whole frame and never receives gameplay state',()=>{
  const f=fixture(),p=new HDPresenter(f.canvas,f.source,f.button,f.storage);
  assert.equal(p.backend,'canvas2d');assert.equal(p.mode,'hd');assert.equal(f.canvas.hidden,true);
  p.present(new Uint8ClampedArray(640*480*4));assert.equal(f.canvas.hidden,false);
  assert.deepEqual(f.calls,[[f.source,0,0,1920,1440]]);assert.equal(f.context.imageSmoothingEnabled,true);assert.equal(f.context.imageSmoothingQuality,'high');
  f.handlers['button:click']();assert.equal(f.canvas.hidden,true);assert.equal(f.attrs['aria-pressed'],'false');assert.equal(f.values.get('moorhuhn.graphics'),'original');
  p.present();assert.equal(f.calls.length,1);
  f.handlers['button:click']();assert.equal(f.canvas.hidden,true);p.present();assert.equal(f.canvas.hidden,false);assert.equal(f.calls.length,2);
});
test('saved Original preference and blocked storage both remain playable',()=>{
  const saved=fixture();saved.values.set('moorhuhn.graphics','original');const p=new HDPresenter(saved.canvas,saved.source,saved.button,saved.storage);assert.equal(p.mode,'original');assert.equal(saved.canvas.hidden,true);
  const blocked=fixture({storageThrows:true});const q=new HDPresenter(blocked.canvas,blocked.source,blocked.button,blocked.storage);assert.equal(q.mode,'hd');q.setMode('original');assert.equal(q.mode,'original');assert.throws(()=>q.setMode('invented'),RangeError);
});
test('GPU absence and context loss keep original canvas available instead of a black game',()=>{
  const f=fixture({unavailable:true}),p=new HDPresenter(f.canvas,f.source,f.button,f.storage);
  assert.equal(p.backend,'original');p.present();assert.equal(f.canvas.hidden,true);assert.match(f.button.textContent,/unavailable/);
  const c=fixture(),q=new HDPresenter(c.canvas,c.source,c.button,c.storage);q.present();let prevented=false;c.handlers.webglcontextlost({preventDefault(){prevented=true;}});assert(prevented);assert.equal(c.canvas.hidden,true);q.present();assert.equal(c.calls.length,1);assert.equal(q.mode,'hd');
});
