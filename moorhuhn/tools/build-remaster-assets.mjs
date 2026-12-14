// Newly authored Moorhuhn resource bank. Original resource pixels are never read.
import {readFile,writeFile,mkdir,rename,rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),sharp=require('sharp'),{createCanvas,loadImage}=require('@napi-rs/canvas');
const root=fileURLToPath(new URL('../',import.meta.url)),scale=3,hash=b=>createHash('sha256').update(b).digest('hex');
const original=JSON.parse(await readFile(root+'/assets/game-data.json'));
const generated=['sky','meadow','forest','wheat','oak','mill-body','mill-blade','pumpkin-scarecrow','top-hat','balloon','leaf','plane','cartridge','hen-fall','hen-portraits','wood-sign','plane-banner'];
const sourceNames=['approved/landscape.png',...Array.from({length:8},(_,i)=>'approved/hen-'+String(i).padStart(2,'0')+'.png'),...generated.map(n=>'generated/'+n+'.png')];
const sourceBytes=new Map(),sourceInfo={},sources={};
for(const name of sourceNames){const bytes=await readFile(root+'/remaster-source/'+name),meta=await sharp(bytes).metadata();sourceBytes.set(name,bytes);sourceInfo[name]=meta;sources[name]={sha256:hash(bytes),bytes:bytes.length,width:meta.width,height:meta.height};}

