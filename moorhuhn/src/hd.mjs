// Complete-frame 3x reconstruction; presentation only. The indexed collision
// framebuffer, animation steps, resource bytes and game clock remain untouched.
export const SOURCE_WIDTH=640, SOURCE_HEIGHT=480, HD_SCALE=3;
export const HD_WIDTH=SOURCE_WIDTH*HD_SCALE, HD_HEIGHT=SOURCE_HEIGHT*HD_SCALE;

export function cubicWeights(t){
  return [-.5*t+t*t-.5*t*t*t,1-2.5*t*t+1.5*t*t*t,.5*t+2*t*t-1.5*t*t*t,-.5*t*t+.5*t*t*t];
}

// CPU reference and offline preview generation. Clamp the reconstruction to its
// four nearest source colours, so sharp text/silhouettes acquire no bright halo.
export function upscaleRgba(input,width,height,scale=HD_SCALE){
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||!Number.isSafeInteger(scale)||scale<1||scale>4||input.length!==width*height*4)throw new RangeError('Invalid upscale image');
  const ow=width*scale,oh=height*scale,output=new Uint8ClampedArray(ow*oh*4),temp=new Float32Array(ow*height*3);
  const clamp=(n,max)=>Math.max(0,Math.min(max,n));
  const xs=Array.from({length:ow},(_,x)=>{const s=(x+.5)/scale-.5,b=Math.floor(s);return{b,w:cubicWeights(s-b)};});
  for(let y=0;y<height;y++)for(let x=0;x<ow;x++){const{b,w}=xs[x],p=(y*ow+x)*3;for(let c=0;c<3;c++){let v=0;for(let i=0;i<4;i++)v+=input[(y*width+clamp(b+i-1,width-1))*4+c]*w[i];temp[p+c]=v;}}
  for(let y=0;y<oh;y++){const s=(y+.5)/scale-.5,b=Math.floor(s),w=cubicWeights(s-b);for(let x=0;x<ow;x++){const p=(y*ow+x)*4,bx=xs[x].b;for(let c=0;c<3;c++){let v=0,lo=255,hi=0;for(let i=0;i<4;i++)v+=temp[(clamp(b+i-1,height-1)*ow+x)*3+c]*w[i];for(let j=0;j<2;j++)for(let i=0;i<2;i++){const value=input[(clamp(b+j,height-1)*width+clamp(bx+i,width-1))*4+c];lo=Math.min(lo,value);hi=Math.max(hi,value);}output[p+c]=Math.max(lo,Math.min(hi,v));}output[p+3]=255;}}
  return output;
}

export const HD_VERTEX=`#version 300 es
in vec2 aPosition;
void main(){gl_Position=vec4(aPosition,0.0,1.0);}`;

export const HD_FRAGMENT=`#version 300 es
precision highp float;
uniform sampler2D uFrame;
out vec4 outColor;
vec4 weights(float t){
  float tt=t*t,ttt=tt*t;
  return vec4(-.5*t+tt-.5*ttt,1.0-2.5*tt+1.5*ttt,.5*t+2.0*tt-1.5*ttt,-.5*tt+.5*ttt);
}
vec3 pixel(ivec2 p){return texelFetch(uFrame,clamp(p,ivec2(0),ivec2(639,479)),0).rgb;}
void main(){
  // Typed-array row zero is the TOP of our source. WebGL frag Y starts BELOW.
  vec2 source=vec2(gl_FragCoord.x,1440.0-gl_FragCoord.y)/3.0-.5;
  ivec2 base=ivec2(floor(source));
  vec2 phase=fract(source);
  vec4 wx=weights(phase.x),wy=weights(phase.y);
  vec3 color=vec3(0.0);
  for(int y=0;y<4;y++)for(int x=0;x<4;x++)color+=pixel(base+ivec2(x-1,y-1))*wx[x]*wy[y];
  vec3 a=pixel(base),b=pixel(base+ivec2(1,0)),c=pixel(base+ivec2(0,1)),d=pixel(base+ivec2(1,1));
  outColor=vec4(clamp(color,min(min(a,b),min(c,d)),max(max(a,b),max(c,d))),1.0);
}`;

