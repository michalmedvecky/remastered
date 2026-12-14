// Translated from the saved 0x403500 / 0x4043d0 / 0x406c20 evidence.
// Every simulated step represents ONE legacy loop, not a catch-up time slice.
export const F = Math.fround;
export const T = Math.trunc;
const ANGLE = F(57.29579162597656);
const CAMERA = {0:2.5,1:2.5,2:F(2.2),3:F(1.9),4:F(1.6),5:F(1.3)};
const DEPTH = {2:{radius:150,y:350,scale:0.04766845806443598,speed:F(.1),rate:F(.0000075),score:5},3:{radius:100,y:275,scale:0.04116821237403201,speed:F(.05),rate:F(.000005),score:10},4:{radius:60,y:240,scale:0.03466796926659299,speed:F(.025),rate:F(.0000025),score:25}};
export class LegacyRandom {
  constructor(words,seed=0) { this.memory=new DataView(new ArrayBuffer(1040));this.seed(words,seed); }
  seed(words,seed) {for(let i=0;i<260;i++)this.memory.setUint32(i*4,words[(seed+i)&255]>>>0,true);this.cursor=seed&255;}
  next() {const old=this.cursor;this.cursor=(old+4)&255;const r=this.memory.getUint32((old-44)&255,true);this.memory.setUint32(this.cursor,this.memory.getUint32(this.cursor,true)^r,true);return r;}
}
export function animate(a,dt,mode='loop') {
  if(!(a.interval>0))return;
  const age=a.age+dt;a.age=F(age);
  if(age<a.interval)return;
  a.age=F(age-a.interval);
  if(mode==='pingpong') {if(a.aux){a.frame++;if(a.frame>=a.frames-1)a.aux=0;}else{a.frame--;if(a.frame===0)a.aux=1;}return;}
  a.frame++;
  if(a.frame>=a.frames){if(mode==='finish')a.active=false;else a.frame=mode==='clamp'?a.frames-1:0;}
}
export class GameModel {
  constructor(data) {this.data=data;this.templates=data.templates;this.rng=new LegacyRandom(data.rngSeedWords);this.events=[];this.reset(0);}
  template(name,overrides={}) {const t=this.templates[name];if(!t)throw new Error('Missing sprite template '+name);return {...t,name,active:true,wx:0,wy:0,x:0,y:0,q:0,u:0,frame:0,age:0,aux:0,...overrides};}
  emit(id,volume=0,loop=false,stop=false) {this.events.push({id,volume,loop,stop});}
  stop(id){this.emit(id,0,false,true);}
  reset(seed=Math.floor(Date.now()/1000)) {
    this.seed=seed|0;this.rng.seed(this.data.rngSeedWords,this.seed);this.actors=Array(32).fill(null);this.popups=[];this.holes=[];this.shells=[];this.camera=640;this.aim={x:320,y:240};this.floatAim={...this.aim};this.elapsed=0;this.remaining=90000;this.spawnAge=0;this.score=0;this.used=0;this.selected=-1;this.recoil=0;this.actorLimit=20;this.planeActive=false;this.shield=0;this.shieldBank=this.shieldBank??1;this.over=false;this.events=[];this.joyReady=false;
    const fixed=(i,name,state,x,y,depth,frame=0)=>this.actors[i]=this.template(name,{state,wx:x,wy:y,depth,frame});
    fixed(18,'scare',15,600,190,3);fixed(19,'hat',11,600,155,3);fixed(20,'windmill',50,2450,85,3);
    for(let i=0;i<4;i++)fixed(21+i,'wing',10,2450,85,3,i*9);
    for(let i=0;i<4;i++)fixed(i,'chickie',56,855+(this.rng.next()&7),148+(this.rng.next()&3),5-(this.rng.next()&1));
    for(let i=0;i<4;i++){this.actors[i].q=F(i*.025);this.actors[i].score=25;}
    this.spawn();this.spawn();
  }
  freeSlot(start=4){for(let i=start;i<this.actorLimit;i++)if(!this.actors[i]?.active)return i;return -1;}
  spawn(selector=-1) {
    const i=this.freeSlot();if(i<0)return null;
    if(selector===-1)selector=this.data.spawnTable[this.rng.next()&31];
    let a;const rnd=()=>this.rng.next();
    if(selector<=2){const d=this.data.depthTable[rnd()&3],p=DEPTH[d],suffix=d===2?'':String(d-1);
      if(selector<2)a=this.template((selector===0?'chickl':'chickr')+suffix,{state:selector,depth:d,wx:F((rnd()&65535)*p.scale),wy:p.y,q:selector===0?0:F(.1),score:p.score});
      else {const right=rnd()&1;a=this.template((right?'chickr':'chickl')+suffix,{state:right?2:3,depth:d,wx:(right?-150:670)-T(this.camera*-CAMERA[d]),wy:(d===2?256:128)-(rnd()&(d===2?255:127)),score:p.score});}
    }else if(selector===3)a=this.template('big1',{state:4,depth:1,wx:F((rnd()&65535)*DEPTH[2].scale),wy:225,score:25});
    else if(selector===4){const right=rnd()&1;a=this.template('balloon',{state:right?6:7,depth:4,wx:(right?-150:670)-T(this.camera*-F(1.6)),wy:64-(rnd()&63),score:-25,aux:1});}
    else if(selector===5){const v=rnd()&1;a=this.template('leaf',{state:8+v,depth:v,wx:F((rnd()&65535)*DEPTH[2].scale-256),wy:-(rnd()&127)-60,score:0});}
    else if(selector===6){const x=(rnd()&255)-T(this.camera*-F(2.8)),v=rnd()&1;a=this.template('leaf',{state:8+v,depth:v,wx:x,wy:-(rnd()&127)-60,frame:rnd()&15,score:0});}
    else if(selector===7){if(this.planeActive)return null;this.planeActive=true;a=this.template('plane',{state:12,depth:4,wx:670-T(this.camera*-F(1.6)),wy:64-(rnd()&63),score:-25});this.actors[i]=a;const j=this.freeSlot(i);if(j<0){a.active=false;this.planeActive=false;return null;}this.actors[j]=this.template('sign',{state:13,depth:4,wx:748-T(this.camera*-F(1.6)),wy:a.wy-14,score:-25});a.q=j;this.emit(8,-1500,true);}
    if(a)this.actors[i]=a;return a??null;
  }
  popup(a) {
    if(this.popups.length>=16)return false;
    let x=a.wx,y=a.wy;const s=a.state,d=a.depth;
    if(s===0||s===1){const p=DEPTH[d];x+=p.radius*Math.sin(a.q*ANGLE);y+=p.radius*Math.cos(a.q*ANGLE);}
    if(s<=3){x+=d===2?48:d===3?6:-9;y+=d===2?20:d===4?-10:0;}
    else x+=s===4?76:s<=7?16:s===10||s===11?106:s===12?25:64;
    this.popups.push({wx:F(x),wy:F(y),x:0,y:0,depth:d,score:a.score,age:0});return true;
  }
  hitProps(){const x=this.aim.x+16,y=this.aim.y+16,cam=T(this.camera*2.5);const regions=[[1552,79,1628,107,1],[1564,115,1628,152,1],[1656,72,1786,111,2],[300,1,425,479,3],[2220,1,2345,479,3],[3475,1,3576,479,3]];
    for(const [x1,y1,x2,y2,type]of regions)if(x>x1-cam&&x<x2-cam&&y>y1&&y<y2){if(type===3){this.emit(2);this.holes.push({wx:cam+this.aim.x,wy:this.aim.y,age:0});if(this.holes.length>16)this.holes.shift();this.actorLimit+=12;for(let i=0;i<8;i++)this.spawn(6);this.actorLimit-=12;}else{this.emit(7);if(this.popups.length<16){this.popups.push({wx:1600,wy:150,x:0,y:0,depth:0,score:-25,age:0});this.score=Math.max(0,this.score-25);}if(type===1&&this.shield>0){this.shield=0;this.shieldBank=0;}else if(type===2&&this.shield<2){this.shield=2;this.shieldBank=2;}}}
  }
  shoot() {
    this.emit(0,-1000);this.recoil=8;
    const a=this.actors[this.selected];
    if(!a?.active||this.selected<0)this.hitProps();
    else {this.score=Math.max(0,this.score+a.score);const s=a.state,d=a.depth;let next=s;
      if(s<=3){this.emit(5,d===2?-500:d===3?-1000:-2000);this.popup(a);next=20+(d-2)*4+[0,1,3,2][s];const death=this.templates['chickd'+(d===2?'':String(d-1))];Object.assign(a,{name:'chickd'+(d===2?'':String(d-1)),asset:death.asset,width:death.width,height:death.height,frames:death.frames,interval:death.interval,frame:0});}
      else if(s===56){this.emit(5,-2000);if(this.popups.length<16)this.popups.push({wx:F(a.x+T(this.camera*F(1.3))),wy:a.y,x:0,y:0,depth:5,score:a.score,age:0});a.wx=F(a.x+T(this.camera*F(1.3)));a.wy=a.y;a.frame=1;a.age=0;a.interval=50;next=57;}
      else if(s===8||s===9){next=s===8?35:36;this.replaceImage(a,'leafhit');}
      else if(s===4){this.emit(5);this.popup(a);next=32;this.replaceImage(a,'bighit');}
      else if(s===5){this.popup(a);a.q=F(.077);a.wx=F(a.wx+100);next=33;}
      else if(s===10){this.emit(5,-1000);this.popup(a);next=51;}
      else if(s===11){this.emit(5,-500);this.popup(a);[this.actors[18],this.actors[19]]=[this.actors[19],this.actors[18]];this.actors[18].state=53;next=53;}
      else if(s===15)this.emit(5,-1000);
      else if(s===6||s===7){this.emit(11,0,true);this.popup(a);this.replaceImage(a,'balloon2');a.wx=F(a.wx-10);next=34;}
      else if(s===12){this.stop(8);this.emit(9,-1500,true);this.popup(a);const sign=this.actors[T(a.q)];if(sign?.state===13)sign.state=14;next=54;}
      else if(s===13||s===14){this.popup(a);next=55;}
      a.state=next;this.selected=-1;
    }
    this.shells.push({slot:this.used,phase:F(1.4),frame:8});this.used++;
  }
  replaceImage(a,name){const t=this.templates[name];Object.assign(a,{name,asset:t.asset,width:t.width,height:t.height,frames:t.frames,interval:t.interval,frame:0});}
  step(dt,input=0,keys={}) {
    if(this.over)return;
    dt=F(Math.max(0,dt));this.events=[];this.recoil=0;
    if(this.aim.x<32&&this.camera>0)this.camera-=4;
    if(this.aim.x>575&&this.camera<1279)this.camera+=4;
    if(keys.left&&this.camera>0)this.camera-=4;
    if(keys.right&&this.camera<1279)this.camera+=4;
    this.elapsed+=dt;this.spawnAge=F(this.spawnAge+dt);if(this.spawnAge>750){this.spawnAge=0;this.spawn();}
    if(this.used<8){if(input===1)this.shoot();}
    else if(input===2){this.emit(1);this.used=0;this.shells=[];}
    else if(input===1)this.emit(4);
    for(const a of this.actors)if(a?.active)this.updateActor(a,dt);
    for(const p of this.popups){p.x=F(p.wx-T(this.camera*CAMERA[p.depth]));p.y=p.wy;p.wy=F(p.wy-dt*({0:F(.15),1:F(.15),2:F(.1),3:F(.05),4:F(.025)}[p.depth]??0));p.age=F(p.age+dt);}
    this.popups=this.popups.filter(p=>p.age<2000);
    for(const shell of this.shells)if(!shell.hidden){shell.x=F(560+30*shell.slot+200*Math.sin(shell.phase*ANGLE));shell.y=F(400-100*Math.cos(shell.phase*ANGLE));shell.frame=(shell.frame+1)%20;shell.hidden=shell.x>640;shell.phase=F(shell.phase+.001);}
    this.remaining=T(this.remaining-dt);
    if(this.remaining<=0||keys.escape){this.over=true;for(const id of[3,8,9,11])this.stop(id);}
  }
  updateActor(a,dt){
    const s=a.state,d=a.depth,k=CAMERA[d]??1.6,cam=T(this.camera*k),p=DEPTH[d];
    const pos=(factor=k,recoil=0)=>{a.x=F(a.wx-T(this.camera*factor));a.y=F(a.wy+this.recoil*recoil);};
    const move=(vx,vy)=>{a.wx=F(a.wx+dt*F(vx));a.wy=F(a.wy+dt*F(vy));};
    const retire=()=>a.active=false;
    if(s===0||s===1){a.x=F(a.wx+p.radius*Math.sin(a.q*ANGLE)-cam);a.y=F(a.wy+p.radius*Math.cos(a.q*ANGLE));const q=a.q+(s===0?1:-1)*dt*p.rate;a.q=F(q);animate(a,dt);if(s===0?q>=F(.1):q<=0)retire();}
    else if(s===2||s===3){move((s===2?1:-1)*p.speed,0);pos();animate(a,dt);if(d===4?(s===2?a.wy>3200:a.wy<-120):(s===2?a.wx>(d===2?4400:3800):a.wx<-120))retire();}
    else if(s===4){a.q=F(a.q+dt);const stage=T(a.q*F(.002));pos(2.5);if(stage<4){animate(a,dt,'clamp');if(a.frame>=a.frames-3)a.frame=a.frames-4;}else if(stage===4)animate(a,dt,'clamp');else if(stage===5||stage>=10&&stage<=13){a.age=F(a.age+dt);if(a.age>=a.interval){a.age=F(a.age-a.interval);a.frame--;if(stage===5&&a.frame===11)a.frame=12;if(a.frame<0)retire();}}}
    else if(s===5)pos(2.5,1);
    else if(s===6||s===7){move(s===6?.025:-.025,0);pos(F(1.6));animate(a,dt,'pingpong');if(s===6?a.wx>3200:a.wx<-120)retire();}
    else if(s===8||s===9){move(s===8?.1:.05,s===8?.1:.05);pos(s===8?F(2.8):2.5,1);animate(a,dt);if(a.y>480)retire();}
    else if(s===10){pos(F(1.9),F(.6));animate(a,dt);}
    else if(s===11||s===15||s===50)pos(F(1.9),F(.6));
    else if(s===12||s===13){move(-.15,0);pos(F(1.6),F(.4));animate(a,dt);if(a.wx<-120){retire();if(s===12){this.stop(8);this.planeActive=false;}}}
    else if(s===14){move(-.1,.05);pos(F(1.6),F(.4));animate(a,dt);if(a.wy>350)retire();}
    else if(s>=20&&s<=31){const size=T((s-20)/4),variant=(s-20)%4,deathDepth=size+2,dp=DEPTH[deathDepth],speed=[.025,.0125,.0062][size],fall=[.1,.05,.025][size];move((variant===0||variant===2?-1:1)*speed,fall);a.x=F(a.wx+(variant<2?dp.radius*Math.sin(a.q*ANGLE):0)-T(this.camera*CAMERA[deathDepth]));a.y=F(a.wy+(variant<2?dp.radius*Math.cos(a.q*ANGLE):0));animate(a,dt,'clamp');if(a.y>[400,350,300][size]){retire();this.emit(6,[-500,-1000,-2000][size]);}}
    else if(s===32){pos(2.5);animate(a,dt,'finish');if(!a.active)this.emit(6);}
    else if(s===33){a.x=F(a.wx+100*Math.sin(a.q*ANGLE)-T(this.camera*2.5));a.y=F(a.wy+75*Math.cos(a.q*ANGLE)+this.recoil);a.q=F(a.q-dt*F(.0000375));animate(a,dt);if(a.q<=0)retire();}
    else if(s===34){move(0,.075);pos(F(1.6));animate(a,dt,'clamp');if(a.wy>300){retire();this.stop(11);this.emit(6,-1500);}}
    else if(s===35||s===36){move(s===35?.075:.025,s===35?.05:.025);pos(s===35?F(2.8):2.5,1);animate(a,dt,'finish');}
    else if(s===51){move(.1,.1);pos(F(1.9),F(.6));animate(a,dt);if(a.y>350){retire();this.emit(6,-1000);}}
    else if(s===53){move(0,.1);pos(F(1.9),F(.6));animate(a,dt);if(a.y>400)retire();}
    else if(s===54){move(-.1,.05);pos(F(1.6),F(.4));animate(a,dt);if(a.wy>275){retire();this.stop(9);this.emit(10,-500);this.planeActive=false;}}
    else if(s===55){move(-.025,.025);pos(F(1.6),F(.4));animate(a,dt);if(a.wy>350)retire();}
    else if(s===57){move(0,.04);pos(F(1.3),F(.2));animate(a,dt,'clamp');if(a.y>300){retire();this.emit(6,-2000);}}
    else if(s===56){a.x=F(a.wx+25*Math.sin(a.q*ANGLE)-T(this.camera*F(1.3)));a.y=F(a.wy+5*Math.cos(a.q*ANGLE)+this.recoil*F(.2));a.q=F(a.q-dt*F(.000002));a.frame=0;}
  }
}
