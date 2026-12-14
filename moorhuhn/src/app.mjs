import {GameModel,T,F,LegacyRandom} from './model.mjs';
import {loadAssets,IndexedRenderer,SoundBank} from './renderer.mjs';
import {HDPresenter,loadHDAssets} from './hd.mjs';
import {MaskTransition,TitleScene,ResultsScene} from './scenes.mjs';
const canvas=document.querySelector('#game'),context=canvas.getContext('2d',{alpha:false}),loading=document.querySelector('#loading'),status=document.querySelector('#status'),playButton=document.querySelector('#play'),soundButton=document.querySelector('#sound');
let graphicsStorage;try{graphicsStorage=localStorage;}catch{}
let display;
let titleRandom;
let mode='loading',renderer,sound,model,scene,transition,nextMode,assets,pressed={},actions=0,last=0,focused=true,autoStart=false,pointerInside=false;
const held=new Set();
function showError(error){console.error(error);loading.hidden=false;loading.textContent='Unable to load the game. '+error.message;status.textContent='Load error';}
window.addEventListener('error',event=>showError(event.error??new Error(event.message)));
window.addEventListener('unhandledrejection',event=>showError(event.reason instanceof Error?event.reason:new Error(String(event.reason))));
function beginTransition(source,table,next){transition=new MaskTransition(renderer,assets.data.transitions[table],source);nextMode=next;mode='transition';}
function startRound(){model.reset(Math.floor(Date.now()/1000));titleRandom=model.rng;model.aim.visible=pointerInside;sound.allStop();sound.play(3,5000,true);mode='round';status.textContent='90 seconds · 8 shots';playButton.hidden=true;}
function enterTitle(){scene=new TitleScene(renderer,sound,titleRandom);mode='title';status.textContent='Space to start';playButton.hidden=false;playButton.textContent='Play';}
function results(){sound.allStop();scene=new ResultsScene(renderer,sound,model.score);mode='results';status.textContent='Round complete · '+model.score+' points';playButton.hidden=false;playButton.textContent='Continue';}
async function gesture(){try{await sound?.unlock();}catch(e){console.warn('Audio unavailable',e);}}
function play(){gesture();if(mode==='title'){if(scene.state==='enter')autoStart=true;else pressed.space=true;}else if(mode==='transition'){pressed.space=true;autoStart=true;}else if(mode==='results')pressed.space=true;else if(mode==='quit'){enterTitle();autoStart=true;}}
playButton.addEventListener('click',play);
soundButton.addEventListener('click',()=>{gesture();sound.mute(!sound.muted);soundButton.textContent=sound.muted?'Sound off':'Sound on';soundButton.setAttribute('aria-pressed',String(!sound.muted));});
document.querySelector('#fullscreen').addEventListener('click',()=>{gesture();const element=document.querySelector('#stage');if(document.fullscreenElement)document.exitFullscreen?.();else element.requestFullscreen?.().catch(()=>{});});
document.querySelector('#reload').addEventListener('pointerdown',event=>{event.preventDefault();gesture();if(mode==='round')actions|=2;});
function position(event){const r=canvas.getBoundingClientRect();model.aim.x=Math.max(0,Math.min(608,T((event.clientX-r.left)*640/r.width)));model.aim.y=Math.max(0,Math.min(448,T((event.clientY-r.top)*480/r.height)));model.floatAim.x=model.aim.x;model.floatAim.y=model.aim.y;model.aim.visible=true;pointerInside=true;}
canvas.addEventListener('pointermove',event=>{if(model)position(event);});
canvas.addEventListener('pointerleave',()=>{pointerInside=false;if(model)model.aim.visible=false;});
canvas.addEventListener('pointerdown',event=>{event.preventDefault();canvas.focus();gesture();if(!model)return;position(event);if(mode==='round'){if(event.button===0)actions|=1;else if(event.button===2)actions|=2;}else if(mode==='title'||mode==='results'||mode==='quit')play();else if(mode==='transition')pressed.space=true;});
canvas.addEventListener('contextmenu',event=>event.preventDefault());
document.addEventListener('keydown',event=>{if(['Space','Escape','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.code))event.preventDefault();if(event.code==='Space'){gesture();if(!event.repeat){pressed.space=true;if(mode==='quit')play();}}if(event.code==='Escape'&&!event.repeat)pressed.escape=true;held.add(event.code);});
document.addEventListener('keyup',event=>held.delete(event.code));
window.addEventListener('blur',()=>{held.clear();actions=0;pressed={};focused=false;});window.addEventListener('focus',()=>focused=true);
// Original joystick starts from an uninitialized byte. Browser adaptation: neutral is required first.
function gamepad(){if(!focused||mode!=='round')return;const pad=navigator.getGamepads?.()[0];if(!pad)return;const buttons=(pad.buttons[0]?.pressed?1:0)|(pad.buttons[1]?.pressed?2:0);if(!buttons)model.joyReady=true;else if(model.joyReady&&(buttons===1||buttons===2)){actions=buttons;model.joyReady=false;}
  if((model.elapsed&3)!==0){for(let i=0;i<2;i++){const j=T((pad.axes[i]??0)*64),key=i?'y':'x',bound=i?448:608,gain=i?F(.1):.125;if(j<-8&&model.aim[key]>0||j>8&&model.aim[key]<bound){model.floatAim[key]=F(model.floatAim[key]+(j+(j<0?8:-8))*gain);model.aim[key]=Math.max(0,Math.min(bound,T(model.floatAim[key])));model.aim.visible=true;}}}}
function frame(now){requestAnimationFrame(frame);if(!renderer||mode==='loading')return;if(now-last<15.5)return;const clock=Math.floor(now),dt=last?clock-last:16;last=clock;
  gamepad();const keys={space:pressed.space,escape:pressed.escape,left:held.has('ArrowLeft'),right:held.has('ArrowRight')};pressed={};
  if(mode==='transition'){transition.step(keys.space||keys.escape);if(transition.done){if(nextMode==='title')enterTitle();else if(nextMode==='round')startRound();else if(nextMode==='results')results();else{mode='quit';status.textContent='Session ended · Space to return';playButton.hidden=false;playButton.textContent='Return to title';}}}
  else if(mode==='title'){if(autoStart&&scene.state==='idle'){keys.space=true;autoStart=false;}scene.step(dt,keys);if(scene.done){beginTransition(null,'tabel1',scene.quit?'quit':'round');}}
  else if(mode==='round'){model.step(dt,actions,keys);sound.events(model.events);renderer.round(model);status.textContent=Math.max(0,Math.ceil(model.remaining/1000))+' seconds · '+(8-model.used)+' shots · '+model.score+' points';if(model.over)beginTransition('score.raw','tabel2','results');}
  else if(mode==='results'){scene.step(dt,keys);if(scene.done)beginTransition('main.raw','tabel1','title');}
  renderer.present(context);display.present();actions=0;
  // Read-only debugging surface, useful for local fidelity review and browser checks.
  globalThis.moorhuhn={mode,model,renderer,scene,assets,sound,display};
}
try{assets=await loadAssets((count,total)=>{loading.textContent='Loading original assets · '+count+' / '+total;});let hdAssets;try{hdAssets=await loadHDAssets((count,total)=>{loading.textContent='Loading remaster artwork · '+count+' / '+total;},assets);}catch(error){console.warn('HD assets unavailable',error);}
  display=new HDPresenter(document.querySelector('#hd'),canvas,document.querySelector('#graphics'),graphicsStorage,hdAssets);renderer=new IndexedRenderer(assets);renderer.hd=display;sound=new SoundBank(assets);model=new GameModel(assets.data);titleRandom=new LegacyRandom(assets.data.rngSeedWords,0);renderer.pixels.fill(0);beginTransition('main.raw','tabel1','title');loading.hidden=true;status.textContent='Space to skip the reveal';requestAnimationFrame(frame);}catch(error){showError(error);}