function shader(gl,type,source){
  const result=gl.createShader(type);if(!result)throw Error('Cannot allocate HD shader');
  gl.shaderSource(result,source);gl.compileShader(result);
  if(!gl.getShaderParameter(result,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(result);gl.deleteShader(result);throw Error(message||'Cannot compile HD shader');}
  return result;
}

export class HDPresenter{
  constructor(canvas,source,button,storage){
    this.canvas=canvas;this.source=source;this.button=button;this.storage=storage;this.mode='hd';this.backend='original';this.lost=false;
    try{if(storage?.getItem('moorhuhn.graphics')==='original')this.mode='original';}catch{}
    canvas.width=HD_WIDTH;canvas.height=HD_HEIGHT;
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.lost=true;this.sync();});
    canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;try{this.initializeGL();}catch{this.backend='original';}this.sync();});
    try{this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});if(this.gl)this.initializeGL();else{this.context=canvas.getContext('2d',{alpha:false});if(this.context)this.backend='canvas2d';}}
    catch(error){console.warn('HD GPU unavailable; keeping original renderer',error);}
    button.addEventListener('click',()=>this.setMode(this.mode==='hd'?'original':'hd'));
    this.sync();
  }
  initializeGL(){
    const gl=this.gl,vs=shader(gl,gl.VERTEX_SHADER,HD_VERTEX),fs=shader(gl,gl.FRAGMENT_SHADER,HD_FRAGMENT),program=gl.createProgram();
    if(!program)throw Error('Cannot allocate HD program');
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)||'Cannot link HD shader');
    this.program=program;gl.useProgram(program);
    const buffer=gl.createBuffer();if(!buffer)throw Error('Cannot allocate HD vertices');gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    this.texture=gl.createTexture();if(!this.texture)throw Error('Cannot allocate HD frame');gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
    for(const parameter of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,parameter,gl.NEAREST);
    for(const parameter of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,parameter,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,SOURCE_WIDTH,SOURCE_HEIGHT,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.uniform1i(gl.getUniformLocation(program,'uFrame'),0);gl.disable(gl.DITHER);gl.viewport(0,0,HD_WIDTH,HD_HEIGHT);
    if(gl.getError()!==gl.NO_ERROR)throw Error('HD texture initialization failed');
    this.backend='webgl2';
  }
  setMode(mode){
    if(mode!=='hd'&&mode!=='original')throw new RangeError('Unknown graphics mode');
    this.mode=mode;try{this.storage?.setItem('moorhuhn.graphics',mode);}catch{}this.sync();
  }
  sync(){
    // Reveal only AFTER a valid frame has been rendered (also on restore/toggle).
    this.canvas.hidden=true;
    const available=this.backend!=='original'&&!this.lost,active=this.mode==='hd'&&available;
    this.button.textContent=active?'HD · 1920 × 1440':this.mode==='hd'?'Original · HD unavailable':'Original · 640 × 480';
    this.button.setAttribute('aria-pressed',String(active));
    this.button.title=available?(active?'Switch to original pixel graphics':'Switch to HD graphics'):'HD is unavailable; original graphics remain playable';
    this.canvas.dataset.backend=this.lost?'recovering':this.backend;
  }
  present(rgba){
    if(this.mode!=='hd'||this.lost||this.backend==='original')return;
    if(this.backend==='webgl2'){
      const gl=this.gl;gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,SOURCE_WIDTH,SOURCE_HEIGHT,gl.RGBA,gl.UNSIGNED_BYTE,rgba);gl.drawArrays(gl.TRIANGLES,0,3);
    }else{
      this.context.imageSmoothingEnabled=true;this.context.imageSmoothingQuality='high';this.context.drawImage(this.source,0,0,HD_WIDTH,HD_HEIGHT);
    }
    this.canvas.hidden=false;
  }
}
