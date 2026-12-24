const assert=require('node:assert/strict');const D=require('../js/yeti-context-dialogue.js');
// Minimal deterministic DOM adapter for behavior contracts; browser layout and
// physical movement are checked independently, not asserted by this fake.
class Elem {
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.parentNode=null;this.attributes={};this.textContent='';this.className='';this.isConnected=true;this.classList={contains:s=>this.className.split(/\s+/).includes(s),add:s=>{if(!this.classList.contains(s))this.className+=' '+s;},remove:s=>{this.className=this.className.split(/\s+/).filter(x=>x!==s).join(' ');}};}
 append(...nodes){nodes.forEach(n=>{n.parentNode=this;this.children.push(n);});}
 replaceChildren(...nodes){this.children.forEach(n=>n.parentNode=null);this.children=[];this.append(...nodes);}
 querySelectorAll(selector){assert.equal(selector,'button:not([disabled])');return this.children.flatMap(c=>(c.tagName==='BUTTON'&&!c.disabled?[c]:[]).concat(c.querySelectorAll(selector)));}
 focus(){this.ownerDocument.activeElement=this;}getClientRects(){return [1];}click(){this.onclick?.();}
 setAttribute(k,v){this.attributes[k]=v;}removeAttribute(k){delete this.attributes[k];}addEventListener(k,fn){this['on'+k]=fn;}
}
const doc={createElement(tag){return new Elem(doc,tag);},activeElement:null};
const card=doc.createElement('div'),scrim=doc.createElement('div'),base=doc.createElement('button');base.focus();
let opened=0,closed=0,serviceCalls=[],poses=[],available=true;
const d=D.create({card,scrim,open:()=>{opened++;scrim.classList.add('open');},close:()=>{closed++;scrim.classList.remove('open');},isAvailable:()=>available,openService:(s,c)=>serviceCalls.push([s.section,c.room]),playPose:(_,p)=>poses.push(p)});
const bank={role:'banker',room:'bank',section:'bank',floor:1,day:1};
assert(d.show(bank));assert(d.isOpen());assert.equal(card.attributes['aria-labelledby'],'yeti-context-dialogue-title');assert.equal(doc.activeElement.textContent,'How do you plan for tomorrow?');
assert(!d.show(bank),'cannot stack dialogs');
assert(d.handlePad(13));assert.equal(doc.activeElement.textContent,'How’s town today?');d.handlePad(12);assert.equal(doc.activeElement.textContent,'How do you plan for tomorrow?');
d.handlePad(0);assert.equal(doc.activeElement.textContent,'Can I look without depositing?');assert.equal(serviceCalls.length,0);d.handlePad(0);assert.equal(doc.activeElement.textContent,'Keep chatting');d.handlePad(0);assert.equal(doc.activeElement.textContent,'How do you plan for tomorrow?');
d.handlePad(13);d.handlePad(13);assert.equal(doc.activeElement.textContent,'View bank services');d.handlePad(0);assert.deepEqual(serviceCalls,[['bank','bank']]);assert(!d.isOpen());assert(!d.handlePad(0),'no double service callback');
base.focus();assert(d.show(bank));d.handlePad(1);assert.equal(doc.activeElement,base);assert.equal(serviceCalls.length,1);assert(!card.attributes['aria-labelledby']);
assert(d.show(bank));d.handlePad(13);d.handlePad(13);available=false;d.handlePad(0);assert(!d.isOpen());assert.equal(serviceCalls.length,1,'stale context does not open service');available=true;
assert(!d.show({...bank,room:'home'}),'invalid service section/room rejected');
assert(d.showNote({room:'home',role:'guest'}, {title:'Test book',body:'A page to read.'}));assert.equal(doc.activeElement.textContent,'Close book');assert.equal(poses.at(-1),'read');d.handlePad(0);assert(!d.isOpen());
assert.equal(opened,4);assert.equal(closed,4);
console.log('Context dialogue controller contract PASS: focus, selection, back, goodbye, stale guard, one service callback, reading note');
