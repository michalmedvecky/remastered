import {F,LegacyRandom} from './model.mjs';
export class MaskTransition {
  constructor(renderer,table,source=null){this.r=renderer;this.table=table;this.source=source;this.phase=Array.from({length:32},(_,i)=>-2*i);this.xy=Array.from({length:32},()=>[0,0]);this.counter=0;this.done=false;}
  finish(){if(this.source)this.r.screen(this.source);else{this.r.pixels.fill(0);this.r.hd?.clear();}this.done=true;}
  step(skip=false){if(skip){this.finish();return;}const mask=this.r.raw['mask.raw'],source=this.source?this.r.raw[this.source]:null;
    for(let i=0;i<32;i++){if(this.phase[i]<14)this.phase[i]++;if(this.counter<300){if(this.phase[i]===0){this.counter++;this.xy[i]=[this.table.x[this.counter]??0,this.table.y[this.counter]??0];}else if(this.phase[i]===14&&this.counter!==299){this.counter++;this.phase[i]=0;this.xy[i]=[this.table.x[this.counter]??0,this.table.y[this.counter]??0];}}
      const phase=this.phase[i];if(phase<0)continue;const [px,py]=this.xy[i];for(let y=0;y<32;y++)for(let x=0;x<32;x++){// phase14 reads the following row's tile; final out-of-bounds byte remains unset.
        const index=y*448+phase*32+x,sx=px+x,sy=py+y;if(index<mask.length&&mask[index]===50&&sx>=0&&sx<640&&sy>=0&&sy<480)this.r.pixels[sy*640+sx]=source?source[sy*640+sx]:0;}}
    this.r.hd?.mask(this.source,this.phase,this.xy);
    if(this.phase.every(p=>p===14))this.finish();
  }
}
export class TitleScene {
  constructor(renderer,sound,rng=null){this.r=renderer;this.sound=sound;this.top=-75;this.bottom=485;this.state='enter';this.time=0;this.holes=0;this.demo=0;this.frame=0;this.age=0;this.quit=false;this.done=false;this.rng=rng??new LegacyRandom(renderer.data.rngSeedWords,0);}
  step(dt,keys={}){if(this.state==='enter'){if(this.top<10)this.top+=4;if(this.bottom>360)this.bottom-=4;else{this.state='idle';this.time=0;}}else if(this.state==='leave'){if(this.top>-75)this.top-=4;if(this.bottom<485)this.bottom+=4;else this.done=true;}else{this.time+=dt;if(keys.space||keys.escape){this.state='leave';this.quit=!!keys.escape;}
      if(this.demo===0){if(this.holes<8&&this.time>(this.holes*200)){this.holes++;this.sound.play(0,-1000);}if(this.time>2000){this.demo=1;this.age=0;}}
      else if(this.demo===1){this.age+=dt;if(this.age>=100){this.age-=100;this.frame++;if(this.frame>=8){this.frame=8;this.demo=2;}}}
      else if(this.demo===2){const draw=this.rng.next()&127;if(draw===50||draw===100){this.frame=draw===50?8:10;this.limit=this.frame+2;this.age=0;this.demo=3;}}
      else{this.age+=dt;if(this.age>=400){this.age-=400;this.frame++;if(this.frame>=this.limit){this.frame=8;this.demo=2;}}}}
    this.r.screen('main.raw');this.r.blit('virtuell.raw',160,this.top);this.r.blit('mschiess.raw',140,this.bottom);for(let i=0;i<this.holes;i++){const p=this.r.data.holePositions[i];this.r.blit('hole.raw',p.x,p.y);}if(this.demo>0)this.r.blit('guck.raw',230,115,this.frame);
  }
}
export class ResultsScene {
  constructor(renderer,sound,score){this.r=renderer;this.sound=sound;this.top=-80;this.bottom=485;this.state='enter';this.time=0;this.shots=0;this.frame=0;this.age=0;this.flyY=0;this.done=false;this.rows=Array.from({length:5},(_,i)=>({x:640+40*i,state:'enter',age:0}));const base=renderer.data.resultText.padEnd(80,' ');this.text=base.slice(0,36)+String(score).padStart(5,' ').slice(0,5)+base.slice(41);this.rect={l:320,r:321,t:180,b:181,state:'grow'};}
  step(dt,keys={}){const rect=this.rect,s=dt*.001*60;if(rect.state==='grow'){rect.l-=4*s;rect.r+=4*s;rect.t-=1.5*s;rect.b+=1.5*s;if(rect.l<=121){rect.l=120;rect.r=520;rect.state='hold';}}else if(rect.state==='shrink'){rect.r-=4*s;rect.l+=4*s;rect.t+=1.5*s;rect.b-=1.5*s;if(rect.r<rect.l||rect.b<rect.t)rect.state='gone';}
    if(this.state==='enter'){if(this.top<10)this.top+=4;if(this.bottom>380)this.bottom-=4;else{this.state='shots';this.time=0;}}
    else if(this.state==='shots'){this.time+=dt;if(this.shots<3&&this.time>(this.shots+1)*200){this.sound.play(0,-1000);this.shots++;}if(this.shots===3)this.state='fly';}
    else if(this.state==='fly'){this.age+=dt;if(this.age>=62.5){this.age-=62.5;this.frame++;if(this.frame===12||this.frame===21)this.sound.play(6);if(this.frame>=21){this.frame=21;this.state='wait';}}}
    if(keys.space)this.state='leave';
    for(let i=0;i<5;i++){const row=this.rows[i];if(row.state==='enter'){row.x-=4;if(row.x<129){row.x=128;row.state='hold';}}else if(row.state==='hold'){row.age+=dt;if(row.age>4999){row.state='leave';rect.state='shrink';}}else if(row.state==='leave'){row.x-=4;if(row.x<-399)row.state='done';}}
    if(this.rows[4].state==='done')this.state='leave';if(this.state==='leave'){if(this.top>-80)this.top-=4;if(this.bottom<485)this.bottom+=4;this.flyY+=4;if(this.flyY>280)this.done=true;}
    this.r.screen('score.raw');if(rect.state!=='gone')this.r.recolor('score.raw',rect.l,rect.t,rect.r,rect.b);this.r.blit('highscor.raw',120,this.top);this.r.blit('target.raw',308,this.bottom);this.r.blit('highfly.raw',340,this.flyY,this.frame);
    for(let row=0;row<5;row++)for(let c=0;c<16;c++){const ch=this.text.charCodeAt(row*16+c);if(ch>=32&&ch-32<135)this.r.glyph(ch-32,this.rows[row].x+c*24,120+row*40);}
  }
}
