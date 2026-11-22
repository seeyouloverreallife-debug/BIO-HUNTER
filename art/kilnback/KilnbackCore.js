/* Kilnback v1.8.0 — deterministic thermal-resource encounter, seconds and radians. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.KilnbackCore=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function length(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function diff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
  function point(x, y) { return { x: x, y: y }; }
  function closest(p, a, b) {
    var dx = b.x-a.x, dy = b.y-a.y, q = dx*dx+dy*dy;
    var t = q ? clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/q, 0, 1) : 0;
    return { x:a.x+dx*t, y:a.y+dy*t, t:t };
  }
  function segmentDistance(p, a, b) { return length(p, closest(p,a,b)); }
  function cross(ax,ay,bx,by) { return ax*by-ay*bx; }
  function intersection(a,b,c,d) {
    var x=b.x-a.x,y=b.y-a.y,u=d.x-c.x,v=d.y-c.y, den=cross(x,y,u,v);
    if(Math.abs(den)<1e-8)return null;
    var t=cross(c.x-a.x,c.y-a.y,u,v)/den, q=cross(c.x-a.x,c.y-a.y,x,y)/den;
    return t>=0&&t<=1&&q>=0&&q<=1 ? {x:a.x+t*x,y:a.y+t*y,t:t}:null;
  }
  function circleRay(a,b,c,r) {
    var dx=b.x-a.x,dy=b.y-a.y,fx=a.x-c.x,fy=a.y-c.y,A=dx*dx+dy*dy;
    if(!A)return length(a,c)<=r?0:null;
    var C=fx*fx+fy*fy-r*r;if(C<=0)return 0;
    var B=2*(fx*dx+fy*dy),D=B*B-4*A*C;if(D<0)return null;
    var t=(-B-Math.sqrt(D))/(2*A);return t>=0&&t<=1?t:null;
  }
  function blocked(a,b,obstacles,r) {
    for(var i=0;i<(obstacles||[]).length;i++){
      var o=obstacles[i];if(o.dead||o.broken||o.hp===0)continue;
      var t=circleRay(a,b,o,(o.r||o.radius||24)+(r||0));if(t!==null)return true;
    }return false;
  }
  // Exact segment-versus-sector candidates, including intersections with the outer circle.
  function sectorPoint(a,b,p,range,angle,arc) {
    var list=[a,b,closest(p,a,b)],dx=b.x-a.x,dy=b.y-a.y,A=dx*dx+dy*dy;
    if(A){var fx=a.x-p.x,fy=a.y-p.y,B=2*(fx*dx+fy*dy),C=fx*fx+fy*fy-range*range,D=B*B-4*A*C;
      if(D>=0){for(var k=-1;k<=1;k+=2){var t=(-B+k*Math.sqrt(D))/(2*A);if(t>=0&&t<=1)list.push(point(a.x+t*dx,a.y+t*dy));}}}
    for(var side=-1;side<=1;side+=2){var ang=angle+side*arc;
      var c=intersection(a,b,p,point(p.x+Math.cos(ang)*range,p.y+Math.sin(ang)*range));if(c)list.push(c);}
    var best=null,bestD=Infinity;
    for(var i=0;i<list.length;i++){
      var v=list[i],d=length(p,v);
      if(d<=range+1e-5&&(d<1e-5||Math.abs(diff(Math.atan2(v.y-p.y,v.x-p.x),angle))<=arc+1e-5)&&d<bestD){best=v;bestD=d;}
    }return best;
  }
  function shapeHit(s,p){
    if(s.type==='annulus'){var d=length(s,p),pr=p.r||14;return d<=s.r+pr&&d+pr>=s.inner;}
    if(s.type==='circle')return length(s,p)<=s.r+(p.r||14);
    if(s.type==='capsule')return segmentDistance(p,point(s.ax,s.ay),point(s.bx,s.by))<=s.r+(p.r||14);
    var d=length(s,p);return d<=s.r+(p.r||14)&&Math.abs(diff(Math.atan2(p.y-s.y,p.x-s.x),s.angle))<=s.half+Math.atan2(p.r||14,Math.max(1,d));
  }
  var MOVES={
    bite:{name:'Ember Snap',th:'งับเขี้ยวเถ้า',wind:.50,active:.22,recover:.56,damage:12,heat:8,parry:true},
    rake:{name:'Furnace Rake',th:'ตะกุยหน้าเตา',wind:.68,active:.48,recover:.72,damage:9,heat:15,parry:true},
    tail:{name:'Ash Rudder',th:'คลายตัวฟาดหาง',wind:.78,active:.42,recover:.82,damage:17,heat:14,parry:true},
    slip:{name:'Cinder Slip',th:'ม้วนหลบเฉียง',wind:.38,active:.46,recover:.38,damage:0,heat:12,parry:false},
    wheel:{name:'Kilnwheel',th:'กงล้อเตาเถ้า',wind:1.00,active:.60,recover:1.08,damage:20,heat:24,parry:true},
    grind:{name:'Cinder Furrow',th:'ขูดเกล็ดเปิดร่องเถ้า',wind:1.00,active:.52,recover:.95,damage:0,heat:26,parry:false},
    burrow:{name:'Kiln Tremor',th:'มุดดินสะเทือนเตา',wind:.85,active:1.00,recover:1.08,damage:19,heat:16,parry:false},
    vent:{name:'Kiln Exhale',th:'พ่นไอจากเตา',wind:.95,active:.34,recover:.94,damage:18,heat:-30,parry:false},
    spin:{name:'Scale Inferno',th:'เกล็ดเพลิงหมุนล่า',wind:1.10,active:2.70,recover:1.10,damage:7,heat:25,parry:false},
    nova:{name:'Backdraft',th:'เตาปะทุย้อน',wind:1.20,active:.26,recover:2.20,damage:24,heat:0,parry:false},
    stoke:{name:'Bellows Scrape',th:'ครูดพื้นเร่งเตา',wind:.70,active:1.30,recover:.65,damage:0,heat:0,parry:false},
    fan:{name:'Cinder Fan',th:'เกล็ดถ่านกระสุน',wind:.80,active:.70,recover:.80,damage:15,heat:0,parry:false},
    jet:{name:'Furnace Lance',th:'พ่นไฟหัวเตา',wind:1.05,active:1.45,recover:1.05,damage:9,heat:0,parry:false},
    rings:{name:'Thermal Halo',th:'คลื่นวงแหวนเตา',wind:1.05,active:1.20,recover:1.35,damage:21,heat:0,parry:false},
    slag:{name:'Slag Rain',th:'สะบัดฝนตะกรัน',wind:1.00,active:1.30,recover:.95,damage:14,heat:0,parry:false},
    pyre:{name:'Cinder Hearth',th:'ปูเตาเพลิง',wind:1.10,active:.48,recover:.85,damage:0,heat:8,parry:false},
    cataclysm:{name:'Kiln Cataclysm',th:'เตามหันตเพลิง',wind:3,active:.25,recover:1.35,damage:32,heat:0,parry:false}
  };
  var HEAT={open:65,critical:90,cool:3.5,brokenCool:4.2,brokenGain:.85,hotDamage:1.18};
  var THERMAL={stoke:{gain:40,cooldown:10},fan:{min:35,cost:22,cooldown:6,speed:360,reach:250},jet:{min:55,cost:30,cooldown:9,hitGap:.45,reach:235},rings:{min:72,cost:40,cooldown:11,inner:64,outer:205,width:14},slag:{min:45,cost:24,cooldown:8,beats:[.18,.62,1.06],radius:29}};
  var SPIN={radius:92,hitGap:1.0,speed:[140,153,166],period:.90,counterStart:.18,counterEnd:.50,stagger:2.60,retarget:.55,turnRate:2.1};
  var BURNING={threshold:100,warning:1.20,drain:6,fireDrain:2.4,fireGain:12,spellRatio:.35,spellMax:18,auraRadius:112,auraDamage:17,hitGap:1.05,trailInterval:1.35,trailRadius:64,trailDamage:14,trailLife:5.5,trailWarm:.45,exitStagger:2,heatLock:8,pyreRadius:82,pyreLife:7,pyreWarm:.65,pyreDamage:9,maxZones:9};
  var CATACLYSM={cost:35,breakDamage:180,knockdown:4,heatLock:BURNING.heatLock,cooldown:18,lowHeat:38,charge:3,farCharge:4,farDistance:260,minHeat:22,minReserve:2,escapeDistance:210,escapeReset:175,escapeSeconds:3.2,escapeCount:3,escapeWindow:9,floorDamage:9,floorLife:5,floorWarm:.65};
  var PROFILES={base:{name:'KILNBACK',hp:1950,damage:1,speed:1,partHp:1,breakDamage:180},ravager:{name:'RAVAGER KILNBACK',hp:2550,damage:1.12,speed:1.12,partHp:1.25,breakDamage:220}};
  var RAVAGER_MOVES={ravage:{name:'Ravager Rush',th:'พุ่งล่าสามจังหวะ',wind:1.00,active:2.40,recover:1.05,damage:12,heat:20,parry:true},pincer:{name:'Scissor Pyre',th:'เตาเพลิงหนีบทาง',wind:1.10,active:.40,recover:.90,damage:0,heat:16,parry:false},beam:{name:'Cinder Requiem',th:'ลำแสงเตาวินาศ',wind:3.40,active:4.20,recover:2.50,damage:22,heat:0,parry:false},rebuff:{name:'Cinder Recoil',th:'พ่นไฟถอยสวน',wind:.22,active:.52,recover:.48,damage:13,heat:4,parry:false},flare:{name:'Cinder Pursuit',th:'พุ่งเพลิงไล่ล่า',wind:.30,active:.42,recover:.65,damage:25,heat:10,parry:false}};
  var RAVAGER={rushReach:165,rushRadius:30,rushLead:.28,rushEnd:.68,rushTurn:1.5,rushCooldown:8,pincerCooldown:10,pincerSide:62,pincerStep:45,pincerRadius:33,pincerDamage:7,pincerLife:4.6,pincerWarm:.60,maxChain:2};
  var BEAM={minHeat:70,cost:30,burningReserve:2,cooldown:24,initialCooldown:8,chargeTurn:.60,fireTurn:.28,burningTurn:.32,aimLock:.28,reach:760,mouth:75,radius:18,burningRadius:22,hitGap:.55,tailStage:.42,bodyStage:.78};
  var REBUFF={range:150,hits:3,window:2.4,pending:.95,cooldown:7.5,turnRate:12,turnSettle:.06,mouth:65,reach:125,half:.65,fireUntil:.18,backStart:.18,backEnd:.48,backDistance:80,bodyRadius:32};
  var FLARE={escapeDistance:225,resetDistance:180,radialSpeed:40,escapeTime:.18,farDistance:275,farTime:1.10,pending:1.25,cooldown:6.5,reach:430,overshoot:100,speed:1200,radius:42,bodyRadius:32,headOffset:57,headRadius:26,trailStep:85,trailMax:4,trailRadius:28,trailWarm:.35,trailLife:2.0,trailDamage:4,crashStagger:1.0};
  function Encounter(o){o=o||{};this.variant=o.variant==='ravager'?'ravager':'base';this.profile=PROFILES[this.variant];this.moveDefs=Object.assign({},MOVES,this.variant==='ravager'?RAVAGER_MOVES:{});this.pendingChainDepth=0;this.x=o.x==null?150:o.x;this.y=o.y||0;this.dir=o.dir==null?Math.PI:o.dir;this.r=40;
    this.arena=o.arena||{cx:0,cy:0,r:330};this.obstacles=o.obstacles||[];this.seed=(o.seed||1709)>>>0;
    this.maxHp=o.maxHp||this.profile.hp;this.hp=this.maxHp;this.heat=24;this.bankHeat=false;this.phase=1;this.pendingPhase=1;this.state='idle';this.stateT=0;this.stateDur=.65;
    this.attack=null;this.queue='';this.clock=0;this.exposed=0;this.dead=false;this.walk=0;this.airborne=false;this.burrowed=false;
    this.feet=[];this.tail=[];this.rifts=[];this.nextRift=1;this.riftHitT=0;this.attackSerial=0;this.events=[];this.contacts=[];
    this.fireZones=[];this.externalFire=[];this.nextFire=1;this.fireHitT=0;this.burning=false;this.burnCeiling=100;this.burnLock=0;this.burnTrailT=0;this.onFire=false;this.refuelCooldown=0;this.fireHitIds=new Set();this.fireHitOrder=[];this.burnContacts=[];this.worldBurnAt=new Map();this.worldTargets=[];
    this.flee={sample:null,radial:0,run:0,hold:0,readyUntil:0,reason:''};
    this.meleePressure={hits:[],seen:new Set(),order:[],pendingUntil:0};
    this.escapeT=0;this.escapeEvents=[];this.escapeWasFar=false;
    this.parts={vents:{hp:240,max:240,broken:false},foreclaws:{hp:225,max:225,broken:false},tail:{hp:240,max:240,broken:false}};
    if(this.variant==='ravager')for(var organ in this.parts){this.parts[organ].hp=this.parts[organ].max=Math.round(this.parts[organ].max*this.profile.partHp);}
    this.cooldowns={slip:3,burrow:6,grind:3,vent:2,spin:7,stoke:3,fan:2,jet:4,rings:5,slag:3,pyre:4,cataclysm:0,ravage:2,pincer:4,beam:BEAM.initialCooldown,rebuff:0,flare:0};this.lastMove='';this.lastReactiveAction=null;this.lastHitAction=null;this.side=1;this.gaitGroup=0;
    this.lastX=this.x;this.lastY=this.y;this.lastDir=this.dir;this.speed=0;this.hunt={mode:'sense',t:0,duration:.24,target:null,look:null};
    this.metrics={attacks:0,rolls:0,reactiveSlips:0,heatPeaks:24,nova:0,crashes:0,riftHits:0,partBreaks:0,spins:0,spinHits:0,hammerCounters:0,heatSpent:0,heatStoked:0,thermalCasts:0,burnEntries:0,burnExits:0,heatFromFloor:0,heatFromSpells:0,burnHits:0,fireCreated:0,cataclysms:0,cataclysmBursts:0,cataclysmBreaks:0,cataclysmHeatSpent:0,ravages:0,pincers:0,chains:0,beams:0,beamBursts:0,beamHits:0,beamHeatSpent:0,rebuffs:0,rebuffBursts:0,rebuffHits:0,rebuffRetreats:0,rebuffBlocked:0,flares:0,flareBursts:0,flareHits:0,flareCrashes:0,flareTrails:0};this._rig(0,true);
  }
  Encounter.prototype.availableMoves=function(){return Object.keys(this.moveDefs);};
  Encounter.prototype._clearFlee=function(){this.flee={sample:null,radial:0,run:0,hold:0,readyUntil:0,reason:''};};
  // Sample player motion once per outer frame; substeps must not manufacture retreat velocity.
  Encounter.prototype._sampleFlee=function(dt,p){if(this.variant!=='ravager'||!(dt>0))return;var f=this.flee,last=f.sample,d=length(this,p);f.radial=last&&d>1?((p.x-last.x)*(p.x-this.x)+(p.y-last.y)*(p.y-this.y))/d/dt:0;f.sample=point(p.x,p.y);};
  Encounter.prototype._tickFlee=function(dt,p){if(this.variant!=='ravager')return;var f=this.flee,d=length(this,p);if(this.exposed>0||/^(stagger|roar|ignite|downed)$/.test(this.state)||d<FLARE.resetDistance){f.run=f.hold=0;f.readyUntil=0;f.reason='';return;}f.run=d>=FLARE.escapeDistance&&f.radial>=FLARE.radialSpeed?f.run+dt:0;f.hold=d>=FLARE.farDistance?f.hold+dt:0;if(f.run>=FLARE.escapeTime||f.hold>=FLARE.farTime){f.readyUntil=this.clock+FLARE.pending;f.reason=f.run>=FLARE.escapeTime?'retreat':'far_hold';}};
  Encounter.prototype.fleeInfo=function(){return{radialSpeed:this.flee.radial,escapeTime:this.flee.run,farTime:this.flee.hold,ready:this.flee.readyUntil>this.clock,reason:this.flee.reason,cooldown:Math.max(0,this.cooldowns.flare)};};
  Encounter.prototype.flareReason=function(p){return this.variant==='ravager'&&!this.dead&&this.exposed<=0&&!/^(stagger|roar|ignite|downed)$/.test(this.state)&&this.cooldowns.flare<=0&&length(this,p)>=FLARE.escapeDistance&&this.flee.readyUntil>this.clock?this.flee.reason:'';};
  Encounter.prototype.flareInfo=function(){var a=this.attack,valid=!!(a&&a.id==='flare'&&/^(tele|act|rec)$/.test(this.state)&&!this.dead);if(!valid)return{warning:false,active:false,shape:null};var radius=FLARE.radius*(this.parts.vents.broken?.85:1);return{warning:this.state==='tele',active:this.state==='act',recovering:this.state==='rec',angle:a.angle,from:a.origin,to:a.target,progress:a.flareDistance>0?clamp((a.flareTravel||0)/a.flareDistance,0,1):1,reason:a.flareReason,radius:radius,lane:{type:'capsule',ax:a.origin.x,ay:a.origin.y,bx:a.target.x,by:a.target.y,r:radius},shape:{type:'circle',x:this.x,y:this.y,r:radius},remaining:this.state==='tele'?Math.max(0,a.def.wind-a.t):this.state==='act'?Math.max(0,a.def.active-a.t):0};};
  Encounter.prototype._flareActive=function(dt,p,slow){var a=this.attack,mods=this.moveModifiers('flare'),before=point(this.x,this.y),delta=Math.min(Math.max(0,a.flareDistance-a.flareTravel),FLARE.speed*mods.speed*dt*clamp(slow==null?1:slow,0,1)),to=point(this.x+Math.cos(a.angle)*delta,this.y+Math.sin(a.angle)*delta),fraction=1;for(var i=0;i<this.obstacles.length;i++){var ob=this.obstacles[i];if(ob.dead||ob.broken||ob.hp===0)continue;var t=circleRay(before,to,ob,(ob.r||ob.radius||24)+FLARE.bodyRadius),headFrom=point(before.x+Math.cos(a.angle)*FLARE.headOffset,before.y+Math.sin(a.angle)*FLARE.headOffset),headTo=point(to.x+Math.cos(a.angle)*FLARE.headOffset,to.y+Math.sin(a.angle)*FLARE.headOffset),ht=circleRay(headFrom,headTo,ob,(ob.r||ob.radius||24)+FLARE.headRadius);if(ht!==null)t=t===null?ht:Math.min(t,ht);if(t!==null)fraction=Math.min(fraction,Math.max(0,t-.002));}this.x=lerp(before.x,to.x,fraction);this.y=lerp(before.y,to.y,fraction);this.dir=a.angle;a.flareTravel+=length(before,this);var old=this.contacts.length;this._contact(p,'dash',{type:'capsule',ax:before.x,ay:before.y,bx:this.x,by:this.y,r:this.flareInfo().radius});if(this.contacts.length>old){this.contacts[this.contacts.length-1].element='fire';this.metrics.flareHits++;}while(a.flareTrailCount<FLARE.trailMax&&a.flareTravel>=a.flareNextTrail){var q=point(a.origin.x+Math.cos(a.angle)*a.flareNextTrail,a.origin.y+Math.sin(a.angle)*a.flareNextTrail);this.addFireZone({type:'circle',x:q.x,y:q.y,r:FLARE.trailRadius*(this.parts.vents.broken?.85:1)},{kind:'flare',warmup:FLARE.trailWarm,life:FLARE.trailLife,damage:Math.round(FLARE.trailDamage*mods.damage)});a.flareNextTrail+=FLARE.trailStep;a.flareTrailCount++;this.metrics.flareTrails++;}if(fraction<1){this.metrics.flareCrashes++;this.metrics.crashes++;var earned=this.contacts.slice();this.interrupt(FLARE.crashStagger,'flare_crash');this.contacts=earned;this.event('flare_crash',{serial:a.serial});return false;}return true;};
  Encounter.prototype.pressureInfo=function(){var now=this.clock,h=this.meleePressure.hits.filter(function(t){return now-t<=REBUFF.window;});return{hits:h.length,required:REBUFF.hits,pending:this.meleePressure.pendingUntil>now,cooldown:Math.max(0,this.cooldowns.rebuff)};};
  // Only confirmed distinct melee attack commits count. Projectile/DoT ticks never arm it.
  Encounter.prototype.recordMeleePressure=function(action,actualDamage){if(this.variant!=='ravager'||this.dead||this.hp<=0||!action||!(actualDamage>0)||action.shot||action.isDot||action.dot||action.damageType==='dot'||action.attackType==='dot'||action.melee===false||!Number.isFinite(action.x)||!Number.isFinite(action.y)||length(this,action)>REBUFF.range)return false;var id=action.attackId==null?action.id:action.attackId,m=this.meleePressure;if(id==null||m.seen.has(id))return false;m.seen.add(id);m.order.push(id);if(m.order.length>128)m.seen.delete(m.order.shift());var now=this.clock;m.hits=m.hits.filter(function(t){return now-t<=REBUFF.window;});if(this.cooldowns.rebuff>0){m.hits=[];m.pendingUntil=0;return false;}m.hits.push(now);if(m.hits.length>REBUFF.hits)m.hits.shift();this.metrics.meleePressureHits=(this.metrics.meleePressureHits||0)+1;if(m.hits.length>=REBUFF.hits){m.pendingUntil=this.clock+REBUFF.pending;this.event('melee_pressure',{hits:m.hits.length});return true;}return false;};
  Encounter.prototype._tryRebuff=function(p){var m=this.meleePressure,now=this.clock;m.hits=m.hits.filter(function(t){return now-t<=REBUFF.window;});if(this.variant!=='ravager'||this.dead||this.cooldowns.rebuff>0||m.pendingUntil<=now||m.hits.length<REBUFF.hits||!(/^(idle|stalk)$/.test(this.state))||this.exposed>0||this.pendingPhase>this.phase||length(this,p)>REBUFF.range||this.cataclysmReason(p))return false;return this.start('rebuff',p);};
  Encounter.prototype.rebuffInfo=function(){var a=this.attack,valid=!!(a&&a.id==='rebuff'&&/^(tele|act|rec)$/.test(this.state)&&!this.dead);if(!valid)return{charging:false,active:false,firing:false,retreating:false,shape:null};var active=this.state==='act',firing=active&&a.t<=REBUFF.fireUntil,angle=a.rebuffAim,mods=this.moveModifiers('rebuff'),mouth=point(this.x+Math.cos(angle)*REBUFF.mouth,this.y+Math.sin(angle)*REBUFF.mouth),shape={type:'sector',x:mouth.x,y:mouth.y,r:REBUFF.reach*mods.range,angle:angle,half:REBUFF.half};return{charging:this.state==='tele',active:active,firing:firing,retreating:active&&a.t>=REBUFF.backStart&&a.t<=REBUFF.backEnd,stage:this.state==='tele'?'turn':this.state==='rec'?'recover':firing?'fire':'retreat',angle:angle,mouth:mouth,shape:shape,from:a.backFrom,to:a.backTo,blocked:!!a.backBlocked,progress:active?clamp((a.t-REBUFF.backStart)/(REBUFF.backEnd-REBUFF.backStart),0,1):this.state==='rec'?1:0};};
  Encounter.prototype._safeRebuffStep=function(from,to){var max=1;for(var i=0;i<this.obstacles.length;i++){var o=this.obstacles[i];if(o.dead||o.broken||o.hp===0)continue;var t=circleRay(from,to,o,(o.r||o.radius||24)+REBUFF.bodyRadius);if(t!==null)max=Math.min(max,Math.max(0,t-.002));}return{point:point(lerp(from.x,to.x,max),lerp(from.y,to.y,max)),blocked:max<1};};
  Encounter.prototype._rebuffActive=function(dt,p,slow){var a=this.attack,info=this.rebuffInfo();if(info.firing&&info.shape&&!blocked(info.mouth,p,this.obstacles,0)){var before=this.contacts.length;this._contact(p,'flash',info.shape);if(this.contacts.length>before){var h=this.contacts[this.contacts.length-1];h.element='fire';h.x=info.mouth.x;h.y=info.mouth.y;this.metrics.rebuffHits++;}}if(a.t>=REBUFF.backStart){if(!a.retreatStarted){a.retreatStarted=true;this.metrics.rebuffRetreats++;this.event('rebuff_retreat',{serial:a.serial});}var u=clamp((a.t-REBUFF.backStart)/(REBUFF.backEnd-REBUFF.backStart),0,1),e=u*u*(3-2*u),delta=Math.max(0,e-(a.backProgress||0));a.backProgress=e;var factor=clamp(slow==null?1:slow,0,1),before=point(this.x,this.y),to=this.bound(point(this.x+(a.backTo.x-a.backFrom.x)*delta*factor,this.y+(a.backTo.y-a.backFrom.y)*delta*factor));if(!a.backBlocked){var safe=this._safeRebuffStep(before,to);this.x=safe.point.x;this.y=safe.point.y;if(safe.blocked){a.backBlocked=true;this.metrics.rebuffBlocked++;this.event('rebuff_blocked',{serial:a.serial});}}}};
  Encounter.prototype._planRavage=function(p,beat){var a=this.attack,wanted=Math.atan2(p.y-this.y,p.x-this.x),an=beat===0?wanted:this.dir+clamp(diff(wanted,this.dir),-RAVAGER.rushTurn,RAVAGER.rushTurn),reach=Math.min(RAVAGER.rushReach*this.moveModifiers('ravage').speed,length(this,p)+35);a.rushBeat=beat;a.rushFrom=point(this.x,this.y);a.rushTarget=this.bound(point(this.x+Math.cos(an)*reach,this.y+Math.sin(an)*reach));a.rushAngle=an;a.rushDone=-1;};
  Encounter.prototype.ravageInfo=function(){var a=this.attack;if(!a||a.id!=='ravage'||!(/^(tele|act)$/.test(this.state)))return{active:false,dashing:false,winding:false};var span=a.def.active/3,beat=this.state==='tele'?0:Math.min(2,Math.floor(a.t/span)),u=this.state==='tele'?0:(a.t-beat*span)/span;return{active:this.state==='act',dashing:this.state==='act'&&u>=RAVAGER.rushLead&&u<=RAVAGER.rushEnd,winding:this.state==='tele'||u<RAVAGER.rushLead,beat:beat,phase:u,lane:{type:'capsule',ax:a.rushFrom.x,ay:a.rushFrom.y,bx:a.rushTarget.x,by:a.rushTarget.y,r:RAVAGER.rushRadius}};};
  Encounter.prototype._ravageActive=function(dt,p,slow){var a=this.attack,info=this.ravageInfo();if(info.beat!==a.rushBeat){this._planRavage(p,info.beat);info=this.ravageInfo();this.event('ravage_retarget',{beat:info.beat});}this.dir+=clamp(diff(a.rushAngle,this.dir),-dt*7,dt*7);if(info.phase>=RAVAGER.rushLead&&a.rushDone!==info.beat){var u=clamp((info.phase-RAVAGER.rushLead)/(RAVAGER.rushEnd-RAVAGER.rushLead),0,1),before=point(this.x,this.y),wanted=point(lerp(a.rushFrom.x,a.rushTarget.x,u),lerp(a.rushFrom.y,a.rushTarget.y,u)),factor=clamp(slow==null?1:slow,0,1),next=point(lerp(before.x,wanted.x,factor),lerp(before.y,wanted.y,factor));if(blocked(before,next,this.obstacles,this.r*.75)){this.metrics.crashes++;this.heat=Math.max(0,this.heat-18);this.interrupt(1.6,'clinker_crash');return false;}this.x=next.x;this.y=next.y;this._contact(p,'rush_'+info.beat,{type:'capsule',ax:before.x,ay:before.y,bx:next.x,by:next.y,r:RAVAGER.rushRadius});if(u>=1)a.rushDone=info.beat;}return true;};
  // One geometry source for warning, visible beam, player damage and world contacts.
  Encounter.prototype._canBeam=function(){return this.variant==='ravager'&&!this.dead&&this.hp>0&&this.burnLock<=0&&(this.burning?this.clock>=this.burnReadyAt&&this.heat>=(this.moveDefs.beam.wind*this.moveModifiers('beam').wind+this.moveDefs.beam.active)*BURNING.drain+BEAM.burningReserve:this.heat>=BEAM.minHeat);};
  Encounter.prototype.beamInfo=function(){var a=this.attack,valid=!!(a&&a.id==='beam'&&/^(tele|act)$/.test(this.state)&&!this.dead);if(!valid)return{charging:false,active:false,progress:0,shape:null};var active=this.state==='act',mods=this.moveModifiers('beam'),angle=a.angle,mouth=point(this.x+Math.cos(angle)*BEAM.mouth,this.y+Math.sin(angle)*BEAM.mouth),radius=(this.burning?BEAM.burningRadius:BEAM.radius)*(this.parts.vents.broken?.85:1),reach=BEAM.reach*mods.range,co=Math.cos(angle),si=Math.sin(angle),ox=mouth.x-this.arena.cx,oy=mouth.y-this.arena.cy,proj=ox*co+oy*si,disc=proj*proj-(ox*ox+oy*oy-this.arena.r*this.arena.r);reach=disc>=0?Math.min(reach,Math.max(0,-proj+Math.sqrt(disc))):0;var end=point(mouth.x+co*reach,mouth.y+si*reach),cover=false;for(var i=0;i<this.obstacles.length;i++){var ob=this.obstacles[i];if(ob.dead||ob.broken||ob.hp===0)continue;var t=circleRay(mouth,end,ob,(ob.r||ob.radius||24)+radius);if(t!==null&&t*length(mouth,end)<reach){reach=t*length(mouth,end);cover=true;}}end=point(mouth.x+co*reach,mouth.y+si*reach);var progress=active?1:clamp(a.t/a.def.wind,0,1);return{charging:!active,active:active,progress:progress,stage:progress<BEAM.tailStage?'tail':progress<BEAM.bodyStage?'body':'mouth',remaining:active?Math.max(0,a.def.active-a.t):Math.max(0,a.def.wind-a.t),aimLocked:!active&&a.def.wind-a.t<=BEAM.aimLock,turnRate:active?(this.burning?BEAM.burningTurn:BEAM.fireTurn)*(this.parts.foreclaws.broken?.8:1):BEAM.chargeTurn,angle:angle,mouth:mouth,end:end,range:reach,radius:radius,cover:cover,shape:reach>1?{type:'capsule',ax:mouth.x,ay:mouth.y,bx:end.x,by:end.y,r:radius}:null};};
  Encounter.prototype._aimBeam=function(dt,p,active){var a=this.attack,info=this.beamInfo();if(!active&&info.aimLocked)return;var wanted=Math.atan2(p.y-this.y,p.x-this.x);a.angle+=clamp(diff(wanted,a.angle),-info.turnRate*dt,info.turnRate*dt);this.dir=a.angle;};
  Encounter.prototype._beamActive=function(dt,p){var a=this.attack;this._aimBeam(dt,p,true);var info=this.beamInfo(),shape=info.shape;a.beamHitT=Math.max(0,a.beamHitT-dt);if(shape&&a.beamHitT<=0&&shapeHit(shape,p)){a.beamHitT=BEAM.hitGap;this.metrics.beamHits++;this.contacts.push({time:this.clock,move:'beam',serial:a.serial,beat:'beam_'+a.beamBeat++,damage:Math.round(a.def.damage*a.damageMultiplier*this.moveModifiers('beam').damage),x:info.mouth.x,y:info.mouth.y,element:'fire',parryable:false,unblockable:true});}var live=new Set();for(var i=0;i<this.worldTargets.length;i++){var target=this.worldTargets[i];if(target.id==null||target.dead||target.hp===0||target.fireproof)continue;live.add(target.id);if(shape&&shapeHit(shape,target)&&this.clock>=(this.worldBurnAt.get(target.id)||0)){this.worldBurnAt.set(target.id,this.clock+BEAM.hitGap);this.burnContacts.push({time:this.clock,move:'beam',targetId:target.id,damage:Math.round(a.def.damage*a.damageMultiplier*this.moveModifiers('beam').damage),x:info.mouth.x,y:info.mouth.y,element:'fire'});}}};
  Encounter.prototype._stopBeam=function(reason){if(this.attack&&this.attack.id==='beam'&&/^(tele|act)$/.test(this.state))this.event('beam_stop',{serial:this.attack.serial,reason:reason||'cancel'});};
  Encounter.prototype.random=function(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296;};
  Encounter.prototype.event=function(type,data){var e={type:type,time:this.clock};Object.assign(e,data||{});this.events.push(e);};
  Encounter.prototype._liveFire=function(z){return !!(z&&z.shape&&!z.cancelled&&z.active!==false&&(z.element==null||z.element==='fire')&&(z.life==null||z.life>0)&&(z.age==null||z.age>=(z.warmup==null?.6:z.warmup)));};
  Encounter.prototype.fireSources=function(){return this.fireZones.concat(this.rifts,this.externalFire).filter(this._liveFire,this);};
  Encounter.prototype.inFire=function(){var p={x:this.x,y:this.y,r:.001};return this.fireSources().some(function(z){return shapeHit(z.shape,p);});};
  Encounter.prototype.addFireZone=function(shape,o){o=o||{};if(this.dead||!shape||shape.type!=='circle'||!Number.isFinite(shape.x)||!Number.isFinite(shape.y)||!(shape.r>0))return null;var z={id:this.nextFire++,shape:Object.assign({},shape),element:'fire',source:'kilnback',age:0,life:o.life||BURNING.pyreLife,warmup:o.warmup==null?BURNING.pyreWarm:o.warmup,damage:o.damage==null?BURNING.pyreDamage:o.damage,kind:o.kind||'pyre',cancelled:false};
    if(z.kind==='cataclysm_floor')this.fireZones=this.fireZones.filter(function(f){return f.kind!=='cataclysm_floor';});
    if(this.fireZones.length>=BURNING.maxZones){var remove=this.fireZones.findIndex(function(f){return f.kind!=='cataclysm_floor';});this.fireZones.splice(Math.max(0,remove),1);}this.fireZones.push(z);this.metrics.fireCreated++;this.event('fire_zone',{id:z.id,kind:z.kind});return z;};
  Encounter.prototype._gainHeat=function(amount,source){if(this.dead||this.hp<=0||this.burning||this.burnLock>0||!(amount>0))return 0;var old=this.heat;this.heat=clamp(this.heat+amount,0,100);var gained=this.heat-old;this.metrics.heatPeaks=Math.max(this.metrics.heatPeaks,this.heat);if(source==='floor')this.metrics.heatFromFloor+=gained;if(source==='spell')this.metrics.heatFromSpells+=gained;if(this.heat>=100)this._enterBurn();return gained;};
  Encounter.prototype.receiveFireHit=function(action,actualDamage){if(this.dead||this.hp<=0||!action||!(actualDamage>0))return 0;var id=action.hitId==null?action.id:action.hitId;if(id==null||this.fireHitIds.has(id))return 0;
    var pure=action.element==='fire'||action.damageType==='fire',amount=Number.isFinite(action.fireDamage)?Math.min(actualDamage,Math.max(0,action.fireDamage)):pure?actualDamage:0;if(!(amount>0))return 0;
    this.fireHitIds.add(id);this.fireHitOrder.push(id);if(this.fireHitOrder.length>128)this.fireHitIds.delete(this.fireHitOrder.shift());var gained=this._gainHeat(Math.min(BURNING.spellMax,amount*BURNING.spellRatio),'spell');this.event('fire_absorbed',{amount:gained,hitId:id,blocked:gained<=0&&(this.burning||this.burnLock>0)});return gained;};
  Encounter.prototype._enterBurn=function(){if(this.dead||this.hp<=0||this.burning||this.burnLock>0)return false;this._stopBeam('burning_start');this._clearFlee();this.meleePressure.hits=[];this.meleePressure.pendingUntil=0;this.burning=true;this.burnReadyAt=this.clock+BURNING.warning;this.heat=this.burnCeiling=100;this.attack=null;this.queue='';this.burrowed=false;this.contacts=[];this.burnContacts=[];this.burnTrailT=0;this.fireHitT=0;this.bankHeat=false;this.metrics.burnEntries++;this.setState('ignite',BURNING.warning);this._rig(0,true);this.event('burning_start');return true;};
  Encounter.prototype._endBurn=function(reason,knockdown){if(!this.burning)return;var left=this.state==='stagger'?Math.max(0,this.stateDur-this.stateT):0,duration=knockdown||BURNING.exitStagger;reason=reason||(left>=duration?this.staggerReason:'burnout');this.burning=false;this.heat=this.burnCeiling=0;this.burnLock=CATACLYSM.heatLock;this.metrics.burnExits++;this.interrupt(Math.max(duration,left),reason);this.event('burning_end',{reason:reason,heatLock:this.burnLock});};
  Encounter.prototype.cataclysmInfo=function(){var a=this.attack,charging=!!(a&&a.id==='cataclysm'&&this.state==='tele');return{charging:charging,active:!!(a&&a.id==='cataclysm'&&this.state==='act'),progress:charging?clamp(this.stateT/this.stateDur,0,1):0,remaining:charging?Math.max(0,this.stateDur-this.stateT):0,damageDone:charging?a.chargeDamage:0,damageRequired:this.profile.breakDamage,cost:CATACLYSM.cost,reason:charging?a.chargeReason:'',heatLock:this.burnLock};};
  Encounter.prototype._cataclysmWind=function(p){return length(this,p)>CATACLYSM.farDistance?CATACLYSM.farCharge:CATACLYSM.charge;};
  Encounter.prototype._canCataclysm=function(p){return this.burning&&!this.dead&&this.hp>0&&!/^(ignite|stagger|downed)$/.test(this.state)&&this.clock>=this.burnReadyAt&&this.heat>=Math.max(CATACLYSM.minHeat,this._cataclysmWind(p)*BURNING.drain+CATACLYSM.minReserve);};
  Encounter.prototype.cataclysmReason=function(p){if(!this._canCataclysm(p)||this.cooldowns.cataclysm>0)return '';if(this.heat<=CATACLYSM.lowHeat)return 'low_heat';if(this.escapeT>=CATACLYSM.escapeSeconds||this.escapeEvents.length>=CATACLYSM.escapeCount)return 'escape';return '';};
  Encounter.prototype._tickEscape=function(dt,p){if(!this.burning){this.escapeT=0;this.escapeEvents=[];this.escapeWasFar=false;return;}var d=length(this,p);if(d>CATACLYSM.escapeDistance){this.escapeT+=dt;if(!this.escapeWasFar){this.escapeEvents.push(this.clock);this.escapeWasFar=true;}}else if(d<CATACLYSM.escapeReset){this.escapeT=0;this.escapeWasFar=false;}else this.escapeT=Math.max(0,this.escapeT-dt*.5);var now=this.clock;this.escapeEvents=this.escapeEvents.filter(function(t){return now-t<=CATACLYSM.escapeWindow;});};
  Encounter.prototype.receiveChargeDamage=function(action,damage){var a=this.attack;if(!this.burning||this.dead||this.hp<=0||!a||a.id!=='cataclysm'||this.state!=='tele'||!(damage>0)||!action)return false;var id=action.hitId==null?action.id:action.hitId;if(id==null||a.chargeHitIds.has(id))return false;a.chargeHitIds.add(id);a.chargeDamage+=damage;this.event('cataclysm_damage',{damage:a.chargeDamage,required:this.profile.breakDamage});if(a.chargeDamage<this.profile.breakDamage)return false;this.metrics.cataclysmBreaks++;this._endBurn('cataclysm_break',CATACLYSM.knockdown);this.event('cataclysm_broken',{damage:a.chargeDamage});return true;};
  Encounter.prototype.burnInfo=function(){var active=this.burning&&this.clock>=this.burnReadyAt&&!this.dead&&!this.burrowed&&!/^(ignite|stagger|downed)$/.test(this.state)&&!this.cataclysmInfo().charging,mods=this.moveModifiers('pyre');return{burning:this.burning,warning:this.burning&&this.state==='ignite',active:active,onFire:this.onFire,drain:!this.burning||this.clock<this.burnReadyAt?0:this.onFire?BURNING.fireDrain:BURNING.drain,radius:BURNING.auraRadius*mods.range,damage:Math.round(BURNING.auraDamage*mods.damage),floorCount:this.fireZones.length};};
  Encounter.prototype._tickHeat=function(dt){this.onFire=this.inFire();this.burnLock=Math.max(0,this.burnLock-dt);this.refuelCooldown=Math.max(0,this.refuelCooldown-dt);if(this.burning){this.heat=Math.min(this.heat,this.burnCeiling);if(this.clock>=this.burnReadyAt)this.heat=Math.max(0,this.heat-dt*(this.onFire?BURNING.fireDrain:BURNING.drain));this.burnCeiling=this.heat;if(this.heat<=0)this._endBurn();return;}
    if(this.burnLock>0){this.heat=0;return;}if(this.heat>=100){this._enterBurn();return;}if(this.onFire)this._gainHeat(BURNING.fireGain*dt*(this.parts.vents.broken?HEAT.brokenGain:1),'floor');else if(!(this.attack&&this.attack.id==='nova'&&/^(tele|act)$/.test(this.state)))this.heat=Math.max(0,this.heat-dt*(this.parts.vents.broken?HEAT.brokenCool:HEAT.cool));};
  Encounter.prototype._fireContact=function(target){var best=null,info=this.burnInfo();if(info.active&&shapeHit({type:'circle',x:this.x,y:this.y,r:info.radius},target))best={move:'burning_aura',damage:info.damage,x:this.x,y:this.y};
    for(var i=0;i<this.fireZones.length;i++){var z=this.fireZones[i];if(this._liveFire(z)&&shapeHit(z.shape,target)&&(!best||z.damage>best.damage))best={move:z.kind==='cataclysm_floor'?'cataclysm_floor':z.kind==='flare'?'flare_floor':z.kind==='pincer'?'pincer_floor':z.kind==='burn_trail'?'burning_floor':'pyre_floor',damage:z.damage,x:z.shape.x,y:z.shape.y};}return best;};
  Encounter.prototype._tickFire=function(dt,p){for(var i=0;i<this.fireZones.length;i++){this.fireZones[i].age+=dt;this.fireZones[i].life-=dt;}this.fireZones=this.fireZones.filter(function(z){return z.life>0;});var info=this.burnInfo();
    if(info.active){this.burnTrailT-=dt;if(this.burnTrailT<=0){this.burnTrailT=BURNING.trailInterval;var mods=this.moveModifiers('pyre');this.addFireZone({type:'circle',x:this.x,y:this.y,r:BURNING.trailRadius*mods.range},{kind:'burn_trail',damage:Math.round(BURNING.trailDamage*mods.damage),life:BURNING.trailLife,warmup:BURNING.trailWarm});}}
    this.fireHitT=Math.max(0,this.fireHitT-dt);var hit=this._fireContact(p);if(hit&&this.fireHitT<=0){this.fireHitT=BURNING.hitGap;this.metrics.burnHits++;this.contacts.push(Object.assign({time:this.clock,serial:this.nextFire,beat:'fire',parryable:false},hit));}
    var live=new Set();for(var ti=0;ti<this.worldTargets.length;ti++){var t=this.worldTargets[ti];if(t.id==null||t.dead||t.hp===0||t.fireproof)continue;live.add(t.id);var h=this._fireContact(t),next=this.worldBurnAt.get(t.id)||0;if(h&&this.clock>=next){this.worldBurnAt.set(t.id,this.clock+BURNING.hitGap);this.burnContacts.push(Object.assign({time:this.clock,targetId:t.id,element:'fire'},h));}}this.worldBurnAt.forEach(function(v,k){if(!live.has(k))this.worldBurnAt.delete(k);},this);};
  Encounter.prototype.local=function(x,y){var co=Math.cos(this.dir),si=Math.sin(this.dir);return point(this.x+co*x-si*y,this.y+si*x+co*y);};
  Encounter.prototype.bound=function(p,margin){var a=this.arena,r=Math.max(1,a.r-(margin==null?65:margin)),dx=p.x-a.cx,dy=p.y-a.cy,d=Math.hypot(dx,dy);return d>r?point(a.cx+dx/d*r,a.cy+dy/d*r):p;};
  Encounter.prototype.openAmount=function(){return Math.max(this.burning?.95:0,clamp((this.heat-45)/35,0,1),this.exposed>0?.85:0,this.attack&&this.attack.id==='stoke'&&/^(tele|act)$/.test(this.state)?.85:0);};
  Encounter.prototype.heatInfo=function(){var a=this.attack,t=a&&(THERMAL[a.id]||(a.id==='beam'?BEAM:null)),pending=!!(!this.burning&&t&&t.cost&&this.state==='tele');return{value:this.heat,lockRemaining:this.burnLock,burning:this.burning,onFire:this.onFire,drain:this.burning?(this.clock<this.burnReadyAt?0:this.onFire?BURNING.fireDrain:BURNING.drain):0,intent:this.bankHeat?'bank':'spend',band:this.burning?'burning':this.heat>=90?'critical':this.heat>=65?'hot':this.heat>=35?'warm':'cold',reserved:pending?t.cost:0,stoking:!!(a&&a.id==='stoke'&&this.state==='act'),spent:a&&a.fuelSpent?(t.cost||0):0};};
  Encounter.prototype.setState=function(state,duration){this.state=state;this.stateT=0;this.stateDur=duration||0;if(state==='stalk'){this.hunt={mode:'sense',t:0,duration:.22,target:null,look:null};}};
  Encounter.prototype.interrupt=function(seconds,reason){if(this.dead)return;this._stopBeam(reason||'interrupt');this._clearFlee();this.meleePressure.hits=[];this.meleePressure.pendingUntil=0;this.attack=null;this.queue='';this.burrowed=false;this.staggerReason=reason||'stagger';this.contacts=[];this.exposed=Math.max(this.exposed,seconds||1.3);this.setState('stagger',seconds||1.3);
    this.rifts.forEach(function(r){r.cancelled=true;r.life=Math.min(r.life,.35);});if(reason!=='burnout')this.fireZones.forEach(function(z){z.cancelled=true;z.life=Math.min(z.life,.35);});this.burnContacts=[];this._rig(0,true);this.event('interrupt',{reason:reason||'stagger'});};
  Encounter.prototype.defeat=function(){if(this.dead)return;this._stopBeam('downed');this._clearFlee();this.meleePressure.hits=[];this.meleePressure.pendingUntil=0;this.dead=true;this.hp=0;this.attack=null;this.queue='';this.contacts=[];this.rifts=[];this.fireZones=[];this.externalFire=[];this.burnContacts=[];this.worldBurnAt.clear();this.burning=false;this.burrowed=false;this.setState('downed',0);this.event('downed');};
  Encounter.prototype.damagePart=function(id,damage){var p=this.parts[id];if(!p||p.broken||!(damage>0)||this.dead)return false;p.hp=Math.max(0,p.hp-damage);
    if(p.hp>0)return false;p.broken=true;p.brokenAt=this.clock;this.metrics.partBreaks++;this.event('part_broken',{part:id});return true;
  };
  // Fractures reduce performance; they never remove moves or cancel an ongoing cast.
  Encounter.prototype.moveModifiers=function(id){var m={damage:(this.burning?1.20:1)*this.profile.damage,range:1,speed:(this.burning?1.12:1)*this.profile.speed,wind:1,active:1};
    if(this.parts.vents.broken&&/^(spin|vent|nova|fan|jet|rings|slag|pyre)$/.test(id)){m.damage*=.72;m.range*=.86;m.wind*=1.20;}
    if(this.parts.foreclaws.broken&&/^(rake|grind|burrow|stoke)$/.test(id)){m.damage*=.75;m.range*=.85;m.wind*=1.22;m.active*=1.12;}
    if(this.parts.tail.broken&&id==='tail'){m.damage*=.65;m.range*=62/113;m.wind*=1.18;m.active*=1.20;}
    if(this.parts.tail.broken&&id==='spin')m.speed*=.85;
    if(this.parts.tail.broken&&id==='slag'){m.damage*=.80;m.wind*=1.15;}
    if(this.parts.vents.broken&&id==='cataclysm')m.damage*=.72;
    if(this.parts.foreclaws.broken&&id==='ravage'){m.damage*=.75;m.wind*=1.15;m.active*=1.12;m.speed*=.88;}if(this.parts.tail.broken&&id==='ravage')m.speed*=.88;if(this.parts.vents.broken&&id==='pincer'){m.damage*=.72;m.range*=.86;m.wind*=1.20;}if(this.variant==='ravager'&&id==='wheel')m.active*=.90;
    if(id==='beam'){if(this.parts.vents.broken){m.damage*=.72;m.range*=.86;m.wind*=1.15;}if(this.parts.tail.broken){m.damage*=.90;m.wind*=1.15;}}
    if(id==='rebuff'){m.retreat=(this.parts.foreclaws.broken?.8:1)*(this.parts.tail.broken?.9:1);if(this.parts.vents.broken){m.damage*=.72;m.range*=.86;m.wind*=1.18;}}
    if(id==='flare'){if(this.parts.vents.broken){m.damage*=.72;m.wind*=1.10;}if(this.parts.foreclaws.broken){m.damage*=.80;m.speed*=.80;m.wind*=1.10;}if(this.parts.tail.broken){m.damage*=.90;m.speed*=.90;}}
    return m;
  };
  Encounter.prototype.spinInfo=function(){var a=this.attack;if(!a||a.id!=='spin'||!(/^(tele|act)$/.test(this.state)))return{active:false,wind:false,counterOpen:false};
    var period=SPIN.period*(this.parts.tail.broken?1.15:1),cycle=((a.spinRot||0)%TAU+TAU)%TAU/TAU*period,active=this.state==='act';
    return{active:active,wind:this.state==='tele',radius:SPIN.radius*this.moveModifiers('spin').range,period:period,cycle:cycle,rotation:a.spinRot||0,counterOpen:active&&cycle>=SPIN.counterStart*period/SPIN.period&&cycle<=SPIN.counterEnd*period/SPIN.period};
  };
  Encounter.prototype.canHammerCounter=function(action,target){if(!action||action.shot||this.dead||!this.spinInfo().counterOpen)return false;
    var hammer=action.weaponClass==='hammer'||action.weapon==='maul'||action.weapon==='platemaul';if(!hammer)return false;
    return !!(target&&this.strikeTarget(action));
  };
  Encounter.prototype.counterSpin=function(){if(!this.spinInfo().active||this.dead)return false;this.metrics.hammerCounters++;this.heat=Math.max(0,this.heat-35);this.interrupt(SPIN.stagger,'hammer_spin');this.event('spin_countered');if(this.burning&&this.heat<=0)this._endBurn();return true;};
  Encounter.prototype._spinActive=function(dt,p,slow){var a=this.attack,info=this.spinInfo();a.spinSeekT-=dt;
    if(a.spinSeekT<=0){a.spinSeekT=SPIN.retarget;a.spinTarget=this.bound(point(p.x,p.y));}
    var wanted=Math.atan2(a.spinTarget.y-this.y,a.spinTarget.x-this.x);a.moveAngle+=clamp(diff(wanted,a.moveAngle),-SPIN.turnRate*dt,SPIN.turnRate*dt);
    var speed=SPIN.speed[this.phase-1]*this.moveModifiers('spin').speed*(slow==null?1:slow),step=Math.min(length(this,a.spinTarget),speed*dt),before=point(this.x,this.y),next=this.bound(point(this.x+Math.cos(a.moveAngle)*step,this.y+Math.sin(a.moveAngle)*step));
    if(blocked(before,next,this.obstacles,this.r*.8)){var side=a.spinSide||1,an=a.moveAngle+side*Math.PI/2,nextSide=this.bound(point(this.x+Math.cos(an)*step,this.y+Math.sin(an)*step));
      if(!blocked(before,nextSide,this.obstacles,this.r*.8)){next=nextSide;a.moveAngle=an;}else{next=before;a.spinSide=-side;}}
    this.x=next.x;this.y=next.y;a.spinRot+=TAU/info.period*dt;this.dir=a.angle+a.spinRot;
    var turns=Math.floor(a.spinRot/TAU);if(turns>a.spinTurns){a.spinTurns=turns;this.event('spin_whoosh');}
    a.spinHitT=Math.max(0,a.spinHitT-dt);if(a.spinHitT<=0&&shapeHit({type:'circle',x:this.x,y:this.y,r:info.radius},p)){
      a.spinHitT=SPIN.hitGap;this.metrics.spinHits++;this.contacts.push({time:this.clock,move:'spin',serial:a.serial,beat:'fire',damage:Math.round(a.def.damage*a.damageMultiplier*this.moveModifiers('spin').damage),x:this.x,y:this.y,parryable:false});}
  };
  Encounter.prototype.foreclawTargets=function(){var a=this.attack,out=[];for(var side=-1;side<=1;side+=2){var f=this.feet[side<0?0:2],q={x:f.x,y:f.y};if(a&&a.id==='rake'&&/^(tele|act)$/.test(this.state)){var t=this.state==='tele'?0:clamp((a.t-(side<0?0:.24))/.24,0,1),reach=this.state==='tele'?-5:Math.sin(t*Math.PI)*75*this.moveModifiers('rake').range;q=this.local(57+reach,side*31);}if(a&&a.id==='rebuff'&&this.state==='act'){var push=Math.sin(clamp((a.t-REBUFF.backStart)/(REBUFF.backEnd-REBUFF.backStart),0,1)*Math.PI)*8;q=this.local(57+push,side*31);}if(a&&a.id==='stoke'&&this.state==='act'){var scrape=Math.sin(a.t*18+side)*15;q.x+=Math.cos(this.dir)*scrape;q.y+=Math.sin(this.dir)*scrape;}out.push(q);}return out;};
  Encounter.prototype.partHurtboxes=function(){if(this.burrowed||this.dead)return [];if(this.attack&&this.attack.id==='spin'&&this.state==='act'){var vent=this.local(-35,0),head=this.local(57,0);return[{id:'flank',part:'body',x:this.x,y:this.y,r:49,multiplier:this.hurtMultiplier('body')},{id:'flank',part:'body',x:head.x,y:head.y,r:24,multiplier:this.hurtMultiplier('body')},{id:'hind',part:'vents',x:vent.x,y:vent.y,r:24,multiplier:this.hurtMultiplier('vents')}];}if(this.attack&&/^(wheel|slip)$/.test(this.attack.id)&&this.state==='act')return[{id:'flank',part:'body',x:this.x,y:this.y,r:43,multiplier:this.hurtMultiplier('body')}];var out=[],self=this;
    function add(id,part,x,y,r){var p=self.local(x,y);out.push({id:id,part:part,x:p.x,y:p.y,r:r,multiplier:self.hurtMultiplier(part)});}
    var claws=this.foreclawTargets();for(var k=0;k<claws.length;k++)out.push({id:'horn',part:'foreclaws',x:claws[k].x,y:claws[k].y,r:17,multiplier:this.hurtMultiplier('foreclaws')});add('hind','vents',-34,0,23);add('flank','body',8,0,this.variant==='ravager'?39:34);add('flank','body',57,0,26);
    for(var ti=6;ti<=8;ti+=2){var tip=this.tail[Math.min(ti,this.tail.length-1)]||this.local(-115,0);out.push({id:'tail',part:'tail',x:tip.x,y:tip.y,r:ti===6?17:12,multiplier:this.hurtMultiplier('tail')});}return out;};
  Encounter.prototype.hurtMultiplier=function(part){if(this.exposed>0||this.attack&&this.attack.id==='stoke'&&/^(tele|act)$/.test(this.state))return 1.35;if(part==='body')return lerp(.68,1.15,this.openAmount());if(part==='vents')return this.parts.vents.broken?1.05:lerp(.8,1.25,this.openAmount());return 1;};
  Encounter.prototype.strikeTarget=function(a){if(!a||!(a.reach>0))return null;var p=point(a.x,a.y),angle=a.angle||0,end=point(p.x+Math.cos(angle)*a.reach,p.y+Math.sin(angle)*a.reach),best=null,score=Infinity,boxes=this.partHurtboxes();
    for(var i=0;i<boxes.length;i++){var b=boxes[i],d=length(p,b),t;if(a.shot){t=circleRay(p,end,b,b.r+(a.width||3));if(t===null)continue;}
      else{if(d-b.r>a.reach||Math.abs(diff(Math.atan2(b.y-p.y,b.x-p.x),angle))>(a.arc||.7)+Math.atan2(b.r,Math.max(1,d)))continue;t=Math.max(0,d-b.r)/a.reach;}
      if(t<score&&!blocked(p,b,this.obstacles,0)){score=t;best=b;}}
    return best;};
  Encounter.prototype.hit=function(a,baseDamage){if(this.dead||!a||a.id==null||this.lastHitAction===a.id||!(baseDamage>0))return null;var b=this.strikeTarget(a);if(!b)return null;this.lastHitAction=a.id;var counter=this.canHammerCounter(a,b);var damage=Math.round(baseDamage*b.multiplier);this.hp=Math.max(0,this.hp-damage);if(b.part!=='body')this.damagePart(b.part,damage*.85);this.event('hit',{part:b.part,damage:damage,x:b.x,y:b.y});if(this.hp<=0)this.defeat();else{if(counter)this.counterSpin();this.receiveChargeDamage(a,damage);this.receiveFireHit(a,damage);this.recordMeleePressure(a,damage);}return {target:b,damage:damage,countered:counter&&this.hp>0};};
  Encounter.prototype.notifyPlayerAttack=function(a){if(this.variant==='ravager'&&a&&!a.shot&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&length(this,a)<=REBUFF.range)return false;if(!a||a.id==null||a.id===this.lastReactiveAction||this.state!=='stalk'||this.cooldowns.slip>0||this.dead)return false;
    this.lastReactiveAction=a.id;var d=length(this,a);if(d>175||d<70||blocked(this,a,this.obstacles,0))return false;
    this.metrics.reactiveSlips++;return this.start('slip',a);};
  Encounter.prototype.start=function(id,p){if(this.dead||!this.moveDefs[id])return false;
    if(id==='beam'&&!this._canBeam())return false;
    if(id==='cataclysm'&&!this._canCataclysm(p))return false;
    if(id==='nova'&&!this.burning&&this.heat<HEAT.critical)return false;
    var thermal=THERMAL[id];if(!this.burning&&thermal&&thermal.min&&this.heat<thermal.min)return false;
    var mods=this.moveModifiers(id),def=Object.assign({},this.moveDefs[id]);def.wind*=mods.wind;def.active*=mods.active;if(id==='cataclysm')def.wind=this._cataclysmWind(p);if(id==='rebuff')def.wind=Math.max(def.wind,Math.abs(diff(Math.atan2(p.y-this.y,p.x-this.x),this.dir))/REBUFF.turnRate+REBUFF.turnSettle);
    var angle=Math.atan2(p.y-this.y,p.x-this.x),origin=point(this.x,this.y),target=this.bound(point(p.x,p.y));
    this.attack={id:id,serial:++this.attackSerial,def:def,origin:origin,target:target,angle:angle,t:0,stage:'tele',hit:{},spawned:false,damageMultiplier:this.heat>=HEAT.open?HEAT.hotDamage:1,chainDepth:this.pendingChainDepth||0};
    var a=this.attack;
    if(id==='flare'){var reach=Math.min(FLARE.reach,length(this,p)+FLARE.overshoot);var ox=this.x-this.arena.cx,oy=this.y-this.arena.cy,proj=ox*Math.cos(angle)+oy*Math.sin(angle),limit=Math.max(1,this.arena.r-65),disc=proj*proj-(ox*ox+oy*oy-limit*limit);reach=Math.min(reach,disc>=0?Math.max(0,-proj+Math.sqrt(disc)):0);a.target=point(this.x+Math.cos(angle)*reach,this.y+Math.sin(angle)*reach);a.flareDistance=length(this,a.target);a.flareTravel=0;a.flareNextTrail=FLARE.trailStep;a.flareTrailCount=0;a.flareReason=this.flareReason(p)||'manual';def.active=Math.max(.26,a.flareDistance/(FLARE.speed*mods.speed)+.08);this.cooldowns.flare=FLARE.cooldown;this.metrics.flares++;this.flee.run=this.flee.hold=0;this.flee.readyUntil=0;}
    if(id==='rebuff'){a.rebuffAim=angle;a.angle=this.dir;a.backFrom=point(this.x,this.y);var distance=REBUFF.backDistance*mods.retreat;a.backTo=this.bound(point(this.x-Math.cos(angle)*distance,this.y-Math.sin(angle)*distance));a.backProgress=0;a.backBlocked=false;this.cooldowns.rebuff=REBUFF.cooldown;this.meleePressure.hits=[];this.meleePressure.pendingUntil=0;this.metrics.rebuffs++;}
    if(id==='beam'){a.angle=this.dir;a.beamHitT=0;a.beamBeat=0;this.cooldowns.beam=BEAM.cooldown;this.metrics.beams++;this.event('beam_charge',{serial:a.serial,duration:def.wind});}
    if(id==='ravage'){this.cooldowns.ravage=RAVAGER.rushCooldown;this.metrics.ravages++;this._planRavage(p,0);}
    if(id==='pincer'){this.cooldowns.pincer=RAVAGER.pincerCooldown;this.metrics.pincers++;var center=this.bound(p,115);a.pincerTargets=[];for(var side=-1;side<=1;side+=2)for(var n=-1;n<=1;n++)a.pincerTargets.push(point(center.x+Math.cos(angle)*n*RAVAGER.pincerStep-Math.sin(angle)*side*RAVAGER.pincerSide,center.y+Math.sin(angle)*n*RAVAGER.pincerStep+Math.cos(angle)*side*RAVAGER.pincerSide));}
    if(id==='cataclysm'){a.chargeDamage=0;a.chargeHitIds=new Set();a.chargeReason=this.cataclysmReason(p)||'manual';this.cooldowns.cataclysm=CATACLYSM.cooldown;this.escapeT=0;this.escapeEvents=[];this.metrics.cataclysms++;}
    if(thermal){this.cooldowns[id]=thermal.cooldown;a.fuelSpent=false;a.thermalHitT=0;}
    if(id==='fan'){a.fanAngles=[angle-.48,angle,angle+.48];a.fanLengths=a.fanAngles.map(function(an){var max=THERMAL.fan.reach,end=point(origin.x+Math.cos(an)*max,origin.y+Math.sin(an)*max);for(var i=0;i<this.obstacles.length;i++){var ob=this.obstacles[i];if(ob.dead||ob.broken||ob.hp===0)continue;var t=circleRay(origin,end,ob,(ob.r||ob.radius||24)+8);if(t!==null)max=Math.min(max,t*THERMAL.fan.reach);}return max;},this);}
    if(id==='slag'){a.slagTargets=[target,this.bound(point(target.x-Math.sin(angle)*70-Math.cos(angle)*35,target.y+Math.cos(angle)*70-Math.sin(angle)*35)),this.bound(point(target.x+Math.sin(angle)*70+Math.cos(angle)*35,target.y-Math.cos(angle)*70+Math.sin(angle)*35))];}
    if(id==='slip'){this.side*=-1;var an=angle+this.side*1.18;target=this.bound(point(this.x+Math.cos(an)*124,this.y+Math.sin(an)*124));if(blocked(origin,target,this.obstacles,this.r*.7)){an=angle-this.side*1.18;target=this.bound(point(this.x+Math.cos(an)*124,this.y+Math.sin(an)*124));}a.target=target;this.cooldowns.slip=this.variant==='ravager'?5.2:6.4;this.metrics.rolls++;}
    if(id==='wheel'){var d=Math.min(278,length(origin,target)+60);a.target=this.bound(point(this.x+Math.cos(angle)*d,this.y+Math.sin(angle)*d));this.metrics.rolls++;}
    if(id==='burrow'){var d=Math.min(220,length(origin,target));a.target=this.bound(point(this.x+Math.cos(angle)*d,this.y+Math.sin(angle)*d));if(blocked(a.target,a.target,this.obstacles,this.r*.8)){for(var k=0;k<12;k++){var q=this.bound(point(p.x+Math.cos(k*Math.PI/6)*85,p.y+Math.sin(k*Math.PI/6)*85));if(!blocked(q,q,this.obstacles,this.r*.8)){a.target=q;break;}}if(blocked(a.target,a.target,this.obstacles,this.r*.8)){this.attack=null;return false;}}this.cooldowns.burrow=9;}
    if(id==='spin'){this.cooldowns.spin=this.variant==='ravager'?11.9:14;this.metrics.spins++;a.spinRot=0;a.moveAngle=angle;a.spinSeekT=0;a.spinTarget=target;a.spinHitT=0;a.spinTurns=0;a.spinSide=this.side;}
    if(id==='pyre'){this.cooldowns.pyre=11;a.pyreTargets=[origin,this.bound(point(origin.x+Math.cos(angle)*105-Math.sin(angle)*65,origin.y+Math.sin(angle)*105+Math.cos(angle)*65)),this.bound(point(origin.x+Math.cos(angle)*105+Math.sin(angle)*65,origin.y+Math.sin(angle)*105-Math.cos(angle)*65))];}
    if(id==='grind')this.cooldowns.grind=8;
    if(id==='vent')this.cooldowns.vent=7;
    if(id==='nova')this.metrics.nova++;
    this.lastMove=id;this.queue='';this.metrics.attacks++;this.setState('tele',def.wind);this.event('attack',{move:id});return true;
  };
  Encounter.prototype._choose=function(p){var d=length(this,p),angle=Math.atan2(p.y-this.y,p.x-this.x),rear=Math.abs(diff(angle,this.dir))>1.8;
    if(this.cataclysmReason(p))return 'cataclysm';
    if(this.flareReason(p))return 'flare';
    if(this.variant==='ravager'&&this.cooldowns.beam<=0&&d>170&&Math.abs(diff(angle,this.dir))<2.2&&this.lastMove!=='beam'&&this._canBeam())return 'beam';
    if(!this.burning&&this.heat>=HEAT.critical){if(this.bankHeat)return this.lastMove==='rake'?'bite':'rake';return 'nova';}
    if(this.variant==='ravager'&&this.cooldowns.ravage<=0&&d>110&&d<330&&this.lastMove!=='ravage')return 'ravage';
    if(this.variant==='ravager'&&this.cooldowns.pincer<=0&&d>145&&this.lastMove!=='pincer')return 'pincer';
    if(this.cooldowns.pyre<=0&&this.lastMove!=='pyre'&&(this.heat<75||this.burning))return 'pyre';
    if(this.cooldowns.spin<=0&&(this.burning||this.heat>=(this.parts.vents.broken?48:58))&&d<260&&this.lastMove!=='spin')return 'spin';
    if(!this.bankHeat&&(this.burning||this.heat>=72)&&this.cooldowns.rings<=0&&d>100&&d<235&&this.lastMove!=='rings')return 'rings';
    if(!this.bankHeat&&(this.burning||this.heat>=55)&&this.cooldowns.jet<=0&&d>115&&d<265&&!rear&&this.lastMove!=='jet')return 'jet';
    if(!this.bankHeat&&(this.burning||this.heat>=45)&&this.cooldowns.slag<=0&&d>170&&this.lastMove!=='slag')return 'slag';
    if(!this.bankHeat&&(this.burning||this.heat>=35)&&this.cooldowns.fan<=0&&d>145&&d<300&&this.lastMove!=='fan')return 'fan';
    if(!this.burning&&this.burnLock<=0&&this.heat<35&&this.cooldowns.stoke<=0&&d>150&&this.lastMove!=='stoke')return 'stoke';
    if(this.heat>75&&this.cooldowns.vent<=0&&d<190&&this.random()<.28)return 'vent';
    if(rear&&d<175&&this.lastMove!=='tail')return 'tail';
    if(this.cooldowns.grind<=0&&d>115&&d<255)return 'grind';
    if(this.cooldowns.burrow<=0&&d>170&&this.lastMove!=='burrow')return 'burrow';
    if(d>180&&this.lastMove!=='wheel')return 'wheel';
    if(d>110&&this.cooldowns.slip<=0&&this.lastMove!=='slip')return 'slip';
    if(d<130&&this.lastMove!=='rake')return 'rake';
    if(d<110)return this.lastMove==='bite'?'tail':'bite';return null;
  };
  Encounter.prototype._move=function(target,speed,dt,look){var d=length(this,target);if(d<3)return true;var an=Math.atan2(target.y-this.y,target.x-this.x),step=Math.min(d,speed*dt),next=this.bound(point(this.x+Math.cos(an)*step,this.y+Math.sin(an)*step));
    if(blocked(this,next,this.obstacles,this.r*.7)){var found=false;for(var k=0;k<2;k++){var side=an+(k?1:-1)*1.22,q=this.bound(point(this.x+Math.cos(side)*step,this.y+Math.sin(side)*step));if(!blocked(this,q,this.obstacles,this.r*.7)){next=q;found=true;break;}}if(!found)return true;}
    this.x=next.x;this.y=next.y;var face=look?Math.atan2(look.y-this.y,look.x-this.x):an;this.dir+=clamp(diff(face,this.dir),-dt*4,dt*4);return d<12;};
  Encounter.prototype._pursue=function(dt,p,slow){var h=this.hunt;h.t+=dt;
    if(h.mode==='sense'){this.dir+=clamp(diff(Math.atan2(p.y-this.y,p.x-this.x),this.dir),-dt*3.7,dt*3.7);if(h.t<h.duration)return;
      if(this.cataclysmReason(p)){this.start('cataclysm',p);return;}
      if(this.flareReason(p)){this.start('flare',p);return;}
      if(this.burnLock<=0&&this.refuelCooldown<=0&&!this.inFire()&&length(this,p)>145&&((!this.burning&&this.heat<90)||(this.burning&&this.heat<60))){var sites=this.fireSources(),best=null,bd=200;for(var ri=0;ri<sites.length;ri++){var sh=sites[ri].shape,q=sh.type==='capsule'?point((sh.ax+sh.bx)/2,(sh.ay+sh.by)/2):point(sh.x,sh.y),dist=length(this,q);if(dist<bd&&!blocked(q,q,this.obstacles,this.r*.75)){best=this.bound(q);bd=dist;}}if(best){h.mode='refuel';h.target=best;h.look=point(p.x,p.y);h.t=0;h.duration=.95;this.refuelCooldown=3;return;}}
      var move=this._choose(p);if(move){this.start(move,p);return;}
      var an=Math.atan2(this.y-p.y,this.x-p.x)+this.side*.35,rr=100;h.target=this.bound(point(p.x+Math.cos(an)*rr,p.y+Math.sin(an)*rr));h.look=point(p.x,p.y);h.t=0;h.duration=.42;h.mode='skitter';return;}
    var speed=(this.phase===3?225:195)*this.profile.speed*(this.parts.foreclaws.broken?.86:1)*(slow==null?1:slow);
    if(this._move(h.target,speed,dt,h.look)||h.t>=h.duration){h.mode='sense';h.t=0;h.duration=.18;}
  };
  Encounter.prototype.shapes=function(active){var a=this.attack;if(!a||!(/^(tele|act)$/.test(this.state)))return [];var co=Math.cos(a.angle),si=Math.sin(a.angle),o=a.origin,mods=this.moveModifiers(a.id);
    function lane(side,reach,r){var x=o.x-si*side+co*30,y=o.y+co*side+si*30;return{type:'capsule',ax:x,ay:y,bx:x+co*reach,by:y+si*reach,r:r};}
    if(a.id==='flare'){var fl=this.flareInfo();return[active?fl.shape:fl.lane];}
    if(a.id==='rebuff'){var rb=this.rebuffInfo();return (!active||rb.firing)&&rb.shape?[rb.shape]:[];}
    if(a.id==='beam'){var bi=this.beamInfo();return bi.shape?[bi.shape]:[];}
    if(a.id==='ravage'){var ri=this.ravageInfo();if(!active)return[ri.lane];return ri.dashing?[{type:'circle',x:this.x,y:this.y,r:RAVAGER.rushRadius}]:[];}
    if(a.id==='pincer')return a.pincerTargets.map(function(q){return{type:'circle',x:q.x,y:q.y,r:RAVAGER.pincerRadius*mods.range};});
    if(a.id==='cataclysm')return[{type:'circle',x:this.arena.cx,y:this.arena.cy,r:this.arena.r}];
    if(a.id==='pyre')return a.pyreTargets.map(function(q){return{type:'circle',x:q.x,y:q.y,r:BURNING.pyreRadius*mods.range};});
    if(a.id==='bite')return[lane(0,95,18)];
    if(a.id==='fan'){var fans=[];for(var fi=0;fi<3;fi++){var an=a.fanAngles[fi],end=Math.min(a.fanLengths[fi],THERMAL.fan.reach*mods.range),to=active?Math.min(end,a.t*THERMAL.fan.speed):end,from=active?Math.max(0,to-THERMAL.fan.speed/120):0;if(active&&a.t*THERMAL.fan.speed>end+8)continue;fans.push({type:'capsule',ax:o.x+Math.cos(an)*from,ay:o.y+Math.sin(an)*from,bx:o.x+Math.cos(an)*to,by:o.y+Math.sin(an)*to,r:8,index:fi});}return fans;}
    if(a.id==='jet')return[{type:'sector',x:o.x,y:o.y,r:THERMAL.jet.reach*mods.range,angle:a.angle,half:.27}];
    if(a.id==='rings'){var rr=(active?lerp(THERMAL.rings.inner,THERMAL.rings.outer,clamp(a.t/a.def.active,0,1)):THERMAL.rings.outer)*mods.range;return[{type:'annulus',x:o.x,y:o.y,r:active?rr+THERMAL.rings.width:rr+THERMAL.rings.width,inner:active?Math.max(0,rr-THERMAL.rings.width):(THERMAL.rings.inner*mods.range-THERMAL.rings.width)}];}
    if(a.id==='slag'){var drops=[];for(var di=0;di<3;di++){var beat=THERMAL.slag.beats[di]/MOVES.slag.active*a.def.active;if(active&&(a.t<beat||a.t>beat+.19))continue;drops.push({type:'circle',x:a.slagTargets[di].x,y:a.slagTargets[di].y,r:THERMAL.slag.radius*mods.range,index:di});}return drops;}
    if(a.id==='spin'){var info=this.spinInfo();return[{type:'circle',x:this.x,y:this.y,r:info.radius}];}
    if(a.id==='rake'){var out=[];if(!active||a.t<.24)out.push(lane(-24,105*mods.range,17));if(!active||a.t>=.24)out.push(lane(24,105*mods.range,17));return out;}
    if(a.id==='tail'){var root=this.local(-55,0),angle=a.angle+(active?lerp(-.95,.95,clamp(a.t/a.def.active,0,1)):0);return[{type:'sector',x:root.x,y:root.y,r:113*mods.range,angle:angle,half:active?.20:1.15}];}
    if(a.id==='wheel')return[{type:'capsule',ax:o.x,ay:o.y,bx:a.target.x,by:a.target.y,r:36}];
    if(a.id==='burrow')return[{type:'circle',x:a.target.x,y:a.target.y,r:58*mods.range}];
    if(a.id==='vent')return[{type:'sector',x:o.x,y:o.y,r:157*mods.range,angle:a.angle,half:.65}];
    if(a.id==='nova')return[{type:'circle',x:o.x,y:o.y,r:148*mods.range}];
    if(a.id==='grind'){var out=[];for(var k=-1;k<=1;k++){if(this.phase===1&&k===0)continue;out.push(lane(k*36,202*mods.range,10));}return out;}
    return [];
  };
  Encounter.prototype._contact=function(p,key,shape){var a=this.attack;if(!a||a.hit[key]||!shape||!shapeHit(shape,p))return;a.hit[key]=true;this.contacts.push({time:this.clock,move:a.id,serial:a.serial,beat:key,damage:Math.round(a.def.damage*a.damageMultiplier*this.moveModifiers(a.id).damage),x:this.x,y:this.y,parryable:a.def.parry});};
  Encounter.prototype._layRifts=function(){var shapes=this.shapes(false);for(var i=0;i<shapes.length;i++){var s=shapes[i];if(this.rifts.length>=6)break;
      this.rifts.push({id:this.nextRift++,shape:s,age:0,life:4.8,cancelled:false,damage:Math.round(5*this.moveModifiers('grind').damage)});}this.event('rifts',{count:shapes.length});};
  Encounter.prototype._tickRifts=function(dt,p){this.riftHitT=Math.max(0,this.riftHitT-dt);for(var i=0;i<this.rifts.length;i++){var r=this.rifts[i];r.age+=dt;r.life-=dt;
      if(r.cancelled||r.age<.60||r.life<=0||this.riftHitT>0)continue;if(shapeHit(r.shape,p)){this.riftHitT=1;this.metrics.riftHits++;this.contacts.push({time:this.clock,move:'rift',serial:r.id,beat:'floor',damage:r.damage==null?5:r.damage,x:r.shape.x==null?r.shape.ax:r.shape.x,y:r.shape.y==null?r.shape.ay:r.shape.y,parryable:false});}}
    this.rifts=this.rifts.filter(function(r){return r.life>0;});};
  Encounter.prototype._active=function(dt,p,slow){var a=this.attack;a.t+=dt;var u=clamp(a.t/a.def.active,0,1),shapes=this.shapes(true);
    if(a.id==='flare'&&!this._flareActive(dt,p,slow))return;
    if(a.id==='rebuff')this._rebuffActive(dt,p,slow);
    if(a.id==='beam')this._beamActive(dt,p);
    if(a.id==='ravage'&&!this._ravageActive(dt,p,slow))return;
    if(a.id==='pincer'&&!a.spawned&&a.t>=.08){a.spawned=true;var self=this,mods=this.moveModifiers('pincer');a.pincerTargets.forEach(function(q){self.addFireZone({type:'circle',x:q.x,y:q.y,r:RAVAGER.pincerRadius*mods.range},{kind:'pincer',damage:Math.round(RAVAGER.pincerDamage*mods.damage),life:RAVAGER.pincerLife,warmup:RAVAGER.pincerWarm});});}
    if(a.id==='cataclysm'&&!a.spawned&&a.t>=.02){a.spawned=true;var circle=shapes[0],mods=this.moveModifiers('cataclysm'),damage=Math.round(a.def.damage*a.damageMultiplier*mods.damage),spent=Math.min(CATACLYSM.cost,this.heat);this._contact(p,'cataclysm',circle);for(var ci=0;ci<this.worldTargets.length;ci++){var target=this.worldTargets[ci];if(target.id!=null&&!target.dead&&target.hp!==0&&!target.fireproof&&shapeHit(circle,target))this.burnContacts.push({time:this.clock,move:'cataclysm',targetId:target.id,damage:damage,x:this.x,y:this.y,element:'fire'});}this.addFireZone(circle,{kind:'cataclysm_floor',damage:Math.round(CATACLYSM.floorDamage*mods.damage),life:CATACLYSM.floorLife,warmup:CATACLYSM.floorWarm});this.heat=Math.max(0,this.heat-CATACLYSM.cost);this.burnCeiling=this.heat;this.metrics.cataclysmBursts++;this.metrics.cataclysmHeatSpent+=spent;this.event('cataclysm_burst',{cost:CATACLYSM.cost,spent:spent});if(this.heat<=0){var earned=this.contacts.slice(),worldHits=this.burnContacts.slice();this._endBurn();this.contacts=earned;this.burnContacts=worldHits;return;}}
    if(a.id==='pyre'&&!a.spawned&&a.t>=.08){a.spawned=true;var self=this,mods=this.moveModifiers('pyre');a.pyreTargets.forEach(function(q){self.addFireZone({type:'circle',x:q.x,y:q.y,r:BURNING.pyreRadius*mods.range},{damage:Math.round(BURNING.pyreDamage*mods.damage)});});}
    if(a.id==='stoke'&&!this.burning){var gain=THERMAL.stoke.gain/a.def.active*Math.min(dt,Math.max(0,a.def.active-(a.t-dt)))*(this.parts.vents.broken?HEAT.brokenGain:1)*(this.parts.foreclaws.broken?.8:1),before=this.heat;var received=this._gainHeat(gain,'stoke');this.metrics.heatStoked+=received;if(this.attack!==a)return;this.metrics.heatPeaks=Math.max(this.metrics.heatPeaks,this.heat);}
    if(a.id==='fan')for(var fi=0;fi<shapes.length;fi++)this._contact(p,'fan',shapes[fi]);
    if(a.id==='jet'){a.thermalHitT=Math.max(0,a.thermalHitT-dt);if(a.thermalHitT<=0&&shapeHit(shapes[0],p)){a.thermalHitT=THERMAL.jet.hitGap;this.contacts.push({time:this.clock,move:'jet',serial:a.serial,beat:'flame',damage:Math.round(a.def.damage*a.damageMultiplier*this.moveModifiers('jet').damage),x:this.x,y:this.y,parryable:false});}}
    if(a.id==='rings')this._contact(p,'wave',shapes[0]);
    if(a.id==='slag')for(var di=0;di<shapes.length;di++){var s=shapes[di],key='drop_'+s.index;this._contact(p,key,s);if(!a.hit['floor_'+s.index]){a.hit['floor_'+s.index]=true;if(this.rifts.length<6)this.rifts.push({id:this.nextRift++,shape:Object.assign({},s),age:0,life:3.8,cancelled:false,damage:Math.round(4*this.moveModifiers('slag').damage)});this.event('slag_impact',{index:s.index,x:s.x,y:s.y});}}
    if(a.id==='spin')this._spinActive(dt,p,slow);
    if(/^(slip|wheel|burrow)$/.test(a.id)){var before=point(this.x,this.y),f=u*u*(3-2*u),next=point(lerp(a.origin.x,a.target.x,f),lerp(a.origin.y,a.target.y,f));
      if(a.id!=='burrow'&&blocked(before,next,this.obstacles,this.r*.75)){this.metrics.crashes++;this.heat=Math.max(0,this.heat-18);this.interrupt(1.6,'clinker_crash');return;}this.x=next.x;this.y=next.y;
      if(a.id==='wheel')this._contact(p,'wheel',{type:'capsule',ax:before.x,ay:before.y,bx:this.x,by:this.y,r:36});
      if(a.id==='burrow'){this.burrowed=u<.92;if(u>=.94)this._contact(p,'emerge',shapes[0]);}
    }
    if(a.id==='bite'&&a.t>=.04)this._contact(p,'bite',shapes[0]);
    if(a.id==='rake'){if(a.t>=.05&&a.t<.24)this._contact(p,'left',shapes[0]);if(a.t>=.29)this._contact(p,'right',shapes[shapes.length-1]);}
    if(a.id==='tail')this._contact(p,'tail',shapes[0]);
    if(a.id==='vent'||a.id==='nova')this._contact(p,'burst',shapes[0]);
    if(a.id==='grind'&&!a.spawned&&u>.5){a.spawned=true;this._layRifts();}
    if(a.t>=a.def.active){
      if(a.id==='slip')this.queue='tail';
      if(this.variant==='ravager'&&a.chainDepth<RAVAGER.maxChain){var d=length(this,p),follow='';if(a.id==='wheel'&&d<160)follow='rake';if(a.id==='ravage')follow=d<145?'rake':this.cooldowns.pincer<=0?'pincer':'';if(a.id==='rake'&&d<135)follow='tail';if(follow){this.queue=follow;this.metrics.chains++;this.event('combo_queued',{from:a.id,to:follow,depth:a.chainDepth+1});}}
      if(a.id==='nova'&&!this.burning){this.heat=27;this.bankHeat=false;this.exposed=2.2;this.event('kiln_open');}
      if(a.id==='vent'&&!this.burning)this.heat=Math.max(0,this.heat-30);
      if(a.id==='jet'||a.id==='rings'){this.exposed=Math.max(this.exposed,a.def.recover);this.event('thermal_spent',{move:a.id});}
      if(a.id==='beam'){this._stopBeam('complete');this.exposed=Math.max(this.exposed,a.def.recover);this.event('beam_end',{serial:a.serial,duration:a.def.recover});}
      if(a.id==='stoke')this.event('stoked');
      this.burrowed=false;a.stage='recover';a.t=0;this.setState('rec',a.def.recover);if(/^(wheel|slip|burrow|spin)$/.test(a.id))this._rig(0,true);
    }
  };
  Encounter.prototype._rig=function(dt,reset){var moved=Math.hypot(this.x-this.lastX,this.y-this.lastY);this.walk+=moved*.065;this.speed=dt>0?lerp(this.speed,moved/dt,.24):0;
    var a=this.attack,curled=!!(a&&/^(slip|wheel)$/.test(a.id)&&this.state==='act'),spinning=!!(a&&a.id==='spin'&&this.state==='act'),lunging=!!(a&&a.id==='flare'&&this.state==='act'),hips=[[28,-25],[-36,-24],[28,25],[-36,24]],feet=[[53,-43],[-45,-41],[53,43],[-45,41]];
    var targets=[],errors=[0,0],activeGroup=-1;
    for(var i=0;i<4;i++){var target=this.local(feet[i][0],feet[i][1]),f=this.feet[i],group=(i===0||i===3)?0:1;targets.push(target);
      if(!f||reset)f=this.feet[i]={x:target.x,y:target.y,from:target,to:target,t:1,lift:0,group:group,hip:hips[i],index:i};
      if(curled||spinning||lunging||this.burrowed){var fold=this.local(hips[i][0],hips[i][1]*.55);f.x=fold.x;f.y=fold.y;f.t=1;f.lift=0;continue;}
      if(f.t<1)activeGroup=f.group;errors[group]=Math.max(errors[group],length(f,target));
    }
    var launch=-1;if(activeGroup<0){var chosen=this.gaitGroup;if(errors[chosen]<=11&&errors[1-chosen]>11)chosen=1-chosen;if(errors[chosen]>11){launch=chosen;this.gaitGroup=1-chosen;}}
    for(var j=0;j<4;j++){var f=this.feet[j],target=targets[j];if(curled||spinning||lunging||this.burrowed)continue;
      if(f.t>=1&&launch===f.group){f.from=point(f.x,f.y);f.to=target;f.t=0;}
      if(f.t<1){f.t=Math.min(1,f.t+dt/.14);var u=f.t*f.t*(3-2*f.t);f.x=lerp(f.from.x,f.to.x,u);f.y=lerp(f.from.y,f.to.y,u);f.lift=Math.sin(f.t*Math.PI)*6;}else f.lift=0;
    }
    var root=this.local(-58,0),base=this.dir+Math.PI,turn=diff(this.dir,this.lastDir),tailAngle=base;
    if(a&&a.id==='tail'&&/^(tele|act)$/.test(this.state))tailAngle=a.angle+(this.state==='act'?lerp(-.95,.95,clamp(a.t/a.def.active,0,1)):-.95);
    if(a&&a.id==='slag'&&/^(tele|act)$/.test(this.state))tailAngle=base+Math.sin(a.t*(this.state==='act'?15:5))*.65;
    var len=this.parts.tail.broken?66:113;this.tail[0]={x:root.x,y:root.y};
    if(curled||spinning){for(var c=0;c<=9;c++){var ca=this.clock*4+c*.58,rr=34-c*1.4;this.tail[c]={x:this.x+Math.cos(ca)*rr,y:this.y+Math.sin(ca)*rr};}this.lastX=this.x;this.lastY=this.y;this.lastDir=this.dir;return;}
    for(var j=1;j<=9;j++){var bend=a&&a.id==='tail'?0:Math.sin(this.walk*.5-j*.3)*.10-turn*j*.7,an=tailAngle+bend,p=this.tail[j-1];this.tail[j]={x:p.x+Math.cos(an)*len/9,y:p.y+Math.sin(an)*len/9};}
    this.lastX=this.x;this.lastY=this.y;this.lastDir=this.dir;
  };
  Encounter.prototype._tick=function(dt,p,slow){this.clock+=dt;this.stateT+=dt;this.exposed=Math.max(0,this.exposed-dt);for(var k in this.cooldowns)this.cooldowns[k]-=dt;
    if(this.hp<=0){this.defeat();return;}if(this.dead)return;
    this._tickFlee(dt,p);this._tickEscape(dt,p);this._tickHeat(dt);this._tickFire(dt,p);this._tickRifts(dt,p);this.pendingPhase=this.hp<=this.maxHp*.35?3:this.hp<=this.maxHp*.65?2:1;
    if(this._tryRebuff(p)){this._rig(dt);return;}
    if(this.state==='ignite'){if(this.stateT>=this.stateDur)this.setState('stalk',.2);this._rig(dt);return;}
    if(this.state==='stagger'||this.state==='roar'){if(this.stateT>=this.stateDur)this.setState('stalk',.2);this._rig(dt);return;}
    if(this.state==='tele'){var a=this.attack;a.t+=dt;if(a.id==='flare'){this.dir+=clamp(diff(a.angle,this.dir),-14*dt,14*dt);}else if(a.id==='rebuff'){a.angle+=clamp(diff(a.rebuffAim,a.angle),-REBUFF.turnRate*dt,REBUFF.turnRate*dt);this.dir=a.angle;}else if(a.id==='beam')this._aimBeam(dt,p,false);else{var face=a.id==='tail'?a.angle+Math.PI:a.angle;this.dir+=clamp(diff(face,this.dir),-dt*5,dt*5);}
      if(this.stateT>=this.stateDur){var thermal=THERMAL[a.id];a.t=0;a.stage='active';if(a.def.heat>0&&!this.burning){this._gainHeat(a.def.heat*(this.parts.vents.broken?HEAT.brokenGain:1)*(this.phase===3?1.16:this.phase===2?1.08:1),'attack');if(this.attack!==a)return;}this.metrics.heatPeaks=Math.max(this.metrics.heatPeaks,this.heat);a.damageMultiplier=this.burning||this.heat>=HEAT.open?HEAT.hotDamage:1;if(thermal&&thermal.cost&&!this.burning){if(this.heat<thermal.cost){this.setState('rec',.65);this.event('thermal_empty',{move:a.id});return;}this.heat-=thermal.cost;a.fuelSpent=true;this.metrics.heatSpent+=thermal.cost;this.metrics.thermalCasts++;if(this.metrics.thermalCasts%2===0)this.bankHeat=true;this.event('heat_spent',{move:a.id,amount:thermal.cost});}if(a.id==='beam'){if(!this.burning){if(this.heat<BEAM.cost){this._stopBeam('no_fuel');this.setState('rec',a.def.recover);this.exposed=Math.max(this.exposed,a.def.recover);return;}this.heat-=BEAM.cost;this.metrics.heatSpent+=BEAM.cost;this.metrics.beamHeatSpent+=BEAM.cost;a.fuelSpent=true;this.event('heat_spent',{move:'beam',amount:BEAM.cost});}this.metrics.beamBursts++;this.event('beam_start',{serial:a.serial,duration:a.def.active});}if(a.id==='flare'){this.dir=a.angle;this.metrics.flareBursts++;this.event('flare_launch',{serial:a.serial,duration:a.def.active});}if(a.id==='rebuff'){a.angle=this.dir=a.rebuffAim;this.metrics.rebuffBursts++;this.event('rebuff_fire',{serial:a.serial});}this.setState('act',a.def.active);}}
    else if(this.state==='act')this._active(dt,p,slow);
    else if(this.state==='rec'){if(this.stateT>=this.stateDur){var q=this.queue,depth=this.attack?this.attack.chainDepth||0:0;this.queue='';this.attack=null;if(q){this.pendingChainDepth=depth+1;this.start(q,p);this.pendingChainDepth=0;}else this.setState('stalk',.25);}}
    else if(this.state==='idle'){if(this.stateT>=this.stateDur)this.setState('stalk',.22);}
    else if(this.pendingPhase>this.phase){this.phase=this.pendingPhase;this.setState('roar',.85);this.event('phase',{phase:this.phase});}
    else this._pursue(dt,p,slow);
    this._rig(dt);
  };
  Encounter.prototype.step=function(dt,env){this.events=[];this.contacts=[];this.burnContacts=[];env=env||{};this.externalFire=(env.fireZones||[]).filter(function(z){return z&&z.element==='fire';});this.worldTargets=env.burnables||[];if(env.arena)this.arena=env.arena;if(env.obstacles)this.obstacles=env.obstacles;var p=env.player||point(this.arena.cx,this.arena.cy);dt=clamp(Number(dt)||0,0,.5);this._sampleFlee(dt,p);
    for(var left=dt;left>1e-8;){var h=Math.min(1/120,left);this._tick(h,p,env.slow);left-=h;}return this;};
  return{VERSION:'1.8.0',MOVES:MOVES,HEAT:HEAT,THERMAL:THERMAL,SPIN:SPIN,BURNING:BURNING,CATACLYSM:CATACLYSM,PROFILES:PROFILES,FLARE:FLARE,REBUFF:REBUFF,BEAM:BEAM,RAVAGER:RAVAGER,RAVAGER_MOVES:RAVAGER_MOVES,create:function(o){return new Encounter(o);},geometry:{shapeHit:shapeHit,blocked:blocked,circleRay:circleRay,segmentDistance:segmentDistance,sectorPoint:sectorPoint}};
});
