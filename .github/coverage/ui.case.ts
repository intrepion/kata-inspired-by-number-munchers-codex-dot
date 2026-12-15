import {test, expect, vi} from 'vitest';
import {command,createGame} from '../../src/game';
import {numeric} from '../../src/math';
import {decode, encode, SAVE_KEY} from '../../src/save';

test.each(['new game', 'completed patch', 'roaming', 'won orchard', 'no storage', 'tick encounter'] as const)('real game entry restores and handles input: %s', async(scenario)=>{
 vi.resetModules();
 const ids=new Map<string,El>(), handlers=new Map<string,Function>(), w=new Map<string,Function>(), values=new Map<string,string>();
 let focused:El|undefined, writeUnavailable=false;
 if(scenario==='completed patch'){
  const game=createGame('primes');
  game.cells.fill(null);
  game.status='cleared';
  game.score=925;
  game.message='The patch is glowing.';
  const raw=encode(game,{score:800,patch:0});
  expect(decode(raw)?.game.status).toBe('cleared');
  values.set(SAVE_KEY,raw);
 }
 if(scenario==='tick encounter'){
  const g=createGame('multiples',55);
  g.status='paused';g.player=12;
  Object.assign(g.enemies[0],{active:true,position:13,direction:-1,nextMoveAt:50});
  values.set(SAVE_KEY,encode(g,{score:0,patch:0}));
 }
 if(scenario==='roaming'||scenario==='won orchard'){
  const g=createGame('multiples',55);
  for(let i=1;i<(scenario==='roaming'?4:6);i++){g.status='cleared';command(g,'next');}
  if(scenario==='won orchard'){g.status='won';g.cells.fill(null);g.score=1325;}
  else {
   g.status='paused';g.time=7200;g.player=14;g.invulnerableUntil=7350;g.shelter=21;
   g.cells[14]=numeric(10);g.cells[8]=numeric(7);
   Object.assign(g.enemies[0],{active:true,position:26,nextMoveAt:7300,direction:-1});
   Object.assign(g.enemies[1],{active:true,position:29,nextMoveAt:7500});
  }
  const raw=encode(g,{score:500,patch:3});
  expect(decode(raw)?.game.status).toBe(g.status);values.set(SAVE_KEY,raw);
 }
 class El {
  children:El[]=[]; attrs:Record<string,string>={}; dataset:Record<string,string>={}; parts=new Map<string,El>();
  textContent=''; className=''; value=''; hidden=false; onclick?:()=>void; onchange?:(e:unknown)=>void; html='';
  constructor(public tagName='DIV'){}
  set innerHTML(s:string){this.html=s; this.parts.clear(); for(const m of s.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"/g)) ids.set(m[2],m[1]==='button'?new Button('BUTTON'):new El(m[1].toUpperCase())); }
  get innerHTML(){return this.html;}
  append(e:El){this.children.push(e);}
  replaceChildren(){this.children=[];ids.delete('continue');}
  setAttribute(k:string,v:string){this.attrs[k]=v;}
  querySelector(k:string){if(!this.parts.has(k))this.parts.set(k,new El());return this.parts.get(k);}
  click(){this.onclick?.();}
  focus(){focused=this;}
 }
 class Button extends El {}
 const docState={hidden:false};
 const root=new El(), touch=['left','up','down','right','eat'].map(move=>{const b=new Button('BUTTON');b.dataset.move=move;return b;});
 vi.stubGlobal('HTMLElement',El);vi.stubGlobal('HTMLButtonElement',Button);
 vi.stubGlobal('document',{get hidden(){return docState.hidden;},querySelector:()=>root,getElementById:(id:string)=>ids.get(id)??null,createElement:()=>new El(),querySelectorAll:()=>touch,addEventListener:(k:string,f:Function)=>handlers.set(k,f)});
 vi.stubGlobal('window',{get localStorage(){if(scenario==='no storage')throw new Error('storage blocked');return {getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{if(writeUnavailable)throw new Error('Storage unavailable');values.set(k,v);}};},addEventListener:(k:string,f:Function)=>w.set(k,f)});
 const clock=vi.fn(()=>0);
 const interval=vi.fn();
 const note={type:'',frequency:{value:0},connect:vi.fn(),start:vi.fn(),stop:vi.fn()};
 const gain={gain:{setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:vi.fn()};
 const createContext=vi.fn();
 class Audio {
  currentTime=0;
  destination={};
  constructor(){createContext();}
  resume(){return Promise.resolve();}
  createOscillator(){return note;}
  createGain(){return gain;}
 }
 vi.stubGlobal('performance',{now:clock});
 vi.stubGlobal('setInterval',interval);
 vi.stubGlobal('AudioContext',Audio);
 try {
  await import('../../src/main');
  const el=(id:string)=>ids.get(id)!;
  const key=(k:string,extras={})=>{const e={key:k,target:el('board'),preventDefault:vi.fn(),...extras};handlers.get('keydown')!(e);return e.preventDefault;};
  const board=el('board'), pos=()=>board.children.findIndex(c=>c.className.includes('player-cell'));
  expect(board.children).toHaveLength(30);
  if(scenario==='no storage'){
   expect(el('saved').textContent).toContain('Saving unavailable');
   expect(key('Enter')).toHaveBeenCalled();
   expect(el('overlay').hidden).toBe(true);
   return;
  }
  if(scenario==='won orchard'){
   expect(el('continue').textContent).toBe('Grow again');
   expect(el('best').textContent).toContain('1325 points / 6 patches');
   el('continue').click();expect(el('continue').textContent).toBe('Enter the orchard');
   return;
  }
  if(scenario==='tick encounter'){
   el('sound').click();el('continue').click();
   clock.mockReturnValue(60);interval.mock.calls[0][0]();
   expect(note.frequency.value).toBe(160);
   expect(el('overlay').html).toContain('ONE SEED AT A TIME');
   w.get('pagehide')!();
   expect(decode(values.get(SAVE_KEY)!)?.game.lives).toBe(3);
   return;
  }
  if(scenario==='roaming'){
   el('continue').click();
   expect(key('Enter')).not.toHaveBeenCalled();
   expect(board.children[26]?.attrs['aria-label']).toContain('thorn');
   expect(board.children[14]?.className).toContain('protected');
   expect(key(' ')).toHaveBeenCalled();
   expect(decode(values.get(SAVE_KEY)!)?.game.score).toBe(20);
   expect(note.start).not.toHaveBeenCalled();
   expect(key(' ')).toHaveBeenCalled();
   expect(decode(values.get(SAVE_KEY)!)?.game.message).toMatch(/empty/);
   el('sound').click();key('ArrowUp');key(' ');
   expect(note.frequency.value).toBe(160);
   expect(decode(values.get(SAVE_KEY)!)?.game.status).toBe('hurt');
   expect(el('overlay').html).toContain('ONE SEED AT A TIME');
   el('continue').click();
   el('pause').click();
   expect(focused).toBe(board);
   w.get('blur')!();
   docState.hidden=false;handlers.get('visibilitychange')!();
   el('continue').click();
   docState.hidden=true;handlers.get('visibilitychange')!();
   expect(el('continue').textContent).toBe('Back to the garden');
   return;
  }
  if(scenario==='completed patch'){
   expect(el('continue').textContent).toBe('To the next patch');
   expect(el('overlay').querySelector('.overlay-copy').textContent).toContain('The patch is glowing.');
   expect(el('best').textContent).toContain('925 points / 1 patches');
   writeUnavailable=true;
   el('continue').click();
   expect(focused).toBe(board);
   expect(el('saved').textContent).toContain('Saving unavailable');
   expect(decode(values.get(SAVE_KEY)!)?.game.status).toBe('cleared');
   writeUnavailable=false;
   w.get('pagehide')!();
   const continued=decode(values.get(SAVE_KEY)!)!;
   expect(continued.game.level).toBe(2);
   expect(continued.best).toEqual({score:925,patch:1});
   expect(el('saved').textContent).toContain('Saved on this browser');
   return;
  }
  expect(el('continue').textContent).toBe('Enter the orchard');
  expect(key('Enter',{repeat:true})).not.toHaveBeenCalled();
  expect(key('Enter')).toHaveBeenCalled(); expect(focused).toBe(board);
  expect(key('Enter',{target:el('restart')})).not.toHaveBeenCalled();
  expect(key(' ',{target:el('restart')})).not.toHaveBeenCalled();
  expect(key('z')).not.toHaveBeenCalled();
  expect(key('p',{ctrlKey:true})).not.toHaveBeenCalled();
  expect(key('p',{repeat:true})).toHaveBeenCalled();
  expect(el('overlay').hidden).toBe(true);
  el('sound').click();
  expect(el('sound').attrs['aria-pressed']).toBe('true');
  expect(note.frequency.value).toBe(440);
  expect(note.start).toHaveBeenCalledTimes(1);
  el('sound').click();
  expect(el('sound').attrs['aria-pressed']).toBe('false');
  el('sound').click();
  expect(createContext).toHaveBeenCalledTimes(1);
  expect(note.start).toHaveBeenCalledTimes(2);
  clock.mockReturnValue(600);
  interval.mock.calls[0][0]();
  expect(decode(values.get(SAVE_KEY)!)?.game.time).toBe(100);
  const start=pos(), dir=start%6===0?'right':'left';
  expect(key(dir==='right'?'D':'A')).toHaveBeenCalled();
  expect(pos()).toBe(start+(dir==='right'?1:-1));
  w.get('blur')!(); expect(el('continue').textContent).toBe('Back to the garden');
  el('continue').click(); expect(el('overlay').hidden).toBe(true);
  touch.find(b=>b.dataset.move===dir)!.click();
  expect(focused).toBe(board);
  expect(key('Escape',{target:el('mode')})).not.toHaveBeenCalled();
  el('mode').value='primes'; el('mode').onchange!({target:el('mode')});
  el('restart').click(); expect(el('patch').textContent).toContain('PRIMES');
  expect(el('continue').textContent).toBe('Enter the orchard');
  expect(JSON.parse(values.get('lumen-orchard.save.v1')!).game.mode).toBe('primes');
 } finally {vi.unstubAllGlobals();}
});
