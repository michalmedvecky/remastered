import {OravaArt} from './orava.js';
import {volbyHeroPose} from './volby.js';

export const isChristmas=w=>!!w.christmasEnabled&&w.levelIndex===0;
export function christmasKind(a){
 const id=(a.def?.sprite??a.sprite)&8191;
 if([312,313,314,315,316,378,379,380,381].includes(id))return 'child';
 if(id>=349&&id<=353||id===394||id===395)return 'deer';
 if(id>=396&&id<=401||id===386)return 'snowman';
 return null;
}
export function resetChristmas(w,restart=false){
 w.christmasActive=isChristmas(w);w.christmasAttack=null;
 w.player.christmasFlying=false;w.player.christmasHeadIndex=null;w.christmasLastGroundY=null;
 if(!restart||!w.christmasGiven)w.christmasGiven=new Set();
 if(w.christmasActive)for(const d of w.definitions)if(w.christmasGiven.has(d.index))d.destroyed=true;
}
export function setChristmas(w,enabled){
 const was=isChristmas(w);w.christmasEnabled=!!enabled;w.christmasActive=isChristmas(w);
 if(was||w.christmasActive){w.player.attackActive=false;w.player.attackFrame=false;w.player.attackTimer=0;w.player.animationVariant=-1;w.playerWeapon=null;w.projectiles=w.projectiles.filter(s=>!s.christmasGift&&!s.contact);w.effects=w.effects.filter(e=>!e.christmasHappy);w.christmasAttack=null;}
 if(!w.christmasGiven)w.christmasGiven=new Set();
 if(!enabled){w.player.christmasFlying=false;w.player.christmasHeadIndex=null;for(const a of w.actors){if(a.christmasNative){Object.assign(a,a.christmasNative.actor);a.def.flags=a.christmasNative.flags;delete a.christmasNative;}delete a.christmasBegging;}}
}
export const christmasHeadY=a=>a.y-(a.christmasBegging?22:28);
export function updateChristmasChild(w,a){
 if(!isChristmas(w)||christmasKind(a)!=='child'||a.state===255)return false;
 if(!a.christmasNative)a.christmasNative={actor:Object.fromEntries(['sprite','vx','vy','state','anim','animStart'].map(k=>[k,a[k]])),flags:a.def.flags};
 const p=w.player,dx=p.x-a.x,carrying=p.christmasHeadIndex===a.def.index;
 a.christmasBegging=carrying||Math.abs(dx)<43&&Math.abs(p.y-a.y)<88;
 a.face=dx<0?-1:1;a.vx=a.christmasBegging?0:Math.sign(dx)*24;a.sprite=313;a.state=0;a.def.flags=5;
 let nextX=a.x+a.vx/16,ground=null;
 if(w.prop('tilePropertiesX',w.tile(nextX+a.face*7,a.y-15)))nextX=a.x;
 for(const dy of [-16,0,16])if(w.solidSupport(nextX,a.y+dy)){const y=w.surface(nextX,a.y+dy);if(Math.abs(y-a.y)<=17&&(ground===null||Math.abs(y-a.y)<Math.abs(ground-a.y)))ground=y;}
 if(ground!==null){a.x=nextX;a.y=ground;a.vy=0;a.christmasSafe={x:a.x,y:a.y};}
 else if(a.christmasSafe){a.vx=0;a.christmasBegging=true;}
 else{a.vy=Math.min(128,(a.vy||0)+16);const old=a.y;a.y+=a.vy/16;if(w.solidSupport(a.x,a.y)){const y=w.surface(a.x,a.y);if(old<=y+8){a.y=y;a.vy=0;a.christmasSafe={x:a.x,y:a.y};}}}
 return true;
}
export function supportChristmasHead(w,oldY){
 if(!isChristmas(w))return false;const p=w.player;p.christmasHeadIndex=null;if(p.vy<0)return false;
 const children=w.actors.filter(a=>a.active&&christmasKind(a)==='child').sort((a,b)=>christmasHeadY(a)-christmasHeadY(b));
 for(const a of children){const head=christmasHeadY(a);if(Math.abs(p.x-a.x)>15||oldY>head+3||p.y<head)continue;
  p.y=head;p.fallFrames=0;p.christmasFlying=false;p.christmasHeadIndex=a.def.index;p.platformGrip=false;
  if(w.input.up){p.vy=-224;p.grounded=false;p.landingBounce=true;p.jumpFrame=0;p.jumpLock=0;w.emit('sfx',{index:3});}else{p.vy=0;p.grounded=true;}
  return true;
 }
 return false;
}
export function catchChristmasFall(w){
 if(!isChristmas(w))return;const p=w.player;
 if(p.grounded){w.christmasLastGroundY=p.y;p.christmasFlying=false;return;}
 if(p.vy>0&&!p.christmasFlying){p.christmasFlying=true;p.y=Math.min(p.y,w.christmasLastGroundY??p.y,w.level.height*16-48);p.vy=0;p.fallFrames=0;p.christmasHeadIndex=null;}
}
export function stepChristmasFlight(w,input){
 const p=w.player;if(!isChristmas(w)||!p.christmasFlying)return false;
 const oldX=p.x,oldY=p.y;p.attackFrame=false;w.input=input;p.downTimer=0;p.platformGrip=false;
 if(input.left&&!input.right)p.face=-1;else if(input.right&&!input.left)p.face=1;
 if(input.left!==input.right)w.accelerate(80);else w.friction();
 if(p.attackActive)advanceChristmasAttack(w);else if(input.attack&&!p.attackCooldown){w.attack(input.down?7:input.up?6:3);advanceChristmasAttack(w);}else w.animatePlayer(2);
 p.vy=input.up&&!input.down?-48:input.down&&!input.up?48:0;
 p.x=Math.max(8,Math.min(4087,(w.level.scrollLimit+20)*16-1,p.x+(p.vx>>4)));
 p.y=Math.max(36,Math.min(w.level.height*16-48,p.y+p.vy/16));w.collidePlayer(oldX,oldY);supportChristmasHead(w,oldY);
 if(p.grounded){p.christmasFlying=false;w.christmasLastGroundY=p.y;}else p.fallFrames=0;
 p.jumpFrame=0;p.jumpLock=0;p.look=!!input.look;w.playerWeapon=null;
 for(const f of ['attackCooldown','powerTimer','landingShake'])if(p[f]>0)p[f]--;
 return true;
}
export function advanceChristmasAttack(w){
 const p=w.player,a=w.christmasAttack??={age:0};p.attackFrame=true;w.animatePlayer(p.attackAction);w.friction();a.age++;p.attackTimer=Math.max(0,7-a.age);p.attackActive=a.age<7;w.playerWeapon=null;
 if(a.age===3&&w.projectiles.filter(s=>s.christmasGift&&s.ttl>0).length<4){
  const vertical=p.attackAction===7?1:p.attackAction===6?-1:0;
  w.projectiles.push({christmasGift:true,ranged:true,sprite:182,x:p.x+(vertical?0:p.face*19),y:p.y+(vertical>0?8:vertical<0?-30:-18),face:p.face,vx:vertical?0:p.face*80,vy:vertical*80,ttl:52,damage:30});
 }
 if(!p.attackActive){w.christmasAttack=null;p.attackCooldown=4;if(!p.platformGrip)p.vy+=p.attackAction===6?0:p.attackAction===3?-32:-48;}
}
export function giveChristmasGift(w,a){
 if(!a.active||a.state===255)return false;
 const kind=christmasKind(a);
 w.effects.push({christmasHappy:kind||'sparkle',x:a.x,y:a.y,face:a.face,ttl:28,active:true});
 if(kind==='child'){w.christmasGiven.add(a.def.index);w.emit('christmasGift',{count:w.christmasGiven.size});}
 // Gift recipients depart peacefully: no launched death sprite, bones or impact sound.
 w.scoreAward(Math.max(0,Math.min(16,a.def.score_candidate||0)),a.x+20,a.y-28);
 a.active=false;a.def.active=false;a.def.destroyed=true;
 return true;
}
export function christmasHeroPose(w){if(w.deathTimer)return 'hurt';return volbyHeroPose(w);}
export function christmasItem(id){
 if(id===317)return 'bell';
 if(id>=318&&id<=329)return 'bauble';
 if(id===99)return 'key';if(id===311||id===278)return 'globe';
 if(id===70||id===71||id===72||id===73)return 'candy';
 if(id>=92&&id<=109)return ['gift-red','gift-green','gift-blue'][id%3];
 if(id>=110&&id<=219)return ['gingerbread','cookie','candy','bell','bauble','stocking','star'][id%7];
 return null;
}
export function christmasActor(w,a){
 const kind=christmasKind(a);if(!kind)return null;
 const walk=Math.floor((a.age??w.frame)/3)%2;
 return kind==='child'?(a.christmasBegging?'kneel-'+Math.floor(w.frame/12)%2:'child-'+(Math.abs(a.vx)>1?'walk-'+walk:'idle')):kind==='deer'?'deer-'+(a.state===10||a.state===11?'happy':Math.abs(a.vx)>1?'walk-'+walk:'idle'):'snowman-'+(a.state===10||a.state===11?'hop':walk?'wave':'idle');
}

