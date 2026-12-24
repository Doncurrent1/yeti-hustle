const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const A=require('../js/yeti-avatar.js');require('../assets/three.min.js');const THREE=global.THREE;
assert.equal(A.PALETTES.length,5);assert.deepEqual(A.defaultProfile(),{palette:'classic',name:''});
assert.equal(A.name('   Doncurrent <>\u202e  '),'Doncurrent');
assert.equal(A.name('  Ọnụchukwu  '),'Ọnụchukwu');
assert.equal(Array.from(A.name('a'.repeat(80))).length,20);
assert.deepEqual(A.normalize({palette:'unknown',name:'<script>alert(1)</script>'}),{palette:'classic',name:'scriptalert1script'});
let memory={};const storage={getItem:k=>memory[k]??null,setItem:(k,v)=>{memory[k]=v}};
assert.deepEqual(A.read(storage,'run-legacy'),A.defaultProfile());
assert(A.write(storage,'run-one',{palette:'glacier',name:'Don'}));
assert.deepEqual(A.read(storage,'run-one'),{palette:'glacier',name:'Don'});
assert.deepEqual(A.read(storage,'run-other'),A.defaultProfile());
assert(!A.write(storage,'<bad>',{palette:'cocoa'}));
for(let i=0;i<6;i++)A.write(storage,'run-'+i,{palette:'mint',name:'new'});
assert.equal(JSON.parse(memory[A.KEY]).length,5);assert.deepEqual(A.read(storage,'run-one'),A.defaultProfile());
assert(!A.write({getItem:()=>null,setItem:()=>{throw Error('quota');}},'run-safe',{palette:'dusk'}));
assert(!A.write({getItem:()=>null,setItem:()=>{}},'run-safe',{palette:'dusk'}));
const html=fs.readFileSync('index.html','utf8'),noop=()=>{};
const ctx=vm.createContext({THREE,console,document:{createElement(){return {getContext:()=>new Proxy({}, {get(_,key){if(key==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(){return true;}})}}},window:{},S:{equipped:[],homeTier:0},OUTFITS:['cap','scarf','shades','chain','crown'].map(id=>({id})),rand:(a,b)=>(a+b)/2,pick:a=>a[0]});
vm.runInContext(html.slice(html.indexOf('/* ---------------- Three.js town'),html.indexOf('function initScene()')),ctx);
const player=ctx.buildYeti(.227),other=ctx.buildYeti(.227);
function colors(g){let vals=new Set();g.traverseVisible(m=>{if(m.isMesh&&m.material?.color)vals.add(m.material.color.getHex());});return vals;}
const base=colors(player.group),otherBase=colors(other.group),parts=player.parts,scale=player.group.scale.x;assert(base.has(0xe95c21));
for(const p of A.PALETTES){
 assert(A.applyPalette(player.group,{palette:p.id})>70);
 const c=colors(player.group);for(const k of ['blue','dark','lav','tuftLight','tuftShade','fringe'])assert(c.has(p[k]),p.id+' '+k);
 assert(c.has(0xe95c21)&&player.group.scale.x===scale&&player.parts===parts);
 assert.deepEqual(colors(other.group),otherBase,'another character is not recolored');
 const preview=ctx.buildYeti(1,p);assert.deepEqual(colors(preview.group),c,'preview uses exact same original material colors as world rig');
}
A.applyPalette(player.group,{palette:'classic'});assert.deepEqual(colors(player.group),base);
console.log('Guest avatar PASS: 5 original palettes, Unicode-safe name, bounded run-keyed storage/legacy/fault guards, exact actual preview/world palette & unchanged hero rig/scarf/scale');
