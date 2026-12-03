import {test, expect, vi} from 'vitest';

test('keyboard starts a run; movement, blur, touch resume and mode restart reach the real game and save', async()=>{
 const ids=new Map<string,El>(), handlers=new Map<string,Function>(), w=new Map<string,Function>(), values=new Map<string,string>();
 let focused:El|undefined;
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
 const root=new El(), touch=['left','up','down','right','eat'].map(move=>{const b=new Button('BUTTON');b.dataset.move=move;return b;});
 vi.stubGlobal('HTMLElement',El);vi.stubGlobal('HTMLButtonElement',Button);
 vi.stubGlobal('document',{querySelector:()=>root,getElementById:(id:string)=>ids.get(id)??null,createElement:()=>new El(),querySelectorAll:()=>touch,addEventListener:(k:string,f:Function)=>handlers.set(k,f)});
 vi.stubGlobal('window',{localStorage:{getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>values.set(k,v)},addEventListener:(k:string,f:Function)=>w.set(k,f)});
 vi.stubGlobal('setInterval',vi.fn());
 try {
  await import('../../src/main');
  const el=(id:string)=>ids.get(id)!;
  const key=(k:string,extras={})=>{const e={key:k,target:el('board'),preventDefault:vi.fn(),...extras};handlers.get('keydown')!(e);return e.preventDefault;};
  const board=el('board'), pos=()=>board.children.findIndex(c=>c.className.includes('player-cell'));
  expect(board.children).toHaveLength(30);
  expect(el('continue').textContent).toBe('Enter the orchard');
  expect(key('Enter',{repeat:true})).not.toHaveBeenCalled();
  expect(key('Enter')).toHaveBeenCalled(); expect(focused).toBe(board);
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