// Small transparent-image noise is an image-generation transport artifact.
// Clean only the newly generated alpha, never reuse classic silhouettes.
async function normalized(bytes,trim=false){
 const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let l=info.width,t=info.height,r=-1,b=-1;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){const i=(y*info.width+x)*4+3;data[i]=data[i]<=8?0:data[i]>=248?255:data[i];if(data[i]>24){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}}
 let image=sharp(data,{raw:{width:info.width,height:info.height,channels:4}});
 if(trim&&r>=l){l=Math.max(0,l-2);t=Math.max(0,t-2);r=Math.min(info.width-1,r+2);b=Math.min(info.height-1,b+2);image=image.extract({left:l,top:t,width:r-l+1,height:b-t+1});}
 return loadImage(await image.png().toBuffer());
}
const art={};for(const name of generated)if(!['hen-fall','hen-portraits'].includes(name))art[name]=await normalized(sourceBytes.get('generated/'+name+'.png'),!['sky','meadow'].includes(name));
art.landscape=await normalized(sourceBytes.get('approved/landscape.png'));
art.flight=await Promise.all(Array.from({length:8},(_,i)=>normalized(sourceBytes.get('approved/hen-'+String(i).padStart(2,'0')+'.png'))));
async function sheet(name){const bytes=sourceBytes.get('generated/'+name+'.png'),m=sourceInfo['generated/'+name+'.png'],result=[];for(let i=0;i<8;i++){const c=i%4,r=Math.floor(i/4),l=Math.round(c*m.width/4),t=Math.round(r*m.height/2),w=Math.round((c+1)*m.width/4)-l,h=Math.round((r+1)*m.height/2)-t;result.push(await normalized(await sharp(bytes).extract({left:l,top:t,width:w,height:h}).png().toBuffer(),false));}return result;}
art.fall=await sheet('hen-fall');art.portraits=await sheet('hen-portraits');
function fit(ctx,img,x,y,w,h,mirror=false){const k=Math.min(w/img.width,h/img.height),iw=img.width*k,ih=img.height*k;ctx.save();if(mirror){ctx.translate(x+w,y);ctx.scale(-1,1);ctx.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih);}else ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);ctx.restore();}
function cover(ctx,img,x,y,w,h){const k=Math.max(w/img.width,h/img.height),sw=w/k,sh=h/k;ctx.drawImage(img,(img.width-sw)/2,(img.height-sh)/2,sw,sh,x,y,w,h);}
function round(ctx,x,y,w,h,r=8){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
function label(ctx,text,x,y,size,color='#fff0c8',maxWidth){ctx.font=`bold ${size}px Georgia`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=Math.max(1,size*.08);ctx.strokeStyle='#241a0e';ctx.strokeText(text,x,y,maxWidth);ctx.fillStyle=color;ctx.fillText(text,x,y,maxWidth);}
function plate(ctx,x,y,w,h,title,small){ctx.save();round(ctx,x,y,w,h,8);ctx.fillStyle='#213626';ctx.fill();ctx.strokeStyle='#c3a366';ctx.lineWidth=1.5;ctx.stroke();label(ctx,title,x+w/2,y+h*.42,h*.30,'#f3d996',w-20);if(small)label(ctx,small,x+w/2,y+h*.77,h*.15,'#d7dbc5',w-20);ctx.restore();}
function hillPath(ctx,w,h,y,amplitude=12){ctx.beginPath();ctx.moveTo(0,h);ctx.lineTo(0,y);for(let x=0;x<=w;x+=16){const top=y+amplitude*Math.sin(x*.006)+amplitude*.35*Math.sin(x*.015+1);ctx.lineTo(x,top);}ctx.lineTo(w,h);ctx.closePath();}
function ground(ctx,w,h,y,tint){ctx.save();hillPath(ctx,w,h,y,13);ctx.clip();cover(ctx,art.meadow,0,y-18,w,h-y+18);if(tint){ctx.fillStyle=tint;ctx.fillRect(0,y-20,w,h-y+20);}ctx.restore();}
function tree(ctx,center,h=488,width=290,mirror=false){ctx.save();if(mirror){ctx.translate(center+width/2,-8);ctx.scale(-1,1);ctx.drawImage(art.oak,0,0,width,h+16);}else ctx.drawImage(art.oak,center-width/2,-8,width,h+16);ctx.restore();}
function board(ctx,x,y,w,h,text){ctx.save();fit(ctx,art['wood-sign'],x,y,w,h);label(ctx,text,x+w/2,y+h/2,h*.45,'#f0dfab',w*.92);ctx.restore();}
let foregroundCanvas;
function foreground(){if(!foregroundCanvas){foregroundCanvas=createCanvas(1920*scale,488*scale);const c=foregroundCanvas.getContext('2d');c.scale(scale,scale);tree(c,362,488,290);tree(c,1606,488,258,true);}return foregroundCanvas;}
function timber(ctx,x,y,w,h){ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,1);ctx.clip();ctx.translate(x,y+h);ctx.rotate(-Math.PI/2);ctx.drawImage(art['wood-sign'],art['wood-sign'].width*.2,art['wood-sign'].height*.2,art['wood-sign'].width*.55,art['wood-sign'].height*.55,0,0,h,w);ctx.restore();ctx.strokeStyle='#4a301c';ctx.lineWidth=.6;ctx.strokeRect(x,y,w,h);}
function shield(ctx,bank,x=0){ctx.save();ctx.translate(x,0);
 // The bank REPLACES this foreground interval. Retain the same tree crop in
 // every state, including the pixels crossing either edge of the patch.
 ctx.drawImage(foreground(),1536*scale,0,256*scale,488*scale,0,0,256,488);
 // Attach all three boards to the existing oak instead of a floating board
 // and an untextured pole extending over the front wheat.
 timber(ctx,58,87,98,8);timber(ctx,68,90,8,66);
 board(ctx,14,76,82,33,'JAGD');board(ctx,26,112,68,43,'REVIER');board(ctx,117,69,137,45,'MOORHUHN');
 if(bank!==1){const side=bank===0?0:1,cx=side?177:58,cy=side?91:128;for(const[dx,dy]of[[0,0],[12,7],[-10,9]]){ctx.fillStyle='#20120b';ctx.beginPath();ctx.ellipse(cx+dx,cy+dy,3,2.4,.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#c19858';ctx.lineWidth=.8;ctx.stroke();}}
 ctx.restore();}
function hole(ctx,w,h){ctx.save();ctx.translate(w/2,h/2);ctx.beginPath();for(let i=0;i<20;i++){const a=i*Math.PI/10,r=(i%2?.32:.44)*Math.min(w,h);ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();ctx.fillStyle='#25180e';ctx.fill();ctx.strokeStyle='#b7985e';ctx.lineWidth=1.5;ctx.stroke();ctx.beginPath();ctx.ellipse(0,0,w*.23,h*.25,0,0,Math.PI*2);ctx.fillStyle='#080b07';ctx.fill();ctx.restore();}
function rotateArt(ctx,img,w,h,angle,mirror=false,shrink=1){ctx.save();ctx.translate(w/2,h/2);ctx.rotate(angle);const s=Math.min(w,h)*shrink;fit(ctx,img,-s/2,-s/2,s,s,mirror);ctx.restore();}
const rawMask=Buffer.alloc(448*32);for(let p=0;p<14;p++)for(let y=0;y<32;y++)for(let x=0;x<32;x++){const dx=x-15.5,dy=y-15.5,a=Math.atan2(dy,dx),r=(p/13)*25*(1+.07*Math.cos(a*5));rawMask[y*448+p*32+x]=Math.hypot(dx,dy)<=r?50:0;}

const resourceRecipes={};
function recipe(name,description){resourceRecipes[name]=description;}
function drawResource(ctx,name,frame,g){const w=g.width,h=g.height;
 if(name==='layer0.raw'){recipe(name,'New sky/mountain panorama');cover(ctx,art.sky,0,0,w,h);return;}
 if(name==='layer1.raw'){recipe(name,'New meadow raster clipped by a newly authored distant hill silhouette');ground(ctx,w,h,218);return;}
 if(name==='layer2.raw'){recipe(name,'New forest clusters; open centre, original parallax slot');fit(ctx,art.forest,-80,132,790,220);fit(ctx,art.forest,1460,158,560,190,true);return;}
 if(name==='layer3.raw'){recipe(name,'New nearer meadow bank and hedge line');ground(ctx,w,h,325,'#33492333');fit(ctx,art.forest,60,272,470,132);fit(ctx,art.forest,1170,286,400,115,true);return;}
 if(name==='layer4.raw'){recipe(name,'New wheat frieze, foreground density band');const tile=art.wheat.width/art.wheat.height*153;for(let x=-tile*.2;x<w;x+=tile-8)ctx.drawImage(art.wheat,x,332,tile,153);ctx.fillStyle='#976d25';ctx.fillRect(0,474,w,6);return;}
 if(name==='layer5.raw'){recipe(name,'Continuous new oak foreground shared with all sign-state patches');ctx.drawImage(foreground(),0,0,1920,488);return;}
 if(name==='shield.raw'){recipe(name,'Three sign states with matching oak backdrop and wooden mounting braces');for(let bank=0;bank<3;bank++)shield(ctx,bank,bank*256);return;}
 if(name==='main.raw'||name==='score.raw'){recipe(name,'Approved new landscape plus native remaster presentation');cover(ctx,art.landscape,0,0,w,h);const gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'#101c1577');gradient.addColorStop(.4,'#101c1511');gradient.addColorStop(1,'#101c1588');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);if(name==='main.raw'){fit(ctx,art.flight[1],370,128,245,245);}else{round(ctx,110,110,420,240,12);ctx.fillStyle='#16281c99';ctx.fill();ctx.strokeStyle='#baa06c';ctx.lineWidth=1;ctx.stroke();}return;}
 if(name==='virtuell.raw'){recipe(name,'Native remaster title typography');plate(ctx,1,1,w-2,h-2,'MOORHUHN','REMASTER');return;}
 if(name==='mschiess.raw'){recipe(name,'New instruction plate');plate(ctx,1,1,w-2,h-2,'DIE JAGD BEGINNT','LEERTASTE · START');ctx.font='12px Georgia';ctx.textAlign='center';ctx.fillStyle='#e7e4c9';ctx.fillText('LINKS: SCHUSS  ·  RECHTS: LEER NACHLADEN',w/2,h-12,w-20);return;}
 if(name==='highscor.raw'){recipe(name,'New results heading');plate(ctx,1,1,w-2,h-2,'JAGDERGEBNIS','MOORHUHN');return;}
 if(name==='target.raw'){recipe(name,'New replay panel');plate(ctx,1,1,w-2,h-2,'NOCH EINE RUNDE?','LEERTASTE');return;}
 if(name==='bigfont.raw'||name==='font3.raw'){recipe(name,'New native serif glyphs, logical legacy slots');let ch;if(name==='bigfont.raw'){if(frame===109)return;ch=frame===123?':':frame===124?'-':frame>=125?String(frame-125):frame<95?String.fromCharCode(frame+32):String.fromCharCode(frame+65);}else ch=String.fromCharCode(frame+32);if(/[\u007f-\u009f]/.test(ch))ch='·';ctx.font=`italic bold ${h*.83}px Georgia`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#211a0d';ctx.lineWidth=Math.max(.6,h*.06);ctx.strokeText(ch,w/2,h*.52,w*.94);ctx.fillStyle='#fff4d8';ctx.fillText(ch,w/2,h*.52,w*.94);return;}
 if(name==='cursors.raw'){recipe(name,'New vector hunting reticle, three states');const cx=w/2,cy=h/2,r=frame===2?8:6;ctx.strokeStyle='#11170e';ctx.lineWidth=3.5;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);for(const[a,b,c,d]of[[cx,2,cx,9],[cx,23,cx,30],[2,cy,9,cy],[23,cy,30,cy]]){ctx.moveTo(a,b);ctx.lineTo(c,d);}ctx.stroke();ctx.strokeStyle=frame===1?'#e4ad55':'#f6edd0';ctx.lineWidth=1.1;ctx.stroke();ctx.fillStyle='#d5a547';ctx.beginPath();ctx.arc(cx,cy,1,0,Math.PI*2);ctx.fill();return;}
 if(name==='hole.raw'||name==='hole2.raw'){recipe(name,'New native irregular impact decal');hole(ctx,w,h);return;}
 if(name==='mask.raw'){recipe(name,'New technical 14-phase irregular radial reveal, never classic mask pixels');for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(rawMask[y*w+x]===50){ctx.fillStyle='#fff';ctx.fillRect(x,y,1,1);}return;}
 if(name==='chickie.raw'){recipe(name,'One distant flight pose plus eighteen newly authored falling slots for the four shootable bonus birds');fit(ctx,frame===0?art.flight[0]:art.fall[Math.min(7,Math.floor((frame-1)*8/18))],0,0,w,h);return;}
 if(/^chick[lr][23]?\.raw$/.test(name)){const right=name.startsWith('chickr'),pose=Math.floor(frame*8/g.frames)%8;recipe(name,`Approved eight new wingbeat poses mapped over ${g.frames} logical slots${right?', mirrored direction':''}`);fit(ctx,art.flight[pose],0,0,w,h,right);return;}
 if(/^chickd[23]?\.raw$/.test(name)){recipe(name,'Eight newly drawn falling poses mapped over 19 logical death slots');fit(ctx,art.fall[Math.min(7,Math.floor(frame*8/g.frames))],0,0,w,h);return;}
 if(name==='big1.raw'){recipe(name,'New frontal portrait poses with a progressive pop-up reveal');const pose=frame<10?0:Math.min(3,frame-10),reveal=(frame+1)/g.frames*h;fit(ctx,art.portraits[pose],0,h-reveal,w,h);return;}
 if(name==='bighit.raw'){recipe(name,'New dazed portrait poses and a gentle recoil wobble over 17 logical slots');ctx.save();ctx.translate(w/2,h/2);ctx.rotate(Math.sin(frame*.45)*.13);fit(ctx,art.portraits[Math.min(7,4+Math.floor(frame/5))],-w/2,-h/2,w,h);ctx.restore();return;}
 if(name==='guck.raw'){recipe(name,'New peek animation through an irregular impact opening');hole(ctx,w,h);ctx.save();ctx.beginPath();ctx.ellipse(w/2,h*.56,w*.43,h*.43,0,0,Math.PI*2);ctx.clip();fit(ctx,art.portraits[frame<8?0:Math.min(3,frame-8)],0,h-Math.min(1,frame/8)*h,w,h);ctx.restore();return;}
 if(name==='highfly.raw'){recipe(name,'Approved wingbeat poses with a new upwards results launch over 22 logical slots');const pose=frame%8,t=frame/(g.frames-1);fit(ctx,art.flight[pose],0,h*(1-t),w,w);return;}
 if(name==='windmill.raw'){recipe(name,'New timber mill body, its illustrated hub registered at logical (130,100)');const img=art['mill-body'],k=Math.min(185/img.width,(h-10)/img.height);ctx.drawImage(img,130-img.width*.300*k,100-img.height*.398*k,img.width*k,img.height*k);return;}
 if(name==='wing.raw'){recipe(name,'New sail anchored through the axle, 32x104 logical pixels, rotated into 37 slots without clipping its tip');ctx.save();ctx.translate(130,100);ctx.rotate(frame/36*Math.PI*2);ctx.drawImage(art['mill-blade'],-16,-98,32,104);ctx.restore();return;}
 if(name==='scare.raw'){recipe(name,'New pumpkin scarecrow');fit(ctx,art['pumpkin-scarecrow'],0,0,w,h);return;}
 if(name==='hat.raw'){recipe(name,'New black top-hat with a 20-slot tumble');ctx.save();ctx.translate(w/2,h*.26);ctx.rotate(frame/g.frames*Math.PI*2);fit(ctx,art['top-hat'],-w*.46,-h*.23,w*.92,h*.46);ctx.restore();return;}
 if(name==='balloon.raw'||name==='balloon2.raw'){recipe(name,name==='balloon.raw'?'New red/ochre hot-air balloon with restrained sway':'New balloon impact and descent, procedural squash over 20 slots');ctx.save();ctx.translate(w/2,h/2);ctx.rotate(Math.sin(frame*Math.PI/(name==='balloon.raw'?20:10))*.045);const impact=name==='balloon2.raw',squash=impact?1-Math.min(.28,frame*.014):1;ctx.scale(1,squash);fit(ctx,art.balloon,-w/2,-h/2,w,h);if(impact&&frame>2){ctx.strokeStyle='#a9481c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-w*.1,-h*.27);ctx.lineTo(w*.05,-h*.12);ctx.lineTo(-w*.04,h*.04);ctx.stroke();}ctx.restore();return;}
 if(name==='leaf.raw'){recipe(name,'New autumn leaf with procedural planar tumble');ctx.save();ctx.translate(w/2,h/2);ctx.rotate(frame/20*Math.PI*2);const c=Math.cos(frame/20*Math.PI*2);ctx.scale(c<0?-Math.max(.15,-c):Math.max(.15,c),1);fit(ctx,art.leaf,-w/2,-h/2,w,h);ctx.restore();return;}
 if(name==='leafhit.raw'){recipe(name,'New leaf fragments separating across 25 logical slots');const t=frame/(g.frames-1);for(let i=0;i<5;i++){ctx.save();ctx.translate(w/2+(i-2)*t*w*.14,h/2+Math.sin(i*2)*t*h*.3);ctx.rotate(i+frame*.12);ctx.globalAlpha=1-t*.7;fit(ctx,art.leaf,-w*.18,-h*.18,w*.36,h*.36);ctx.restore();}return;}
 if(name==='plane.raw'){recipe(name,'New olive propeller aircraft with a procedural propeller flutter');fit(ctx,art.plane,0,h*.25,w,h*.55);ctx.save();ctx.translate(w*.08,h*.50);ctx.strokeStyle=frame%2?'#aab0a6aa':'#e4d7ad99';ctx.lineWidth=1.4;ctx.beginPath();ctx.ellipse(0,0,1.8,frame%2?7:11,0,0,Math.PI*2);ctx.stroke();ctx.restore();return;}
 if(name==='sign.raw'){recipe(name,'New red tow banner and native warning lettering');fit(ctx,art['plane-banner'],0,h*.36,w,h*.32);ctx.save();ctx.translate(w*.56,h*.52);ctx.rotate(Math.sin(.2)*.012);label(ctx,'NICHT SCHIESSEN!',0,0,12,'#ffe5a0',w*.79);ctx.restore();return;}
 if(name==='huls.raw'){recipe(name,'New brass/red shotshell procedurally rotating across 20 logical slots');rotateArt(ctx,art.cartridge,w,h,frame/g.frames*Math.PI*2,false,.86);return;}
 throw Error('No new-art recipe for '+name);
}

// Lookup quantizes only newly rendered colours. Index equality/occlusion semantics
// remain the same; the old bitmap silhouettes are not consulted.
function paletteLookup(transparent){const lut=new Uint8Array(32768),palette=original.palette;for(let v=0;v<32768;v++){const r=((v>>10)&31)*8+4,g=((v>>5)&31)*8+4,b=(v&31)*8+4;let best=1e12,index=1;for(let p=0;p<256;p++){if(p===18||p===transparent)continue;const c=palette[p],d=(r-c[0])**2+(g-c[1])**2+(b-c[2])**2;if(d<best){best=d;index=p;}}lut[v]=index;}return lut;}
const normalPalette=paletteLookup(18),cursorPalette=paletteLookup(0);
const stage=root+'/.hd-build-'+process.pid,backup=root+'/.hd-previous-'+process.pid;await mkdir(stage+'/frames',{recursive:true});
const manifest={schema:3,method:'newly-authored-remaster',scale,width:1920,height:1440,sourceResources:44,sourceFrames:845,logicalFrameBindings:845,sources,authoring:{note:'845 compatibility bindings, not 845 separately hand-rendered poses. New key poses plus authored native typography, material layouts and procedural animation.',approvedFlightPoses:8,newFallingPoses:8,newPortraitPoses:8,generatedSources:generated.length,originalRasterPixelsUsed:false},resources:{},derived:{}};
const hitBuffers=[],offsets={};let offset=0,logicalCount=0;
async function save(src,bytes,w,h){await writeFile(stage+'/'+src,bytes);return{src,width:w,height:h,bytes:bytes.length,sha256:hash(bytes)};}
for(const[name,g]of Object.entries(original.resources)){
 if(!name.endsWith('.raw'))continue;
 const row={width:g.width,height:g.height,frames:g.frames,logicalSourceSHA256:g.sha256,transparentIndex:['main.raw','score.raw','layer0.raw'].includes(name)?-1:name==='cursors.raw'?0:18,images:[]},resourceHits=Buffer.alloc(g.width*g.height*g.frames);
 for(let frame=0;frame<g.frames;frame++){
  const canvas=createCanvas(g.width*3,g.height*3),ctx=canvas.getContext('2d');ctx.scale(3,3);drawResource(ctx,name,frame,g);
  const rgba=Buffer.from(ctx.getImageData(0,0,g.width*3,g.height*3).data),rawOptions={raw:{width:g.width*3,height:g.height*3,channels:4}},large=g.width*g.height*9>100000,extension=large?'webp':'png',src='frames/'+name.replace('.raw','')+'-'+String(frame).padStart(3,'0')+'.'+extension;
  const bytes=large?await sharp(rgba,rawOptions).webp({quality:96,alphaQuality:100,effort:5}).toBuffer():await sharp(rgba,rawOptions).png({compressionLevel:9}).toBuffer();
  row.images.push(await save(src,bytes,g.width*3,g.height*3));logicalCount++;
  if(name==='mask.raw')rawMask.copy(resourceHits,frame*g.width*g.height);else{const down=await sharp(rgba,rawOptions).resize(g.width,g.height,{kernel:'lanczos3'}).raw().toBuffer(),lookup=name==='cursors.raw'?cursorPalette:normalPalette,key=name==='cursors.raw'?0:18;for(let i=0;i<g.width*g.height;i++){const q=i*4;resourceHits[frame*g.width*g.height+i]=down[q+3]<96&&row.transparentIndex!==-1?key:lookup[((down[q]>>3)<<10)|((down[q+1]>>3)<<5)|(down[q+2]>>3)];}}
 }
 row.artRecipe=resourceRecipes[name];manifest.resources[name]=row;offsets[name]={offset,length:resourceHits.length};offset+=resourceHits.length;hitBuffers.push(resourceHits);console.log(name,g.frames,row.artRecipe);
}
if(logicalCount!==845||Object.keys(manifest.resources).length!==44)throw Error('Incomplete replacement bank');
const hits=Buffer.concat(hitBuffers),compressed=deflateSync(hits,{level:9});await writeFile(stage+'/hit-data.deflate',compressed);manifest.hitData={src:'hit-data.deflate',sha256:hash(compressed),bytes:compressed.length,rawBytes:hits.length,offsets};
const score=manifest.resources['score.raw'].images[0],tint=await sharp(stage+'/'+score.src).ensureAlpha().raw().toBuffer();for(let i=0;i<tint.length;i+=4){tint[i]=Math.round(tint[i]*.57);tint[i+1]=Math.round(tint[i+1]*.65);tint[i+2]=Math.round(tint[i+2]*.59);}manifest.derived.scoreRecolor=await save('score-recolor.png',await sharp(tint,{raw:{width:1920,height:1440,channels:4}}).png().toBuffer(),1920,1440);
manifest.derived.maskPhases=[];for(let p=0;p<15;p++){const bytes=Buffer.alloc(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;bytes[i]=bytes[i+1]=bytes[i+2]=255;bytes[i+3]=rawMask[y*448+p*32+x]===50?255:0;}const png=await sharp(bytes,{raw:{width:32,height:32,channels:4}}).resize(96,96,{kernel:'lanczos3'}).png().toBuffer();manifest.derived.maskPhases.push(await save('mask-'+p+'.png',png,96,96));}
await writeFile(stage+'/manifest.json',JSON.stringify(manifest,null,2)+'\n');
let movedOld=false;try{await rename(root+'/hd',backup);movedOld=true;await rename(stage,root+'/hd');await rm(backup,{recursive:true});}catch(error){if(movedOld)await rename(backup,root+'/hd').catch(()=>{});throw error;}
console.log(JSON.stringify({resources:44,logicalFrames:logicalCount,derivedImages:16,hitBytes:hits.length,compressedHitBytes:compressed.length,newSourceImages:sourceNames.length,manifest:root+'/hd/manifest.json'}));
