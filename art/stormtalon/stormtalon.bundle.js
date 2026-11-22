/* Stormtalon 1.3.0 — browser UMD bundle; core has no DOM. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.StormtalonMotion=factory();}})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const PI=Math.PI,TAU=PI*2,S=.176,states=new WeakMap();
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const smooth=(a,z,x)=>{const t=clamp((x-a)/(z-a),0,1);return t*t*(3-2*t);};
const mix=(a,z,t)=>a+(z-a)*t;
const REST=Object.freeze({sourceSize:[1536,1024],scale:S,body:[768,488],shoulderL:[642,366],elbowL:[505,310],wristL:[350,320],tipL:[35,435],tail:[768,700],wingGridX:[0,80,160,240,300,350,410,465,505,555,600,642,685],wingGridY:[240,325,410,500,600,700]});
function initial(b){return {time:b.time,prevX:b.x,prevY:b.y,prevAngle:b.angle,heading:b.angle,headingV:0,head:0,headV:0,fold:0,foldV:0,bank:0,bankV:0,power:.12,powerV:0,frequency:1.1,phase:0,tailSpread:.92,tailSpreadV:0,tailYaw:0,tailYawV:0,tailSweep:0,tailSweepV:0,kick:0,kickV:0,strike:0,strikeV:0,brake:0,brakeV:0,vx:0,vy:0,speed:0,mode:'soar',deathAge:0,wasDead:false};}
function attach(b){states.set(b,initial(b));}
function spring(m,key,target,omega,dt){const velocity=key+'V';m[velocity]+=(omega*omega*(target-m[key])-2*omega*m[velocity])*dt;if(key==='heading')m[velocity]=clamp(m[velocity],-10,10);m[key]+=m[velocity]*dt;}
function step(b,dt){
 let m=states.get(b);if(!m){attach(b);m=states.get(b);}if(b.suspended)return;
 if(b.time<m.time-1e-6){attach(b);m=states.get(b);}if(!b.dead&&b.time<=m.time+1e-10)return;
 const move=b.move,wind=b.state==='windup',active=b.state==='active',recovery=b.state==='recovery',k=b.config.scale||1;
 const vx=clamp((b.x-m.prevX)/dt,-1400*k,1400*k),vy=clamp((b.y-m.prevY)/dt,-1400*k,1400*k),blend=1-Math.exp(-12*dt);
 m.vx=mix(m.vx,vx,blend);m.vy=mix(m.vy,vy,blend);m.speed=Math.hypot(m.vx,m.vy)/k;
 let heading=b.angle,fold=0,power=.16,brake=0,kick=0,strike=0,tailSweep=0,mode='soar',turnGap=null;
 if(b.state==='approach'&&m.speed>35){heading=Math.atan2(m.vy,m.vx);mode='glide';}
 const glideWindow=1-smooth(1.8,2.3,b.time%6.4);
 power=m.speed<40?.45:.10+.38*glideWindow;
 if(b.tactics.weaving){power=.85;mode='bank';fold=.10;}
 const dive=['diveStrike','tempestDive','stormMark'].includes(move);
 if(wind){mode='brace';power=.46;if(dive)fold=.10+.48*smooth(.15,1,b.elapsed/(move==='stormMark'?1:1.1));if(move==='talonRake')kick=.8*smooth(.25,.8,b.elapsed/.85);if(['windClap','wingBuffet'].includes(move))strike=.58*smooth(.1,1,b.elapsed);if(move==='tailWhip')tailSweep=-.32*smooth(.1,.9,b.elapsed);if(move==='eyeOfTheStorm'){power=.20;strike=.18;}}
 if(active){mode='strike';if(dive){fold=.9;power=.06;mode='dive';}if(move==='stormMark'&&b.plan?.points){const leg=Math.min(2,Math.floor(b.elapsed/.7)),local=b.elapsed-leg*.7;if(local>.4&&leg<2){const a=b.plan.points[leg+1],z=b.plan.points[leg+2];heading=Math.atan2(z.y-a.y,z.x-a.x);fold=.18;brake=.8;power=.85;mode='pullout';turnGap={leg,remaining:.7-local};}}
  if(move==='talonRake'){kick=1-smooth(.12,.92,b.elapsed/.25);brake=.75;power=.7;}
  if(move==='wingBuffet')strike=-.9*Math.sin(clamp(b.elapsed/.30,0,1)*PI);
  if(move==='windClap'){strike=-Math.exp(-Math.pow((b.elapsed-.035)/.075,2))-.85*Math.exp(-Math.pow((b.elapsed-.435)/.075,2));power=.65;}
  if(move==='tailWhip')tailSweep=.85*Math.sin(clamp(b.elapsed/.35,0,1)*PI);
  if(move==='featherStorm'){power=.25;strike=.09*Math.sin(b.elapsed*TAU*2);}
  if(move==='eyeOfTheStorm'){mode='hover';power=.30;strike=.12;}
 }
 if(recovery&&dive&&b.recoveryKind!=='link'){brake=Math.exp(-b.elapsed/.42);power=.75*brake;mode='pullout';}
 if(b.state==='stagger'){power=.05;fold=.25;brake=.6;mode='stagger';}
 if(b.dead){m.deathAge+=dt;mode='dead';power=0;fold=.55;brake=0;kick=0;strike=0;heading=m.heading;}
 const targetHeading=m.heading+wrap(heading-m.heading);
 if(turnGap){if(!m.turnArc||m.turnArc.leg!==turnGap.leg)m.turnArc={leg:turnGap.leg,from:m.heading,to:targetHeading,v0:m.headingV,start:b.time-dt,duration:turnGap.remaining+dt};const arc=m.turnArc,t=clamp((b.time-arc.start)/arc.duration,0,1),t2=t*t,t3=t2*t;m.heading=(2*t3-3*t2+1)*arc.from+(t3-2*t2+t)*arc.duration*arc.v0+(-2*t3+3*t2)*arc.to;m.headingV=((6*t2-6*t)*arc.from+(3*t2-4*t+1)*arc.duration*arc.v0+(-6*t2+6*t)*arc.to)/arc.duration;}
 else{m.turnArc=null;spring(m,'heading',targetHeading,22,dt);}
 const bank=clamp(m.headingV*.085,-.36,.36)*(b.dead?0:1);spring(m,'bank',bank,11,dt);
 spring(m,'fold',fold,20,dt);spring(m,'power',power,9,dt);spring(m,'brake',brake,14,dt);spring(m,'kick',kick,26,dt);spring(m,'strike',strike,28,dt);spring(m,'tailSweep',tailSweep,24,dt);
 const head=clamp(wrap(b.angle-m.heading),-.38,.38);spring(m,'head',head,16,dt);
 const tailSpread=clamp(.90-.62*m.fold+.35*m.brake+Math.abs(m.bank)*.32,.30,1.28);spring(m,'tailSpread',tailSpread,14,dt);spring(m,'tailYaw',clamp(-m.headingV*.07,-.28,.28),10,dt);
 m.frequency=mix(m.frequency,1.05+m.power*.95,1-Math.exp(-5*dt));m.phase+=TAU*m.frequency*dt;
 m.mode=mode;m.time=b.time;m.prevX=b.x;m.prevY=b.y;m.prevAngle=b.angle;m.wasDead=b.dead;
}
function rotate(u,v,a){return {u:u*Math.cos(a)-v*Math.sin(a),v:u*Math.sin(a)+v*Math.cos(a)};}
const STATIONS=[0,137*S,292*S,607*S];
function curve(values,monotone){const slopes=values.slice(1).map((v,i)=>(v-values[i])/(STATIONS[i+1]-STATIONS[i])),tangents=[slopes[0],0,0,slopes[2]];for(let i=1;i<3;i++)tangents[i]=monotone?(slopes[i-1]*slopes[i]<=0?0:2*slopes[i-1]*slopes[i]/(slopes[i-1]+slopes[i])):(slopes[i-1]+slopes[i])*.5;return {values,tangents};}
function sample(c,u){const p=STATIONS;if(u<=p[0])return c.values[0]+u*c.tangents[0];if(u>=p[3])return c.values[3]+(u-p[3])*c.tangents[3];let i=0;while(i<2&&u>p[i+1])i++;const h=p[i+1]-p[i],t=(u-p[i])/h,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*c.values[i]+(t3-2*t2+t)*h*c.tangents[i]+(-2*t3+3*t2)*c.values[i+1]+(t3-t2)*h*c.tangents[i+1];}
const REFERENCE_CHORD=curve([0,56*S,46*S,-69*S],false);
function pose(b){
 const m=states.get(b)||initial(b),k=b.config.scale||1,phase=m.phase,dead=b.dead,breath=dead?0:Math.sin(b.time*1.7)*.004;
 const bob=dead?0:Math.sin(phase-.3)*m.power*.9+Math.sin(b.time*1.2)*.35;
 const angle=m.heading,c=Math.cos(angle),s=Math.sin(angle),origin={x:b.x,y:b.y-bob*k};
 const local=(f,w,a=0,extra={})=>({x:origin.x+(c*f-s*w)*k,y:origin.y+(s*f+c*w)*k,angle:angle+a,...extra});
 const rig={body:local(0,0,0,{sx:1-Math.abs(m.bank)*.10,sy:1+breath}),neck:local(16.72,0,m.head*.32),head:local(29.57+.8*m.brake,0,m.head,{sy:1-.018*m.fold}),tail:local(-37.31,0,m.tailYaw+m.tailSweep),talonL:local(-19+43*m.kick,-(18+8*m.brake),-.08-.15*m.kick,{sx:.9+.1*m.kick,sy:.85+.25*m.kick}),talonR:local(-19+43*m.kick,18+8*m.brake,.08+.15*m.kick,{sx:.9+.1*m.kick,sy:.85+.25*m.kick}),brace:clamp(m.strike,0,1),fold:m.fold,glow:moveGlow(b),scale:k,origin,heading:angle,mode:m.mode,bank:m.bank,power:m.power,phase,tailSpread:m.tailSpread,tailYaw:m.tailYaw+m.tailSweep,feetFront:m.kick>.35,wings:{}};
 for(const side of ['L','R']){
  const sign=side==='L'?-1:1,beat=Math.sin(phase+sign*m.bank*.15),up=Math.max(0,beat),flap=(beat*1.25+m.strike*.35)*m.power;
  const sh=-.12*m.fold+.05*flap,fore=sh-1.02*m.fold-.32*up*m.power,hand=sh-.46*m.fold-.44*up*m.power+.045*Math.sin(phase-.25)*m.power;
  const elbow=rotate(137*S,56*S,sh),delta=rotate(155*S,-10*S,fore),wrist={u:elbow.u+delta.u,v:elbow.v+delta.v};
  const span=clamp(Math.cos(flap)*(1-.47*m.fold)*(1-.11*up*m.power)*(1-sign*m.bank*.18),.38,1.10);
  const tipDelta=rotate(315*S,-115*S,hand),tipEnd={u:wrist.u+tipDelta.u,v:wrist.v+tipDelta.v};
  const wing={sign,sh,fore,hand,elbow,wrist,span,flap,power:m.power,phase,fan:(.07+.08*m.brake-.04*m.fold),shoulderF:21.47,shoulderW:22.18,uCurve:curve([0,elbow.u,wrist.u,tipEnd.u],true),vCurve:curve([0,elbow.v,wrist.v,tipEnd.v],false)};
  rig.wings[side]=wing;const sx=side==='L'?642:894;
  wing.shoulder=mapWing(rig,side,sx,366);wing.elbowPoint=mapWing(rig,side,side==='L'?505:1031,310);wing.wristPoint=mapWing(rig,side,side==='L'?350:1186,320);wing.tip=mapWing(rig,side,side==='L'?35:1501,435);
  wing.feathers=Array.from({length:8},(_,i)=>mapWing(rig,side,side==='L'?[40,20,22,48,95,160,270,405][i]:1536-[40,20,22,48,95,160,270,405][i],[270,350,450,535,595,635,655,620][i]));
  rig['wing'+side]={...wing.shoulder,angle:angle+sign*sh};
 }
 return rig;
}
function moveGlow(b){return b.move==='eyeOfTheStorm'?.45+.55*clamp(b.elapsed/2.4,0,1):.25;}
function mapWing(rig,side,x,y){
 const w=rig.wings[side],u=(side==='L'?642-x:x-894)*S,v=(366-y)*S;
 let U=sample(w.uCurve,u),V=sample(w.vCurve,u)+(v-sample(REFERENCE_CHORD,u))*(1-.06*Math.abs(w.flap));
 const tip=smooth(58,105,u),index=clamp((y-265)/410,0,1);
 V+=tip*(Math.sin(w.phase-.20-index*.55)*w.power*.65+(y-430)*w.fan*.025);
 U*=w.span;V+=w.flap*tip*2.8;
 const f=w.shoulderF+V,l=w.sign*(w.shoulderW+U),c=Math.cos(rig.heading),s=Math.sin(rig.heading);
 return {x:rig.origin.x+(c*f-s*l)*rig.scale,y:rig.origin.y+(s*f+c*l)*rig.scale};
}
function mapTail(rig,x,y){const u=(x-768)*S,back=(y-700)*S,spread=mix(.82,rig.tailSpread,smooth(0,42,back)),f=-back,w=u*spread,a=rig.heading+rig.tailYaw,c=Math.cos(a),s=Math.sin(a);return {x:rig.tail.x+(c*f-s*w)*rig.scale,y:rig.tail.y+(s*f+c*w)*rig.scale};}
function snapshot(b){const m=states.get(b)||initial(b);return JSON.parse(JSON.stringify(m));}
return {VERSION:'1.3.0',REST,attach,step,pose,mapWing,mapTail,snapshot};
});

;
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./stormtalon_motion.js'));else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.Stormtalon=factory(root.BIOHunter.StormtalonMotion);}})(typeof globalThis!=='undefined'?globalThis:this,function(Motion){
'use strict';
const PI=Math.PI,TAU=2*PI,STEP=1/120,EPS=1e-8;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),copy=x=>JSON.parse(JSON.stringify(x));
const DEFAULTS={hp:2600,scale:1,speed:135,diveSpeed:520,playerWalkSpeed:180,intensity:1,staggerLimit:100,pillarHp:160,autoAI:true,pressureAI:true};
const PARTS={wingL:320,wingR:320,tail:260,core:460};
const MOVES={
 talonRake:{th:'ตะปบกรงเล็บ',phase:1,wind:.85,active:.25,recovery:1.4,lock:.40,damage:24,parryable:true,cooldown:5},
 wingBuffet:{th:'ตบปีก',phase:1,wind:.90,active:.30,recovery:1.5,lock:.45,damage:20,parryable:true,cooldown:6},
 diveStrike:{th:'โฉบทิ้งตัว',phase:1,wind:1.10,active:.65,recovery:1.8,lock:.55,damage:30,parryable:false,cooldown:8},
 featherVolley:{th:'ขนผลึกพัด',phase:1,wind:.90,active:.60,recovery:1.4,lock:.45,damage:12,count:5,parryable:false,cooldown:7},
 gustBurst:{th:'ลมพุ่งจากพื้น',phase:1,wind:1,active:.80,recovery:1.5,lock:.55,damage:16,count:2,parryable:false,cooldown:7},
 crystalPerch:{th:'ปลูกเสาผลึก',phase:1,maxPhase:2,wind:1,active:.50,recovery:1.2,lock:.60,damage:10,parryable:false,cooldown:12},
 crosswind:{th:'ลมขวางสนาม',phase:2,wind:1.20,active:1.40,recovery:1.7,lock:.70,damage:18,parryable:false,cooldown:10},
 tailWhip:{th:'หวดหาง',phase:2,wind:.90,active:.35,recovery:1.6,lock:.45,damage:22,parryable:true,cooldown:6},
 windClap:{th:'ตบปีกคู่',phase:2,wind:1,active:1.10,recovery:1.7,lock:.60,damage:20,count:2,parryable:false,cooldown:9},
 stormMark:{th:'ตีตราสามโฉบ',phase:2,wind:1,active:2.10,recovery:1.9,lock:.60,damage:30,damages:[30,30,40],totalDamage:100,parryable:false,cooldown:12},
 featherStorm:{th:'พายุขนผลึก',phase:3,wind:1.10,active:1.50,recovery:1.8,lock:.65,damage:12,count:3,parryable:false,cooldown:11},
 tempestDive:{th:'โฉบพายุ',phase:3,wind:1.10,active:.60,recovery:1.9,lock:.60,damage:30,residualDamage:10,parryable:false,cooldown:11},
 eyeOfTheStorm:{th:'ดวงตาพายุ',phase:3,wind:2.40,active:3.20,recovery:3,lock:2,damage:8,finalDamage:22,totalDamage:54,parryable:false,cooldown:0,ultimate:true}
};
const COMBOS=Object.freeze({
 razorCircuit:Object.freeze({th:'วงโฉบคมขน',phase:1,moves:Object.freeze(['featherVolley','diveStrike'])}),
 shearPursuit:Object.freeze({th:'ลมไล่ต้อน',phase:1,moves:Object.freeze(['gustBurst','diveStrike'])}),
 talonReversal:Object.freeze({th:'กรงเล็บเปลี่ยนมุม',phase:1,moves:Object.freeze(['talonRake','wingBuffet'])}),
 crossingGale:Object.freeze({th:'ลมตัดไขว้',phase:2,moves:Object.freeze(['crosswind','diveStrike','wingBuffet'])}),
 hunterCircuit:Object.freeze({th:'วงล่ากระดิ่งลม',phase:2,moves:Object.freeze(['featherVolley','stormMark','windClap'])}),
 rearReversal:Object.freeze({th:'พายุสวนหลัง',phase:2,moves:Object.freeze(['tailWhip','gustBurst','diveStrike'])}),
 tempestLattice:Object.freeze({th:'ตาข่ายมหาพายุ',phase:3,moves:Object.freeze(['featherStorm','tempestDive','crosswind','stormMark'])}),
 razorTyphoon:Object.freeze({th:'ไต้ฝุ่นคมผลึก',phase:3,moves:Object.freeze(['crosswind','featherVolley','tempestDive','windClap'])}),
 talonSpiral:Object.freeze({th:'เกลียวล่าพายุ',phase:3,moves:Object.freeze(['gustBurst','diveStrike','talonRake','featherStorm'])})
});
const PRESSURE=Object.freeze({link:Object.freeze([0,.36,.28,.22]),gap:Object.freeze([0,.70,.45,.25]),weaveSpeed:255});
const circle=(x,y,r,e={})=>({type:'circle',x,y,r,...e}),capsule=(ax,ay,bx,by,r,e={})=>({type:'capsule',ax,ay,bx,by,r,...e}),sector=(x,y,r,angle,half,e={})=>({type:'sector',x,y,r,angle,half,...e});
function nearest(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return {x:a.x+dx*t,y:a.y+dy*t};}
function contains(s,p,r=p.r||0){if(s.type==='circle')return Math.hypot(s.x-p.x,s.y-p.y)<=s.r+r+EPS;if(s.type==='capsule'){const q=nearest(p,{x:s.ax,y:s.ay},{x:s.bx,y:s.by});return Math.hypot(q.x-p.x,q.y-p.y)<=s.r+r+EPS;}if(s.type==='sector'){const d=Math.hypot(p.x-s.x,p.y-s.y);return d<=s.r+r&&Math.abs(wrap(Math.atan2(p.y-s.y,p.x-s.x)-s.angle))<=s.half+Math.asin(clamp(r/(d||1),0,1));}return false;}
function entry(a,b,o,r){const dx=b.x-a.x,dy=b.y-a.y,ox=a.x-o.x,oy=a.y-o.y,A=dx*dx+dy*dy,C=ox*ox+oy*oy-r*r;if(C<=EPS)return dx*ox+dy*oy>=0?null:0;if(A<EPS)return null;const B=2*(ox*dx+oy*dy),D=B*B-4*A*C;if(D<0)return null;const t=(-B-Math.sqrt(D))/(2*A);return t>=0&&t<=1?t:null;}
let serial=0;
function create(o={}){
 const config={...DEFAULTS,...o.config};for(const key of ['hp','speed','diveSpeed','playerWalkSpeed','staggerLimit','pillarHp'])if(!Number.isFinite(config[key])||config[key]<=0)config[key]=DEFAULTS[key];config.scale=clamp(Number.isFinite(config.scale)?config.scale:1,.3,2);config.intensity=clamp(Number.isFinite(config.intensity)?config.intensity:1,1,1.10);
 const bounds={cx:480,cy:312,r:320,...o.bounds};if(![bounds.cx,bounds.cy,bounds.r].every(Number.isFinite)||bounds.r<150)throw TypeError('Invalid bounds');
 const k=config.scale,R=46*k;
 const b={id:o.id||'stormtalon-'+ ++serial,x:Number.isFinite(o.x)?o.x:480,y:Number.isFinite(o.y)?o.y:312,angle:Number.isFinite(o.angle)?o.angle:-PI/2,config,bounds,hooks:o.hooks||{},hp:config.hp,maxHp:config.hp,phase:1,parts:{...PARTS},state:'approach',elapsed:0,time:0,acc:0,move:null,plan:null,locked:false,dead:false,suspended:false,sequence:0,events:[],projectiles:[],residual:[],reactions:[],obstacles:[],world:{rocks:[]},ownedIds:new Set(),seen:new Set(),seenOrder:[],rng:(o.seed??1709)>>>0,ultimateUses:0,combo:null,comboSerial:0,projectileSerial:0,windTrail:[],recoveryKind:'opening',coreUntil:0,posture:0,cooldowns:{},nextAt:1.5,recoverFor:0,targetId:null,hitTimes:new Map(),hitSteps:new Set(),tactics:{reason:'guardSignal',side:1,path:[],repathAt:0,closeFor:0,backFor:0,coverFor:0,retreatUntil:0},wingPressure:[],gait:0,moving:0};
 function emit(type,v={}){b.events.push({type,bossId:b.id,time:b.time,...v});}
 function rng(){b.rng=(b.rng+0x6D2B79F5)>>>0;let t=b.rng;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;}
 function state(s){b.state=s;b.elapsed=0;emit('state',{state:s,move:b.move});}
 function solids(){return b.world.rocks.concat(b.obstacles.filter(q=>q.active));}
 function clampPoint(p,r=0){const dx=p.x-bounds.cx,dy=p.y-bounds.cy,d=Math.hypot(dx,dy),lim=Math.max(1,bounds.r-r);return d>lim?{x:bounds.cx+dx/(d||1)*lim,y:bounds.cy+dy/(d||1)*lim}:{x:p.x,y:p.y};}
 function free(p,r=R){return Math.hypot(p.x-bounds.cx,p.y-bounds.cy)<=bounds.r-r+EPS&&solids().every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=r+q.r-EPS);}
 function findFree(p,r=R){const q=clampPoint(p,r);if(free(q,r))return q;for(let d=8;d<bounds.r*2;d+=8)for(let i=0;i<48;i++){const a=i*TAU/48,c={x:q.x+Math.cos(a)*d,y:q.y+Math.sin(a)*d};if(free(c,r))return c;}return null;}
 function pathFree(a,z,r=R){return free(z,r)&&solids().every(q=>entry(a,z,q,r+q.r)==null);}
 function setEnvironment(w){if(!w)return;const rocks=(w.rocks||[]).filter(q=>q&&[q.x,q.y,q.r].every(Number.isFinite)&&q.r>0&&q.active!==false&&!q.removed&&!q.destroyed&&!b.ownedIds.has(q.id)).map(q=>({id:q.id,x:q.x,y:q.y,r:q.r}));if(JSON.stringify(rocks)!==JSON.stringify(b.world.rocks))b.tactics.repathAt=0;b.world={rocks};}
 function route(goal){if(pathFree(b,goal))return [goal];const nodes=[{x:b.x,y:b.y},goal];for(const q of solids())for(let i=0;i<24;i++){const a=i*TAU/24,p={x:q.x+Math.cos(a)*(q.r+R+7),y:q.y+Math.sin(a)*(q.r+R+7)};if(free(p))nodes.push(p);}const ds=nodes.map(()=>Infinity),prev=[],done=new Set();ds[0]=0;for(let iter=0;iter<nodes.length;iter++){let at=-1;for(let i=0;i<nodes.length;i++)if(!done.has(i)&&(at<0||ds[i]<ds[at]))at=i;if(at<0||!Number.isFinite(ds[at])||at===1)break;done.add(at);for(let j=0;j<nodes.length;j++)if(!done.has(j)&&pathFree(nodes[at],nodes[j])){const d=ds[at]+Math.hypot(nodes[j].x-nodes[at].x,nodes[j].y-nodes[at].y);if(d<ds[j]){ds[j]=d;prev[j]=at;}}}if(!Number.isFinite(ds[1]))return [];const out=[];for(let at=1;at!==0;at=prev[at]){if(at==null)return [];out.unshift(nodes[at]);}return out;}
 function depenetrate(){if(free(b))return;const q=findFree(b);if(!q)return;const h=b.hooks.resolveMovement?.({from:{x:b.x,y:b.y},to:q,radius:R});if(!h){b.x=q.x;b.y=q.y;}else if([h.x,h.y].every(Number.isFinite)&&free(h)){b.x=h.x;b.y=h.y;}}
 function breakPillar(q,reason){if(!q?.active)return;q.hp=0;q.active=false;b.tactics.repathAt=0;emit('pillarBreak',{id:q.id,x:q.x,y:q.y,reason});}
 function movement(to,charge=false){const from={x:b.x,y:b.y};let dest=clampPoint(to,R),hit=Math.hypot(to.x-dest.x,to.y-dest.y)>EPS,wallId=hit?'arena':null,obj=null,tmin=1;for(const q of solids()){const t=entry(from,dest,q,R+q.r);if(t!=null&&t<tmin){tmin=Math.max(0,t-1e-5);hit=true;wallId=q.id;obj=q;}}dest={x:from.x+(dest.x-from.x)*tmin,y:from.y+(dest.y-from.y)*tmin};const h=b.hooks.resolveMovement?.({from,to:{...dest},radius:R});if(h&&[h.x,h.y].every(Number.isFinite)){dest=clampPoint(h,R);if(h.hit){hit=true;wallId=h.wallId??'host';}}b.x=dest.x;b.y=dest.y;b.moving=Math.min(1,Math.hypot(b.x-from.x,b.y-from.y)/(config.speed*STEP||1));const traveled=Math.hypot(b.x-from.x,b.y-from.y);b.gait+=traveled*.05;if(traveled>170*k*STEP){b.windTrail.push({x:from.x,y:from.y,angle:Math.atan2(b.y-from.y,b.x-from.x),time:b.time});if(b.windTrail.length>20)b.windTrail.shift();}if(charge&&hit&&obj&&b.ownedIds.has(obj.id))breakPillar(obj,'dive');return {hit,wallId,from,to:dest};}
 function recovery(m){return Math.max(m.recovery>=1.4?1.3:0,m.recovery*(1-Math.min(.1,config.intensity-1)));}
 function stopCombo(reason){if(!b.combo)return;emit('comboEnd',{comboId:b.combo.id,pattern:b.combo.pattern,step:b.combo.index+1,length:b.combo.moves.length,reason});b.combo=null;b.recoveryKind='opening';b.tactics.weaving=false;}
 function clear(reason){stopCombo(reason);b.projectiles=[];b.residual=[];b.reactions=[];b.plan=null;b.move=null;b.locked=false;b.targetId=null;b.hitTimes.clear();b.hitSteps.clear();b.windTrail=[];if(reason!=='complete')b.tactics.path=[];}
 function pendingPhase(){return (b.hp<=b.maxHp*.33?3:b.hp<=b.maxHp*.66?2:1)>b.phase;}
 function idleGap(){return config.pressureAI?PRESSURE.gap[b.phase]:1.5;}
 function nextComboMove(){const c=b.combo;if(!c||pendingPhase())return null;return c.moves.slice(c.index+1).find(id=>allowed(id,c.force))||null;}
 function prepareRecovery(m){const next=nextComboMove();b.recoveryKind=next?'link':'opening';b.recoverFor=next?PRESSURE.link[b.phase]:recovery(m);if(next){b.combo.weaveGoal=null;b.combo.path=[];emit('comboLink',{comboId:b.combo.id,pattern:b.combo.pattern,move:b.move,next,duration:b.recoverFor});}state('recovery');}
 function startCombo(pattern,p,force=false){
  const spec=COMBOS[pattern];if(!spec||b.combo||b.move||b.state!=='approach'||!p||!force&&spec.phase>b.phase)return false;
  const moves=spec.moves.filter(id=>allowed(id,force)).slice(0,b.phase+1);if(moves.length<2)return false;
  b.combo={id:b.id+':combo:'+ ++b.comboSerial,pattern,moves,index:0,targetId:p.id||'player',force,side:rng()<.5?-1:1,weaveGoal:null,path:[]};
  emit('comboStart',{comboId:b.combo.id,pattern,name:spec.th,moves:[...moves],phase:b.phase});
  if(!startMove(moves[0],p,force)){stopCombo('noValidOpener');return false;}
  return true;
 }
 function continueCombo(p){
  const c=b.combo,next=nextComboMove();if(!c||!next||c.targetId!==(p.id||'player'))return false;
  c.index=c.moves.indexOf(next,c.index+1);c.weaveGoal=null;c.path=[];
  // Preserve earlier projectiles, residuals and their cast-specific hit ledgers.
  b.move=null;b.plan=null;b.locked=false;state('approach');
  if(startMove(next,p,c.force))return true;stopCombo('followupUnavailable');return false;
 }
 function weave(p,dt){
  const c=b.combo;if(!c||b.locked&&b.state==='windup')return;
  b.tactics.weaving=true;b.tactics.mode='windStep';
  if(!c.weaveGoal){const bearing=Math.atan2(b.y-p.y,b.x-p.x),distance=Math.hypot(p.x-b.x,p.y-b.y),range=clamp(distance,125*k,205*k);for(let j=0;j<10;j++){const a=bearing+c.side*(.65+j*.12),z=clampPoint({x:p.x+Math.cos(a)*range,y:p.y+Math.sin(a)*range},R+3);if(free(z)){const path=route(z);if(path.length){c.weaveGoal=z;c.path=path;break;}}}}
  while(c.path.length&&Math.hypot(c.path[0].x-b.x,c.path[0].y-b.y)<4*k)c.path.shift();
  const z=c.path[0];if(!z)return;const d=Math.hypot(z.x-b.x,z.y-b.y),step=Math.min(d,PRESSURE.weaveSpeed*k*dt),v=movement({x:b.x+(z.x-b.x)/(d||1)*step,y:b.y+(z.y-b.y)/(d||1)*step});if(v.hit){c.weaveGoal=null;c.path=[];c.side*=-1;}
 }
 function interrupt(reason,opening=1.4){if(b.dead)return;const m=MOVES[b.move],remain=['recovery','stagger'].includes(b.state)?b.recoverFor-b.elapsed:0,wait=(b.state==='active'||b.recoveryKind==='link')&&m?recovery(m):0,old=b.move;clear(reason);b.posture=0;b.recoverFor=Math.max(opening,remain,wait);state('stagger');emit('stagger',{reason,move:old,duration:b.recoverFor,x:b.x,y:b.y});}
 function cancelMove(reason='hostCancel'){if(b.dead)return false;const m=MOVES[b.move],wait=b.state==='active'&&m||b.recoveryKind==='link'&&m?recovery(m):['recovery','stagger'].includes(b.state)?Math.max(.8,b.recoverFor-b.elapsed):.8;clear(reason);b.suspended=['sceneExit','targetDefeated'].includes(reason);if(b.suspended)for(const q of b.obstacles)breakPillar(q,reason);b.recoverFor=Math.max(.8,wait);state('recovery');emit('cancel',{reason,suspended:b.suspended});return true;}
 function resume(){if(b.dead)return false;b.suspended=false;return true;}
 function coreOpen(){return b.parts.wingL===0&&b.parts.wingR===0||b.time<b.coreUntil;}
 function allowed(id,force=false){const m=MOVES[id];if(!m||b.dead||b.suspended)return false;if(!force&&(b.phase<m.phase||m.maxPhase&&b.phase>m.maxPhase||b.time<(b.cooldowns[id]||0)))return false;if(id==='tailWhip'&&b.parts.tail===0)return false;if(['wingBuffet','windClap'].includes(id)&&b.parts.wingL===0&&b.parts.wingR===0)return false;if(m.ultimate&&(b.ultimateUses||b.parts.wingL===0&&b.parts.wingR===0))return false;return true;}
 function growPlan(p){const old=b.obstacles.find(q=>q.active&&q.hp<config.pillarHp);if(old)return {...old,repair:true};if(b.obstacles.filter(q=>q.active).length>=3)return null;const a=Math.atan2(p.y-b.y,p.x-b.x);for(let i=0;i<24;i++){const c=clampPoint({x:p.x+Math.cos(a+i*TAU/24)*100,y:p.y+Math.sin(a+i*TAU/24)*100},40);if(free(c,42)&&Math.hypot(c.x-b.x,c.y-b.y)>R+32&&Math.hypot(c.x-p.x,c.y-p.y)>60)return {...c,repair:false};}return null;}
 function eyeRoute(p){const r=85,origin=findFree(p,r+4)||findFree({x:bounds.cx,y:bounds.cy},r+4);if(!origin)return null;const speed=Math.min(110,.85*config.playerWalkSpeed),length=Math.min(95,speed*3.2);for(let i=0;i<24;i++){const a=i*TAU/24,end={x:origin.x+Math.cos(a)*length,y:origin.y+Math.sin(a)*length};if(pathFree(origin,end,r+4))return {from:origin,to:end,speed:length/3.2,r,path:capsule(origin.x,origin.y,end.x,end.y,r)};}return {from:origin,to:origin,speed:0,r,path:circle(origin.x,origin.y,r)};}
 function makePlan(id,p){const m=MOVES[id],a=['wingBuffet','tailWhip'].includes(id)?b.angle:Math.atan2(p.y-b.y,p.x-b.x),q={from:{x:b.x,y:b.y},aim:a,target:{x:p.x,y:p.y},strikes:[],shots:[],fired:[],duration:m.active};
 const strike=(at,shape,damage,step,parryable=false)=>q.strikes.push({at,shape,damage,step,parryable});
 if(id==='talonRake')strike(.06,sector(b.x,b.y,150*k,a,.85),24,0,true);
 if(id==='wingBuffet')for(const side of [-1,1])if(b.parts[side<0?'wingL':'wingR']>0)strike(.06,sector(b.x,b.y,150*k,a+side*PI/2,.76),20,0,true);
 if(id==='tailWhip')strike(.07,sector(b.x,b.y,150*k,a+PI,PI/2),22,0,true);
 if(['diveStrike','tempestDive'].includes(id)){const length=(id==='diveStrike'?320*(b.parts.wingR===0?.8:1):312)*k;q.end=clampPoint({x:b.x+Math.cos(a)*length,y:b.y+Math.sin(a)*length},R);q.path=capsule(b.x,b.y,q.end.x,q.end.y,22*k);}
 if(id==='gustBurst'){strike(.05,circle(p.x,p.y,52*k),16,0);const z=clampPoint({x:p.x+Math.cos(a)*120*k,y:p.y+Math.sin(a)*120*k},52*k);strike(.45,circle(z.x,z.y,52*k),16,1);}
 if(id==='featherVolley')for(let i=0;i<5;i++)q.shots.push({at:i*.12,angle:a+(i-2)*PI*25/180,step:i,damage:12});
 if(id==='crystalPerch'){q.grow=growPlan(p);if(!q.grow)return null;if(!q.grow.repair)strike(.10,circle(q.grow.x,q.grow.y,24),10,0);}
 if(id==='windClap'){q.gap=a;q.origin={x:b.x,y:b.y};}
 if(id==='stormMark'){q.points=[{x:b.x,y:b.y}];const direction=a+PI/2;let previous=q.points[0];for(let i=0;i<3;i++){const raw=i===0?p:{x:p.x+Math.cos(direction)*(i===1?100:-100)*k,y:p.y+Math.sin(direction)*(i===1?100:-100)*k};let dx=raw.x-previous.x,dy=raw.y-previous.y,d=Math.hypot(dx,dy),max=config.diveSpeed*k*.4;if(d>max){dx*=max/d;dy*=max/d;}const z=clampPoint({x:previous.x+dx,y:previous.y+dy},R);q.points.push(z);previous=z;}}
 if(id==='featherStorm'){q.gap=a;q.origin={x:b.x,y:b.y};for(let step=0;step<3;step++){const gap=a+step*.40;for(let j=0;j<16;j++){const angle=gap+PI*70/360+(TAU-PI*70/180)*j/15;if(Math.abs(wrap(angle-gap))>=PI*70/360-EPS)q.shots.push({at:.05+step*.50,angle,step,damage:12});}}}
 if(id==='crosswind'){q.safe=findFree(clampPoint(p,110),100)||findFree({x:bounds.cx,y:bounds.cy},100);if(!q.safe)return null;q.laneCount=b.phase>=3&&b.parts.wingL>0?2:1;q.laneSign=b.sequence%2?1:-1;}
 if(id==='eyeOfTheStorm'){q.eye=eyeRoute(p);if(!q.eye)return null;}
 return q;
 }
 function lock(p){if(b.locked)return;const q=makePlan(b.move,p);if(!q){cancelMove('noValidPlan');return;}b.plan=q;b.locked=true;b.angle=q.aim;emit('lock',{move:b.move,x:b.x,y:b.y,plan:copy(q)});if(b.move==='crosswind')emit('windLaneWarn',{id:b.id+':lane:'+b.sequence,x:q.safe.x,y:q.safe.y,count:q.laneCount,safeWidth:70,locked:true,remaining:MOVES.crosswind.lock});}
 function startMove(id,p,force=false){if(!p||![p.x,p.y].every(Number.isFinite)||!allowed(id,force)||b.move||!['approach'].includes(b.state))return false;const q=makePlan(id,p);if(!q)return false;b.sequence++;b.move=id;b.plan=q;b.locked=false;b.targetId=p.id||'player';if(!b.combo){b.hitSteps.clear();b.hitTimes.clear();}const m=MOVES[id];b.cooldowns[id]=b.time+m.cooldown/(b.phase===3&&['featherVolley','gustBurst'].includes(id)?1.1:1);if(m.ultimate){b.ultimateUses++;b.locked=true;emit('eyeCharge',{x:q.eye.from.x,y:q.eye.from.y,r:q.eye.r,path:copy(q.eye.path),speed:q.eye.speed});}state('windup');if(b.combo)emit('comboStep',{comboId:b.combo.id,pattern:b.combo.pattern,move:id,step:b.combo.index+1,length:b.combo.moves.length});if(id==='crosswind')emit('windLaneWarn',{id:b.id+':lane:'+b.sequence,x:q.safe.x,y:q.safe.y,count:q.laneCount,safeWidth:70,locked:false,remaining:m.wind});emit('move',{move:id,wind:m.wind,active:m.active,recovery:recovery(m),lock:m.lock,x:b.x,y:b.y});return true;}
 function hit(p,s,damage,step,parryable=false,move=b.move,cast=b.sequence){if(!p||p.alive===false||p.invulnerable||!contains(s,p))return false;const target=p.id||'player',key=cast+':'+move+':'+target,tag=key+':'+step;if(b.hitSteps.has(tag)||b.time-(b.hitTimes.get(key)??-Infinity)<.35-EPS)return false;b.hitSteps.add(tag);b.hitTimes.set(key,b.time);emit('hit',{targetId:target,attackId:b.id+':'+cast+':'+move+':'+step+':'+target,move,damage,parryable,unblockable:false,element:'wind',x:p.x,y:p.y});return true;}
 function spawnProjectile(s){const q=b.plan,pr={id:b.id+':projectile:'+ ++b.projectileSerial,x:q.from.x,y:q.from.y,vx:Math.cos(s.angle)*360*k,vy:Math.sin(s.angle)*360*k,r:6*k,ttl:1.2,damage:s.damage,step:s.step,cast:b.sequence,move:b.move,targetId:b.targetId};b.projectiles.push(pr);emit('projectile',{...pr,angle:s.angle});}
 function updateProjectiles(dt,p){for(const q of b.projectiles){if(q.ttl<=0)continue;const from={x:q.x,y:q.y},to={x:q.x+q.vx*dt,y:q.y+q.vy*dt};let stop=1,blocked=null;for(const s of solids()){const t=entry(from,to,s,q.r+s.r);if(t!=null&&t<=stop){stop=t;blocked=s.id;}}let h=b.hooks.resolveProjectile?.({from:{...from},to:{...to},radius:q.r});if(h&&[h.x,h.y].every(Number.isFinite)&&h.hit){const len=Math.hypot(to.x-from.x,to.y-from.y),t=clamp(Math.hypot(h.x-from.x,h.y-from.y)/(len||1),0,1);if(t<=stop){stop=t;blocked=h.blockedBy??'host';}}const playerT=p&&p.id===q.targetId?entry(from,to,p,q.r+(p.r||0)):null;if(p&&p.id===q.targetId&&(playerT!=null&&playerT<stop-EPS||contains(circle(from.x,from.y,q.r),p))){hit(p,capsule(from.x,from.y,to.x,to.y,q.r),q.damage,q.step,false,q.move,q.cast);q.ttl=0;}else if(blocked){q.ttl=0;emit('projectileBlocked',{id:q.id,x:from.x+(to.x-from.x)*stop,y:from.y+(to.y-from.y)*stop,blockedBy:blocked});}else{q.x=to.x;q.y=to.y;q.ttl-=dt;if(Math.hypot(q.x-bounds.cx,q.y-bounds.cy)>bounds.r+20)q.ttl=0;}}b.projectiles=b.projectiles.filter(q=>q.ttl>0);}
 function ringShapes(q,t){const out=[],gap=PI*70/180;for(const [i,at] of [[0,.05],[1,.45]]){if(b.parts[i===0?'wingL':'wingR']===0||t<at||t>=at+.60)continue;const r=35*k+(t-at)/.60*255*k,n=38,trim=Math.asin(clamp((14+7*k+1)/(r||1),0,1)),half=gap/2+trim,span=TAU-half*2;for(let j=0;j<n;j++){const a=q.gap+half+span*j/n,c=q.gap+half+span*(j+1)/n;out.push(capsule(q.origin.x+Math.cos(a)*r,q.origin.y+Math.sin(a)*r,q.origin.x+Math.cos(c)*r,q.origin.y+Math.sin(c)*r,7*k,{step:i,damage:20,parryable:false}));}}return out;}
 function laneShapes(q,t){const out=[],w=35,half=35+14+w+2,offset=(t/1.4*2-1)*bounds.r*q.laneSign;for(let i=0;i<q.laneCount;i++){const fixed=(i===0?bounds.cx:bounds.cy)+offset,delta=fixed-(i===0?bounds.cx:bounds.cy),edge=Math.sqrt(Math.max(0,bounds.r*bounds.r-delta*delta)),center=i===0?bounds.cy:bounds.cx,g=i===0?q.safe.y:q.safe.x,lo=center-edge,hi=center+edge;for(const [a,z] of [[lo,Math.min(hi,g-half)],[Math.max(lo,g+half),hi]])if(z>a){const s=i===0?capsule(fixed,a,fixed,z,w):capsule(a,fixed,z,fixed,w);out.push({...s,step:0,damage:18,parryable:false,direction:i===0?{x:q.laneSign,y:0}:{x:0,y:q.laneSign},speed:bounds.r*2/1.4,safeWidth:70,safeCenter:q.safe});}}return out;}
 function eyeAt(t){const q=b.plan?.eye;if(!q)return null;const f=clamp(t/3.2,0,1);return {x:q.from.x+(q.to.x-q.from.x)*f,y:q.from.y+(q.to.y-q.from.y)*f,r:q.r,speed:q.speed};}
 function activeShapes(){if(b.state!=='active'||!b.plan)return [];const q=b.plan,t=b.elapsed,id=b.move,out=[];for(const s of q.strikes)if(t+EPS>=s.at&&t<s.at+.09)out.push({...s.shape,step:s.step,damage:s.damage,parryable:s.parryable});if(['diveStrike','tempestDive'].includes(id)&&q.lastSweep)out.push({...q.lastSweep,step:0,damage:30,parryable:false});if(id==='stormMark'&&q.lastSweep&&q.leg>=0)out.push({...q.lastSweep,step:q.leg,damage:MOVES.stormMark.damages[q.leg],parryable:false});if(id==='windClap')out.push(...ringShapes(q,t));if(id==='crosswind')out.push(...laneShapes(q,t));if(id==='eyeOfTheStorm'){const times=[0,.7,1.4,2.1,3];for(let i=0;i<5;i++)if(t+EPS>=times[i]&&t<times[i]+.08)out.push(circle(bounds.cx,bounds.cy,bounds.r,{step:i,damage:i===4?22:8,parryable:i===4,outsideEye:eyeAt(t)}));}return out;}
 function active(dt,p){const q=b.plan,id=b.move,t=b.elapsed,m=MOVES[id];
 if(['diveStrike','tempestDive'].includes(id)){const dx=q.end.x-b.x,dy=q.end.y-b.y,d=Math.hypot(dx,dy),distance=Math.min(d,config.diveSpeed*k*dt);const v=movement({x:b.x+dx/(d||1)*distance,y:b.y+dy/(d||1)*distance},true);q.lastSweep=capsule(v.from.x,v.from.y,v.to.x,v.to.y,22*k);if(v.hit){interrupt('diveCollision',1.8);return;}}
 if(id==='stormMark'){q.lastSweep=null;q.leg=-1;for(let i=0;i<3;i++){const local=t-i*.7;if(local>=0&&local<=.4+EPS){const a=q.points[i],z=q.points[i+1],f=clamp(local/.4,0,1),to={x:a.x+(z.x-a.x)*f,y:a.y+(z.y-a.y)*f};b.angle=Math.atan2(z.y-a.y,z.x-a.x);const v=movement(to,true);q.lastSweep=capsule(v.from.x,v.from.y,v.to.x,v.to.y,24*k);q.leg=i;if(v.hit){interrupt('diveCollision',1.8);return;}break;}}}
 for(let i=0;i<q.shots.length;i++)if(!q.fired.includes(i)&&t+EPS>=q.shots[i].at){q.fired.push(i);spawnProjectile(q.shots[i]);}
 if(id==='crystalPerch'&&!q.grown&&t+EPS>=.1){q.grown=true;if(q.grow.repair){const old=b.obstacles.find(s=>s.id===q.grow.id&&s.active);if(old){old.hp=config.pillarHp;emit('pillarRaise',{...old,repair:true});}}else{const obj={id:b.id+':pillar:'+b.sequence,x:q.grow.x,y:q.grow.y,r:24,hp:config.pillarHp,active:true,kind:'pillar'};b.ownedIds.add(obj.id);b.obstacles.push(obj);emit('pillarRaise',{...obj,repair:false});}}
 for(const s of activeShapes()){if(s.outsideEye){if(Math.hypot(p.x-s.outsideEye.x,p.y-s.outsideEye.y)+(p.r||0)>s.outsideEye.r)hit(p,s,s.damage,s.step,s.parryable);}else hit(p,s,s.damage,s.step,s.parryable);if(['wingBuffet','tailWhip'].includes(id))for(const obj of b.obstacles)if(obj.active&&contains(s,obj))breakPillar(obj,'sweep');}
 if(t+EPS>=m.active){if(id==='tempestDive')b.residual.push({...q.path,move:id,damage:10,step:1,cast:b.sequence,ttl:1.2,targetId:b.targetId});prepareRecovery(m);}
 }
 function choosePressure(p){
  const t=b.tactics,d=Math.hypot(p.x-b.x,p.y-b.y)/k,bearing=Math.abs(wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle));
  if(b.phase===3&&allowed('eyeOfTheStorm')){t.reason='sendFinalSignal';return startMove('eyeOfTheStorm',p);}
  const rear=(t.rearQueued||bearing>2)&&d<180,side=(t.sideQueued||bearing>.6)&&d<160;
  const reason=t.coverFor>4?'flushCover':rear?'rearReversal':side?'flankReversal':d>245?'pursueEscape':'stormAssault';
  const candidates=[];
  for(const [id,spec]of Object.entries(COMBOS)){
   if(spec.phase>b.phase||!allowed(spec.moves[0]))continue;
   if(id==='rearReversal'&&!rear||id==='talonReversal'&&d>155)continue;
   const usable=spec.moves.filter(move=>allowed(move)).slice(0,b.phase+1);if(usable.length<2)continue;
   let score=spec.phase*18+usable.length*12+(id===t.lastCombo?-38:0)+rng()*8;
   if(reason==='flushCover'&&['crossingGale','razorTyphoon'].includes(id))score+=60;
   if(rear&&id==='rearReversal'||side&&id==='talonReversal')score+=75;
   if(d>245&&['shearPursuit','tempestLattice','razorCircuit'].includes(id))score+=30;
   candidates.push({id,score});
  }
  candidates.sort((a,c)=>c.score-a.score);
  for(const q of candidates)if(startCombo(q.id,p)){t.reason=reason;t.lastCombo=q.id;t.rearQueued=false;t.sideQueued=false;emit('aiDecision',{pattern:q.id,move:b.move,reason});return true;}
  const fallback=['gustBurst','featherVolley','diveStrike','talonRake','windClap','crosswind','featherStorm','tempestDive','stormMark','wingBuffet','tailWhip','crystalPerch'];
  for(const id of fallback)if(allowed(id)&&(d<180||!['talonRake','wingBuffet','tailWhip'].includes(id))&&startMove(id,p)){t.reason='pressureFallback';return true;}
  return false;
 }
 function choose(p){if(config.pressureAI)return choosePressure(p);const d=Math.hypot(p.x-b.x,p.y-b.y),side=Math.abs(wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle)),t=b.tactics;let list=Object.keys(MOVES).filter(id=>allowed(id));if(d>180*k)list=list.filter(id=>!['talonRake','wingBuffet','tailWhip'].includes(id));if(t.coverFor>4&&b.phase>=2){const id=allowed('crosswind')?'crosswind':'stormMark';if(allowed(id)){t.reason='pillarCamper';return startMove(id,p);}}if(b.phase===3&&allowed('eyeOfTheStorm')){t.reason='sendFinalSignal';return startMove('eyeOfTheStorm',p);}if((t.rearQueued||t.backFor>2.5)&&allowed('tailWhip')){t.rearQueued=false;t.reason='rearCounter';return startMove('tailWhip',p);}if((t.sideQueued||t.closeFor>2.5&&side>.55)&&allowed('wingBuffet')){t.sideQueued=false;t.reason='sideCounter';return startMove('wingBuffet',p);}if(!list.length)return false;const id=list[Math.floor(rng()*list.length)];t.reason='guardSignal';emit('aiDecision',{move:id,reason:t.reason});return startMove(id,p);}
 function walk(p,dt){const t=b.tactics,d=Math.hypot(p.x-b.x,p.y-b.y),a=Math.atan2(p.y-b.y,p.x-b.x);b.angle+=clamp(wrap(a-b.angle),-dt*1.8,dt*1.8);const retreat=b.time<t.retreatUntil;let goal=retreat||d<140?{x:b.x-Math.cos(a)*90,y:b.y-Math.sin(a)*90}:d>230?{x:p.x-Math.cos(a)*185,y:p.y-Math.sin(a)*185}:{x:b.x+Math.cos(a+t.side*PI/2)*85,y:b.y+Math.sin(a+t.side*PI/2)*85};goal=findFree(goal);if(!goal)return;if(b.time>=t.repathAt||!t.path.length){t.path=route(goal);t.repathAt=b.time+.5;}while(t.path.length&&Math.hypot(t.path[0].x-b.x,t.path[0].y-b.y)<5)t.path.shift();const z=t.path[0];if(z){const dist=Math.hypot(z.x-b.x,z.y-b.y),step=Math.min(dist,config.speed*k*dt),v=movement({x:b.x+(z.x-b.x)/(dist||1)*step,y:b.y+(z.y-b.y)/(dist||1)*step});if(v.hit){t.repathAt=0;t.side*=-1;}}}
 function tick(input){if(b.dead||b.suspended)return;b.time+=STEP;b.elapsed+=STEP;b.moving=0;b.tactics.weaving=false;b.windTrail=b.windTrail.filter(q=>b.time-q.time<.32);const p=input.player;setEnvironment(input.world);if(!p||p.alive===false||![p.x,p.y].every(Number.isFinite)){if(b.move||p?.alive===false)cancelMove(p?.alive===false?'targetDefeated':'targetUnavailable');return;}const target=p.id||'player';if(b.targetId&&b.targetId!==target||b.lastPlayer&&b.lastPlayer.id!==target&&(b.move||b.projectiles.length||b.residual.length||b.reactions.length)){cancelMove('targetChanged');b.lastPlayer=null;return;}b.lastPlayer={id:target,x:p.x,y:p.y,r:p.r||14};if(b.combo&&(input.manual||!config.pressureAI)){cancelMove(input.manual?'manualPractice':'pressureDisabled');return;}
 const d=Math.hypot(p.x-b.x,p.y-b.y),side=Math.abs(wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle));b.tactics.closeFor=d<160&&side>.55?b.tactics.closeFor+STEP:0;b.tactics.backFor=d<170&&side>2?b.tactics.backFor+STEP:0;b.tactics.coverFor=b.obstacles.some(q=>q.active&&entry(b,p,q,q.r+5)!=null)?b.tactics.coverFor+STEP:0;
 if(b.tactics.backFor>2.5)b.tactics.rearQueued=true;if(b.tactics.closeFor>2.5)b.tactics.sideQueued=true;b.posture=Math.max(0,b.posture-STEP*6);updateProjectiles(STEP,p);for(const q of b.residual){if(q.targetId===target)hit(p,q,q.damage,q.step,false,q.move,q.cast);q.ttl-=STEP;}b.residual=b.residual.filter(q=>q.ttl>0);for(const q of b.reactions)if(b.time+EPS>=q.at)hit(p,q.shape,q.damage,0,false,q.move,q.cast);b.reactions=b.reactions.filter(q=>b.time<q.at+.08);
 if(b.state==='phaseRoar'){if(b.elapsed+EPS>=1.2){state('approach');b.nextAt=b.time+idleGap();}return;}
 if(['recovery','stagger'].includes(b.state)){if(b.recoveryKind==='link'&&pendingPhase()){stopCombo('phasePending');b.recoverFor=recovery(MOVES[b.move]);}if(b.combo&&b.recoveryKind==='link')weave(p,STEP);if(b.elapsed+EPS>=b.recoverFor){if(b.recoveryKind==='link'){const previous=b.move,spent=b.elapsed,full=recovery(MOVES[previous]);if(continueCombo(p))return;b.move=previous;b.plan=null;b.recoveryKind='opening';b.recoverFor=Math.max(.8,full-spent);state('recovery');return;}clear('complete');state('approach');b.nextAt=b.time+idleGap();}return;}
 if(b.state==='approach'){depenetrate();const phase=b.hp<=b.maxHp*.33?3:b.hp<=b.maxHp*.66?2:1;if(phase>b.phase){b.phase++;state('phaseRoar');emit('phase',{phase:b.phase,x:b.x,y:b.y});return;}if(input.manual||!config.autoAI)return;if(b.tactics.retreatQueued){b.tactics.retreatQueued=false;b.tactics.retreatUntil=b.time+1.5;b.tactics.reason='wingPressureRetreat';}if(b.time<b.tactics.retreatUntil){walk(p,STEP);return;}if(b.time+EPS>=b.nextAt&&choose(p))return;walk(p,STEP);return;}
 if(b.state==='windup'){const m=MOVES[b.move];if(!b.locked){if(b.combo){weave(p,STEP);const preview=makePlan(b.move,p);if(preview)b.plan=preview;}if(!['wingBuffet','tailWhip'].includes(b.move))b.angle+=clamp(wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle),-STEP*3,STEP*3);if(b.elapsed+EPS>=m.wind-m.lock)lock(p);}if(b.state==='windup'&&b.elapsed+EPS>=m.wind){state('active');emit('attack',{move:b.move,x:b.x,y:b.y});if(b.move==='crosswind')emit('windLaneRelease',{x:b.plan.safe.x,y:b.plan.safe.y,count:b.plan.laneCount});}return;}
 if(b.state==='active')active(STEP,p);
 }
 function update(dt,input={}){if(Number.isFinite(dt)&&dt>0){b.acc+=Math.min(dt,.25);while(b.acc+EPS>=STEP){tick(input);Motion?.step(b,STEP);b.acc-=STEP;if(Math.abs(b.acc)<EPS)b.acc=0;}}const es=b.events;b.events=[];return es;}
 function takeHit(h={}){if(b.dead||!Number.isFinite(h.damage)||h.damage<=0)return {accepted:false,damage:0};if(h.id!=null){if(b.seen.has(h.id))return {accepted:false,damage:0};b.seen.add(h.id);b.seenOrder.push(h.id);if(b.seenOrder.length>512)b.seen.delete(b.seenOrder.shift());}if(h.objectId!=null){const obj=b.obstacles.find(q=>q.id===h.objectId&&q.active);if(!obj)return {accepted:false,damage:0,reason:'objectUnavailable'};const damage=Math.min(obj.hp,h.damage);obj.hp-=damage;if(obj.hp<=0)breakPillar(obj,'playerHit');return {accepted:true,damage,objectId:obj.id,hp:obj.hp};}if(h.part==='pillar')return {accepted:false,damage:0,reason:'objectIdRequired'};
 const part=h.part||'body',mult=b.parts.core===0?1.3:Object.values(b.parts).some(v=>v===0)?1.2:1,damage=Math.min(b.hp,h.damage*mult);b.hp-=damage;let broke=false;if(Object.hasOwn(b.parts,part)&&b.parts[part]>0&&(part!=='core'||coreOpen())){b.parts[part]=Math.max(0,b.parts[part]-h.damage);broke=b.parts[part]===0;if(broke){if(part!=='core')b.coreUntil=b.time+3;emit('partBreak',{part,x:b.x,y:b.y});}}emit('damaged',{damage,part,hp:b.hp});if(b.hp<=0){b.hp=0;b.dead=true;clear('death');for(const obj of b.obstacles)breakPillar(obj,'death');state('dead');emit('death',{x:b.x,y:b.y});return {accepted:true,damage,part,partBroken:broke};}
 b.posture+=Number.isFinite(h.stagger)?Math.max(0,h.stagger):0;if(broke){interrupt('partBreak',part==='core'?2:part==='tail'?1.6:1.4);if(part==='tail'){const cast=++b.sequence;b.reactions.push({at:b.time+STEP,shape:circle(b.x,b.y,110*k),damage:14,move:'tailShatter',cast});emit('tailShatter',{x:b.x,y:b.y,r:110*k});}}else if(b.posture>=config.staggerLimit)interrupt('posture',1.4);else if(['wingL','wingR'].includes(part)){b.wingPressure=b.wingPressure.filter(q=>b.time-q.time<=3);b.wingPressure.push({part,time:b.time});if(b.wingPressure.filter(q=>q.part===part).length>=3){b.tactics.retreatQueued=true;b.tactics.reason='wingPressureRetreat';b.wingPressure=[];emit('wingRetreat',{part,x:b.x,y:b.y,damage:0});}}
 return {accepted:true,damage,part,partBroken:broke};
 }
 function legacyHurtboxes(){if(b.dead)return [];const shrunk=['diveStrike','tempestDive'].includes(b.move)&&b.state==='active'&&b.elapsed<.3,s=shrunk?.72:1,out=[circle(b.x,b.y,R*s,{part:'body'})];const local=(f,w)=>({x:b.x+(Math.cos(b.angle)*f-Math.sin(b.angle)*w)*k,y:b.y+(Math.sin(b.angle)*f+Math.cos(b.angle)*w)*k});for(const [f,w,r,part]of [[47,0,20,'head'],[-43,0,23,'tail'],[4,-53,24,'wingL'],[4,53,24,'wingR'],[0,-88,22,'wingL'],[0,88,22,'wingR']])if(!Object.hasOwn(b.parts,part)||b.parts[part]>0){const z=local(f,w*s);out.push(circle(z.x,z.y,r*k*s,{part}));}if(coreOpen()&&b.parts.core>0)out.unshift(circle(b.x,b.y,22*k,{part:'core'}));return out;}
 function getHurtboxes(){if(b.dead)return [];if(!Motion)return legacyHurtboxes();const rig=solveRig(b),k=config.scale,shrunk=['diveStrike','tempestDive'].includes(b.move)&&b.state==='active'&&b.elapsed<.3,z=shrunk?.72:1,out=[circle(b.x,b.y,R*z,{part:'body'})],head={x:rig.head.x+Math.cos(rig.head.angle)*18*k,y:rig.head.y+Math.sin(rig.head.angle)*18*k};out.push(circle(head.x,head.y,20*k*z,{part:'head'}));if(b.parts.tail>0){const q=Motion.mapTail(rig,768,835);out.push(circle(q.x,q.y,23*k*z,{part:'tail'}));}for(const side of ['L','R'])if(b.parts['wing'+side]>0)for(const [x,y,r]of [[385,445,24],[165,445,22]]){const q=Motion.mapWing(rig,side,side==='L'?x:1536-x,y);out.push(circle(q.x,q.y,r*k*z,{part:'wing'+side}));}if(coreOpen()&&b.parts.core>0)out.unshift(circle(rig.body.x,rig.body.y,22*k,{part:'core'}));return out;}
 function getObstacles(){return copy(b.obstacles.filter(q=>q.active));}
 function getHazards(){const out=[];if(b.plan?.eye&&['windup','active'].includes(b.state)){const f=b.state==='windup'?clamp(b.elapsed/MOVES.eyeOfTheStorm.wind,0,1):1,e=b.state==='windup'?{x:bounds.cx+(b.plan.eye.from.x-bounds.cx)*f,y:bounds.cy+(b.plan.eye.from.y-bounds.cy)*f,r:bounds.r+(85-bounds.r)*f}:eyeAt(b.elapsed);out.push({...circle(bounds.cx,bounds.cy,bounds.r),id:b.id+':wall:'+b.sequence,move:'eyeOfTheStorm',owner:'windWall',stage:b.state,locked:true,progress:f,damaging:false,visualOnly:true,outsideEye:e,remaining:Math.max(0,MOVES.eyeOfTheStorm.wind+MOVES.eyeOfTheStorm.active-(b.state==='windup'?b.elapsed:MOVES.eyeOfTheStorm.wind+b.elapsed))});}if(b.state==='active'&&b.plan)for(const s of activeShapes())out.push({...s,id:b.id+':hazard:'+b.sequence+':'+s.step+':'+out.length,move:b.move,stage:'active',locked:true,progress:1,damaging:true,remaining:Math.max(0,MOVES[b.move].active-b.elapsed)});for(const q of b.projectiles)out.push({...circle(q.x,q.y,q.r),...q,type:'circle',stage:'active',locked:true,progress:1,damaging:true,projectile:true,remaining:q.ttl});for(const q of b.residual)out.push({...q,stage:'active',locked:true,progress:1,damaging:true,remaining:q.ttl});for(const q of b.reactions)out.push({...q.shape,move:q.move,damage:q.damage,stage:'active',locked:true,progress:1,damaging:true,remaining:Math.max(0,q.at+.08-b.time)});return copy(out);}
 function getHitboxes(){return getHazards().filter(q=>q.damaging);}
 function getTelegraphs(){if(!b.plan||b.dead||b.suspended||!['windup','active'].includes(b.state))return [];const q=b.plan,m=MOVES[b.move],base={move:b.move,locked:b.locked,progress:b.state==='windup'?clamp(b.elapsed/m.wind,0,1):1,parryable:m.parryable},out=[];if(b.state==='windup'){for(const s of q.strikes)out.push({...s.shape,...base,step:s.step,parryable:s.parryable});if(q.path)out.push({...q.path,...base});if(b.move==='featherVolley')for(const s of q.shots)out.push({...capsule(q.from.x,q.from.y,q.from.x+Math.cos(s.angle)*400*k,q.from.y+Math.sin(s.angle)*400*k,6*k),...base});if(b.move==='crystalPerch'&&q.grow.repair)out.push({...circle(q.grow.x,q.grow.y,24),...base,nonDamaging:true});}
 if(q.points)for(let i=0;i<3;i++)if(b.state==='windup'||b.elapsed<i*.7+.4)out.push({...capsule(q.points[i].x,q.points[i].y,q.points[i+1].x,q.points[i+1].y,24*k),...base,step:i,label:String(i+1)});
 if(b.move==='windClap'||b.move==='featherStorm'){const gap=q.gap+(b.move==='featherStorm'&&b.state==='active'?Math.min(2,Math.floor(Math.max(0,b.elapsed-.05)/.5))*.4:0);out.push({...sector(q.from.x,q.from.y,290*k,gap,PI*70/360),...base,safe:true},{...sector(q.from.x,q.from.y,290*k,gap+PI,PI-PI*70/360),...base});}
 if(b.move==='crosswind'){out.push(...laneShapes(q,b.state==='windup'?.35:b.elapsed).map(s=>({...s,...base})),{...circle(q.safe.x,q.safe.y,50),...base,safe:true,safeWidth:70});}
 if(q.eye){const e=eyeAt(b.state==='windup'?0:b.elapsed);out.push({...q.eye.path,...base,safe:true,path:true},{...circle(e.x,e.y,e.r),...base,safe:true,eye:true,speed:q.eye.speed});}
 return copy(out);}
 function snapshot(){return copy({id:b.id,x:b.x,y:b.y,angle:b.angle,hp:b.hp,maxHp:b.maxHp,phase:b.phase,state:b.state,elapsed:b.elapsed,time:b.time,move:b.move,locked:b.locked,parts:b.parts,coreOpen:coreOpen(),ultimateUses:b.ultimateUses,combo:b.combo,recoveryKind:b.recoveryKind,windTrail:b.windTrail,dead:b.dead,suspended:b.suspended,plan:b.plan,tactics:b.tactics,projectiles:b.projectiles,obstacles:getObstacles(),hazards:getHazards(),rng:b.rng});}
 Object.assign(b,{update,takeHit,getHurtboxes,getHitboxes,getTelegraphs,getHazards,getObstacles,snapshot,cancelMove,resume,setEnvironment,startMove,startCombo});
 setEnvironment(o.world);depenetrate();const initial=findFree({x:bounds.cx+120,y:bounds.cy-80},40);if(initial&&Math.hypot(initial.x-b.x,initial.y-b.y)>R+30){const obj={id:b.id+':pillar:initial',x:initial.x,y:initial.y,r:24,hp:config.pillarHp,active:true,kind:'pillar'};b.ownedIds.add(obj.id);b.obstacles.push(obj);}Motion?.attach(b);return b;
}
function solveRig(b){if(Motion)return Motion.pose(b);const wind=b.state==='windup',active=b.state==='active',m=MOVES[b.move],t=m?clamp(b.elapsed/(wind?m.wind:m.active),0,1):0,brace=wind?Math.sin(t*PI/2):0,flap=Math.sin(b.time*(b.tactics.weaving?9:3.4))*(b.tactics.weaving?.12:.05);let fold=0,swing=0;if(['diveStrike','tempestDive','stormMark'].includes(b.move))fold=wind?brace*.45:active?.7:0;if(['windClap','eyeOfTheStorm'].includes(b.move))swing=wind?-brace*.2:active?Math.sin(t*PI*2)*.25:0;if(b.move==='wingBuffet')swing=wind?-.3*brace:active?Math.sin(t*PI)*.55:0;if(b.tactics.weaving)fold=Math.max(fold,.22);const local=(f,w,a=0)=>({x:b.x+(Math.cos(b.angle)*f-Math.sin(b.angle)*w)*b.config.scale,y:b.y+(Math.sin(b.angle)*f+Math.cos(b.angle)*w)*b.config.scale,angle:b.angle+a});return {body:local(0,0),neck:local(16.72-brace*1.5,0,-brace*.03),head:local(29.57-brace*3,0,wind?-.05*brace:0),tail:local(-38,0,Math.sin(b.time*2)*.08+(b.move==='tailWhip'&&active?Math.sin(t*PI)*.9:0)),wingL:local(21.47,-22.18,-fold-swing+flap),wingR:local(21.47,22.18,fold+swing-flap),talonL:local(-19,-23,(b.move==='talonRake'?wind?brace*.35:active?-Math.sin(t*PI)*.6:0:0)),talonR:local(-19,23,(b.move==='talonRake'?wind?-brace*.35:active?Math.sin(t*PI)*.6:0:0)),brace,fold,glow:b.move==='eyeOfTheStorm'?wind?.4+.6*t:1:.25};}
for(const m of Object.values(MOVES))Object.freeze(m);Object.freeze(MOVES);
return {VERSION:'1.3.0',STEP,DEFAULTS:Object.freeze(DEFAULTS),PARTS:Object.freeze(PARTS),MOVES,COMBOS,PRESSURE,create,solveRig,geometry:{contains,nearest,entry,circle,capsule,sector}};
});

;
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./stormtalon_motion.js'));else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.StormtalonMesh=factory(root.BIOHunter.StormtalonMotion);}})(typeof globalThis!=='undefined'?globalThis:this,function(Motion){
'use strict';
function makeRenderer(image,pieces,canvasFactory){
 const factory=canvasFactory||((w,h)=>{const c=typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(w,h);c.width=w;c.height=h;return c;});
 const textures={},meshes={};let calls=0,inverted=0,minJacobian=Infinity;
 function texture(id,names,rect){const c=factory(rect.w,rect.h),ctx=c.getContext('2d');ctx.fillStyle='#fff';for(const name of names){const p=pieces[name];ctx.beginPath();p.poly.forEach(([x,y],i)=>i?ctx.lineTo(x-rect.x,y-rect.y):ctx.moveTo(x-rect.x,y-rect.y));ctx.closePath();ctx.fill();}ctx.globalCompositeOperation='source-in';ctx.drawImage(image,0,0,image.width,image.height,-rect.x,-rect.y,1536,1024);ctx.globalCompositeOperation='source-over';textures[id]={image:c,rect};}
 for(const side of ['L','R'])texture('wing'+side,['wing'+side,...Array.from({length:8},(_,i)=>'feather'+side+i)],{x:side==='L'?0:851,y:240,w:685,h:460});
 texture('tail',['tail'],{x:600,y:686,w:336,h:261});
 function grid(id,xs,ys,mirror=false){const rect=textures[id].rect,vertices=[],triangles=[];for(const y of ys)for(const x of xs){const sourceX=mirror?1536-x:x;vertices.push({x:sourceX,y,u:sourceX-rect.x,v:y-rect.y});}for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){const a=j*xs.length+i,z=a+1,c=a+xs.length,d=c+1;triangles.push({ids:[a,z,d],column:xs[i]},{ids:[a,d,c],column:xs[i]});}meshes[id]={vertices,triangles};}
 grid('wingL',Motion.REST.wingGridX,Motion.REST.wingGridY);grid('wingR',Motion.REST.wingGridX,Motion.REST.wingGridY,true);grid('tail',[600,656,712,768,824,880,936],[686,730,790,850,900,947]);
 function triangle(ctx,texture,uv,p,pad){
  const [u0,u1,u2]=uv,[p0,p1,p2]=p,du1=u1.u-u0.u,dv1=u1.v-u0.v,du2=u2.u-u0.u,dv2=u2.v-u0.v,den=du1*dv2-du2*dv1;
  const dx1=p1.x-p0.x,dy1=p1.y-p0.y,dx2=p2.x-p0.x,dy2=p2.y-p0.y,jac=(dx1*dy2-dx2*dy1)/den;
  if(!Number.isFinite(jac))return;minJacobian=Math.min(minJacobian,jac);if(jac<=0)inverted++;
  const a=(dx1*dv2-dx2*dv1)/den,c=(dx2*du1-dx1*du2)/den,b=(dy1*dv2-dy2*dv1)/den,d=(dy2*du1-dy1*du2)/den,e=p0.x-a*u0.u-c*u0.v,f=p0.y-b*u0.u-d*u0.v;
  const cx=(p0.x+p1.x+p2.x)/3,cy=(p0.y+p1.y+p2.y)/3;
  ctx.save();ctx.beginPath();p.forEach((q,i)=>{const len=Math.hypot(q.x-cx,q.y-cy)||1,x=q.x+(q.x-cx)/len*pad,y=q.y+(q.y-cy)/len*pad;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(texture,0,0);ctx.restore();calls++;
 }
 function draw(ctx,id,rig,map,broken=false){const mesh=meshes[id],points=mesh.vertices.map(v=>map(v.x,v.y));for(const q of mesh.triangles){if(broken&&q.column<505)continue;triangle(ctx,textures[id].image,q.ids.map(i=>mesh.vertices[i]),q.ids.map(i=>points[i]),.18*rig.scale);}}
 function drawWing(ctx,rig,side,broken){draw(ctx,'wing'+side,rig,(x,y)=>Motion.mapWing(rig,side,x,y),broken);}
 function drawTail(ctx,rig){draw(ctx,'tail',rig,(x,y)=>Motion.mapTail(rig,x,y));}
 function beginFrame(){calls=0;inverted=0;minJacobian=Infinity;}
 function getStats(){return {mode:'hierarchical-wing-mesh',meshCount:3,triangles:calls,inverted,minJacobian:Number.isFinite(minJacobian)?minJacobian:null};}
 return {drawWing,drawTail,beginFrame,getStats,layout:{sourceSize:[1536,1024],hierarchy:['shoulder','elbow','wrist','primaryFeathers'],rest:Motion.REST,wingTriangles:meshes.wingL.triangles.length,tailTriangles:meshes.tail.triangles.length}};
}
return {VERSION:'1.3.0',makeRenderer};
});

;
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.StormtalonVFX=factory();}})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TAU=Math.PI*2,PI=Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const LAYOUT=Object.freeze({columns:4,rows:4,tileSize:256,wind:{gust:0,slash:4,wake:8,wall:12},crystal:{feather:0,impact:4,pillar:8,charge:12}});
function path(ctx,s){ctx.beginPath();if(s.type==='circle')ctx.arc(s.x,s.y,s.r,0,TAU);else if(s.type==='capsule'){const a=Math.atan2(s.by-s.ay,s.bx-s.ax);ctx.arc(s.bx,s.by,s.r,a-PI/2,a+PI/2);ctx.arc(s.ax,s.ay,s.r,a+PI/2,a+PI*1.5);ctx.closePath();}else if(s.type==='sector'){ctx.moveTo(s.x,s.y);ctx.arc(s.x,s.y,s.r,s.angle-s.half,s.angle+s.half);ctx.closePath();}}
function makeRenderer(options={}){
 const factory=options.canvasFactory||((w,h)=>{const c=typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(w,h);c.width=w;c.height=h;return c;}),frames={wind:[],crystal:[]},states=new WeakMap();let enabled=true,quality=clamp(options.quality??1,.4,1),drawCalls=0,tags=new Set();
 function setImages(images){for(const key of ['wind','crystal']){const image=images[key];if(!image?.width||!image?.height)throw TypeError('Decoded '+key+' atlas required');frames[key]=[];for(let i=0;i<16;i++){const c=factory(256,256),ctx=c.getContext('2d');ctx.drawImage(image,(i%4)*image.width/4,Math.floor(i/4)*image.height/4,image.width/4,image.height/4,0,0,256,256);
   // Runtime cell aperture prevents soft atlas glow bleeding across frame edges.
   const g=ctx.createRadialGradient(128,128,91,128,128,128);g.addColorStop(0,'#fff');g.addColorStop(.72,'#fff');g.addColorStop(1,'#fff0');ctx.globalCompositeOperation='destination-in';ctx.fillStyle=g;ctx.fillRect(0,0,256,256);ctx.globalCompositeOperation='source-over';frames[key].push(c);
  }}return true;}
 function ready(){return enabled&&frames.wind.length===16&&frames.crystal.length===16;}
 function state(b){let q=states.get(b);if(!q||b.time<q.lastTime-1e-6){q={casts:[],bursts:[],pillars:new Map(),seen:new Set(),serial:0,lastTime:b.time};states.set(b,q);}return q;}
 function observe(b,events){const s=state(b);s.lastTime=b.time;for(const e of events){const id=[e.type,e.time,e.attackId||e.id||'',e.part||'',e.move||''].join('|');if(s.seen.has(id))continue;s.seen.add(id);if(s.seen.size>512)s.seen.delete(s.seen.values().next().value);
   if(e.type==='move'){s.casts.push({move:e.move,windAt:e.time,activeAt:null,plan:b.move===e.move&&b.plan?JSON.parse(JSON.stringify(b.plan)):null,id:++s.serial});if(s.casts.length>12)s.casts.shift();}
   else if(e.type==='lock'){const c=s.casts.findLast(c=>c.move===e.move&&c.activeAt==null);if(c)c.plan=JSON.parse(JSON.stringify(e.plan));}
   else if(e.type==='attack'){const c=s.casts.findLast(c=>c.move===e.move&&c.activeAt==null);if(c){c.activeAt=e.time;if(!c.plan&&b.move===e.move&&b.plan)c.plan=JSON.parse(JSON.stringify(b.plan));}}
   else if(e.type==='cancel'||e.type==='death'){s.casts=[];s.bursts=[];if(e.type==='death'||e.suspended)s.pillars.clear();}
   else if(e.type==='stagger')s.casts=[];
   if(e.type==='pillarRaise')s.pillars.set(e.id,e.time);
   if(e.type==='pillarBreak')s.pillars.delete(e.id);
   const kind={hit:'hit',damaged:'spark',partBreak:'shatter',pillarBreak:'shatter',projectileBlocked:'spark',stagger:'clash'}[e.type];if(kind&&Number.isFinite(e.x)&&Number.isFinite(e.y)){let x=e.x,y=e.y;if(e.type==='partBreak'&&/^wing/.test(e.part)){const side=e.part==='wingL'?-1:1;x-=Math.sin(b.angle)*side*62*b.config.scale;y+=Math.cos(b.angle)*side*62*b.config.scale;}s.bursts.push({kind,x,y,at:e.time,angle:b.angle,id:++s.serial});if(s.bursts.length>64)s.bursts.shift();}
  }
  s.casts=s.casts.filter(c=>b.time-(c.activeAt??c.windAt)<9);s.bursts=s.bursts.filter(c=>b.time-c.at<.65);
 }
 function sprite(ctx,sheet,index,x,y,w,h,angle,alpha,tag){if(!ready()||alpha<=0||drawCalls>=144)return;const frame=frames[sheet][clamp(Math.floor(index),0,15)];if(!frame)return;ctx.save();ctx.translate(x,y);ctx.rotate(angle||0);ctx.globalAlpha*=clamp(alpha,0,1);ctx.drawImage(frame,-w/2,-h/2,w,h);ctx.restore();drawCalls++;tags.add(tag);}
 const frame=(age,period=.07)=>clamp(Math.floor(age/period),0,3),loop=t=>Math.floor(t*14)%4;
 function clipped(ctx,shape,fn){ctx.save();path(ctx,shape);ctx.clip();fn();ctx.restore();}
 function gust(ctx,x,y,r,age,alpha=1){if(age<0||age>.38)return;sprite(ctx,'wind',frame(age),x,y,r*2.6,r*2.6,age*.3,alpha*(1-age/.42),'groundGust');}
 function casts(ctx,b){const s=state(b),k=b.config.scale;for(const c of s.casts){const q=c.plan;if(!q)continue;
   if(c.activeAt==null){if(b.move===c.move&&b.state==='windup'){const progress=clamp(b.elapsed/(c.move==='eyeOfTheStorm'?2.4:1),0,1),size=(c.move==='eyeOfTheStorm'?90:48)*k;sprite(ctx,'crystal',12+loop(b.time),b.x,b.y,size,size,b.time*.65,.17+progress*.22,'charge');}continue;}
   const t=b.time-c.activeAt;
   for(const strike of q.strikes||[]){const age=t-strike.at;if(age<0||age>.32)continue;const v=strike.shape;if(v.type==='circle'&&c.move==='gustBurst')clipped(ctx,v,()=>gust(ctx,v.x,v.y,v.r,age,.95));else if(v.type==='sector')clipped(ctx,v,()=>{sprite(ctx,'wind',4+frame(age),v.x+Math.cos(v.angle)*v.r*.43,v.y+Math.sin(v.angle)*v.r*.43,v.r*1.9,v.r*1.7,v.angle,.8*(1-age/.36),'windSlash');});}
   if(c.move==='stormMark'&&q.points)for(let i=0;i<3;i++){const age=t-(i*.7+.36),p=q.points[i+1];if(age>=0&&age<.34){gust(ctx,p.x,p.y,34*k,age,.8);sprite(ctx,'crystal',4+frame(age),p.x,p.y,64*k,64*k,0,.65*(1-age/.36),'diveImpact');}}
   if(['diveStrike','tempestDive'].includes(c.move)&&q.end){const age=t-(c.move==='diveStrike'?.65:.60);if(age>=0&&age<.30)gust(ctx,q.end.x,q.end.y,34*k,age,.65);}
   if(c.move==='featherStorm'&&t<1.5)sprite(ctx,'crystal',12+loop(t),q.from.x,q.from.y,88*k,88*k,t*.8,.28,'featherCharge');
  }}
 function wall(ctx,b,h){ctx.save();ctx.beginPath();ctx.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);ctx.arc(h.outsideEye.x,h.outsideEye.y,h.outsideEye.r,0,TAU,true);ctx.clip('evenodd');const e=h.outsideEye,n=Math.round(24*quality),r=e.r+14,phase=b.time*.6,alpha=b.state==='windup'?.20+.23*h.progress:.46;for(let i=0;i<n;i++){const a=i*TAU/n+phase;sprite(ctx,'wind',12+(i+loop(b.time))%4,e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,62,80,a+PI/2,alpha,'stormWall');}ctx.restore();}
 function drawHazards(ctx,b){drawCalls=0;tags=new Set();if(!ready())return;ctx.save();ctx.beginPath();ctx.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);ctx.clip();const hazards=b.getHazards(),groups=new Map();
  for(const h of hazards){if(h.projectile){sprite(ctx,'crystal',loop(b.time+h.step*.08),h.x,h.y,34*b.config.scale,19*b.config.scale,Math.atan2(h.vy,h.vx),.95,'crystalProjectile');continue;}
   if(h.owner==='windWall'&&h.visualOnly){wall(ctx,b,h);continue;}
   if(h.move==='crosswind'&&h.type==='capsule'){clipped(ctx,h,()=>{const len=Math.hypot(h.bx-h.ax,h.by-h.ay),n=clamp(Math.ceil(len/(90/quality)),1,7),angle=Math.atan2(h.direction.y,h.direction.x);for(let i=0;i<n;i++){const f=(i+.5)/n;sprite(ctx,'wind',12+(i+loop(b.time))%4,h.ax+(h.bx-h.ax)*f,h.ay+(h.by-h.ay)*f,105,90,angle,.66,'crosswind');}});continue;}
   if(h.move==='tempestDive'&&h.step===1&&h.type==='capsule'){const len=Math.hypot(h.bx-h.ax,h.by-h.ay),angle=Math.atan2(h.by-h.ay,h.bx-h.ax);clipped(ctx,h,()=>sprite(ctx,'wind',8+loop(b.time),(h.ax+h.bx)/2,(h.ay+h.by)/2,len+30,h.r*3.6,angle,Math.min(.65,h.remaining)*.8,'residualWind'));continue;}
   if(h.move==='windClap'){const key=h.step;const list=groups.get(key)||[];list.push(h);groups.set(key,list);}
  }
  for(const [step,list]of groups){const q=b.plan;if(!q?.origin)continue;const r=35*b.config.scale+(b.elapsed-(step===0?.05:.45))/.6*255*b.config.scale;ctx.save();ctx.beginPath();for(const h of list){const a=Math.atan2(h.by-h.ay,h.bx-h.ax);ctx.moveTo(h.bx+Math.cos(a-PI/2)*h.r,h.by+Math.sin(a-PI/2)*h.r);ctx.arc(h.bx,h.by,h.r,a-PI/2,a+PI/2);ctx.arc(h.ax,h.ay,h.r,a+PI/2,a+PI*1.5);ctx.closePath();}ctx.clip();ctx.beginPath();ctx.arc(q.origin.x,q.origin.y,r,0,TAU);ctx.strokeStyle='#bfeff15c';ctx.lineWidth=4;ctx.stroke();sprite(ctx,'wind',loop(b.time),q.origin.x,q.origin.y,r*2.62,r*2.62,0,.85,'expandingWave');for(let i=0;i<12;i++){const a=i*TAU/12;sprite(ctx,'wind',12+(i+loop(b.time))%4,q.origin.x+Math.cos(a)*r,q.origin.y+Math.sin(a)*r,76,30,a+PI/2,.7,'expandingWave');}ctx.restore();}
  casts(ctx,b);ctx.restore();
 }
 function drawTrails(ctx,b){if(!ready()||b.dead)return;const trail=b.windTrail||[],n=Math.min(5,Math.floor(trail.length/3));for(let i=0;i<n;i++){const p=trail[Math.max(0,trail.length-1-i*3)],age=b.time-p.time;sprite(ctx,'wind',8+loop(b.time+i*.02),p.x,p.y,98*b.config.scale,36*b.config.scale,p.angle,.36*(1-age/.34),'windWake');}}
 function drawObstacles(ctx,b){if(!ready())return false;const s=state(b);for(const p of b.getObstacles()){const age=b.time-(s.pillars.get(p.id)??-100),index=age<.42?8+frame(age,.105):11;ctx.save();ctx.globalAlpha*=.95;sprite(ctx,'crystal',index,p.x,p.y-23,p.r*2.8,p.r*3.6,0,1,'crystalPillar');ctx.restore();}return true;}
 function drawEffects(ctx,b){if(!ready()||b.dead)return;const s=state(b);for(const e of s.bursts){const age=b.time-e.at,life=e.kind==='shatter'?.6:e.kind==='spark'?.20:.34;if(age<0||age>life)continue;const size=e.kind==='shatter'?100:e.kind==='spark'?24:e.kind==='hit'?38:76;sprite(ctx,'crystal',4+frame(age,life/4),e.x,e.y,size,size,e.angle,.85*(1-age/life),e.kind);if(e.kind==='clash')gust(ctx,e.x,e.y,38,age,.5);}}
 function getStats(){return {ready:ready(),enabled,frameCount:frames.wind.length+frames.crystal.length,drawCalls,effects:[...tags]};}
 if(options.wind&&options.crystal)setImages(options);
 return {setImages,observe,drawHazards,drawTrails,drawObstacles,drawEffects,getStats,setEnabled(value){enabled=!!value;},setQuality(value){quality=clamp(value,.4,1);}};
}
return {VERSION:'1.2.0',LAYOUT,makeRenderer};
});

;
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./stormtalon.js'),require('./stormtalon_vfx.js'),require('./stormtalon_mesh.js'));else root.BIOHunter.StormtalonSkin=factory(root.BIOHunter.Stormtalon,root.BIOHunter.StormtalonVFX,root.BIOHunter.StormtalonMesh);})(typeof globalThis!=='undefined'?globalThis:this,function(A,FX,Mesh){
'use strict';const TAU=Math.PI*2,PI=Math.PI;
function shape(ctx,s){ctx.beginPath();if(s.type==='circle')ctx.arc(s.x,s.y,s.r,0,TAU);else if(s.type==='capsule'){const a=Math.atan2(s.by-s.ay,s.bx-s.ax);ctx.arc(s.bx,s.by,s.r,a-PI/2,a+PI/2);ctx.arc(s.ax,s.ay,s.r,a+PI/2,a+PI*1.5);ctx.closePath();}else if(s.type==='sector'){ctx.moveTo(s.x,s.y);ctx.arc(s.x,s.y,s.r,s.angle-s.half,s.angle+s.half);ctx.closePath();}}
const LAYOUT={body:{pivot:[768,488],poly:[[666,330],[864,330],[922,574],[854,774],[682,774],[614,574]]},neck:{pivot:[768,393],poly:[[699,296],[837,296],[857,431],[812,477],[724,477],[679,431]]},head:{pivot:[768,320],poly:[[652,74],[884,74],[883,323],[834,355],[702,355],[652,323]]},tail:{pivot:[768,700],poly:[[663,686],[872,686],[936,807],[854,947],[682,947],[600,807]]},talonL:{pivot:[636,596],poly:[[566,566],[669,568],[678,687],[611,748],[543,706]]},talonR:{pivot:[900,596],poly:[[867,568],[970,566],[993,706],[925,748],[858,687]]},wingL:{pivot:[642,366],poly:[[476,245],[576,275],[676,333],[650,567],[557,668],[481,529],[476,325]]},wingR:null};
const tips=[[0,238],[0,321],[0,401],[0,481],[0,561],[102,627],[242,685],[411,690],[560,666]];
function makeRenderer(image,canvasFactory){if(!image?.width)throw TypeError('StormtalonSkin requires a decoded image');const factory=canvasFactory||((w,h)=>{const c=typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(w,h);c.width=w;c.height=h;return c;}),cache=new Map(),mirror=pts=>pts.map(([x,y])=>[1536-x,y]);
 const effects=FX?.makeRenderer({canvasFactory});
 const pieces={...LAYOUT,wingR:{pivot:[894,366],poly:mirror(LAYOUT.wingL.poly)}};
 for(let i=0;i<8;i++){const poly=[[476,325],tips[i],tips[i+1]];pieces['featherL'+i]={pivot:[476,325],poly};pieces['featherR'+i]={pivot:[1060,325],poly:mirror(poly)};}
 for(const [id,q]of Object.entries(pieces)){const xs=q.poly.map(p=>p[0]),ys=q.poly.map(p=>p[1]),x=Math.max(0,Math.floor(Math.min(...xs))),y=Math.max(0,Math.floor(Math.min(...ys))),w=Math.min(1536-x,Math.ceil(Math.max(...xs))-x+2),h=Math.min(1024-y,Math.ceil(Math.max(...ys))-y+2),c=factory(w,h),ctx=c.getContext('2d');ctx.save();ctx.beginPath();q.poly.forEach(([a,b],i)=>i?ctx.lineTo(a-x,b-y):ctx.moveTo(a-x,b-y));ctx.closePath();ctx.clip();ctx.drawImage(image,0,0,image.width,image.height,-x,-y,1536,1024);ctx.restore();cache.set(id,{image:c,x,y,pivot:q.pivot,poly:q.poly});}
 const mesh=Mesh.makeRenderer(image,pieces,canvasFactory);
 function paint(ctx,id,p,b,extra=0,opacity=1){const q=cache.get(id);if(!q)return;const s=.176*b.config.scale;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle+PI/2+extra);ctx.scale(s*(p.sx??1),s*(p.sy??1));ctx.globalAlpha*=opacity;ctx.drawImage(q.image,q.x-q.pivot[0],q.y-q.pivot[1]);ctx.restore();}
 function draw(ctx,b){effects?.drawTrails(ctx,b);const rig=A.solveRig(b);ctx.save();if(b.dead)ctx.globalAlpha=.55;const s=.176*b.config.scale;
 const trail=b.windTrail||[];if(trail.length>1){for(const side of [-1,1]){ctx.save();ctx.beginPath();trail.forEach((q,i)=>{const x=q.x-Math.sin(q.angle)*side*20*b.config.scale,y=q.y+Math.cos(q.angle)*side*20*b.config.scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.strokeStyle='#bcecf063';ctx.lineWidth=2*b.config.scale;ctx.lineCap='round';ctx.stroke();ctx.strokeStyle='#efffff5c';ctx.lineWidth=.7*b.config.scale;ctx.stroke();ctx.restore();}}
 mesh.beginFrame();if(b.parts.tail>0)mesh.drawTail(ctx,rig);for(const side of ['L','R'])mesh.drawWing(ctx,rig,side,b.parts['wing'+side]===0);
 if(!rig.feetFront){paint(ctx,'talonL',rig.talonL,b);paint(ctx,'talonR',rig.talonR,b);}paint(ctx,'body',rig.body,b);paint(ctx,'neck',rig.neck,b);paint(ctx,'head',rig.head,b);if(rig.feetFront){paint(ctx,'talonL',rig.talonL,b);paint(ctx,'talonR',rig.talonR,b);}
 if(b.parts.core===0||b.parts.wingL===0&&b.parts.wingR===0||b.time<b.coreUntil){const r=(b.parts.core===0?12:8)*b.config.scale,g=ctx.createRadialGradient(b.x,b.y,1,b.x,b.y,r*2);g.addColorStop(0,'#f2ffff');g.addColorStop(.4,'#96f2f5bb');g.addColorStop(1,'#78e0f000');ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,b.y,r*2,0,TAU);ctx.fill();}
 if(b.move==='eyeOfTheStorm'&&b.state==='windup'){ctx.strokeStyle='#d8ffffbb';ctx.lineWidth=1;for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(b.x,b.y,60+i*8,22+i*4,-b.time*(1+i*.15),0,TAU);ctx.stroke();}}
 ctx.restore();}
 return {artMode:'painted-articulated-rig',cacheCount:cache.size,draw,layout:pieces,mesh,motionLayout:mesh.layout,effects,setEffectImages(images){return effects?.setImages(images);},observe(b,events){effects?.observe(b,events);},drawEffects(ctx,b){effects?.drawEffects(ctx,b);}};
}
function drawTelegraphs(ctx,b){for(const s of b.getTelegraphs()){ctx.save();shape(ctx,s);ctx.fillStyle=s.safe?'#9aeee416':s.nonDamaging?'#d1e6ed08':'#8fced216';ctx.fill();ctx.strokeStyle=s.safe?'#b3fff0aa':s.parryable?'#e9faffdd':'#9ee5eac4';ctx.lineWidth=s.safe?1.5:1.1;ctx.setLineDash(s.locked?[]:[5,5]);ctx.stroke();if(s.label){ctx.font='bold 13px sans-serif';ctx.fillStyle='#fff';ctx.fillText(s.label,(s.ax+s.bx)/2,(s.ay+s.by)/2);}if(s.direction){const x=(s.ax+s.bx)/2,y=(s.ay+s.by)/2,a=Math.atan2(s.direction.y,s.direction.x);ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();ctx.moveTo(-8,-5);ctx.lineTo(0,0);ctx.lineTo(-8,5);ctx.stroke();}ctx.restore();}}
function drawHazards(ctx,b,renderer){const art=renderer?.effects?.getStats().ready;for(const s of b.getHazards()){if(art&&s.move==='windClap')continue;ctx.save();if(s.outsideEye){ctx.beginPath();ctx.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);ctx.arc(s.outsideEye.x,s.outsideEye.y,s.outsideEye.r,0,TAU,true);ctx.fillStyle=s.visualOnly?'#c0ebef25':'#c0ebef45';ctx.fill('evenodd');if(s.visualOnly){ctx.beginPath();ctx.arc(s.outsideEye.x,s.outsideEye.y,s.outsideEye.r,0,TAU);ctx.strokeStyle='#d6ffff99';ctx.lineWidth=2;ctx.stroke();}}else{shape(ctx,s);ctx.fillStyle=s.projectile?'#e7ffffdd':'#a5e6eb38';ctx.fill();ctx.strokeStyle='#c9f8ffbb';ctx.lineWidth=1.1;ctx.stroke();if(s.projectile){const a=Math.atan2(s.vy,s.vx);ctx.translate(s.x,s.y);ctx.rotate(a);ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(6,-3);ctx.lineTo(12,0);ctx.lineTo(6,3);ctx.closePath();ctx.fillStyle='#dcffff';ctx.fill();}}ctx.restore();}renderer?.effects?.drawHazards(ctx,b);}
function drawObstacles(ctx,b,renderer){if(renderer?.effects?.drawObstacles(ctx,b))return;for(const p of b.getObstacles()){ctx.save();ctx.translate(p.x,p.y);const r=p.r;ctx.fillStyle='#31464b';ctx.beginPath();ctx.ellipse(0,8,r*1.08,r*.7,0,0,TAU);ctx.fill();const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'#d9f5ed');g.addColorStop(.4,'#8cbab9');g.addColorStop(1,'#3c616a');ctx.fillStyle=g;ctx.strokeStyle='#d7fff2';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-r*.7,r*.4);ctx.lineTo(-r*.8,-r*.5);ctx.lineTo(-r*.1,-r*1.6);ctx.lineTo(r*.7,-r*.8);ctx.lineTo(r*.8,r*.35);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-r*.1,-r*1.6);ctx.lineTo(r*.1,r*.5);ctx.strokeStyle='#edfdf990';ctx.stroke();ctx.restore();}}
return {makeRenderer,drawTelegraphs,drawHazards,drawObstacles,shape};
});

;
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./stormtalon.js'));else root.BIOHunter.createStormtalonAdapter=factory(root.BIOHunter.Stormtalon);})(typeof globalThis!=='undefined'?globalThis:this,function(A){
'use strict';return function createStormtalonAdapter(o={}){const boss=A.create({...o,hooks:{...o.hooks,resolveMovement:o.resolveMovement||o.hooks?.resolveMovement,resolveProjectile:o.resolveProjectile||o.hooks?.resolveProjectile}});let disposed=false;const dispatch=events=>{for(const e of events)if(e.type==='hit')o.onDamage?.(e);else o.onBossEvent?.(e);return events;};return {boss,update(dt,player,world){return disposed?[]:dispatch(boss.update(dt,{player,world}));},takeHit(h){if(disposed)return {accepted:false,damage:0};const result=boss.takeHit(h);dispatch(boss.update(0));return result;},cancelMove(reason){const result=boss.cancelMove(reason);dispatch(boss.update(0));return result;},resume(){return !disposed&&boss.resume();},dispose(){if(disposed)return;boss.cancelMove('sceneExit');dispatch(boss.update(0));disposed=true;}};};
});
