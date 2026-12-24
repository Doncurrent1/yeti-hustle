/* Offline what-if trial using the immutable production index.html core.
 * NOT runtime code, no production values/behavior modified. All alternatives
 * are proposals requiring owner approval, repeat tests before adoption. */
const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const core=html.split('/*CORE-START*/')[1].split('/*CORE-END*/')[0];
const {phaseForEnergy,applyJobPayment}=new Function(core+';return {phaseForEnergy,applyJobPayment}')();
const homeTiers=new Function('return '+html.match(/var HOME_TIERS = (\[[\s\S]*?\]);/)[1])();
const costs=new Function('return '+html.match(/var ENERGY_COSTS = (\{[^}]*\})/)[1])();
const jobs=new Function('return '+html.match(/var GIG_POOL = (\[[\s\S]*?\]);/)[1])();
const getJob=n=>jobs.find(x=>x.name===n);
const meme=getJob('Create a meme'),discord=getJob('Moderate a Discord'),sticker=getJob('Design a sticker pack'),qa=getJob('QA a wallet update'),shovel=getJob('Shovel the plaza'),pet=getJob("Walk a whale's pet rock");
const fmt=n=>Math.round(n*100)/100;
const variants=[
 {name:'Approved baseline'},
 {name:'Cozy activity costs (proposed)',overrides:{gym:10,hangout:5}},
 {name:'Lighter all-day costs (proposed)',jobReduction:5,overrides:{gym:10,hangout:5}},
 {name:'Bounded recovery (proposed)',maxRecover:10}
];
function recovery(st,v) {
 if(!v.maxRecover||st.restedDay===st.day)return 0;
 // Only recover spent energy without rewinding the derived phase. 
 // No free cash, rep, mood, progression, changed threshold or reward.
 const cap={morning:100,afternoon:65,night:30}[phaseForEnergy(st.energy)];
 const gain=Math.min(v.maxRecover,cap-st.energy);
 if(gain<=0)return 0;
 st.energy+=gain;st.restedDay=st.day;return gain;
}
function run(v,start){
 const st={day:1,wallet:start,savings:0,energy:100,receipts:[],stats:{gigs:0,earned:0},restedDay:0,homeTier:0};
 const logs=[];
 const action=(kind,name,pay=0)=>({kind,name,pay});
 const job=j=>({kind:'job',name:j.name,j});
 // Freeze representative valid board quotes at base payout. Exclude RNG, phone and Pumped effects
 // deliberately so this isolates cost/recovery. Same action order and quotes for all variants.
 const d1=[job(meme),job(discord),action('gym','Gym'),action('bank','Save 1.00',-1),action('shop','Cap purchase',-1.5),action('hangout','Social visit'),{kind:'rest',name:'Quiet rest'},job(sticker),action('trade','Buy 1.00',-1),action('upgrade','Next home upgrade')];
 const d2=[job(qa),job(shovel),action('hangout','Social visit'),action('gym','Gym'),{kind:'rest',name:'Quiet rest'},job(pet),action('bank','Save 1.00',-1),action('shop','Scarf purchase',-2),action('trade','Buy 1.00',-1),action('upgrade','Next home upgrade')];
 let performed=0,blocked=0,totalRecovered=0;
 for(const [i,actions] of [d1,d2].entries()){
 let completedJobs=0;
 for(const a of actions){
   const before=st.energy;
   if(a.kind==='rest'){
      const gain=recovery(st,v);
      if(gain>0){assert.equal(recovery(st,v),0);assert.equal(phaseForEnergy(before),phaseForEnergy(st.energy));totalRecovered+=gain;}
      logs.push({day:st.day,action:a.name,before,delta:gain,after:st.energy,status:gain?'rested':'not enabled/needed'});continue;
   }
   const purchase=a.kind==='upgrade'?-homeTiers[st.homeTier+1].cost:(a.pay||0);
   const cost=a.kind==='job'?Math.max(10,a.j.cost-(v.jobReduction||0)):v.overrides?.[a.kind]??costs[a.kind];
   if(st.energy<cost||st.wallet+purchase<0){
      blocked++;logs.push({day:st.day,action:a.name,before,after:st.energy,status:st.energy<cost?'insufficient energy':'insufficient cash'});continue;
   }
   if(a.kind==='job'){
      const gig={...a.j,cost};const receipt=applyJobPayment(st,gig,a.j.base);assert(receipt);assert(!applyJobPayment(st,gig,a.j.base));assert(!applyJobPayment(st,{...a.j,cost},a.j.base));completedJobs++;
   }else{
     st.energy-=cost;st.wallet=fmt(st.wallet+purchase);if(a.kind==='bank')st.savings=fmt(st.savings-purchase);if(a.kind==='upgrade')st.homeTier++;
   }
   performed++;logs.push({day:st.day,action:a.name,before,delta:-cost,after:st.energy,status:'completed'});
   assert(st.energy>=0&&st.energy<=100);
 }
 logs.push({day:st.day,action:'Nightly bill .40',energyBeforeSleep:st.energy,endPhase:phaseForEnergy(st.energy),completedJobs,walletBefore:st.wallet});
 // Actual approved deterministic bill/savings portion. No randomized market or lending.
 if(st.wallet<.4 && st.savings>0){const c=fmt(Math.min(st.savings,.4-st.wallet));st.savings=fmt(st.savings-c);st.wallet=fmt(st.wallet+c);}
 st.wallet=fmt(st.wallet-.4);st.savings=fmt(st.savings+fmt(st.savings*.02));st.day++;st.energy=100;
 }
 assert.equal(st.receipts.length,new Set(st.receipts.map(r=>r.id)).size);
 return {variant:v.name,start,performed,blocked,jobs:st.receipts.length,recovered:totalRecovered,cash:st.wallet,savings:st.savings,homeTier:st.homeTier,logs};
}
const data=[7.5,12.5].flatMap(start=>variants.map(v=>run(v,start)));
console.table(data.map(({logs,...d})=>d));
for(const d of data){
 console.log(d.start,d.variant,'night energy/phase/jobs=',d.logs.filter(x=>x.action==='Nightly bill .40').map(x=>[x.energyBeforeSleep,x.endPhase,x.completedJobs]), 'blocked=',d.logs.filter(x=>x.status?.startsWith('insufficient')).map(x=>x.day+':'+x.action+' ('+x.status+')'));
}
console.log('Pure what-if scenarios passed. Not a release balance change, economic forecast, or device playtest.');