export class ChristmasArt extends OravaArt {
 static async load(base=new URL('../assets/christmas/',import.meta.url)){
  const response=await fetch(new URL('manifest.json',base));if(!response.ok)throw Error('Christmas art unavailable');const manifest=await response.json(),images={};
  if(manifest.version!==1||manifest.cheat!=='VANOCE')throw Error('Invalid Christmas manifest');
  await Promise.all(['hero','cast','items','kneeling','background'].map(async name=>{const a=name==='background'?manifest.background:manifest.atlases[name];if(!a||a.file!==name+'.png')throw Error('Invalid Christmas file');const im=new Image();im.src=new URL(a.file,base);await im.decode();if(im.naturalWidth!==a.width||im.naturalHeight!==a.height)throw Error('Invalid Christmas dimensions');if(name!=='background'){if(!(a.pixelsPerUnit>0))throw Error('Invalid Christmas scale');for(const f of Object.values(a.frames)){const[x,y,w,h]=f.rect;if([x,y,w,h].some(v=>!Number.isFinite(v))||x<0||y<0||w<=0||h<=0||x+w>a.width||y+h>a.height)throw Error('Invalid Christmas frame');}}images[name]=im;}));
  const art=new ChristmasArt(manifest,images);const canvas=document.createElement('canvas');canvas.width=320;canvas.height=200;const c=canvas.getContext('2d');c.drawImage(images.background,0,0,320,176);art.backgroundPixels=c.getImageData(0,0,320,200).data;return art;
 }
 background(c,scale){c.drawImage(this.images.background,0,0,320*scale,176*scale);return true;}
 beg(c,id,x,y,flip,scale){c.save();c.beginPath();c.rect(0,0,320*scale,176*scale);c.clip();this.draw(c,'kneeling',id,x,y,flip,scale);c.scale(scale,scale);c.fillStyle='#fff9e4';c.strokeStyle='#39567a';c.lineWidth=.5;c.beginPath();c.roundRect(x-14,y-34,28,9,3);c.fill();c.stroke();c.fillStyle='#39567a';c.font='bold 6px sans-serif';c.textAlign='center';c.fillText('DÁREK?',x,y-27);c.restore();}
 shade(c,w,scale){if(!w.paletteOverride)return;const base=w.assets.game.palettes[0].rgb8_scaled,full=base.reduce((a,b)=>a+b,0),now=w.paletteOverride.reduce((a,b)=>a+b,0),dark=1-Math.min(1,now/(full||1));if(dark<=0)return;c.save();c.fillStyle='#000';c.globalAlpha=dark;c.fillRect(0,0,320*scale,176*scale);c.restore();}
 item(c,id,x,y,flip,scale,width=14){const r=this.manifest.atlases.items.frames[id].rect;this.draw(c,'items',id,x,y,flip,scale,{width,height:width*r[3]/r[2]});}
 winter(c,w,cells,scale,cx,cy){
  c.save();c.scale(scale,scale);c.beginPath();c.rect(0,0,320,176);c.clip();
  for(const[m,x,y]of cells){const floor=w.level.tilePropertiesY[m],above=w.map[((y+cy)/16-1)*256+(x+cx)/16];
   const pos=((y+cy)/16)*256+(x+cx)/16;if(floor<1||floor>5||w.level.tilePropertiesY[above]||w.blocks?.some(b=>b.active&&b.pos===pos))continue;
   const slope=w.level.tileSlopes[m]||0;if(slope&0x30)continue;
   c.fillStyle='#d5eaff';c.beginPath();c.moveTo(x-.2,y+.5);c.bezierCurveTo(x+3,y-1.8,x+6,y-.5,x+9,y-1);c.quadraticCurveTo(x+13,y-1.8,x+16.2,y+.1);c.lineTo(x+16.2,y+2);c.quadraticCurveTo(x+8,y+3,x-.2,y+2);c.closePath();c.fill();
   if(((x+cx)/16)%4===0){c.strokeStyle='#bddee9';c.lineWidth=.65;c.beginPath();c.moveTo(x,y+5);c.quadraticCurveTo(x+8,y+7,x+16,y+5);c.stroke();for(const n of [3,9,15]){c.fillStyle=['#ffd66c','#ed6c6d','#75d6b1'][n%3];c.beginPath();c.arc(x+n,y+6,1,0,Math.PI*2);c.fill();}}
  }
  // Deterministic snow: no simulation RNG use and no accumulating particle pool.
  c.fillStyle='#f0f8ff';c.globalAlpha=.72;
  for(let i=0;i<42;i++){const x=((i*79+Math.sin(i)*10-w.frame*.23-cx*.12)%326+326)%326-3,y=(i*41+w.frame*(.38+(i%3)*.07))%176;c.beginPath();c.arc(x,y,i%4===0?1:.5,0,Math.PI*2);c.fill();}
  if(w.player.christmasFlying){c.globalAlpha=.8;c.fillStyle='#ffe28e';for(let i=0;i<7;i++){const x=w.player.x-cx-w.player.face*(7+i*3),y=w.player.y-cy-5+Math.sin(w.frame*.3+i)*3;c.fillRect(x,y,i%2?1:1.6,i%2?1:1.6);}}
  c.restore();
 }
 happy(c,e,x,y,scale){c.save();c.globalAlpha=Math.min(1,e.ttl/9);const kind=e.christmasHappy;if(kind!=='sparkle')this.draw(c,'cast',kind+'-happy',x,y,e.face<0,scale);else this.item(c,'star',x,y,false,scale,16);for(let n=0;n<5;n++){const a=n*Math.PI*2/5+(28-e.ttl)*.12;c.fillStyle='#ffe184';c.fillRect((x+Math.cos(a)*12)*scale,(y-15+Math.sin(a)*9)*scale,scale,scale);}c.restore();}
}
