/* BIO Hunter • Brambleback v1.9.0 • seconds / world pixels / radians.
 * DOM-free deterministic runtime. Browser: BIOHunter.Brambleback. Node: require(). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.Brambleback=api}})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const PI=Math.PI,TAU=PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>(t=clamp(t,0,1))*t*(3-2*t);
 const MOVES={
  healPursuit:{name:'Relentless Intercept',th:'วิ่งกวดขัดการฟื้นเลือด',cooldown:10,recovery:1.75,extraDuration:3.1,intercept:{minRange:220,maxRange:1200,retreatSeconds:.35},steps:[
   {type:'rush',pursuit:{speed:440,duration:3.0,stop:155},wind:.40,active:.30,gap:.14,damage:20,speed:470,stop:85,windSpeed:200,carrySpeed:130,lockLead:.20,interruptHeal:true},
   {type:'pursuitSweep',side:-1,wind:.50,active:.32,gap:0,damage:16,radius:110,windSpeed:140,carrySpeed:100,advanceSpeed:160,stop:68,lockLead:.22,finishMax:200,interruptHeal:true}
  ]},
  evadeCounter:{name:'Briar Sidestep',th:'ก้าวหลบแล้วตบสวน',cooldown:9,recovery:1.5,extraDuration:.4,evade:{tell:.10,duration:.30,travel:105,back:24,range:190,pressureHits:2,window:1.6},steps:[{type:'counterSweep',side:-1,wind:.58,active:.34,gap:0,damage:18,radius:118,advanceSpeed:280,stop:68,turnRate:5,lockLead:.22}]},
  boulderThrow:{name:'Boulder Hurl',th:'หยิบหินใหญ่ขว้าง',cooldown:14,recovery:1.7,steps:[],requiresWorld:'rock',environment:{seek:4.8,pickup:1.0,aim:.95,lockLead:.28,release:.30,speed:580,flight:1.65,damage:28,stun:1.1}},
  plantRavage:{name:'Root Ruin',th:'ขุดทำลายพืชฟื้นเลือด',cooldown:18,recovery:1.1,steps:[],requiresWorld:'plant',environment:{seek:4.8,dig:1.35,destroyAt:1.05}},
  feralMaul:{name:'Feral Maul',th:'ตบซ้าย ขวา แล้วงับปิดชุด',cooldown:5.4,recovery:1.65,extraDuration:.5,steps:[
   {type:'pursuitSweep',side:-1,wind:.62,active:.26,gap:.16,damage:12,radius:100,windSpeed:80,carrySpeed:80,advanceSpeed:100,stop:72},
   {type:'pursuitSweep',side:1,wind:.46,active:.26,gap:.18,damage:13,radius:104,windSpeed:120,carrySpeed:90,advanceSpeed:110,stop:68},
   {type:'bite',wind:.65,active:.32,gap:0,damage:19,speed:230,retract:36,pursuit:{speed:260,duration:.45,stop:140},finishMax:210}
  ]},
  rushRavage:{name:'Rush and Ravage',th:'พุ่งกระแทก ตบกวาด แล้วงับ',cooldown:9.5,recovery:1.85,extraDuration:.75,steps:[
   {type:'rush',wind:.90,active:.46,gap:.16,damage:17,speed:430,stop:100},
   {type:'pursuitSweep',side:-1,wind:.56,active:.32,gap:.18,damage:15,radius:110,windSpeed:120,carrySpeed:90,advanceSpeed:130,stop:70,pursuit:{speed:300,duration:.65,stop:128}},
   {type:'bite',wind:.62,active:.30,gap:0,damage:18,speed:215,retract:36,finishMax:210}
  ]},
  counterTurn:{name:'Reversal Rake',th:'หันตบสวน โดยเฉพาะด้านหลัง',cooldown:6.5,recovery:1.35,reactive:{range:175,rearAngle:Math.PI*2/3,flankAngle:Math.PI/3,window:1.6,expires:2,flankHits:2,frontHits:3},steps:[{type:'counterSweep',side:-1,wind:.68,active:.36,gap:0,damage:19,radius:116,advanceSpeed:100,stop:68,turnRate:10,lockLead:.22}]},
  honeyFeast:{name:'Wild Honey Feast',th:'ขุดรังผึ้งกินฟื้นพลัง',cooldown:24,recovery:1.1,extraDuration:8.2,steps:[],honey:{uses:2,dig:1.25,eat:4,healPercent:.10,attackMultiplier:1.20,speedMultiplier:1.15,buffDuration:12,seekSpeed:185,seekLimit:2.8}},
  pounceBite:{name:'Fangfall Pounce',th:'กระโจนพุ่งกัด',cooldown:10,recovery:1.7,steps:[{type:'leapBite',wind:.92,active:.50,gap:0,damage:26,lockLead:.28,leapRange:410,leapHeight:44,contactStart:.35}]},
  pounceGrab:{name:'Predator Wallbreak',th:'กระโจนจับ กัด แล้วโยนชนกำแพง',cooldown:18,recovery:2.3,hitStages:3,extraDuration:3.4,grab:{hold:.95,biteAt:.48,biteDamage:18,throwWind:.55,wallDamage:22,throwSpeed:900},steps:[{type:'leapGrab',wind:1.08,active:.55,gap:0,damage:8,lockLead:.30,leapRange:390,leapHeight:47,contactStart:.35}]},
  chaseSwipes:{name:'Ravaging Pursuit',th:'วิ่งไล่ตบกวาด 3 จังหวะ',cooldown:12,recovery:1.85,steps:[
   {type:'pursuitSweep',side:-1,pursuit:{speed:340,duration:1.65,stop:128},wind:.64,active:.34,gap:.12,damage:15,radius:110,windSpeed:210,carrySpeed:160,advanceSpeed:220,stop:68,lockLead:.24},
   {type:'pursuitSweep',side:1,pursuit:{speed:360,duration:.80,stop:123},wind:.52,active:.34,gap:.16,damage:17,radius:114,windSpeed:210,carrySpeed:160,advanceSpeed:220,stop:68,lockLead:.24},
   {type:'pursuitSweep',side:-1,pursuit:{speed:380,duration:.90,stop:118},wind:.66,active:.40,gap:0,damage:22,radius:122,windSpeed:210,carrySpeed:160,advanceSpeed:220,stop:68,lockLead:.24}
  ]},
  doubleSwipe:{name:'Raking Paws',th:'ตบซ้าย–ขวา',cooldown:3.4,recovery:1.15,steps:[{type:'swipe',side:-1,wind:.66,active:.24,gap:.18,damage:14},{type:'swipe',side:1,wind:.46,active:.24,gap:0,damage:14}]},
  maul:{name:'Fang Lunge',th:'พุ่งงับ',cooldown:5.2,recovery:1.15,steps:[{type:'bite',wind:.74,active:.30,gap:0,damage:19,speed:240}]},
  groundSlam:{name:'Timberfall',th:'ยืนทุบพื้น',cooldown:9,recovery:1.85,steps:[{type:'slam',wind:1.18,active:.24,gap:0,damage:27}]},
  shoulderRush:{name:'Briar Rush',th:'พุ่งกระแทกไหล่',cooldown:8,recovery:1.65,steps:[{type:'rush',wind:1.02,active:.64,gap:0,damage:24,speed:520}]},
  turnSwipe:{name:'Territory Rebuff',th:'กลับตัวตบกวาด',cooldown:6,recovery:1.25,steps:[{type:'sweep',side:-1,wind:.90,active:.34,gap:0,damage:17}]},
  rampage:{name:'Old Growth Fury',th:'พิโรธป่าลึก',cooldown:15,recovery:2.30,phase:2,steps:[{type:'swipe',side:-1,wind:.72,active:.24,gap:.14,damage:14},{type:'swipe',side:1,wind:.48,active:.24,gap:.20,damage:14},{type:'slam',wind:1.05,active:.24,gap:0,damage:29}]}
 };
 const DEFAULTS={hp:1800,walkSpeed:94,rageWalkSpeed:116,armorHP:240,staggerLimit:100,phaseThreshold:.5,fixedStep:1/120,maxFrame:.25,scale:1};
 const FORE_LIMB={upper:28,lower:26,paw:18};
 const BEHAVIORS={sniff:{name:'ดมกลิ่นประเมิน',duration:.65,cooldown:10},circle:{name:'เดินวนหามุม',duration:.90,speed:105,cooldown:6},bluff:{name:'ขู่แล้วพุ่งหลอก',roar:.65,charge:.42,brake:.38,speed:245,stop:155,cooldown:16}};
 let nextInstance=1;
 function pointSeg(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,k=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-a.x-k*dx,p.y-a.y-k*dy)}
 function intersects(s,p){return s.type==='circle'?Math.hypot(s.x-p.x,s.y-p.y)<=s.r+(p.r||0):pointSeg(p,{x:s.ax,y:s.ay},{x:s.bx,y:s.by})<=s.r+(p.r||0)}
 function transform(b,x,y){const c=Math.cos(b.angle),s=Math.sin(b.angle),k=b.config.scale;return {x:b.x+(x*c-y*s)*k,y:b.y+(x*s+y*c)*k}}
 function create(options={}){
  const cfg=Object.assign({},DEFAULTS,options.config||{});for(const k of ['hp','walkSpeed','rageWalkSpeed','armorHP','staggerLimit','fixedStep','maxFrame','scale'])if(!Number.isFinite(cfg[k])||cfg[k]<=0)throw new TypeError('Invalid config: '+k);
  if(!Number.isFinite(cfg.phaseThreshold)||cfg.phaseThreshold<=0||cfg.phaseThreshold>=1)throw new TypeError('Invalid phaseThreshold');
  cfg.fixedStep=clamp(cfg.fixedStep,1/240,1/30);cfg.maxFrame=Math.max(cfg.fixedStep,cfg.maxFrame);
  const b={id:options.id||'brambleback-'+nextInstance++,x:options.x??650,y:options.y??300,angle:options.angle??PI,config:cfg,hp:cfg.hp,maxHp:cfg.hp,armor:cfg.armorHP,armorBroken:false,phase:1,phaseAnnounced:false,state:'approach',elapsed:0,time:0,acc:0,gait:0,moving:0,move:null,stepIndex:0,locked:false,sequence:0,stepSerial:0,hitTargets:new Set(),cooldowns:{},lastMove:null,stagger:0,lastHit:-99,history:[],events:[],rng:(options.seed??1729)>>>0,bounds:options.bounds||{x:0,y:0,w:960,h:600},hooks:options.hooks||{},seen:new Set(),seenOrder:[],trails:[],previous:null};
  b.control=null;b.grab=null;b.leap=null;b.grabReady=0;b.honey=null;b.honeyUses=0;b.honeyReady=4;b.honeyBuffUntil=0;b.counterPressure=[];b.pendingCounter=null;b.lastCounterReason=null;b.counterSide=-1;
  b.intercept={lastReason:null,playerHealing:false,targetId:null};
  b.evade={plan:null,pending:null,pressure:[],lastReason:null,side:1,seen:new Set(),seenOrder:[]};
  b.environment={world:{rocks:[],plants:[]},removed:new Set(),action:null,projectiles:[],nextAt:5,serial:0};setEnvironment(b,options.world);
  b.nature={nextAt:3,sniffReady:0,circleReady:0,bluffReady:0,direction:1,retreat:0,orbit:0,previousPlayer:null,kind:null,look:0,note:'หวงอาณาเขต • ประเมินระยะ',history:[]};
  b.rushTravel=0;b.crash=null;b.staggerDuration=1.05;b.staggerReason=null;
  b.getCrashStatus=()=>({active:b.state==='stagger'&&b.staggerReason==='rushCrash',remaining:b.state==='stagger'&&b.staggerReason==='rushCrash'?Math.max(0,b.staggerDuration-b.elapsed):0,last:b.crash?{...b.crash}:null});
  b.update=(dt,input)=>update(b,dt,input);b.render=(ctx,options)=>render(b,ctx,options);b.takeHit=hit=>takeHit(b,hit);b.getHurtboxes=()=>getHurtboxes(b);b.getHitboxes=()=>getHitboxes(b);b.getTelegraphs=()=>getTelegraphs(b);b.startMove=(id,target,force=false)=>startMove(b,id,target,force);b.startBehavior=(id,target,force=false)=>startBehavior(b,id,target,force);b.getBehaviorStatus=()=>behaviorStatus(b);b.snapshot=()=>snapshot(b);b.setEnvironment=world=>setEnvironment(b,world);b.getEnvironmentStatus=()=>environmentStatus(b);b.getProjectiles=()=>b.environment.projectiles.map(p=>({...p}));b.getHoneyStatus=()=>honeyStatus(b);b.getCounterStatus=()=>counterStatus(b);b.getEvadeStatus=()=>evadeStatus(b);b.getInterceptStatus=()=>interceptStatus(b);b.getPlayerControl=()=>b.control?{...b.control}:null;b.cancelMove=(reason='hostCancel')=>{clearCounter(b);clearEvade(b);stopEnvironment(b,reason);stopHoney(b,reason);releasePlayer(b,reason);b.move=null;b.leap=null;if(b.hp>0)setState(b,'recovery')};return b;
 }
 function powerScale(b){return b.time<b.honeyBuffUntil?MOVES.honeyFeast.honey.attackMultiplier:1}
 function speedScale(b){return b.time<b.honeyBuffUntil?MOVES.honeyFeast.honey.speedMultiplier:1}
 function emit(b,type,data={}){if(type==='hit'&&Number.isFinite(data.damage))data={...data,baseDamage:data.damage,damage:data.damage*powerScale(b)};const e=Object.assign({type,bossId:b.id,time:b.time},data);b.events.push(e);if(b.hooks.onEvent)b.hooks.onEvent(e);return e}
 function random(b){let t=b.rng+=0x6D2B79F5;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}
 function setState(b,s){b.state=s;b.elapsed=0;if(s==='active')b.rushTravel=0;b.previous=null;emit(b,'state',{state:s,move:b.move,step:b.stepIndex})}
 function stepDef(b){if(!b.move)return null;const s=MOVES[b.move].steps[b.stepIndex];return b.move==='counterTurn'?{...s,side:b.counterSide}:b.move==='evadeCounter'?{...s,side:-b.evade.side}:s}
 function startMove(b,id,p,force=false,contactResource=null){
  if(!MOVES[id]||b.hp<=0||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
  if(id==='honeyFeast'&&b.honeyUses>=2)return false;
  if(!force&&(b.state!=='approach'||(b.cooldowns[id]||0)>b.time||(MOVES[id].phase||1)>b.phase))return false;
  const resource=MOVES[id].requiresWorld?(contactResource||findResource(b,MOVES[id].requiresWorld)):null;if(MOVES[id].requiresWorld&&!resource)return false;
  clearEvade(b);stopEnvironment(b,'moveReplaced');b.pendingCounter=null;if(id==='counterTurn'){const delta=wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle);b.counterSide=delta>=0?-1:1;b.counterPressure=[]}
  stopHoney(b,'moveReplaced');
  releasePlayer(b,'moveReplaced');b.leap=null;b.leapPlan=null;b.leapAim={x:p.x,y:p.y};
  b.intercept.targetId=id==='healPursuit'?(p.id||'player'):null;
  b.move=id;b.stepIndex=0;b.sequence++;b.lastMove=id;b.moving=0;b.cooldowns[id]=b.time+MOVES[id].cooldown;b.history.push({id,time:b.time});if(b.history.length>20)b.history.shift();
  if(id==='evadeCounter')beginEvade(b,p);else if(MOVES[id].requiresWorld)beginEnvironment(b,id,resource);else if(id==='honeyFeast')beginHoney(b);else beginStep(b,p);emit(b,'move',{id,name:MOVES[id].name});return true;
 }
 function beginStep(b,p){b.stepSerial++;b.hitTargets.clear();b.locked=false;b.impactEmitted=false;b.aim=Math.atan2(p.y-b.y,p.x-b.x);const s=stepDef(b),d=Math.hypot(p.x-b.x,p.y-b.y)/b.config.scale;if(s.finishMax&&d>s.finishMax){setState(b,'recovery');emit(b,'comboBreakaway',{move:b.move,completedSteps:b.stepIndex,reason:'targetEscaped'});return}setState(b,s.pursuit&&d>s.pursuit.stop?'pursuit':'windup')}
 function behaviorStatus(b){const n=b.nature,labels={sniff:'ดมกลิ่นประเมิน',circle:'เดินวนหามุม',territorialRoar:'ขู่หวงอาณาเขต',bluffCharge:'พุ่งหลอก',bluffBrake:'หยุดขู่จัดระยะ',approach:n.retreat>.4?'เร่งไล่ผู้เล่นที่ถอย':'เดินกดดัน',recovery:'พักหอบหลังจบชุด'};return {mode:b.state,label:labels[b.state]||'ต่อสู้ตามจังหวะ',temper:b.phase===2?'feral':'territorial',note:n.note,retreatSeconds:n.retreat,orbitSeconds:n.orbit,combo:b.move,step:b.move?b.stepIndex+1:0,totalSteps:b.move?MOVES[b.move].steps.length:0,recentBehaviors:n.history.slice(-4).map(h=>({...h}))}}
 function observeNature(b,p,dt){const n=b.nature;if(!p||p.alive===false||!Number.isFinite(p.x)||!Number.isFinite(p.y)){n.previousPlayer=null;n.retreat=n.orbit=0;return}const old=n.previousPlayer;n.previousPlayer={id:p.id||'player',x:p.x,y:p.y};if(!old)return;if(old.id!==(p.id||'player')){n.retreat=n.orbit=0;return}if(b.control)return;const vx=(p.x-old.x)/dt,vy=(p.y-old.y)/dt,speed=Math.hypot(vx,vy),d=Math.hypot(p.x-b.x,p.y-b.y);if(speed>700*b.config.scale||d<1)return;const nx=(p.x-b.x)/d,ny=(p.y-b.y)/d,away=vx*nx+vy*ny,tangent=Math.abs(vx*ny-vy*nx);n.retreat=clamp(n.retreat+(away>70*b.config.scale?dt:-dt*1.5),0,2);n.orbit=clamp(n.orbit+(tangent>80*b.config.scale?dt:-dt*1.5),0,2)}
 function startBehavior(b,id,p,force=false){
  if(!BEHAVIORS[id]||b.hp<=0||!p||p.alive===false||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
  if(!force&&(b.state!=='approach'||b.time<b.nature.nextAt||b.time<(b.nature[id+'Ready']||0)))return false;
  if(force&&b.state!=='approach')b.cancelMove('behaviorPreview');const n=b.nature;b.move=null;b.moving=0;n.kind=id;n.direction=random(b)<.5?-1:1;n.nextAt=b.time+(b.phase===2?4:5);n[id+'Ready']=b.time+BEHAVIORS[id].cooldown;n.history.push({id,time:b.time});if(n.history.length>12)n.history.shift();n.note=BEHAVIORS[id].name;setState(b,id==='bluff'?'territorialRoar':id);emit(b,'behavior',{id,label:BEHAVIORS[id].name});return true;
 }
 function planNature(b,p){const n=b.nature;if(b.time<n.nextAt)return false;const d=Math.hypot(p.x-b.x,p.y-b.y)/b.config.scale;n.nextAt=b.time+2.5;if(n.retreat>.45)return false;const roll=random(b);let id=null;if(d>200&&d<430&&b.time>=n.bluffReady&&roll<.24)id='bluff';else if(d>130&&d<300&&b.time>=n.circleReady&&(n.orbit>.35||roll<.62))id='circle';else if(d<210&&b.time>=n.sniffReady&&n.retreat<.25)id='sniff';if(!id)return false;return startBehavior(b,id,p,true)}
 function natureTick(b,p,dt){
  const n=b.nature,goal=Math.atan2(p.y-b.y,p.x-b.x),k=b.config.scale;n.look=clamp(wrap(goal-b.angle),-.5,.5);
  if(b.state==='sniff'){b.moving=0;b.angle+=clamp(wrap(goal-b.angle),-.65*dt,.65*dt);if(b.elapsed>=BEHAVIORS.sniff.duration*(b.phase===2?.75:1))setState(b,'approach');return true}
  if(b.state==='circle'){const d=Math.hypot(b.x-p.x,b.y-p.y),theta=Math.atan2(b.y-p.y,b.x-p.x)+n.direction*.40,radius=clamp(d,150*k,220*k),tx=p.x+Math.cos(theta)*radius,ty=p.y+Math.sin(theta)*radius,dist=Math.hypot(tx-b.x,ty-b.y),step=Math.min(dist,BEHAVIORS.circle.speed*speedScale(b)*k*dt);const moved=dist>1?moveBody(b,(tx-b.x)/dist*step,(ty-b.y)/dist*step):0;b.moving=moved/(dt*b.config.walkSpeed*k);b.angle+=clamp(wrap(goal-b.angle),-2*dt,2*dt);if(b.elapsed>=BEHAVIORS.circle.duration*(b.phase===2?.8:1))setState(b,'approach');return true}
  if(b.state==='territorialRoar'){b.moving=0;b.angle+=clamp(wrap(goal-b.angle),-1.4*dt,1.4*dt);if(b.elapsed>=BEHAVIORS.bluff.roar)setState(b,'bluffCharge');return true}
  if(b.state==='bluffCharge'){b.angle+=clamp(wrap(goal-b.angle),-1.6*dt,1.6*dt);pursuitAdvance(b,p,BEHAVIORS.bluff.speed,BEHAVIORS.bluff.stop,dt);if(b.elapsed>=BEHAVIORS.bluff.charge){b.moving=0;setState(b,'bluffBrake')}return true}
  if(b.state==='bluffBrake'){b.moving=0;if(b.elapsed>=BEHAVIORS.bluff.brake)setState(b,'approach');return true}return false;
 }

 // World snapshots are read-only. Removed ids stay suppressed for the whole fight.
 function setEnvironment(b,world){const e=b.environment;if(!world||typeof world!=='object')return environmentStatus(b);for(const [key,kind]of [['rocks','rock'],['plants','plant']]){const seen=new Set();e.world[key]=(Array.isArray(world[key])?world[key]:[]).filter(o=>o&&typeof o.id==='string'&&o.id&&!seen.has(o.id)&&seen.add(o.id)&&Number.isFinite(o.x)&&Number.isFinite(o.y)&&o.active!==false&&!o.removed&&!o.destroyed&&!o.gathered&&(kind!=='rock'||o.throwable!==false)&&!e.removed.has(kind+':'+o.id)).map(o=>({id:o.id,x:o.x,y:o.y,r:Number.isFinite(o.r)?clamp(o.r,8,80):kind==='rock'?34:18}));}return environmentStatus(b)}
 function environmentStatus(b){const e=b.environment,a=e.action;return {rocks:e.world.rocks.filter(o=>!e.removed.has('rock:'+o.id)).length,plants:e.world.plants.filter(o=>!e.removed.has('plant:'+o.id)).length,action:a?{id:a.id,kind:a.kind,targetId:a.target.id,held:!!a.held,consumed:!!a.consumed}:null,projectiles:e.projectiles.length,removedIds:[...e.removed]}}
 function findResource(b,kind){const list=b.environment.world[kind==='rock'?'rocks':'plants'];return list.filter(o=>!b.environment.removed.has(kind+':'+o.id)&&Math.hypot(o.x-b.x,o.y-b.y)<=650*b.config.scale).sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y))[0]||null}
 function beginEnvironment(b,id,target){b.environment.action={id,kind:MOVES[id].requiresWorld,target:{...target},held:false,consumed:false};b.environment.nextAt=b.time+7;setState(b,id==='boulderThrow'?'rockSeek':'plantSeek');emit(b,'environmentStart',{move:id,objectId:target.id,kind:MOVES[id].requiresWorld,x:target.x,y:target.y})}
 function stopEnvironment(b,reason){const a=b.environment.action;if(!a)return;if(a.held)emit(b,'boulderShatter',{x:b.x+Math.cos(b.angle)*90*b.config.scale,y:b.y+Math.sin(b.angle)*90*b.config.scale,reason,damage:0});emit(b,'environmentEnd',{move:a.id,objectId:a.target.id,completed:false,reason});b.environment.action=null;if(b.move===a.id){b.move=null;if(b.hp>0)setState(b,'recovery')}}
 function consumeResource(b,a,reason){const e=b.environment,key=a.kind+':'+a.target.id;if(e.removed.has(key))return false;const exists=e.world[a.kind==='rock'?'rocks':'plants'].some(o=>o.id===a.target.id);if(!exists)return false;const data={bossId:b.id,id:a.target.id,kind:a.kind,reason,x:a.target.x,y:a.target.y};if(b.hooks.consumeWorldObject&&b.hooks.consumeWorldObject({...data})!==true)return false;e.removed.add(key);a.consumed=true;emit(b,'worldObjectRemoved',data);return true}
 function planEnvironment(b,p){const e=b.environment;if(b.time<e.nextAt)return false;e.nextAt=b.time+2;const d=Math.hypot(p.x-b.x,p.y-b.y)/b.config.scale,rock=findResource(b,'rock'),plant=findResource(b,'plant');let id=null;if(rock&&d>240&&(b.cooldowns.boulderThrow||0)<=b.time)id='boulderThrow';else if(plant&&d>160&&Math.hypot(plant.x-b.x,plant.y-b.y)<420*b.config.scale&&(b.cooldowns.plantRavage||0)<=b.time)id='plantRavage';if(id&&startMove(b,id,p)){emit(b,'aiChoice',{move:id,reason:id==='boulderThrow'?'ผู้เล่นอยู่ห่าง → หยิบหินขว้างกดดัน':'อยู่ใกล้พืชฟื้นเลือด → ขุดทำลายทรัพยากร'});return true}return false}
 function environmentTick(b,p,dt){const e=b.environment,a=e.action;if(!a)return false;const spec=MOVES[a.id].environment,k=b.config.scale;if(!a.consumed&&!e.world[a.kind==='rock'?'rocks':'plants'].some(o=>o.id===a.target.id)){stopEnvironment(b,'objectUnavailable');return true}b.moving=0;
  if(b.state==='rockSeek'||b.state==='plantSeek'){const goal=Math.atan2(a.target.y-b.y,a.target.x-b.x);b.angle+=clamp(wrap(goal-b.angle),-2.4*dt,2.4*dt);const distance=Math.hypot(a.target.x-b.x,a.target.y-b.y),reach=(a.kind==='rock'?92:95)*k+a.target.r*.25;if(distance<=reach&&Math.abs(wrap(goal-b.angle))<.25){setState(b,a.kind==='rock'?'rockPickup':'plantDig');return true}const travel=Math.min(Math.max(0,distance-reach),155*speedScale(b)*k*dt),alignment=Math.max(0,Math.cos(wrap(goal-b.angle)));const moved=moveBody(b,Math.cos(b.angle)*travel*alignment,Math.sin(b.angle)*travel*alignment);b.moving=moved/(dt*b.config.walkSpeed*k);if(b.elapsed>=spec.seek)stopEnvironment(b,'routeBlocked');return true}
  if(b.state==='rockPickup'){if(b.elapsed>=spec.pickup){if(!consumeResource(b,a,'pickedUp')){stopEnvironment(b,'claimRejected');return true}a.held=true;b.locked=false;setState(b,'rockAim')}return true}
  if(b.state==='rockAim'){if(!b.locked){const goal=Math.atan2(p.y-b.y,p.x-b.x);b.angle+=clamp(wrap(goal-b.angle),-2.5*dt,2.5*dt);if(b.elapsed>=spec.aim-spec.lockLead){b.locked=true;b.aim=b.angle;emit(b,'lock',{angle:b.angle,move:b.move,step:0})}}if(b.elapsed>=spec.aim){const at=heldBoulder(b),angle=b.aim,shot={id:b.id+':boulder:'+(++e.serial),x:at.x,y:at.y,r:clamp(a.target.r,22*k,42*k),vx:Math.cos(angle)*spec.speed*k,vy:Math.sin(angle)*spec.speed*k,age:0,life:spec.flight,damage:spec.damage,stun:spec.stun};e.projectiles.push(shot);a.held=false;emit(b,'boulderThrow',{objectId:a.target.id,projectileId:shot.id,x:shot.x,y:shot.y,angle,speed:spec.speed*k,damage:spec.damage,stun:spec.stun});setState(b,'rockRelease')}return true}
  if(b.state==='rockRelease'&&b.elapsed>=spec.release){emit(b,'environmentEnd',{move:a.id,objectId:a.target.id,completed:true});e.action=null;setState(b,'recovery');return true}
  if(b.state==='plantDig'){if(!a.consumed&&b.elapsed>=spec.destroyAt){if(!consumeResource(b,a,'destroyed')){stopEnvironment(b,'claimRejected');return true}emit(b,'plantDestroyed',{objectId:a.target.id,x:a.target.x,y:a.target.y})}if(b.elapsed>=spec.dig){emit(b,'environmentEnd',{move:a.id,objectId:a.target.id,completed:true});e.action=null;setState(b,'recovery')}return true}return true;
 }
 function heldBoulder(b){return transform(b,105,0)}
 function projectileTick(b,p,dt){const e=b.environment,alive=[];for(const shot of e.projectiles){const from={x:shot.x,y:shot.y},want={x:shot.x+shot.vx*dt,y:shot.y+shot.vy*dt},bounds=b.bounds;let to={x:clamp(want.x,bounds.x+shot.r,bounds.x+bounds.w-shot.r),y:clamp(want.y,bounds.y+shot.r,bounds.y+bounds.h-shot.r)},wall=to.x!==want.x||to.y!==want.y;if(b.hooks.resolveBoulder){const out=b.hooks.resolveBoulder({bossId:b.id,projectileId:shot.id,from,to:{...to},radius:shot.r});if(out&&Number.isFinite(out.x)&&Number.isFinite(out.y)){to={x:out.x,y:out.y};wall=wall||!!out.hit}}const shape={type:'capsule',ax:from.x,ay:from.y,bx:to.x,by:to.y,r:shot.r};shot.x=to.x;shot.y=to.y;shot.age+=dt;const contact=intersects(shape,p);if(contact&&!p.invulnerable){emit(b,'hit',{targetId:p.id||'player',attackId:shot.id,move:'boulderThrow',step:0,damage:shot.damage,stun:shot.stun,shapes:[shape]});emit(b,'boulderImpact',{projectileId:shot.id,x:shot.x,y:shot.y,reason:'player',stun:shot.stun})}else if(contact||wall||shot.age>=shot.life)emit(b,'boulderImpact',{projectileId:shot.id,x:shot.x,y:shot.y,reason:contact?'dodged':wall?'wall':'expired',stun:0});else alive.push(shot)}e.projectiles=alive}


 function clearEvade(b){b.evade.plan=null;b.evade.pending=null;b.evade.pressure=[]}
 function evadeStatus(b){return {readyIn:Math.max(0,(b.cooldowns.evadeCounter||0)-b.time),active:b.move==='evadeCounter'&&['evadeTell','evadeStep','windup','active'].includes(b.state),stage:b.move==='evadeCounter'?b.state:null,pendingReason:b.evade.pending?.reason||null,lastReason:b.evade.lastReason,side:b.evade.side}}
 function observeEvadeHit(b,hit){const e=b.evade,s=hit.source,spec=MOVES.evadeCounter.evade;if(counterProtected(b)||b.time<(b.cooldowns.evadeCounter||0)||hit.kind!=='melee'||!s||!Number.isFinite(s.x)||!Number.isFinite(s.y)||Math.hypot(s.x-b.x,s.y-b.y)>spec.range*b.config.scale)return;const delta=Math.abs(wrap(Math.atan2(s.y-b.y,s.x-b.x)-b.angle));if(delta>=PI/3)return;const id=s.id||'player';e.pressure=e.pressure.filter(h=>h.id===id&&b.time-h.time<=spec.window);e.pressure.push({id,time:b.time});if(e.pressure.length>=spec.pressureHits)e.pending={reason:'frontPressure',sourceId:id,expires:b.time+1}}
 function validThreat(b,p,list){if(!Array.isArray(list))return null;const k=b.config.scale;return list.slice(0,32).find(t=>{if(!t||typeof t.id!=='string'||!t.id||b.evade.seen.has(t.id)||t.kind!=='melee'||t.sourceId!==(p.id||'player')||!['x','y','angle','range','halfAngle','remaining'].every(key=>Number.isFinite(t[key]))||t.remaining<.08||t.remaining>.5||t.range<=0||t.range>400*k||t.halfAngle<=0||t.halfAngle>PI/2||Math.hypot(t.x-p.x,t.y-p.y)>40*k)return false;const d=Math.hypot(b.x-t.x,b.y-t.y);if(d>MOVES.evadeCounter.evade.range*k||d>t.range+45*k)return false;const direction=Math.atan2(b.y-t.y,b.x-t.x),allowance=Math.asin(clamp(45*k/Math.max(1,d),0,1));return Math.abs(wrap(direction-t.angle))<=t.halfAngle+allowance&&Math.abs(wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle))<PI*2/3})||null}
 function tryEvade(b,p,threats){const e=b.evade;if(e.pending&&(b.time>e.pending.expires||e.pending.sourceId!==(p.id||'player')||Math.hypot(p.x-b.x,p.y-b.y)>MOVES.evadeCounter.evade.range*b.config.scale))e.pending=null;if(counterProtected(b)||b.pendingCounter||b.time<(b.cooldowns.evadeCounter||0)||(b.phase===2&&!b.phaseAnnounced))return false;const allowed=['approach','sniff','circle','territorialRoar','bluffCharge','bluffBrake'].includes(b.state)||(b.state==='windup'&&!b.locked);if(!allowed)return false;const threat=validThreat(b,p,threats),queued=e.pending;if(!threat&&!queued)return false;const reason=threat?'visibleMeleeWindup':queued.reason;if(!startMove(b,'evadeCounter',p,true))return false;e.lastReason=reason;if(threat){e.seen.add(threat.id);e.seenOrder.push(threat.id);if(e.seenOrder.length>128)e.seen.delete(e.seenOrder.shift())}emit(b,'reactiveEvade',{reason,threatId:threat?.id||null,sourceId:p.id||'player',side:e.side});return true}
 function beginEvade(b,p){const spec=MOVES.evadeCounter.evade,k=b.config.scale,heading=Math.atan2(p.y-b.y,p.x-b.x),bounds=b.bounds,margin=Math.min(108*k,Math.min(bounds.w,bounds.h)*.4);const choices=[-1,1].map(side=>{const to={x:clamp(b.x-Math.cos(heading)*spec.back*k-Math.sin(heading)*side*spec.travel*k,bounds.x+margin,bounds.x+bounds.w-margin),y:clamp(b.y-Math.sin(heading)*spec.back*k+Math.cos(heading)*side*spec.travel*k,bounds.y+margin,bounds.y+bounds.h-margin)};let score=Math.hypot(to.x-b.x,to.y-b.y);for(const r of b.environment.world.rocks)if(!b.environment.removed.has('rock:'+r.id)&&pointSeg(r,b,to)<r.r+45*k)score*=.1;return {side,to,score}});const choice=Math.abs(choices[0].score-choices[1].score)<1?choices[random(b)<.5?0:1]:choices.sort((a,c)=>c.score-a.score)[0];b.evade.side=choice.side;b.evade.plan={from:{x:b.x,y:b.y},to:choice.to,blocked:false};b.locked=false;b.moving=0;setState(b,'evadeTell');emit(b,'evadeStart',{from:{x:b.x,y:b.y},to:{...choice.to},side:choice.side,tell:spec.tell,duration:spec.duration})}
 function evadeTick(b,p,dt){if(b.state!=='evadeTell'&&b.state!=='evadeStep')return false;const spec=MOVES.evadeCounter.evade,e=b.evade,plan=e.plan;if(!plan){b.move=null;setState(b,'recovery');return true}const goal=Math.atan2(p.y-b.y,p.x-b.x);b.angle+=clamp(wrap(goal-b.angle),-3.6*dt,3.6*dt);b.moving=0;if(b.state==='evadeTell'){if(b.elapsed>=spec.tell)setState(b,'evadeStep');return true}const q=smooth(b.elapsed/spec.duration),dx=lerp(plan.from.x,plan.to.x,q)-b.x,dy=lerp(plan.from.y,plan.to.y,q)-b.y,wanted=Math.hypot(dx,dy);if(!plan.blocked){const moved=moveBody(b,dx,dy);b.moving=moved/(dt*b.config.walkSpeed*b.config.scale);if(wanted>.01&&moved<wanted*.2)plan.blocked=true}if(b.elapsed>=spec.duration){emit(b,'evadeEnd',{x:b.x,y:b.y,blocked:plan.blocked});e.plan=null;beginStep(b,p)}return true}

 function clearCounter(b){b.pendingCounter=null;b.counterPressure=[]}
 function counterStatus(b){return {readyIn:Math.max(0,(b.cooldowns.counterTurn||0)-b.time),pendingReason:b.pendingCounter?.reason||null,lastReason:b.lastCounterReason,active:b.move==='counterTurn'&&(b.state==='windup'||b.state==='active')}}
 function counterProtected(b){return b.hp<=0||b.state==='dead'||b.state==='stagger'||b.state==='roar'||!!b.honey||!!b.environment.action||!!b.control||isLeap(stepDef(b))||b.move==='counterTurn'||b.move==='evadeCounter'}
 function observeCounterHit(b,hit){
  const source=hit.source,r=MOVES.counterTurn.reactive;if(counterProtected(b)||b.time<(b.cooldowns.counterTurn||0)||!source||!Number.isFinite(source.x)||!Number.isFinite(source.y)||!['melee','ranged'].includes(hit.kind))return;
  const distance=Math.hypot(source.x-b.x,source.y-b.y)/b.config.scale;if(distance<1||distance>r.range)return;
  const delta=Math.abs(wrap(Math.atan2(source.y-b.y,source.x-b.x)-b.angle)),id=source.id||'player';b.counterPressure=b.counterPressure.filter(h=>b.time-h.time<=r.window&&h.id===id);
  if(hit.kind==='melee')b.counterPressure.push({time:b.time,id,angle:delta});
  let reason=null;if(delta>=r.rearAngle)reason='rear';else if(hit.kind==='melee'&&delta>=r.flankAngle&&b.counterPressure.length>=r.flankHits)reason='flankPressure';else if(hit.kind==='melee'&&b.counterPressure.length>=r.frontHits)reason='frontPressure';
  if(reason){const priority={rear:3,flankPressure:2,frontPressure:1};if(!b.pendingCounter||priority[reason]>=priority[b.pendingCounter.reason])b.pendingCounter={reason,source:{id,x:source.x,y:source.y},expires:b.time+r.expires};emit(b,'counterQueued',{reason,sourceId:id,expiresIn:r.expires})}
 }
 function tryCounter(b,p){
  const queued=b.pendingCounter;if(!queued)return false;if(b.time>queued.expires||b.time<(b.cooldowns.counterTurn||0)){b.pendingCounter=null;return false}
  if(counterProtected(b))return false;if(!['approach','sniff','circle','territorialRoar','bluffCharge','bluffBrake'].includes(b.state)&&!(b.state==='windup'&&!b.locked))return false;
  if(b.phase===2&&!b.phaseAnnounced)return false;
  if(queued.source.id!==(p.id||'player')||Math.hypot(p.x-b.x,p.y-b.y)>MOVES.counterTurn.reactive.range*b.config.scale){b.pendingCounter=null;return false}
  const fromAngle=b.angle;if(!startMove(b,'counterTurn',p,true))return false;b.lastCounterReason=queued.reason;emit(b,'reactiveCounter',{reason:queued.reason,sourceId:queued.source.id,fromAngle,targetAngle:Math.atan2(p.y-b.y,p.x-b.x),windup:MOVES.counterTurn.steps[0].wind});return true;
 }

 function interceptStatus(b){return {active:b.move==='healPursuit'&&b.state!=='recovery',stage:b.move==='healPursuit'?b.state:null,readyIn:Math.max(0,(b.cooldowns.healPursuit||0)-b.time),lastReason:b.intercept.lastReason,playerHealing:b.intercept.playerHealing,targetId:b.move==='healPursuit'?b.intercept.targetId:null,retreatSeconds:b.nature.retreat}}
 function tryIntercept(b,p,manual){const spec=MOVES.healPursuit.intercept;b.intercept.playerHealing=p.healing===true;if(b.hp<=0||b.honey||b.control||b.environment.action||b.pendingCounter||(b.phase===2&&!b.phaseAnnounced)||b.time<(b.cooldowns.healPursuit||0)||!['approach','sniff','circle','territorialRoar','bluffCharge','bluffBrake'].includes(b.state))return false;const distance=Math.hypot(p.x-b.x,p.y-b.y)/b.config.scale;if(distance<spec.minRange||distance>spec.maxRange)return false;const reason=p.healing===true?'visibleHealing':!manual&&b.nature.retreat>=spec.retreatSeconds?'observedRetreat':null;if(!reason)return false;if(!startMove(b,'healPursuit',p,true))return false;b.intercept.lastReason=reason;b.nature.note=reason==='visibleHealing'?'เห็นเริ่มฟื้นเลือด → วิ่งกวดเข้าโจมตี':'เห็นถอยออกห่าง → วิ่งปิดระยะ';emit(b,'healIntercept',{reason,distance,playerId:p.id||'player'});emit(b,'aiChoice',{move:'healPursuit',reason:b.nature.note});return true}

 function selectMove(b,p){
  if(b.phase===2&&!b.phaseAnnounced){b.phaseAnnounced=true;b.move=null;setState(b,'roar');emit(b,'phase',{phase:2});return}
  if(tryCounter(b,p))return;
  if(b.honeyUses<2&&b.hp<=b.maxHp*.75&&b.time>=b.honeyReady){startMove(b,'honeyFeast',p);return}
  if(planEnvironment(b,p))return;
  if(planNature(b,p))return;
  const d=Math.hypot(b.x-p.x,b.y-p.y)/b.config.scale,a=Math.abs(wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle));let opts=[];
  if(d>195&&d<540)opts.push(['shoulderRush',2]);
  if(d>145&&d<430)opts.push(['chaseSwipes',4],['rushRavage',5]);
  if(d>130&&d<510)opts.push(['pounceBite',3]);
  if(d>100&&d<430&&b.time>=b.grabReady)opts.push(['pounceGrab',2]);
  if(d<175){opts.push(['feralMaul',6],['doubleSwipe',2],['groundSlam',2]);if(d>70)opts.push(['maul',1]);if(a>1.8)opts.push(['turnSwipe',7]);if(b.phase===2)opts.push(['rampage',5])}
  else if(d<245)opts.push(['maul',2]);
  const n=b.nature;if(n.retreat>.4){for(const o of opts)if(['chaseSwipes','rushRavage','shoulderRush','pounceBite'].includes(o[0]))o[1]+=o[0]==='chaseSwipes'?4:3;n.note='เห็นการถอยหนี → เร่งไล่ด้วยชุดโจมตี'}else if(n.orbit>.4){for(const o of opts)if(['feralMaul','doubleSwipe','groundSlam'].includes(o[0]))o[1]+=2;n.note='เห็นการวนด้านข้าง → เน้นกรงเล็บกวาด'}else n.note=b.phase===2?'พิโรธ → กดดันด้วยชุดโจมตี':'หวงอาณาเขต → ประเมินก่อนลงแรง';
  opts=opts.filter(([id])=>(b.cooldowns[id]||0)<=b.time);for(const o of opts)if(o[0]===b.lastMove)o[1]*=.15;
  const total=opts.reduce((s,o)=>s+o[1],0);let roll=random(b)*total;for(const [id,w]of opts){roll-=w;if(roll<=0){startMove(b,id,p);emit(b,'aiChoice',{move:id,reason:n.note});return}}
 }
 function moveBody(b,dx,dy){const old={x:b.x,y:b.y},bounds=b.bounds,margin=Math.min(108*b.config.scale,Math.min(bounds.w,bounds.h)*.4);b.movementCollision=null;let x=clamp(b.x+dx,bounds.x+margin,bounds.x+bounds.w-margin),y=clamp(b.y+dy,bounds.y+margin,bounds.y+bounds.h-margin);
  if(Math.abs(x-(old.x+dx))>1e-6||Math.abs(y-(old.y+dy))>1e-6)b.movementCollision={source:'bounds',wallId:x<=bounds.x+margin?'left':x>=bounds.x+bounds.w-margin?'right':y<=bounds.y+margin?'top':'bottom'};
  if(b.hooks.resolveMovement){const out=b.hooks.resolveMovement({bossId:b.id,from:old,to:{x,y},radius:45*b.config.scale});if(out&&Number.isFinite(out.x)&&Number.isFinite(out.y)){if(out.hit===true)b.movementCollision={source:'host',wallId:out.wallId||'hostObstacle'};x=clamp(out.x,bounds.x+margin,bounds.x+bounds.w-margin);y=clamp(out.y,bounds.y+margin,bounds.y+bounds.h-margin)}}
  b.x=x;b.y=y;const travelled=Math.hypot(x-old.x,y-old.y);b.gait+=travelled/(23*b.config.scale);return travelled;
 }
 // Close distance along the current heading. Locking freezes heading, not forward motion.
 function pursuitAdvance(b,p,speed,stop,dt){const projection=(p.x-b.x)*Math.cos(b.angle)+(p.y-b.y)*Math.sin(b.angle),travel=Math.min(speed*speedScale(b)*b.config.scale*dt,Math.max(0,projection-stop*b.config.scale));const moved=travel>0?moveBody(b,Math.cos(b.angle)*travel,Math.sin(b.angle)*travel):0;b.moving=moved/(dt*b.config.walkSpeed*b.config.scale);return moved}
 function honeyStatus(b){const remaining=Math.max(0,b.honeyBuffUntil-b.time);return {uses:b.honeyUses,remainingUses:Math.max(0,2-b.honeyUses),active:!!b.honey,source:b.honey?.source||null,stage:b.honey?b.state:null,healed:b.honey?.healed||0,buffRemaining:remaining,attackMultiplier:remaining?MOVES.honeyFeast.honey.attackMultiplier:1,speedMultiplier:remaining?MOVES.honeyFeast.honey.speedMultiplier:1}}
 function honeyGround(b,h){h.source='ground';h.spot={x:b.x,y:b.y};h.face=b.angle;h.nest=transform(b,83,0)}
 function beginHoney(b){
  const settings=MOVES.honeyFeast.honey,z=b.bounds,k=b.config.scale,margin=Math.min(108*k,Math.min(z.w,z.h)*.4),h={source:'ground',healed:0,budget:b.maxHp*settings.healPercent,pending:0,nextHeal:0.25};
  honeyGround(b,h);
  if(b.honeyUses%2===1){const spots=[{x:b.x,y:z.y+margin,face:-PI/2},{x:z.x+z.w-margin,y:b.y,face:0},{x:b.x,y:z.y+z.h-margin,face:PI/2},{x:z.x+margin,y:b.y,face:PI}].map(s=>({...playerPoint(b,s.x,s.y,margin),face:s.face})).sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y));const target=spots[0];if(Math.hypot(target.x-b.x,target.y-b.y)<=settings.seekSpeed*settings.seekLimit*k*.85){h.source='edge';h.spot={x:target.x,y:target.y};h.face=target.face;h.nest={x:target.x+Math.cos(h.face)*83*k,y:target.y+Math.sin(h.face)*83*k}}}
  b.honey=h;b.honeyUses++;b.honeyReady=b.time+MOVES.honeyFeast.cooldown;b.moving=0;setState(b,Math.hypot(h.spot.x-b.x,h.spot.y-b.y)>3*k?'honeySeek':'honeyDig');emit(b,'honeyStart',{source:h.source,spot:{...h.spot},nest:{...h.nest},uses:b.honeyUses,remainingUses:2-b.honeyUses})
 }
 function flushHoneyHeal(b,h){if(h.pending>1e-8){emit(b,'heal',{amount:h.pending,hp:b.hp,total:h.healed,source:'honey'});h.pending=0}}
 function stopHoney(b,reason){if(!b.honey)return;const h=b.honey;flushHoneyHeal(b,h);b.honey=null;emit(b,'honeyEnd',{completed:false,reason,healed:h.healed,uses:b.honeyUses})}
 function honeyTick(b,dt){
  const h=b.honey;if(!h)return false;const settings=MOVES.honeyFeast.honey,k=b.config.scale;
  if(b.state==='honeySeek'){
   const dx=h.spot.x-b.x,dy=h.spot.y-b.y,d=Math.hypot(dx,dy),goal=Math.atan2(dy,dx);b.angle+=clamp(wrap(goal-b.angle),-3.4*dt,3.4*dt);const stride=Math.min(d,settings.seekSpeed*speedScale(b)*k*dt*Math.max(0,Math.cos(wrap(goal-b.angle))));const moved=moveBody(b,Math.cos(b.angle)*stride,Math.sin(b.angle)*stride);b.moving=moved/(dt*b.config.walkSpeed*k);
   if(d<=3*k){b.moving=0;setState(b,'honeyDig')}else if(b.elapsed>=settings.seekLimit){honeyGround(b,h);b.moving=0;setState(b,'honeyDig');emit(b,'honeyRelocate',{source:'ground',nest:{...h.nest},reason:'blockedOrTooFar'})}return true;
  }
  if(b.state==='honeyDig'){b.moving=0;b.angle+=clamp(wrap(h.face-b.angle),-3.4*dt,3.4*dt);if(b.elapsed>=settings.dig){setState(b,'honeyEat');emit(b,'honeyEat',{duration:settings.eat,healBudget:h.budget,source:h.source})}return true}
  if(b.state==='honeyEat'){
   b.moving=0;const span=Math.min(dt,Math.max(0,settings.eat-(b.elapsed-dt))),amount=Math.min(h.budget-h.healed,b.maxHp-b.hp,h.budget/settings.eat*span);if(amount>0){b.hp=Math.min(b.maxHp,b.hp+amount);h.healed+=amount;h.pending+=amount}
   if(b.elapsed+1e-9>=h.nextHeal){flushHoneyHeal(b,h);h.nextHeal+=.25}
   if(b.elapsed+1e-9>=settings.eat){flushHoneyHeal(b,h);b.honey=null;b.honeyBuffUntil=b.time+settings.buffDuration;emit(b,'honeyEnd',{completed:true,healed:h.healed,uses:b.honeyUses});emit(b,'buffStart',{id:'honeyVigor',duration:settings.buffDuration,attackMultiplier:settings.attackMultiplier,speedMultiplier:settings.speedMultiplier});setState(b,'recovery')}return true;
  }return false;
 }
 function isLeap(s){return s&&(s.type==='leapBite'||s.type==='leapGrab')}
 function playerPoint(b,x,y,r){const z=b.bounds;return {x:clamp(x,z.x+r,z.x+z.w-r),y:clamp(y,z.y+r,z.y+z.h-r)}}
 function leapPlan(b,s){const target=b.leapAim||transform(b,200,0),travel=clamp(Math.hypot(target.x-b.x,target.y-b.y)-86*b.config.scale,0,s.leapRange*b.config.scale),margin=Math.min(108*b.config.scale,Math.min(b.bounds.w,b.bounds.h)*.4),to=playerPoint(b,b.x+Math.cos(b.angle)*travel,b.y+Math.sin(b.angle)*travel,margin);return {from:{x:b.x,y:b.y},to,angle:b.angle}}
 function gripPoint(b){const r=solveRig(b);return {x:(r.foreL.toe.x+r.foreR.toe.x)*.5,y:(r.foreL.toe.y+r.foreR.toe.y)*.5}}
 function releasePlayer(b,reason){if(!b.control){b.grab=null;return}const c=b.control;b.control=null;b.grab=null;b.grabReady=b.time+8;emit(b,'release',{targetId:c.targetId,controlId:c.controlId,x:c.x,y:c.y,reason,invulnerability:.85})}
 function wallTarget(b,from,r,wall){const z=b.bounds,candidates=[{x:from.x,y:z.y+r,wall:'top'},{x:z.x+z.w-r,y:from.y,wall:'right'},{x:from.x,y:z.y+z.h-r,wall:'bottom'},{x:z.x+r,y:from.y,wall:'left'}].map(p=>({...playerPoint(b,p.x,p.y,r),wall:p.wall}));return wall?candidates.find(p=>p.wall===wall):candidates.sort((a,c)=>Math.hypot(a.x-from.x,a.y-from.y)-Math.hypot(c.x-from.x,c.y-from.y))[0]}
 function beginGrab(b,p,s){const initialAir=pose(b).air||0,radius=clamp(p.r||14,1,Math.min(b.bounds.w,b.bounds.h)*.2);b.grab={targetId:p.id||'player',radius,initialAir,bitten:false};b.leap=null;setState(b,'grabHold');const at=gripPoint(b),point=playerPoint(b,at.x,at.y+initialAir,radius);b.control={...point,targetId:b.grab.targetId,controlId:attackId(b)+':control',kind:'grabbed',locked:true,height:initialAir};emit(b,'grab',{...b.control,unblockable:true});emit(b,'hit',{targetId:b.grab.targetId,attackId:attackId(b)+':catch',move:b.move,step:b.stepIndex,phase:'catch',damage:s.damage,unblockable:true,bypassInvulnerability:false,knockback:{x:0,y:0},shapes:[]})}
 function controlTick(b,p,dt){
  if(!b.control||!b.grab)return false;const g=b.grab,c=b.control,settings=MOVES[b.move]?.grab;
  if(!settings){releasePlayer(b,'cancelled');return true}
  if(b.state==='grabHold'||b.state==='throwWind'){
   if(b.state==='throwWind'){const goal=Math.atan2(g.wall.y-b.y,g.wall.x-b.x);b.angle+=clamp(wrap(goal-b.angle),-4*dt,4*dt)}
   const at=gripPoint(b),air=pose(b).air||0,pos=playerPoint(b,at.x,at.y+air,g.radius);c.x=pos.x;c.y=pos.y;c.height=air;
   if(b.state==='grabHold'){
    if(!g.bitten&&b.elapsed>=settings.biteAt){g.bitten=true;emit(b,'bite',{targetId:g.targetId,x:c.x,y:c.y});emit(b,'hit',{targetId:g.targetId,attackId:attackId(b)+':bite',move:b.move,step:b.stepIndex,phase:'bite',damage:settings.biteDamage,bypassInvulnerability:true,shapes:[]})}
    if(b.elapsed>=settings.hold){g.wall=wallTarget(b,c,g.radius);setState(b,'throwWind');emit(b,'throwWarning',{targetId:g.targetId,to:{...g.wall}})}
   }else if(b.elapsed>=settings.throwWind){
    g.from={x:c.x,y:c.y};g.wall=wallTarget(b,g.from,g.radius,g.wall.wall);g.duration=clamp(Math.hypot(g.wall.x-g.from.x,g.wall.y-g.from.y)/(settings.throwSpeed*b.config.scale),.12,1.8);c.kind='thrown';setState(b,'throwFlight');emit(b,'throw',{targetId:g.targetId,controlId:c.controlId,from:{...g.from},to:{...g.wall},duration:g.duration})
   }return true;
  }
  if(b.state==='throwFlight'){
   const t=clamp(b.elapsed/g.duration,0,1),from={x:c.x,y:c.y},desired={x:lerp(g.from.x,g.wall.x,t),y:lerp(g.from.y,g.wall.y,t)};let point=desired,collision=null;
   if(b.hooks.resolvePlayerThrow){const out=b.hooks.resolvePlayerThrow({bossId:b.id,targetId:g.targetId,from,to:desired,radius:g.radius});if(out&&Number.isFinite(out.x)&&Number.isFinite(out.y)){point=out;if(out.hit)collision=out}}
   Object.assign(c,playerPoint(b,point.x,point.y,g.radius));c.height=Math.sin(t*PI)*24*b.config.scale;
   if(collision||t>=1){const targetId=g.targetId,controlId=c.controlId,x=c.x,y=c.y,wall=collision?.wallId||g.wall.wall;emit(b,'hit',{targetId,attackId:attackId(b)+':wall',move:b.move,step:b.stepIndex,phase:'wall',damage:settings.wallDamage,bypassInvulnerability:true,shapes:[]});emit(b,'wallImpact',{targetId,controlId,x,y,wall,stun:.45});releasePlayer(b,'wallImpact');setState(b,'recovery')}return true;
  }return false;
 }
 function update(b,dt,input={}){
  if(input.world!==undefined)setEnvironment(b,input.world);
  b.intercept.playerHealing=input.player?.healing===true;
  if(Number.isFinite(dt)&&dt>0){const frame=Math.min(dt,b.config.maxFrame);observeNature(b,input.player,frame);b.acc+=frame;let loops=0;while(b.acc+1e-10>=b.config.fixedStep){tick(b,b.config.fixedStep,input);b.acc-=b.config.fixedStep;if(++loops>240)break}}
  const events=b.events;b.events=[];return events;
 }
 function tick(b,dt,input){
  const prevRig=solveRig(b);b.time+=dt;b.elapsed+=dt;b.trails=b.trails.filter(t=>b.time-t.time<.30);if(b.hp<=0||b.state==='dead')return;
  if(b.time-b.lastHit>2)b.stagger=Math.max(0,b.stagger-18*dt);
  if(b.hp/b.maxHp<=b.config.phaseThreshold)b.phase=2;
  if(b.honeyBuffUntil>0&&b.time>=b.honeyBuffUntil){b.honeyBuffUntil=0;emit(b,'buffEnd',{id:'honeyVigor'})}
  const p=input.player;if(!p||p.alive===false||!Number.isFinite(p.x)||!Number.isFinite(p.y)||(b.control&&(p.id||'player')!==b.control.targetId)||(b.move==='healPursuit'&&(p.id||'player')!==b.intercept.targetId)){clearCounter(b);clearEvade(b);if(b.move==='healPursuit'){b.move=null;b.intercept.targetId=null;setState(b,'recovery')}if(b.move==='evadeCounter'){b.move=null;setState(b,'recovery')}stopEnvironment(b,'targetUnavailable');b.environment.projectiles=[];if(b.honey){stopHoney(b,'targetUnavailable');b.move=null;setState(b,'recovery')}if(b.control){releasePlayer(b,'targetUnavailable');setState(b,'recovery')}return}
  projectileTick(b,p,dt);
  if(environmentTick(b,p,dt))return;
  if(honeyTick(b,dt))return;
  if(controlTick(b,p,dt))return;
  if(tryCounter(b,p))return;
  if(tryIntercept(b,p,!!input.manual))return;
  if(tryEvade(b,p,input.attackThreats))return;
  if(evadeTick(b,p,dt))return;
  if(natureTick(b,p,dt))return;
  const s=stepDef(b);
  if(b.state==='stagger'){b.moving=0;if(b.elapsed>=(b.staggerDuration||1.05)){b.move=null;setState(b,'approach')}return}
  if(b.state==='roar'){b.moving=0;if(b.elapsed>=1.25)setState(b,'recovery');return}
  if(b.state==='recovery'){b.moving=0;const duration=b.move?MOVES[b.move].recovery:.6;if(b.elapsed>=duration){b.move=null;setState(b,'approach')}return}
  if(b.state==='gap'){b.moving=0;if(b.elapsed>=s.gap){b.stepIndex++;beginStep(b,p)}return}
  if(b.state==='pursuit'){
   b.aim=Math.atan2(p.y-b.y,p.x-b.x);b.angle+=clamp(wrap(b.aim-b.angle),-3.6*dt,3.6*dt);
   const d=Math.hypot(p.x-b.x,p.y-b.y),ramp=smooth(b.elapsed/.12),alignment=Math.max(0,Math.cos(wrap(b.aim-b.angle)));
   pursuitAdvance(b,p,s.pursuit.speed*ramp*alignment,s.pursuit.stop,dt);
   if(d<=s.pursuit.stop*b.config.scale+1||b.elapsed>=s.pursuit.duration){b.moving=0;setState(b,'windup')}return;
  }
  if(b.state==='approach'){
   b.moving=0;if(!input.manual)selectMove(b,p);if(b.state!=='approach')return;
   const d=Math.hypot(p.x-b.x,p.y-b.y),target=Math.atan2(p.y-b.y,p.x-b.x);b.angle+=clamp(wrap(target-b.angle),-1.9*dt,1.9*dt);
   if(!input.manual&&d>125*b.config.scale){const base=b.nature.retreat>.4?(b.phase===2?148:128):(b.phase===2?b.config.rageWalkSpeed:b.config.walkSpeed),speed=base*speedScale(b)*b.config.scale;const travelled=moveBody(b,Math.cos(b.angle)*speed*dt,Math.sin(b.angle)*speed*dt);b.moving=travelled/dt/(b.config.walkSpeed*b.config.scale)}return;
  }
  if(b.state==='windup'){
   b.moving=0;const lockAt=s.wind-(s.lockLead??.28);
   if(!b.locked){b.aim=Math.atan2(p.y-b.y,p.x-b.x);const rate=s.turnRate||2.5;b.angle+=clamp(wrap(b.aim-b.angle),-rate*dt,rate*dt);if(isLeap(s))b.leapAim={x:p.x,y:p.y};if(b.elapsed>=lockAt){b.locked=true;b.aim=b.angle;if(isLeap(s))b.leapPlan=leapPlan(b,s);emit(b,'lock',{angle:b.angle,move:b.move,step:b.stepIndex})}}
   if(s.windSpeed)pursuitAdvance(b,p,b.locked?s.carrySpeed:s.windSpeed,s.stop,dt);
   if(b.elapsed+1e-9>=s.wind){b.locked=true;b.aim=b.angle;if(isLeap(s))b.leap={...(b.leapPlan||leapPlan(b,s)),blocked:false};setState(b,'active');emit(b,'attack',{attackId:attackId(b),move:b.move,step:b.stepIndex})}return;
  }
  if(b.state==='active'){
   const old={x:b.x,y:b.y};b.moving=0;
   if(isLeap(s)&&b.leap&&!b.leap.blocked){const l=b.leap,t=clamp(b.elapsed/s.active,0,1),dx=lerp(l.from.x,l.to.x,t)-b.x,dy=lerp(l.from.y,l.to.y,t)-b.y,wanted=Math.hypot(dx,dy),moved=moveBody(b,dx,dy);if(wanted>1e-5&&moved<wanted*.2)l.blocked=true}
   else if(s.speed&&s.stop)pursuitAdvance(b,p,s.speed,s.stop,dt);
   else if(s.speed){const speed=s.speed*speedScale(b)*b.config.scale,travel=moveBody(b,Math.cos(b.aim)*speed*dt,Math.sin(b.aim)*speed*dt);b.moving=travel/(dt*b.config.walkSpeed*b.config.scale);b.rushTravel+=travel;if(b.move==='shoulderRush'&&b.movementCollision&&rushCollision(b,p))return;if(travel<speed*dt*.25)b.elapsed=s.active}
   else if(s.advanceSpeed)pursuitAdvance(b,p,s.advanceSpeed,s.stop,dt);
   const shapes=getHitboxes(b,prevRig,old);const targetId=p.id||'player';
   if(s.type==='slam'&&b.elapsed>=.10&&!b.impactEmitted){b.impactEmitted=true;const spot=solveRig(b).slam;emit(b,'impact',{x:spot.x,y:spot.y,radius:92*b.config.scale})}
   if(!b.hitTargets.has(targetId)&&!p.invulnerable&&p.alive!==false&&shapes.some(shape=>intersects(shape,p))){b.hitTargets.add(targetId);if(s.type==='leapGrab'){beginGrab(b,p,s);return}emit(b,'hit',{targetId,attackId:attackId(b),move:b.move,step:b.stepIndex,damage:s.damage,interruptHeal:s.interruptHeal===true,knockback:{x:Math.cos(b.angle)*90,y:Math.sin(b.angle)*90},shapes})}
   const rig=solveRig(b);if(s.type==='swipe'||s.type==='sweep'||s.type==='pursuitSweep'||s.type==='counterSweep'){const toe=rig[s.side<0?'foreL':'foreR'].toe;b.trails.push({x:toe.x,y:toe.y,time:b.time,serial:b.stepSerial})}
   if(b.elapsed+1e-9>=s.active){if(isLeap(s)){b.leap=null;emit(b,'land',{x:b.x,y:b.y,move:b.move})}if(b.stepIndex<MOVES[b.move].steps.length-1){if(s.gap>0)setState(b,'gap');else{b.stepIndex++;beginStep(b,p)}}else setState(b,'recovery')}
  }
 }
 function rushCollision(b,p){
  const c=b.movementCollision,e=b.environment;
  if(c.source==='host'){
   const rock=e.world.rocks.find(o=>o.id===c.wallId&&!e.removed.has('rock:'+o.id)&&Math.hypot(o.x-b.x,o.y-b.y)<=o.r+49*b.config.scale);
   if(rock){const fromMove=b.move;clearCounter(b);clearEvade(b);if(startMove(b,'boulderThrow',p,true,rock)){setState(b,'rockPickup');emit(b,'rushRockPickup',{objectId:rock.id,x:rock.x,y:rock.y,fromMove,pickup:MOVES.boulderThrow.environment.pickup});return true;}}
   if(e.removed.has('rock:'+c.wallId)){b.moving=0;setState(b,'recovery');return true;}
  }
  if(b.rushTravel>=48*b.config.scale){rushCrash(b);return true;}return false;
 }
 function rushCrash(b){const move=b.move,wall=b.movementCollision.wallId;clearCounter(b);clearEvade(b);b.stagger=0;b.staggerDuration=1.8;b.staggerReason='rushCrash';b.crash={wall,x:b.x,y:b.y,time:b.time,opening:1.8};b.move=null;b.leap=null;b.moving=0;b.hitTargets.clear();b.trails=[];setState(b,'stagger');emit(b,'rushCrash',{...b.crash,move});}
 function attackId(b){return b.id+':'+b.sequence+':'+b.stepIndex}
 function widePawPose(s,t){const eased=smooth(t),theta=s.side*(1.15-2.30*eased),a=s.side*(.35-1.35*eased),dx=13,dy=s.side*25,tx=Math.cos(theta)*s.radius,ty=Math.sin(theta)*s.radius;return {x:tx-20-(dx*Math.cos(a)-dy*Math.sin(a)),y:ty-s.side*30-(dx*Math.sin(a)+dy*Math.cos(a)),a,chestYaw:s.side*(.18-.42*eased)}}
 function pose(b){
  const s=stepDef(b),wind=b.state==='windup',active=b.state==='active',p=s?(wind?clamp(b.elapsed/s.wind,0,1):active?clamp(b.elapsed/s.active,0,1):b.state==='gap'?1:0):0;
  const gait=Math.sin(b.gait),walk=clamp(b.moving,0,1.8),breath=Math.sin(b.time*2.4)*.012;
  const out={chestYaw:Math.sin(b.gait*.5)*.025*walk,pelvisYaw:-Math.sin(b.gait*.5)*.025*walk,headYaw:0,bodyScaleX:1+breath,bodyScaleY:1-breath,foreL:{x:gait*5*walk,y:0,a:-gait*.08*walk},foreR:{x:-gait*5*walk,y:0,a:gait*.08*walk},hindL:{x:-gait*6*walk,y:0,a:gait*.08*walk},hindR:{x:gait*6*walk,y:0,a:-gait*.08*walk},lift:0,air:0};
  if(s&&(wind||active)){
   if(isLeap(s)){const q=wind?smooth(p):1;const launch=smooth(clamp(p/.2,0,1));out.bodyScaleX=wind?1-.13*q:lerp(.87,1.08,launch);out.bodyScaleY=wind?1+.08*q:lerp(1.08,.94,launch);out.air=active?Math.sin(p*PI)*s.leapHeight*b.config.scale:0;out.foreL={x:wind?-12*q:-12+44*smooth(clamp(p/.2,0,1)),y:wind?4:4-14*smooth(clamp(p/.2,0,1)),a:wind?.2:lerp(.2,-.14,launch)};out.foreR={x:wind?-12*q:-12+44*smooth(clamp(p/.2,0,1)),y:wind?-4:-4+14*smooth(clamp(p/.2,0,1)),a:wind?-.2:lerp(-.2,.14,launch)};out.hindL={x:wind?8*q:lerp(8,-12,launch),y:-4,a:wind?-.12:lerp(-.12,.25,launch)};out.hindR={x:wind?8*q:lerp(8,-12,launch),y:4,a:wind?.12:lerp(.12,-.25,launch)}}
   if(s.type==='pursuitSweep'||s.type==='counterSweep'){const key=s.side<0?'foreL':'foreR',target=widePawPose(s,active?p:0),f=active?1:smooth(p);out[key]={x:lerp(out[key].x,target.x,f),y:lerp(out[key].y,target.y,f),a:lerp(out[key].a,target.a,f)};out.chestYaw=lerp(out.chestYaw,target.chestYaw,f);out.headYaw=-out.chestYaw*.3}
   if(s.type==='counterSweep'&&wind&&!b.locked){const step=Math.sin(b.elapsed*18)*7;out.hindL.x=step;out.hindR.x=-step;out.pelvisYaw=Math.sin(b.elapsed*12)*.035}
   if(s.type==='swipe'||s.type==='sweep'){
    const key=s.side<0?'foreL':'foreR',side=s.side,reach=s.type==='sweep'?1.25:1;
    if(wind){out[key]={x:-8*smooth(p),y:side*9*smooth(p),a:side*.36*smooth(p)};out.chestYaw=side*.16*smooth(p)}
    else{const t=smooth(p);out[key]={x:Math.sin(t*PI)*36*reach,y:-side*Math.sin(t*PI)*30*reach,a:side*(.36-1.35*t)};out.chestYaw=side*(.16-.40*t)}
   }
   if(s.type==='slam'){out.lift=wind?smooth(p):1-smooth(b.elapsed/.10);out.bodyScaleX+=.12*out.lift;out.foreL={x:24*out.lift,y:-8*out.lift,a:-.26*out.lift};out.foreR={x:24*out.lift,y:8*out.lift,a:.26*out.lift};out.headYaw=Math.sin(p*PI)*.03}
   if(s.type==='rush'||s.type==='bite'){const t=wind?smooth(p):1;out.chestYaw=Math.sin(b.gait)*.025;out.headYaw=0;out.foreL.x-=t*7;out.foreR.x-=t*7;out.bodyScaleX-=.05*t}
   if(s.type==='bite'&&s.retract)out.headBack=s.retract*(wind?smooth(p):1-smooth(p));
  }
  if(s&&(b.state==='gap'||b.state==='recovery')&&(s.type==='swipe'||s.type==='sweep')){const fade=1-smooth(b.elapsed/.16),key=s.side<0?'foreL':'foreR';out[key]={x:0,y:0,a:-s.side*.99*fade};out.chestYaw=-s.side*.24*fade}
  if(s&&(b.state==='gap'||b.state==='recovery')&&(s.type==='pursuitSweep'||s.type==='counterSweep')){const fade=1-smooth(b.elapsed/.16),key=s.side<0?'foreL':'foreR',last=widePawPose(s,1);out[key]={x:last.x*fade,y:last.y*fade,a:last.a*fade};out.chestYaw=last.chestYaw*fade}
  if(b.state==='grabHold'||b.state==='throwWind'){const q=b.state==='throwWind'?smooth(b.elapsed/.55):0;out.foreL={x:49-20*q,y:18-5*q,a:-.05};out.foreR={x:49-20*q,y:-18+5*q,a:.05};out.air=b.state==='grabHold'?(b.grab?.initialAir||0)*(1-smooth(b.elapsed/.18)):0;out.bodyScaleX=1+.06*q;out.headYaw=b.state==='grabHold'?Math.sin(clamp((b.elapsed-.32)/.3,0,1)*PI)*.12:0}
  if(b.state==='throwFlight'){const f=1-smooth(b.elapsed/.3);out.foreL={x:64*f,y:12*f,a:-.15*f};out.foreR={x:64*f,y:-12*f,a:.15*f}}
  if(b.state==='honeyDig'){const dig=Math.sin(b.elapsed*16),q=clamp(b.elapsed/1.25,0,1);out.foreL={x:12+dig*11,y:3,a:-.12+dig*.15};out.foreR={x:12-dig*11,y:-3,a:.12+dig*.15};out.headYaw=Math.sin(b.elapsed*8)*.035;out.bodyScaleX=.96;out.bodyScaleY=1.03;out.hindL.x=out.hindR.x=5;out.lift=q*.1}
  if(b.state==='honeyEat'){const chew=Math.sin(b.elapsed*14);out.foreL={x:42+chew*2,y:17,a:-.05};out.foreR={x:42+chew*2,y:-17,a:.05};out.headYaw=chew*.045;out.bodyScaleX=.97;out.bodyScaleY=1.03}
  if(b.state==='evadeTell'){const q=smooth(b.elapsed/.10);out.bodyScaleX=.96;out.bodyScaleY=1.04;out.pelvisYaw=-b.evade.side*.08*q;out.foreL.x-=6*q;out.foreR.x-=6*q}
  if(b.state==='evadeStep'){const q=Math.sin(clamp(b.elapsed/.30,0,1)*PI);out.bodyScaleX=.97;out.pelvisYaw=-b.evade.side*.12*q;out.chestYaw=b.evade.side*.07*q;out.foreL.y-=b.evade.side*8*q;out.foreR.y-=b.evade.side*8*q;out.hindL.y+=b.evade.side*5*q;out.hindR.y+=b.evade.side*5*q}
  if(b.state==='rockPickup'){const q=smooth(b.elapsed/MOVES.boulderThrow.environment.pickup);out.foreL={x:55*q,y:18*q,a:-.12*q};out.foreR={x:55*q,y:-18*q,a:.12*q};out.bodyScaleX=.97+.08*q;out.lift=.4*q;out.headYaw=Math.sin(b.elapsed*10)*.025*(1-q)}
  if(b.state==='rockAim'){out.foreL={x:55,y:18,a:-.12};out.foreR={x:55,y:-18,a:.12};out.bodyScaleX=1.05;out.lift=.4;out.headYaw=0}
  if(b.state==='rockRelease'){const t=clamp(b.elapsed/.30,0,1),q=1-smooth(t),reach=(55+18*Math.sin(t*PI))*q;out.foreL={x:reach,y:18*q,a:-.12*q};out.foreR={x:reach,y:-18*q,a:.12*q};out.bodyScaleX=1+.05*q}
  if(b.state==='plantDig'){const q=Math.sin(b.elapsed*18);out.foreL={x:55+q*13,y:4,a:-.15+q*.18};out.foreR={x:55-q*13,y:-4,a:.15+q*.18};out.bodyScaleX=.96;out.headYaw=Math.sin(b.elapsed*9)*.04}
  if(b.state==='sniff'){out.headYaw=Math.sin(b.elapsed*17)*.055;out.bodyScaleX=.98;out.foreL.x=2+Math.sin(b.elapsed*9)*2;out.foreR.x=-2-Math.sin(b.elapsed*9)*2}
  if(b.state==='circle'){out.headYaw=b.nature.look;out.chestYaw+=b.nature.direction*.025;out.pelvisYaw-=b.nature.direction*.025}
  if(b.state==='territorialRoar'){const lift=Math.sin(clamp(b.elapsed/BEHAVIORS.bluff.roar,0,1)*PI);out.lift=lift*.6;out.foreL.x+=14*lift;out.foreR.x+=14*lift;out.headYaw=Math.sin(b.elapsed*20)*.045;out.bodyScaleY+=.06*lift}
  if(b.state==='bluffCharge'){out.bodyScaleX=1.04;out.foreL.x-=5;out.foreR.x-=5}
  if(b.state==='bluffBrake'){const brace=1-smooth(b.elapsed/BEHAVIORS.bluff.brake);out.foreL.x+=10*brace;out.foreR.x+=10*brace;out.bodyScaleX=1-.04*brace}
  if(b.state==='roar'){out.lift=Math.sin(clamp(b.elapsed/1.25,0,1)*PI);out.foreL.x+=24*out.lift;out.foreR.x+=24*out.lift;out.headYaw=Math.sin(b.elapsed*22)*.035;out.bodyScaleY+=.08*out.lift}
  if(b.state==='stagger'){out.headYaw=Math.sin(b.elapsed*17)*.10*(1-clamp(b.elapsed,0,1));out.bodyScaleX-=.04}
  if(b.state==='dead'){out.bodyScaleX=.97;out.bodyScaleY=.87;out.headYaw=.25}
  // Hind paws brace under load; forelimb geometry stays fixed-length and shared with collision.
  const load=clamp(out.lift+(wind?smooth(p)*.45:0),0,1);
  out.hindL.x-=4*load;out.hindR.x-=4*load;out.hindL.y-=3*load;out.hindR.y+=3*load;out.hindL.a-=.08*load;out.hindR.a+=.08*load;
  if(['rockPickup','rockAim','rockRelease','grabHold','throwWind','honeyDig','plantDig'].includes(b.state)){const brace=b.state==='rockPickup'?smooth(b.elapsed/MOVES.boulderThrow.environment.pickup):b.state==='rockRelease'?1-smooth(b.elapsed/.3):1;out.hindL.x-=5*brace;out.hindR.x-=5*brace;out.hindL.y-=3*brace;out.hindR.y+=3*brace;out.hindL.a-=.09*brace;out.hindR.a+=.09*brace;}
  return out;
 }
 function solveRig(b){
  const po=pose(b),r={},raised=p=>({x:p.x,y:p.y-po.air});const node=(id,x,y,a,parent)=>{let q;if(parent){const n=r[parent],dx=x-n.rest.x,dy=y-n.rest.y,c=Math.cos(n.localA),s=Math.sin(n.localA);q={x:n.localX+dx*c-dy*s,y:n.localY+dx*s+dy*c}}else q={x,y};const pa=parent?r[parent].localA:0,localA=pa+a,world=raised(transform(b,q.x,q.y));r[id]={...world,angle:b.angle+localA,localX:q.x,localY:q.y,localA,rest:{x,y}};return r[id]};
  node('root',0,0,0);node('pelvis',-39,0,po.pelvisYaw,'root');node('chest',28,0,po.chestYaw,'root');node('head',59-(po.headBack||0),0,po.headYaw,'chest');
  for(const [key,x,y,parent,tx,ty]of [['foreL',20,-30,'chest',33,-55],['foreR',20,30,'chest',33,55],['hindL',-49,-34,'pelvis',-43,-54],['hindR',-49,34,'pelvis',-43,54]]){
   const o=po[key],n=node(key,x+o.x,y+o.y,o.a,parent);n.rest={x,y};const dx=tx-x,dy=ty-y,c=Math.cos(n.localA),ss=Math.sin(n.localA);n.toe=raised(transform(b,n.localX+dx*c-dy*ss,n.localY+dx*ss+dy*c));
   if(key.startsWith('fore')){
    const side=key==='foreL'?-1:1,ch=r.chest,ca=Math.cos(ch.localA),sa=Math.sin(ch.localA),shoulder={x:ch.localX-8*ca-side*30*sa,y:ch.localY-8*sa+side*30*ca},desired={x:n.localX+dx*c-dy*ss,y:n.localY+dx*ss+dy*c},pawAngle=n.localA+side*Math.atan2(10,85),px=Math.cos(pawAngle)*FORE_LIMB.paw,py=Math.sin(pawAngle)*FORE_LIMB.paw,target={x:desired.x-px,y:desired.y-py},vx=target.x-shoulder.x,vy=target.y-shoulder.y,wanted=Math.hypot(vx,vy),length=clamp(wanted,Math.abs(FORE_LIMB.upper-FORE_LIMB.lower)+.01,FORE_LIMB.upper+FORE_LIMB.lower-.02),ux=wanted>1e-8?vx/wanted:0,uy=wanted>1e-8?vy/wanted:side,a=(FORE_LIMB.upper**2-FORE_LIMB.lower**2+length**2)/(2*length),h=Math.sqrt(Math.max(0,FORE_LIMB.upper**2-a*a)),elbow={x:shoulder.x+ux*a-uy*h*side,y:shoulder.y+uy*a+ux*h*side},wrist={x:shoulder.x+ux*length,y:shoulder.y+uy*length};
    const joint=(pt,angle)=>({...raised(transform(b,pt.x,pt.y)),angle:b.angle+angle,localX:pt.x,localY:pt.y,localA:angle});
    r[key+'Shoulder']=joint(shoulder,Math.atan2(elbow.y-shoulder.y,elbow.x-shoulder.x));r[key+'Elbow']=joint(elbow,Math.atan2(wrist.y-elbow.y,wrist.x-elbow.x));r['foreUpper'+(side<0?'L':'R')]=r[key+'Shoulder'];r['foreLower'+(side<0?'L':'R')]=r[key+'Elbow'];
    Object.assign(n,raised(transform(b,wrist.x,wrist.y)),{localX:wrist.x,localY:wrist.y,reachLimited:wanted>length+.001});n.toe=raised(transform(b,wrist.x+px,wrist.y+py));n.shoulder=r[key+'Shoulder'];n.elbow=r[key+'Elbow'];
   }
  }
  r.mouth=raised(transform(b,r.head.localX+43*Math.cos(r.head.localA),r.head.localY+43*Math.sin(r.head.localA)));r.slam=raised(transform(b,58,0));r.pose=po;return r;
 }
 function getHitboxes(b,prior,old){
  if(b.state!=='active'||!b.move||b.hp<=0)return [];const s=stepDef(b),r=solveRig(b),k=b.config.scale;
  if(isLeap(s)){if(b.elapsed/s.active<s.contactStart||b.leap?.blocked)return [];if(s.type==='leapBite'){const q=prior?prior.mouth:r.mouth;return [{type:'capsule',ax:q.x,ay:q.y,bx:r.mouth.x,by:r.mouth.y,r:22*k}]}const l=r.foreL.toe,z=r.foreR.toe,at={x:(l.x+z.x)*.5,y:(l.y+z.y)*.5},old=prior?{x:(prior.foreL.toe.x+prior.foreR.toe.x)*.5,y:(prior.foreL.toe.y+prior.foreR.toe.y)*.5}:at;return [{type:'capsule',ax:l.x,ay:l.y,bx:z.x,by:z.y,r:19*k},{type:'capsule',ax:old.x,ay:old.y,bx:at.x,by:at.y,r:23*k}]}
  if(s.type==='slam')return b.elapsed>=.10?[{type:'circle',x:r.slam.x,y:r.slam.y,r:92*k}]:[];
  if(s.type==='bite'){const q=prior?prior.mouth:r.mouth;return [{type:'capsule',ax:q.x,ay:q.y,bx:r.mouth.x,by:r.mouth.y,r:21*k}]}
  if(s.type==='rush'){const tip=transform(b,58,0),back=old||b;return [{type:'capsule',ax:back.x,ay:back.y,bx:tip.x,by:tip.y,r:36*k}]}
  const key=s.side<0?'foreL':'foreR',n=r[key],q=prior?prior[key].toe:n.toe,shapes=[{type:'capsule',ax:n.x,ay:n.y,bx:n.toe.x,by:n.toe.y,r:17*k},{type:'capsule',ax:q.x,ay:q.y,bx:n.toe.x,by:n.toe.y,r:20*k}];
  if(s.type==='pursuitSweep'||s.type==='counterSweep'){shapes.push({type:'capsule',ax:n.shoulder.x,ay:n.shoulder.y,bx:n.elbow.x,by:n.elbow.y,r:14*k},{type:'capsule',ax:n.elbow.x,ay:n.elbow.y,bx:n.x,by:n.y,r:13*k})}return shapes;
 }
 function getHurtboxes(b){if(b.hp<=0)return [];const r=solveRig(b),k=b.config.scale;return [{type:'circle',part:'body',x:r.root.x,y:r.root.y,r:45*k},{type:'circle',part:'head',x:r.head.x,y:r.head.y,r:24*k},...['foreL','foreR'].map(id=>({type:'circle',part:id,x:r[id].toe.x,y:r[id].toe.y,r:18*k}))]}
 function getTelegraphs(b){
  if((b.state==='evadeTell'||b.state==='evadeStep')&&b.evade.plan){const e=b.evade.plan;return [{type:'capsule',ax:b.x,ay:b.y,bx:e.to.x,by:e.to.y,r:18*b.config.scale,locked:false,damage:0,progress:clamp(b.elapsed/.30,0,1),role:'evade'}]}
  if(b.state==='rockAim'){const at=heldBoulder(b),spec=MOVES.boulderThrow.environment;return [{type:'capsule',ax:at.x,ay:at.y,bx:at.x+Math.cos(b.angle)*spec.speed*spec.flight*b.config.scale,by:at.y+Math.sin(b.angle)*spec.speed*spec.flight*b.config.scale,r:clamp(b.environment.action.target.r,22*b.config.scale,42*b.config.scale),locked:b.locked,damage:spec.damage,progress:clamp(b.elapsed/spec.aim,0,1),role:'boulder'}]}
  if(b.state==='plantDig'){const o=b.environment.action.target;return [{type:'circle',x:o.x,y:o.y,r:o.r+16*b.config.scale,locked:true,damage:0,progress:clamp(b.elapsed/1.35,0,1),role:'plant'}]}
  if(b.state==='bluffCharge'){const to=transform(b,110,0);return [{type:'capsule',ax:b.x,ay:b.y,bx:to.x,by:to.y,r:20*b.config.scale,locked:false,damage:0,progress:clamp(b.elapsed/BEHAVIORS.bluff.charge,0,1),role:'bluff'}]}
  if(b.state==='throwWind'&&b.control&&b.grab)return [{type:'capsule',ax:b.control.x,ay:b.control.y,bx:b.grab.wall.x,by:b.grab.wall.y,r:14*b.config.scale,locked:true,progress:clamp(b.elapsed/MOVES[b.move].grab.throwWind,0,1),damage:0,role:'throwPath'}];
  if(b.state==='pursuit'&&b.move){const s=stepDef(b),k=b.config.scale,lead=140*k;return [{type:'capsule',ax:b.x,ay:b.y,bx:b.x+Math.cos(b.angle)*lead,by:b.y+Math.sin(b.angle)*lead,r:26*k,locked:false,progress:clamp(b.elapsed/s.pursuit.duration,0,1),damage:0,role:'pursuitPath'}]}
  if(b.state!=='windup'||!b.move)return [];const s=stepDef(b),k=b.config.scale,r=solveRig(b),base={locked:b.locked,progress:clamp(b.elapsed/s.wind,0,1),damage:s.damage};
  if(isLeap(s)){const plan=b.leapPlan||leapPlan(b,s),reach=s.type==='leapGrab'?78:102,x=plan.to.x+Math.cos(plan.angle)*reach*k,y=plan.to.y+Math.sin(plan.angle)*reach*k;return [{...base,type:'capsule',ax:b.x,ay:b.y,bx:x,by:y,r:22*k,role:'leapPath'},{...base,type:'circle',x,y,r:(s.type==='leapGrab'?39:30)*k,role:'leapContact'}]}
  if(s.type==='pursuitSweep'||s.type==='counterSweep')return [{...base,type:'sector',x:b.x,y:b.y,angle:b.angle,half:1.75,r:(s.radius+s.advanceSpeed*s.active+24)*k,step:b.stepIndex,total:s.type==='counterSweep'?1:3,role:s.type==='counterSweep'?'counterSweep':'pursuitSweep'}];
  if(s.type==='slam')return [{...base,type:'circle',x:r.slam.x,y:r.slam.y,r:92*k}];
  if(s.type==='rush'||s.type==='bite'){const range=(s.type==='rush'?s.speed*s.active+58:150)*k;return [{...base,type:'capsule',ax:b.x,ay:b.y,bx:b.x+Math.cos(b.angle)*range,by:b.y+Math.sin(b.angle)*range,r:(s.type==='rush'?36:23)*k}]}
  return [{...base,type:'sector',x:b.x,y:b.y,angle:b.angle,half:s.type==='sweep'?1.9:1.5,r:(s.type==='sweep'?130:115)*k}];
 }
 function takeHit(b,hit={}){
  const damage=hit.damage;if(!Number.isFinite(damage)||damage<=0||b.hp<=0)return {accepted:false,damage:0};
  if(hit.id!=null){if(b.seen.has(hit.id))return {accepted:false,damage:0};b.seen.add(hit.id);b.seenOrder.push(hit.id);if(b.seenOrder.length>512)b.seen.delete(b.seenOrder.shift())}
  const part=['body','head','foreL','foreR'].includes(hit.part)?hit.part:'body';let factor=part==='head'?1.25:part==='body'&&!b.armorBroken?.85:1;
  const dealt=Math.min(b.hp,damage*factor);b.hp=Math.max(0,b.hp-dealt);b.lastHit=b.time;const posture=Number.isFinite(hit.stagger)&&hit.stagger>0?hit.stagger:0;b.stagger+=posture;
  if(part==='body'&&!b.armorBroken){b.armor=Math.max(0,b.armor-damage);if(b.armor===0){b.armorBroken=true;b.stagger=b.config.staggerLimit;emit(b,'partBreak',{part:'mantle'})}}
  emit(b,'damaged',{damage:dealt,part,hp:b.hp});if(b.hp<=0){clearCounter(b);clearEvade(b);stopEnvironment(b,'bossDead');b.environment.projectiles=[];stopHoney(b,'bossDead');if(b.honeyBuffUntil>0){b.honeyBuffUntil=0;emit(b,'buffEnd',{id:'honeyVigor',reason:'bossDead'})}releasePlayer(b,'bossDead');b.move=null;b.leap=null;b.hitTargets.clear();b.trails=[];setState(b,'dead');emit(b,'death')}else if(b.stagger>=b.config.staggerLimit){clearCounter(b);clearEvade(b);stopEnvironment(b,'stagger');stopHoney(b,'stagger');releasePlayer(b,'stagger');b.stagger=0;b.staggerDuration=1.05;b.staggerReason='impact';b.move=null;b.leap=null;b.hitTargets.clear();b.trails=[];setState(b,'stagger');emit(b,'stagger')}else{observeCounterHit(b,hit);observeEvadeHit(b,hit)}
  return {accepted:true,damage:dealt,part};
 }
 function snapshot(b){return {id:b.id,x:b.x,y:b.y,angle:b.angle,hp:b.hp,maxHp:b.maxHp,phase:b.phase,state:b.state,move:b.move,step:b.stepIndex,elapsed:b.elapsed,armor:b.armor,armorBroken:b.armorBroken,stagger:b.stagger,time:b.time,honey:honeyStatus(b),counter:counterStatus(b),behavior:behaviorStatus(b),environment:environmentStatus(b),evade:evadeStatus(b),intercept:interceptStatus(b),crash:b.getCrashStatus()}}
 function render(b,ctx,options={}){if(options.renderer)options.renderer.draw(ctx,b,options);else{ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);ctx.fillStyle='#805436';ctx.beginPath();ctx.ellipse(0,0,67*b.config.scale,43*b.config.scale,0,0,TAU);ctx.fill();ctx.fillStyle='#b08958';ctx.beginPath();ctx.arc(65*b.config.scale,0,24*b.config.scale,0,TAU);ctx.fill();ctx.restore()}}
 return {version:'1.10.2',create,MOVES,BEHAVIORS,DEFAULTS,FORE_LIMB,heldBoulder,solveRig,pose,getHitboxes,getHurtboxes,getTelegraphs,intersects,pointSeg,transform,wrap,clamp,lerp};
});
;
/* Runtime texture puppet. No per-frame image processing; 11 cached rigid texture parts.
 * Source art faces UP; runtime angle=0 faces RIGHT. Both use the same rig. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./brambleback.js'));else root.BIOHunter.BramblebackSkin=factory(root.BIOHunter.Brambleback)})(typeof globalThis!=='undefined'?globalThis:this,function(API){
 'use strict';
 const S=.14,OX=512,OY=790;
 const PARTS=[
  {id:'hindL',poly:[[30,1000],[295,1020],[335,1200],[252,1380],[20,1380]],pivot:[270,1140]},
  {id:'hindR',poly:[[729,1020],[994,1000],[1004,1380],[772,1380],[689,1200]],pivot:[754,1140]},
  {id:'foreUpperL',bone:{from:[300,650],to:[170,750],length:API.FORE_LIMB.upper,radius:15}},
  {id:'foreUpperR',bone:{from:[724,650],to:[854,750],length:API.FORE_LIMB.upper,radius:15}},
  {id:'foreLowerL',bone:{from:[170,750],to:[110,625],length:API.FORE_LIMB.lower,radius:12}},
  {id:'foreLowerR',bone:{from:[854,750],to:[914,625],length:API.FORE_LIMB.lower,radius:12}},
  {id:'pelvis',poly:[[260,880],[760,880],[850,1130],[800,1400],[230,1400],[174,1130]],pivot:[512,1069]},
  {id:'chest',poly:[[350,340],[674,340],[820,520],[760,780],[796,1040],[720,1120],[304,1120],[228,1040],[264,780],[204,520]],pivot:[512,590]},
  {id:'head',poly:[[200,0],[824,0],[824,325],[700,425],[640,485],[384,485],[324,425],[200,325]],pivot:[512,369]},
  {id:'foreL',poly:[[10,485],[170,475],[225,555],[210,640],[160,675],[40,665],[0,600]],pivot:[110,625]},
  {id:'foreR',poly:[[1014,485],[854,475],[799,555],[814,640],[864,675],[984,665],[1024,600]],pivot:[914,625]}
 ];
 const ellipse=(ctx,x,y,rx,ry,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()};
 function honeycomb(ctx,x,y,k,a,time){ctx.save();ctx.translate(x,y);ctx.rotate(a);ellipse(ctx,0,2*k,20*k,15*k,'#80501f');for(const [cx,cy]of [[-10,-6],[0,-9],[10,-6],[-15,3],[-5,2],[5,2],[15,3],[-10,11],[0,11],[10,11]]){ctx.beginPath();for(let i=0;i<6;i++){const v=i*Math.PI/3,px=(cx+Math.cos(v)*5.7)*k,py=(cy+Math.sin(v)*5.7)*k;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();ctx.fillStyle='#b87420';ctx.fill();ctx.lineWidth=1.7*k;ctx.strokeStyle='#f1c45a';ctx.stroke();ellipse(ctx,cx*k,cy*k,1.5*k,1.8*k,'#f8da78')}for(let i=0;i<3;i++){const t=(time*.9+i*.31)%1;ellipse(ctx,(i-1)*10*k,(13+t*11)*k,1.6*k,(2+t)*k,'#e8a52b')}ctx.restore()}
 function drawHoneyGround(ctx,b){const h=b.honey;if(!h)return;const k=b.config.scale;if(b.state==='honeySeek'){ellipse(ctx,h.nest.x,h.nest.y,17*k,10*k,'#4d3b2566');return}if(b.state!=='honeyDig'&&b.state!=='honeyEat')return;ellipse(ctx,h.nest.x,h.nest.y+4*k,30*k,19*k,'#18221d');ellipse(ctx,h.nest.x,h.nest.y+5*k,25*k,14*k,'#513b28');if(b.state==='honeyDig'){for(let i=0;i<8;i++){const a=i*Math.PI/4,t=(b.elapsed*2.8+i*.19)%1;ellipse(ctx,h.nest.x+Math.cos(a)*(15+t*25)*k,h.nest.y+Math.sin(a)*(8+t*15)*k-Math.sin(t*Math.PI)*15*k,(3-t)*k,(2.3-t)*k,'#886943')}const grow=Math.max(0,Math.min(1,(b.elapsed-.45)/.65));if(grow>0)honeycomb(ctx,h.nest.x,h.nest.y-8*grow*k,k*grow,b.angle,b.time)}}

 function drawBoulder(ctx,o){const r=o.r||34;ctx.save();ctx.translate(o.x,o.y);ellipse(ctx,1,r*.45,r*1.05,r*.40,'#0c1c1855');ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,rr=r*[1,.86,1.03,.9,1,.91,.95,.86][i];i?ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):ctx.moveTo(Math.cos(a)*rr,Math.sin(a)*rr)}ctx.closePath();ctx.fillStyle='#687568';ctx.fill();ctx.strokeStyle='#263d31';ctx.lineWidth=3;ctx.stroke();ctx.beginPath();ctx.moveTo(-r*.65,-r*.30);ctx.lineTo(-r*.1,-r*.70);ctx.lineTo(r*.55,-r*.3);ctx.lineTo(r*.1,r*.1);ctx.closePath();ctx.fillStyle='#96a28c';ctx.fill();ctx.strokeStyle='#394f3b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-r*.5,r*.55);ctx.lineTo(-r*.1,-r*.05);ctx.lineTo(r*.6,r*.4);ctx.stroke();ctx.restore()}
 function drawPlant(ctx,o){const r=o.r||18;ellipse(ctx,o.x,o.y+5,r*1.5,r*.75,'#122d2055');ctx.save();ctx.translate(o.x,o.y);for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.save();ctx.rotate(a);ctx.fillStyle=i%2?'#8bc862':'#42ab76';ctx.strokeStyle='#1e6c46';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,-r*.7,r*.32,r*.8,-.15,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeStyle='#c7e69388';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-r*1.25);ctx.stroke();ctx.restore()}ellipse(ctx,0,0,5,5,'#ceea92');ctx.restore()}
 function drawWorld(ctx,world={}){for(const o of world.plants||[])if(o.active!==false&&!o.removed&&!o.destroyed&&!o.gathered)drawPlant(ctx,o);for(const o of world.rocks||[])if(o.active!==false&&!o.removed&&!o.destroyed)drawBoulder(ctx,o)}

 function makeRenderer(image,canvasFactory){
  if(!image||!image.width)throw new TypeError('Load skin image first');
  const factory=canvasFactory||((w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c});
  const cache=PARTS.map(p=>{
   if(p.bone){const {from,to,length,radius}=p.bone,density=3,canvas=factory(Math.ceil((length+2*radius)*density),Math.ceil(2*radius*density)),c=canvas.getContext('2d'),a=Math.atan2(to[1]-from[1],to[0]-from[0]),scale=length/Math.hypot(to[0]-from[0],to[1]-from[1]);c.scale(density,density);c.translate(radius,radius);c.beginPath();c.arc(length,0,radius,-Math.PI/2,Math.PI/2);c.arc(0,0,radius,Math.PI/2,Math.PI*1.5);c.closePath();c.clip();c.rotate(-a);c.scale(scale,scale);c.translate(-from[0],-from[1]);c.drawImage(image,0,0,1024,1536);return {...p,canvas,w:length+2*radius,h:2*radius}}

   const minX=Math.min(...p.poly.map(v=>v[0])),minY=Math.min(...p.poly.map(v=>v[1])),maxX=Math.max(...p.poly.map(v=>v[0])),maxY=Math.max(...p.poly.map(v=>v[1]));
   const canvas=factory(Math.ceil((maxX-minX)*.5),Math.ceil((maxY-minY)*.5)),c=canvas.getContext('2d');c.scale(.5,.5);c.translate(-minX,-minY);c.beginPath();p.poly.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();c.drawImage(image,0,0,1024,1536);return {...p,canvas,minX,minY,w:maxX-minX,h:maxY-minY};
  });
  // Small cached fur patches cover pivot seams without stretching the limb texture.
  const fur=factory(128,128),fc=fur.getContext('2d');fc.beginPath();fc.arc(64,64,63,0,Math.PI*2);fc.clip();fc.drawImage(image,400,900,224,224,0,0,128,128);fc.globalCompositeOperation='destination-in';const feather=fc.createRadialGradient(64,64,25,64,64,63);feather.addColorStop(0,'#fff');feather.addColorStop(1,'#fff0');fc.fillStyle=feather;fc.fillRect(0,0,128,128);
  const exposed=factory(160,160),ec=exposed.getContext('2d');ec.beginPath();for(let i=0;i<18;i++){const a=i*Math.PI/9,r=i%2?67:78;i?ec.lineTo(80+Math.cos(a)*r,80+Math.sin(a)*r):ec.moveTo(80+Math.cos(a)*r,80+Math.sin(a)*r)}ec.closePath();ec.clip();ec.drawImage(image,390,905,244,280,0,0,160,160);
  return {draw(ctx,b,options={}){
   const r=API.solveRig(b),k=b.config.scale,po=r.pose;ctx.save();
   ctx.save();ctx.translate(b.x,b.y+9*k);ctx.rotate(b.angle);const height=Math.min(1,(po.air||0)/(50*k)),shadow=1-height*.22;ellipse(ctx,-6*k,0,89*k*shadow,58*k*shadow,'rgba(0,0,0,'+(.25-height*.11)+')');ctx.restore();
   drawHoneyGround(ctx,b);
   if(b.hp>0&&b.getHoneyStatus().buffRemaining>0){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);ctx.strokeStyle='#e1b84d66';ctx.lineWidth=2*k;ctx.setLineDash([6*k,10*k]);ctx.beginPath();ctx.ellipse(0,0,91*k,61*k,0,0,Math.PI*2);ctx.stroke();ctx.restore()}
   if(b.phase===2&&b.hp>0){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);ellipse(ctx,5*k,0,59*k,37*k,'rgba(213,86,40,.14)');ctx.restore()}
   if(po.air<3*k){for(const key of ['foreL','foreR','hindL','hindR']){const n=r[key];ctx.save();ctx.translate(n.x,n.y+3*k);ctx.rotate(n.angle);ellipse(ctx,0,0,13*k,8*k,'rgba(4,14,9,.18)');ctx.restore();}}
   for(const key of ['foreL','foreR']){const n=r[key];ctx.save();ctx.translate(n.shoulder.x,n.shoulder.y);ctx.rotate(r.chest.angle);ctx.drawImage(fur,-10*k,-10*k,20*k,20*k);ctx.restore();}
   // Each upper/lower segment rotates at fixed length; paws are separate rigid cutouts.
   for(const p of cache){if(p.id==='foreL'&&b.environment.action?.held){const at=API.heldBoulder(b);drawBoulder(ctx,{...at,r:Math.min(42*k,b.environment.action.target.r)})}const n=r[p.id];ctx.save();ctx.translate(n.x,n.y);if(p.bone){ctx.rotate(n.angle);ctx.scale(k,k);if(b.state==='dead')ctx.globalAlpha=.58;ctx.drawImage(p.canvas,-p.bone.radius,-p.bone.radius,p.w,p.h);if(p.id.startsWith('foreLower'))ctx.drawImage(fur,-8,-8,16,16);ctx.restore();continue}ctx.rotate(n.angle+Math.PI/2);
    const torso=p.id==='chest'||p.id==='pelvis';ctx.scale(k*(torso?po.bodyScaleY:1),k*(torso?po.bodyScaleX:1));
    if(b.state==='dead')ctx.globalAlpha=.58;
    ctx.drawImage(p.canvas,(p.minX-p.pivot[0])*S,(p.minY-p.pivot[1])*S,p.w*S,p.h*S);ctx.restore();
   }
   const step=API.MOVES[b.move]?.steps[b.stepIndex];const jaw=b.move==='pounceBite'&&b.state==='active'?Math.sin(Math.min(1,b.elapsed/.5)*Math.PI):step?.type==='bite'&&b.state==='active'?Math.sin(Math.min(1,b.elapsed/step.active)*Math.PI):b.state==='grabHold'?Math.max(0,Math.sin(Math.min(1,Math.max(0,(b.elapsed-.28)/.40))*Math.PI)):0;
   if(jaw>.05){ctx.save();ctx.translate(r.mouth.x-Math.cos(r.head.angle)*11*k,r.mouth.y-Math.sin(r.head.angle)*11*k);ctx.rotate(r.head.angle);ctx.fillStyle='#291d18';ctx.beginPath();ctx.ellipse(2*k,0,(5+6*jaw)*k,(3+4*jaw)*k,0,0,Math.PI*2);ctx.fill();ellipse(ctx,4*k,0,4*k,2*k,'#a66e62');ctx.fillStyle='#e9ddba';for(const sign of [-1,1]){ctx.beginPath();ctx.moveTo(-1*k,sign*(3+3*jaw)*k);ctx.lineTo(5*k,sign*(4+3*jaw)*k);ctx.lineTo(4*k,sign*1.2*k);ctx.closePath();ctx.fill()}ctx.restore()}
   if(b.state==='honeyEat'&&b.honey){const x=(r.foreL.toe.x+r.foreR.toe.x)*.5+Math.cos(b.angle)*10*k,y=(r.foreL.toe.y+r.foreR.toe.y)*.5+Math.sin(b.angle)*10*k;honeycomb(ctx,x,y,k,b.angle,b.time);for(let i=0;i<3;i++){const a=b.time*(1.8+i*.35)+i*2.1,bx=x+Math.cos(a)*(32+i*3)*k,by=y+Math.sin(a)*22*k;ellipse(ctx,bx,by-3*k,3*k,1.6*k,'#e4e7cd88');ellipse(ctx,bx,by,3*k,2*k,'#eac34f');ellipse(ctx,bx+.7*k,by,1*k,2*k,'#2c2a20')}}
   for(const shot of b.getProjectiles())drawBoulder(ctx,shot);
   if(b.state==='plantDig'){const a=b.environment.action;if(a){for(let i=0;i<7;i++){const t=(b.elapsed*2.8+i*.17)%1,angle=i*Math.PI*2/7;ellipse(ctx,a.target.x+Math.cos(angle)*(10+30*t)*k,a.target.y+Math.sin(angle)*15*k-Math.sin(t*Math.PI)*20*k,(3-t)*k,(2-t*.5)*k,'#967747')}}}
   if(b.armorBroken){ctx.save();ctx.translate(r.chest.x,r.chest.y);ctx.rotate(r.chest.angle+Math.PI/2);ctx.drawImage(exposed,-26*k,-27*k,52*k,54*k);ctx.strokeStyle='#463225';ctx.lineWidth=2*k;for(const side of [-1,1]){for(let i=0;i<3;i++){const x=side*(16+i%2*3)*k,y=(-15+i*13)*k;ctx.beginPath();ctx.moveTo(x,y-7*k);ctx.lineTo(x-side*7*k,y-2*k);ctx.lineTo(x-side*2*k,y+7*k);ctx.stroke();ctx.strokeStyle='#a08050';ctx.lineWidth=1*k;ctx.beginPath();ctx.moveTo(x,y-7*k);ctx.lineTo(x-side*6*k,y-2*k);ctx.stroke();ctx.strokeStyle='#463225';ctx.lineWidth=2*k}}ctx.restore();}
   if(options.rig){ctx.strokeStyle='#72dbc0';ctx.lineWidth=1;for(const key of ['chest','head','pelvis','foreL','foreR','hindL','hindR']){const n=r[key],joints=[];ctx.beginPath();if(key.startsWith('fore')){ctx.moveTo(n.shoulder.x,n.shoulder.y);ctx.lineTo(n.elbow.x,n.elbow.y);ctx.lineTo(n.x,n.y);joints.push([n.shoulder,'#ffe5a9'],[n.elbow,'#f0a96b'])}else{const parent=r[key==='head'?'chest':key.startsWith('hind')?'pelvis':'root'];ctx.moveTo(parent.x,parent.y);ctx.lineTo(n.x,n.y)}if(n.toe)ctx.lineTo(n.toe.x,n.toe.y);ctx.stroke();for(const [q,color]of joints)ellipse(ctx,q.x,q.y,3,3,color);ellipse(ctx,n.x,n.y,3,3,'#ffe5a9');if(n.toe)ellipse(ctx,n.toe.x,n.toe.y,3,3,'#75ecdb')}}
   ctx.restore();
  },parts:PARTS};
 }
 function drawShape(ctx,s,fill,stroke){ctx.fillStyle=fill;ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.beginPath();if(s.type==='circle')ctx.arc(s.x,s.y,s.r,0,Math.PI*2);else if(s.type==='capsule'){const a=Math.atan2(s.by-s.ay,s.bx-s.ax);ctx.arc(s.bx,s.by,s.r,a-Math.PI/2,a+Math.PI/2);ctx.arc(s.ax,s.ay,s.r,a+Math.PI/2,a+Math.PI*1.5)}else{ctx.moveTo(s.x,s.y);ctx.arc(s.x,s.y,s.r,s.angle-s.half,s.angle+s.half);ctx.closePath()}ctx.fill();ctx.stroke()}
 function drawTelegraphs(ctx,b){ctx.save();for(const s of b.getTelegraphs()){if(!s.locked)ctx.setLineDash([7,6]);else ctx.setLineDash([]);drawShape(ctx,s,s.locked?'rgba(255,181,75,.17)':'rgba(120,213,212,.10)',s.locked?'#ffcc7b':'#8ed7d2');}ctx.setLineDash([]);for(const s of b.getHitboxes())drawShape(ctx,s,'rgba(240,88,69,.18)','#ff9277');ctx.restore()}
 return {makeRenderer,drawShape,drawTelegraphs,drawWorld,drawBoulder,drawPlant,PARTS};
});
;
/* Engine-neutral host bridge EXAMPLE. These callbacks are a proposed contract,
 * not a claim about APIs present in the BIO Hunter main game. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./brambleback.js'));else root.BIOHunter.createBramblebackAdapter=factory(root.BIOHunter.Brambleback)})(typeof globalThis!=='undefined'?globalThis:this,function(API){
 'use strict';
 return function createBramblebackAdapter(options){
  if(!options||typeof options.onDamage!=='function')throw new TypeError('Host must supply onDamage(event)');
  const boss=API.create({id:options.id,x:options.x,y:options.y,angle:options.angle,seed:options.seed,bounds:options.bounds,config:options.config,world:options.world,hooks:{resolveMovement:options.resolveMovement,resolvePlayerThrow:options.resolvePlayerThrow,resolveBoulder:options.resolveBoulder,consumeWorldObject:options.consumeWorldObject}});
  return {boss,
   update(dt,player,world,attackThreats){const events=boss.update(dt,{player,world,attackThreats});for(const e of events){if(e.type==='hit')options.onDamage(e);else if(options.onBossEvent)options.onBossEvent(e)}if(options.onPlayerControl)options.onPlayerControl(boss.getPlayerControl());return events},
   takeHit(confirmedHit){return boss.takeHit(confirmedHit)},
   draw(ctx,renderer,settings={}){boss.render(ctx,{...settings,renderer})},
   getHurtboxes(){return boss.getHurtboxes()},
   getPlayerControl(){return boss.getPlayerControl()},
   getHoneyStatus(){return boss.getHoneyStatus()},
   getCounterStatus(){return boss.getCounterStatus()},
   getEvadeStatus(){return boss.getEvadeStatus()},
   getCrashStatus(){return boss.getCrashStatus()},
   getInterceptStatus(){return boss.getInterceptStatus()},
   getBehaviorStatus(){return boss.getBehaviorStatus()},
   setEnvironment(world){return boss.setEnvironment(world)},
   getEnvironmentStatus(){return boss.getEnvironmentStatus()},
   getProjectiles(){return boss.getProjectiles()},
   cancelMove(reason){boss.cancelMove(reason)},
   getSnapshot(){return boss.snapshot()}
  };
 };
});
