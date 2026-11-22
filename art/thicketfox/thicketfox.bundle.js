(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.ThicketFox=factory();}})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const PI=Math.PI,TAU=PI*2,STEP=1/120,EPS=1e-8;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),copy=v=>v==null?v:JSON.parse(JSON.stringify(v)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const DEFAULTS={hp:900,scale:1,speed:110,intensity:1,staggerLimit:100};
const PARTS={head:140,tail:120},MOVES={
 nipSnap:{th:'กัดแหย่',phase:1,wind:.8,active:.2,recovery:1.2,damage:7,parryable:true,lock:.5,cooldown:4},
 dartLunge:{th:'พุ่งกัด',phase:1,wind:.9,active:.3,recovery:1.4,damage:9,parryable:true,lock:.5,cooldown:5},
 tailFlick:{th:'สะบัดหาง',phase:1,wind:.8,active:.25,recovery:1.2,damage:6,parryable:false,lock:.8,cooldown:5.5},
 circleStrafe:{th:'วิ่งวนต้อน',phase:1,wind:1,active:2.2,recovery:1.4,damage:0,parryable:false,lock:1,cooldown:9},
 feintJuke:{th:'หลอกพุ่ง',phase:1,wind:.8,active:1.3,recovery:1.4,damage:9,parryable:true,lock:.8,cooldown:8},
 pounceHop:{th:'กระโจน',phase:1,wind:1,active:.45,recovery:1.5,damage:10,parryable:false,lock:1,cooldown:7},
 quickPounce:{th:'ตะครุบฉับไว',phase:1,wind:.55,active:.28,recovery:1.35,damage:8,parryable:true,lock:.55,cooldown:7},
 briarBurst:{th:'พงหนามผุด',phase:2,wind:1.2,active:.8,recovery:1.5,damage:6,totalDamage:12,parryable:false,lock:1.2,cooldown:11},
 zigDash:{th:'พุ่งซิกแซก',phase:2,wind:1,active:1.2,recovery:1.4,damage:8,totalDamage:16,parryable:false,lock:1,cooldown:10}
};
// Chains use the existing move timings. Each link keeps its full warning and recovery.
const COMBOS={
 snapChase:{th:'กัดแหย่ไล่กวด',phase:1,moves:['nipSnap','dartLunge']},
 shadowPounce:{th:'เงาลวงกระโจน',phase:1,moves:['feintJuke','pounceHop']},
 rearReversal:{th:'หางสวนไล่กัด',phase:1,moves:['tailFlick','dartLunge']},
 thornChase:{th:'ต้อนพงสามจังหวะ',phase:2,moves:['briarBurst','zigDash','pounceHop']},
 quickAmbush:{th:'ตะครุบกัดแหย่',phase:1,moves:['quickPounce','nipSnap']}
};
const circle=(x,y,r,extra={})=>({type:'circle',x,y,r,...extra}),capsule=(ax,ay,bx,by,r,extra={})=>({type:'capsule',ax,ay,bx,by,r,...extra});
function nearest(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return {x:a.x+dx*t,y:a.y+dy*t};}
function contains(s,p,r=p.r||0){if(s.type==='circle')return Math.hypot(p.x-s.x,p.y-s.y)<=s.r+r+EPS;if(s.type==='capsule'){const n=nearest(p,{x:s.ax,y:s.ay},{x:s.bx,y:s.by});return Math.hypot(p.x-n.x,p.y-n.y)<=s.r+r+EPS;}if(s.type==='sector'){const dx=p.x-s.x,dy=p.y-s.y,d=Math.hypot(dx,dy);return d<=s.r+r+EPS&&Math.abs(wrap(Math.atan2(dy,dx)-s.angle))<=s.half+Math.asin(clamp(r/(d||1),0,1))+EPS;}return false;}
function entry(a,b,c,r){const dx=b.x-a.x,dy=b.y-a.y,ox=a.x-c.x,oy=a.y-c.y,A=dx*dx+dy*dy,C=ox*ox+oy*oy-r*r;if(C<=EPS)return dx*ox+dy*oy>=0?null:0;if(A<EPS)return null;const B=2*(ox*dx+oy*dy),D=B*B-4*A*C;if(D<0)return null;const t=(-B-Math.sqrt(D))/(2*A);return t>=0&&t<=1?t:null;}
function solveRig(b){const k=b.config.scale,m=MOVES[b.move],wind=b.state==='windup',active=b.state==='active',quick=b.move==='quickPounce',flight=quick?.20:.35,reach=quick&&active?Math.sin(PI*clamp(b.elapsed/flight,0,1)):0,progress=m?clamp(b.elapsed/(wind?m.wind:m.active),0,1):0,air=['pounceHop','quickPounce'].includes(b.move)&&active?Math.sin(PI*clamp(b.elapsed/flight,0,1))*(quick?18:24)*k:b.state==='counterHop'?Math.sin(PI*clamp(b.elapsed/.3,0,1))*10*k:0;
 const local=(f,w,a=0)=>({x:b.x+(Math.cos(b.angle)*f-Math.sin(b.angle)*w)*k,y:b.y+(Math.sin(b.angle)*f+Math.cos(b.angle)*w)*k-air,angle:b.angle+a});
 const crouch=wind?smooth(progress):0,headTurn=b.move==='feintJuke'&&b.state==='active'&&b.elapsed<.25?Math.sin(b.elapsed*24)*.16:0,tailTurn=b.move==='tailFlick'?(wind?-.4*smooth(progress):active?-.4+1.8*smooth(progress):0):Math.sin(b.gait*.45+b.time*1.3)*.10;
 const rig={body:local(0,0),head:local(27.5-crouch*2,0,headTurn),tail:local(-20,0,tailTurn),legs:[],ears:[],air,crouch,jaw:active&&['nipSnap','dartLunge','feintJuke'].includes(b.move)?Math.sin(progress*PI):wind&&b.move==='nipSnap'?.25*smooth(progress):0};
 for(const [id,f,side]of [['foreL',14.6,-1],['foreR',14.6,1],['hindL',-15,-1],['hindR',-15,1]]){const gait=b.gait+(side>0?PI:0)+(f<0?PI:0),stride=(quick&&active?0:b.moving*Math.sin(gait)*4)+reach*(f>0?6:-3);rig.legs.push({id,...local(f+stride,side*10.5,Math.sin(gait)*(quick&&active?0:b.moving)*.18-crouch*.08*side+reach*side*(f>0?-.18:.22))});}
 for(const side of [-1,1])rig.ears.push({id:side<0?'earL':'earR',...local(34,side*9.3,headTurn+side*(wind?-.12*crouch:Math.sin(b.time*2+side)*.025))});return rig;
}
let serial=0;
function create(options={}){
 const config={...DEFAULTS,...options.config};config.hp=Number.isFinite(config.hp)&&config.hp>0?config.hp:900;config.scale=clamp(Number.isFinite(config.scale)?config.scale:1,.3,2);config.intensity=clamp(Number.isFinite(config.intensity)?config.intensity:1,1,2);config.speed=Number.isFinite(config.speed)&&config.speed>0?config.speed:110;config.staggerLimit=Number.isFinite(config.staggerLimit)&&config.staggerLimit>0?config.staggerLimit:100;
 const bounds={cx:480,cy:312,r:268,...options.bounds};if(![bounds.cx,bounds.cy,bounds.r].every(Number.isFinite)||bounds.r<100)throw new TypeError('Invalid circular bounds');
 const b={id:options.id||'thicketfox-'+ ++serial,x:options.x??480,y:options.y??312,angle:options.angle??-PI/2,config,bounds,hooks:options.hooks||{},hp:config.hp,maxHp:config.hp,parts:{...PARTS},phase:1,state:'approach',move:null,elapsed:0,time:0,acc:0,rng:(options.seed??611)>>>0,sequence:0,events:[],cooldowns:{},contacts:new Set(),contactOrder:[],lastHitTimes:{},seen:new Set(),seenOrder:[],world:{rocks:[],bushes:[]},inBrush:false,locked:false,aim:0,plan:null,targetId:null,observer:null,dead:false,suspended:false,stagger:0,recoverFor:0,nextAt:.8,follow:null,hopQueue:null,hopReadyAt:0,pressure:null,gait:0,moving:0,started:false,lastImpact:null};
 const k=config.scale,radius=28*k;
 b.combo=null;b.comboReadyAt=0;b.launchingCombo=false;
 b.senses={id:null,x:0,y:0,action:'idle',actionSince:0,fleeFor:0,stillFor:0};
 b.tactics={mode:'watch',since:0,side:((options.seed??611)&1)?1:-1,sideReadyAt:0,lastHitAt:-1000,recent:[]};
 function random(){b.rng=(b.rng+0x6D2B79F5)>>>0;let t=b.rng;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;}
 function emit(type,data={}){b.events.push({type,bossId:b.id,time:b.time,...data});}
 function state(value){b.state=value;b.elapsed=0;emit('state',{state:value,move:b.move});}
 function inside(p,r=0){return Math.hypot(p.x-bounds.cx,p.y-bounds.cy)<=bounds.r-r+EPS;}
 function clampPoint(p,r=0){const dx=p.x-bounds.cx,dy=p.y-bounds.cy,d=Math.hypot(dx,dy),limit=Math.max(0,bounds.r-r);return d>limit?{x:bounds.cx+dx/(d||1)*limit,y:bounds.cy+dy/(d||1)*limit}:{x:p.x,y:p.y};}
 function setEnvironment(world){if(!world)return;b.world={rocks:(world.rocks||[]).filter(q=>q&&[q.x,q.y,q.r].every(Number.isFinite)&&q.r>0&&q.active!==false&&!q.removed&&!q.destroyed).map(q=>({id:q.id,x:q.x,y:q.y,r:q.r})),bushes:(world.bushes||[]).filter(q=>q&&[q.x,q.y,q.r].every(Number.isFinite)&&q.r>0&&q.active!==false).map(q=>({id:q.id,x:q.x,y:q.y,r:q.r}))};updateBrush();}
 function updateBrush(){const covered=b.world.bushes.some(q=>Math.hypot(b.x-q.x,b.y-q.y)<=q.r);if(covered!==b.inBrush){b.inBrush=covered;emit(covered?'brushEnter':'brushExit',{x:b.x,y:b.y});}}
 function free(p,r){return inside(p,r)&&b.world.rocks.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>=q.r+r-EPS);}
 function pathFree(a,c,r=radius){return inside(c,r)&&b.world.rocks.every(q=>entry(a,c,q,q.r+r)===null);}
 function resolve(from,to){let end=clampPoint(to,radius),hit=Math.hypot(end.x-to.x,end.y-to.y)>EPS,wallId=hit?'arena':null,tMin=1;for(const q of b.world.rocks){const t=entry(from,end,q,q.r+radius);if(t!=null&&t<tMin){tMin=Math.max(0,t-1e-5);hit=true;wallId=q.id;}}end={x:from.x+(end.x-from.x)*tMin,y:from.y+(end.y-from.y)*tMin};const host=b.hooks.resolveMovement?.({from:{...from},to:{...end},radius});if(host&&[host.x,host.y].every(Number.isFinite)){end=clampPoint(host,radius);if(host.hit){hit=true;wallId=host.wallId??'host';}}return {...end,hit,wallId};}
 function moveTo(to,dt){const from={x:b.x,y:b.y},q=resolve(from,to),d=Math.hypot(q.x-b.x,q.y-b.y);b.x=q.x;b.y=q.y;updateBrush();b.gait+=d/(7*k);b.moving=clamp(d/(Math.max(STEP,dt)*config.speed*k),0,1);return q;}
 function turn(angle,dt,rate=5){b.angle+=clamp(wrap(angle-b.angle),-rate*dt,rate*dt);}
 function recovery(m){return m.recovery*Math.max(.9,1-(b.phase===2?.05:0)-(config.intensity-1)*.05);}
 function endCombo(reason){if(!b.combo)return;const q=b.combo;b.combo=null;emit('comboEnd',{id:q.id,reason,step:q.step+1,total:q.moves.length});b.nextAt=Math.max(b.nextAt,b.time+1.65);}
 function clear(reason='replaced'){b.move=null;b.plan=null;b.locked=false;b.targetId=null;if(reason!=='complete'){if(!b.launchingCombo)endCombo(reason);b.follow=null;b.hopQueue=null;if(reason!=='replaced')b.pressure=null;}}
 function interrupt(reason,duration=1.2){const old=b.move,remaining=b.state==='recovery'?Math.max(0,b.recoverFor-b.elapsed):0;clear(reason);b.recoverFor=Math.max(duration,remaining);state('stagger');emit('stagger',{reason,move:old,duration:b.recoverFor,x:b.x,y:b.y});}
 function cancelMove(reason='hostCancel'){if(b.dead)return false;const old=MOVES[b.move],wait=b.state==='active'&&old?recovery(old):b.state==='recovery'?Math.max(.8,b.recoverFor-b.elapsed):.8;clear(reason);b.recoverFor=wait;b.suspended=reason==='sceneExit'||reason==='targetDefeated';state('recovery');emit('cancel',{reason,suspended:b.suspended});return true;}
 function resume(){if(b.dead)return false;b.suspended=false;return true;}
 function dashDistance(base){return base*k*(b.parts.tail===0?.9:1);}
 function dashShape(angle,distance){const end=clampPoint({x:b.x+Math.cos(angle)*distance,y:b.y+Math.sin(angle)*distance},radius);return capsule(b.x,b.y,end.x,end.y,24*k);}
 function briarPlan(p){const first=clampPoint(p,40*k);if(!free(first,40*k))return null;const bearing=Math.atan2(p.y-b.y,p.x-b.x),offset=random()*TAU;for(let i=0;i<24;i++){const a=bearing+offset+i*TAU/24,second={x:first.x+Math.cos(a)*150*k,y:first.y+Math.sin(a)*150*k};if(free(second,40*k))return {points:[first,second]};}return null;}
 function zigPlan(p){const a=Math.atan2(p.y-b.y,p.x-b.x),sign=random()<.5?-1:1;for(const side of [sign,-sign])for(const factor of [1,.85,.7,.55]){const L=dashDistance(140)*factor,W=100*k*factor,point=(f,w)=>({x:b.x+Math.cos(a)*f-Math.sin(a)*w,y:b.y+Math.sin(a)*f+Math.cos(a)*w}),points=[{x:b.x,y:b.y},point(L,0),point(0,side*W),point(L,side*W)];if(points.slice(1).every((q,i)=>pathFree(points[i],q)))return {points,angle:a};}return null;}
 function eligible(id,p,force=false){const m=MOVES[id];if(!m||b.dead||b.suspended||!p||p.alive===false||![p.x,p.y].every(Number.isFinite))return false;if(!force&&(b.state!=='approach'||b.phase<m.phase||(b.cooldowns[id]||0)>b.time))return false;if(b.parts.head===0&&['nipSnap','feintJuke'].includes(id)||b.parts.tail===0&&id==='tailFlick')return false;return true;}
 function startMove(id,p,force=false){if(!eligible(id,p,force))return false;let q={from:{x:b.x,y:b.y}};const aim=Math.atan2(p.y-b.y,p.x-b.x);
  if(id==='briarBurst'){const plan=briarPlan(p);if(!plan)return false;q={...q,...plan};}
  if(id==='zigDash'){const plan=zigPlan(p);if(!plan)return false;q={...q,...plan};}
  if(id==='circleStrafe'){const r=clamp(Math.hypot(p.x-b.x,p.y-b.y),75*k,110*k),center={x:b.x+Math.cos(aim)*r,y:b.y+Math.sin(aim)*r};if(!inside(center,0))return false;q={...q,center,r,start:Math.atan2(b.y-center.y,b.x-center.x),direction:random()<.5?-1:1,blocked:false};}
  if(id==='pounceHop'){const target=clampPoint(p,radius);if(!free(target,radius)||!pathFree(b,target))return false;q.target=target;}
  if(id==='quickPounce'){const distance=Math.min(Math.hypot(p.x-b.x,p.y-b.y),dashDistance(130)),target=clampPoint({x:b.x+Math.cos(aim)*distance,y:b.y+Math.sin(aim)*distance},radius);if(!free(target,radius)||!pathFree(b,target))return false;q.target=target;}
  if(id==='feintJuke'){q.choices=[dashShape(aim-.28,dashDistance(150)),dashShape(aim+.28,dashDistance(150))];q.realIndex=null;}
  clear();b.move=id;b.plan=q;b.sequence++;b.targetId=p.id||'player';b.aim=aim;b.locked=id!=='nipSnap'&&id!=='dartLunge';b.cooldowns[id]=b.time+MOVES[id].cooldown/(1+.1*(config.intensity-1));state('windup');
  if(id==='dartLunge')q.path=dashShape(aim,dashDistance(170));
  if(id==='tailFlick')q.shape={type:'sector',x:b.x,y:b.y,r:83*k,angle:b.angle+PI,half:1.45};
  if(id==='nipSnap')q.shape={type:'sector',x:b.x,y:b.y,r:78*k,angle:b.angle,half:.55};
  b.tactics.recent.push(id);if(b.tactics.recent.length>3)b.tactics.recent.shift();
  emit('move',{id,name:MOVES[id].th,wind:MOVES[id].wind,...(b.combo?{comboId:b.combo.id,comboStep:b.combo.step+1}:{})});emit('faultWarn',{move:id,shapes:getTelegraphs(),locked:b.locked,duration:MOVES[id].wind});return true;
 }
 function inRange(id,p){const d=Math.hypot(p.x-b.x,p.y-b.y)/k,a=Math.abs(wrap(Math.atan2(p.y-b.y,p.x-b.x)-b.angle));
  if(id==='nipSnap')return d<=90;
  if(id==='tailFlick')return d<=100&&a>=1.5;
  if(id==='dartLunge')return d>=45&&d<=260;
  if(id==='feintJuke')return d>=65&&d<=210;
  if(id==='pounceHop')return d>=55&&d<=205;
  if(id==='quickPounce')return d>=45&&d<=140;
  if(id==='briarBurst')return d<=220;
  if(id==='zigDash')return d>=55&&d<=210;
  return d>=65&&d<=180;
 }
 function intact(id){return !(b.parts.head===0&&['nipSnap','feintJuke'].includes(id)||b.parts.tail===0&&id==='tailFlick');}
 function launchComboMove(id,p,force=false){b.launchingCombo=true;try{return startMove(id,p,force);}finally{b.launchingCombo=false;}}
 function startCombo(id,p,force=false){const c=COMBOS[id];if(!c||b.dead||b.suspended||!p||p.alive===false||![p.x,p.y].every(Number.isFinite)||!c.moves.every(intact)||(!force&&(b.state!=='approach'||b.phase<c.phase||b.time<b.comboReadyAt))||!eligible(c.moves[0],p,force)||!inRange(c.moves[0],p))return false;
  endCombo('replaced');b.combo={id,moves:c.moves.slice(),step:0,targetId:p.id||'player'};
  if(!launchComboMove(c.moves[0],p,force)){b.combo=null;return false;}
  b.comboReadyAt=b.time+(b.phase===2?9:11);emit('comboStart',{id,name:c.th,total:c.moves.length,moves:c.moves.slice()});emit('comboStep',{id,step:1,total:c.moves.length,move:c.moves[0]});return true;
 }
 function continueCombo(p){const c=b.combo;if(!c)return false;if(c.targetId!==(p.id||'player')){endCombo('targetChanged');return true;}if(c.step+1>=c.moves.length){endCombo('complete');return true;}
  const id=c.moves[c.step+1];if(!eligible(id,p)||!inRange(id,p)){endCombo(!intact(id)?'partUnavailable':(b.cooldowns[id]||0)>b.time?'cooldown':'outOfRange');return true;}
  c.step++;if(!launchComboMove(id,p)){endCombo('pathBlocked');return true;}emit('comboStep',{id:c.id,step:c.step+1,total:c.moves.length,move:id});return true;
 }
 function lock(p){b.locked=true;b.aim=Math.atan2(p.y-b.y,p.x-b.x);if(b.move==='dartLunge')b.plan.path=dashShape(b.aim,dashDistance(170));if(b.move==='nipSnap')b.plan.shape={type:'sector',x:b.x,y:b.y,r:78*k,angle:b.aim,half:.55};emit('lock',{move:b.move,angle:b.aim});emit('faultWarn',{move:b.move,shapes:getTelegraphs(),locked:true,duration:MOVES[b.move].lock});}
 function finish(reason='complete'){if(reason!=='complete')endCombo(reason);if(b.move==='circleStrafe'&&reason==='complete'&&!b.combo)b.follow={id:'dartLunge',targetId:b.targetId};b.recoverFor=recovery(MOVES[b.move]);state('recovery');}
 function shapes(){if(b.dead||b.state!=='active'||!b.move)return [];const id=b.move,t=b.elapsed,q=b.plan,tag=(shape,step=0)=>({...copy(shape),move:id,step,parryable:MOVES[id].parryable});
  if(id==='nipSnap'&&t>=.04&&t<=.14)return [tag(q.shape)];if(id==='tailFlick'&&t>=.04&&t<=.16)return [tag(q.shape)];
  if(id==='dartLunge'&&q.sweep)return [tag(q.sweep)];if(id==='feintJuke'&&t>=1.05-EPS&&q.sweep)return [tag(q.sweep)];
  if(id==='pounceHop'&&t>=.35-EPS&&t<=.44+EPS)return [tag(circle(q.target.x,q.target.y,44*k))];
  if(id==='quickPounce'&&t>=.20-EPS&&t<=.27+EPS)return [tag(circle(q.target.x,q.target.y,30*k))];
  if(id==='briarBurst'){const out=[];for(const [i,at]of [.1,.65].entries())if(t+EPS>=at&&t<=at+.08+EPS)out.push(tag(circle(q.points[i].x,q.points[i].y,40*k),i));return out;}
  if(id==='zigDash'&&q.sweep&&q.damageStep!=null)return [tag(q.sweep,q.damageStep)];return [];
 }
 function hit(p,s){if(p.invulnerable||p.alive===false||!contains(s,p,p.r||13))return;const pulse=b.sequence+':'+s.step,key=(p.id||'player')+':'+pulse;if(b.contacts.has(key)||b.time-(b.lastHitTimes[b.move+':'+(p.id||'player')]??-Infinity)<.5-EPS)return;b.contacts.add(key);b.contactOrder.push(key);if(b.contactOrder.length>512)b.contacts.delete(b.contactOrder.shift());b.lastHitTimes[b.move+':'+(p.id||'player')]=b.time;emit('hit',{targetId:p.id||'player',attackId:b.id+':'+pulse+':'+(p.id||'player'),move:b.move,damage:MOVES[b.move].damage,parryable:MOVES[b.move].parryable,unblockable:false,element:'normal'});}
 function dashAlong(path,fromProgress,toProgress,dt){const from={x:b.x,y:b.y},q=moveTo({x:path.ax+(path.bx-path.ax)*toProgress,y:path.ay+(path.by-path.ay)*toProgress},dt);b.plan.sweep=capsule(from.x,from.y,b.x,b.y,22*k);if(q.hit){emit('wallImpact',{move:b.move,x:b.x,y:b.y,wallId:q.wallId});finish('blocked');return false;}return true;}
 function active(dt,p){const id=b.move,m=MOVES[id],q=b.plan,t=b.elapsed;q.sweep=null;q.damageStep=null;
  if(id==='dartLunge'){turn(b.aim,dt,9);dashAlong(q.path,0,clamp(t/.3,0,1),dt);}
  if(id==='feintJuke'){if(t+EPS>=.25&&q.realIndex==null){q.realIndex=random()<.5?0:1;b.aim=Math.atan2(q.choices[q.realIndex].by-q.choices[q.realIndex].ay,q.choices[q.realIndex].bx-q.choices[q.realIndex].ax);emit('lock',{move:id,branch:q.realIndex,angle:b.aim});emit('faultWarn',{move:id,shapes:getTelegraphs(),locked:true,duration:.8});}if(q.realIndex!=null)turn(b.aim,dt,8);if(t+EPS>=1.05)dashAlong(q.choices[q.realIndex],0,clamp((t-1.05)/.25,0,1),dt);}
  if(id==='circleStrafe'){const a=q.start+q.direction*TAU*clamp(t/m.active,0,1),to={x:q.center.x+Math.cos(a)*q.r,y:q.center.y+Math.sin(a)*q.r},result=moveTo(to,dt);turn(a+q.direction*PI/2,dt,9);if(result.hit){q.blocked=true;emit('wallImpact',{move:id,x:b.x,y:b.y,wallId:result.wallId});finish('blocked');}}
  if(id==='pounceHop'){const u=clamp(t/.35,0,1),result=moveTo({x:q.from.x+(q.target.x-q.from.x)*u,y:q.from.y+(q.target.y-q.from.y)*u},dt);turn(b.aim,dt,8);if(result.hit)finish('blocked');}
  if(id==='quickPounce'){const u=clamp(t/.20,0,1),result=moveTo({x:q.from.x+(q.target.x-q.from.x)*u,y:q.from.y+(q.target.y-q.from.y)*u},dt);turn(b.aim,dt,10);if(result.hit){emit('wallImpact',{move:id,x:b.x,y:b.y,wallId:result.wallId});finish('blocked');}}
  if(id==='zigDash'){let index=null,u=0;if(t<=.25+EPS){index=0;u=clamp(t/.25,0,1);q.damageStep=0;}else if(t>=.30&&t<=.75+EPS){index=1;u=clamp((t-.30)/.45,0,1);}else if(t>=.85-EPS&&t<=1.10+EPS){index=2;u=clamp((t-.85)/.25,0,1);q.damageStep=1;}if(index!=null){const a=q.points[index],c=q.points[index+1],from={x:b.x,y:b.y},result=moveTo({x:a.x+(c.x-a.x)*u,y:a.y+(c.y-a.y)*u},dt);turn(Math.atan2(c.y-a.y,c.x-a.x),dt,10);if(q.damageStep!=null)q.sweep=capsule(from.x,from.y,b.x,b.y,22*k);if(result.hit){emit('wallImpact',{move:id,x:b.x,y:b.y,wallId:result.wallId});finish('blocked');}}}
  if(b.state!=='active')return;for(const s of shapes())hit(p,s);if(id==='briarBurst')for(const [i,at]of [.1,.65].entries())if(!q['erupt'+i]&&t+EPS>=at){q['erupt'+i]=true;b.lastImpact={x:q.points[i].x,y:q.points[i].y,time:b.time,r:40*k,kind:'thorn'};emit('impact',{move:id,index:i,...copy(b.lastImpact)});}if(id==='pounceHop'&&!q.landed&&t+EPS>=.35){q.landed=true;b.lastImpact={x:q.target.x,y:q.target.y,time:b.time,r:44*k,kind:'dust'};emit('impact',{move:id,...copy(b.lastImpact)});}if(id==='quickPounce'&&!q.landed&&t+EPS>=.20){q.landed=true;b.lastImpact={x:q.target.x,y:q.target.y,time:b.time,r:30*k,angle:b.aim,kind:'claw'};emit('impact',{move:id,...copy(b.lastImpact)});}if(t+EPS>=m.active)finish();
 }
 function counterHit(h){if(b.time<b.hopReadyAt||!h.source||![h.source.x,h.source.y].every(Number.isFinite)||!h.source.id||!['melee','ranged','projectile'].includes(h.kind))return;const angle=wrap(Math.atan2(h.source.y-b.y,h.source.x-b.x)-b.angle),side=Math.abs(angle)>PI*.75?'rear':Math.abs(angle)<PI*.25?'front':angle<0?'left':'right',q=b.pressure;if(!q||q.side!==side||q.targetId!==h.source.id||b.time-q.at>3)b.pressure={side,targetId:h.source.id,at:b.time,count:1,last:b.time};else if(b.time-q.last>=.1-EPS){q.count++;q.last=b.time;if(q.count>=3){b.hopQueue={targetId:h.source.id};b.pressure=null;}}}
 function beginHop(p){if(!b.hopQueue)return false;const q=b.hopQueue;b.hopQueue=null;if(q.targetId!==(p.id||'player')||b.time<b.hopReadyAt)return false;endCombo('counterHop');const a=Math.atan2(b.y-p.y,b.x-p.x),from={x:b.x,y:b.y};b.plan={from,to:{x:b.x+Math.cos(a)*90*k,y:b.y+Math.sin(a)*90*k}};b.follow=null;b.targetId=p.id||'player';b.hopReadyAt=b.time+8;state('counterHop');emit('counterHop',{from,to:copy(b.plan.to),damage:0});return true;}
 function observe(p,dt){const q=b.senses,id=p.id||'player',raw=typeof p.action==='string'?p.action:p.action?.type,action=['attack','heal','scan','guard','dodge','reload','rest'].includes(raw)?raw:'idle';
  if(q.id!==id){Object.assign(q,{id,x:p.x,y:p.y,action,actionSince:b.time,fleeFor:0,stillFor:0});return;}
  const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(p.x-b.x,p.y-b.y),away=(dx*(p.x-b.x)+dy*(p.y-b.y))/(d||1)/dt;
  q.fleeFor=away>60?q.fleeFor+dt:Math.max(0,q.fleeFor-dt*2);q.stillFor=Math.hypot(dx,dy)/dt<20?q.stillFor+dt:0;
  if(q.action!==action){q.action=action;q.actionSince=b.time;}q.x=p.x;q.y=p.y;
 }
 function behavior(mode){if(b.tactics.mode===mode)return;b.tactics.mode=mode;b.tactics.since=b.time;emit('behavior',{mode,x:b.x,y:b.y});}
 function context(p){const distance=Math.hypot(p.x-b.x,p.y-b.y)/k,a=Math.atan2(p.y-b.y,p.x-b.x),rear=Math.abs(wrap(a-b.angle))>=1.5,seen=b.time-b.senses.actionSince>=.3-EPS;return {distance,a,rear,punish:seen&&['heal','scan','reload','rest'].includes(b.senses.action),guard:seen&&b.senses.action==='guard',pressure:b.time-b.tactics.lastHitAt<1.1||seen&&b.senses.action==='attack',flee:b.senses.fleeFor>=.3};}
 function weight(id,c){let n={nipSnap:4,dartLunge:3,tailFlick:3,circleStrafe:1.4,feintJuke:2.4,pounceHop:2,quickPounce:2.2,briarBurst:2.2,zigDash:2.2}[id];if(c.rear&&id==='tailFlick')n+=7;if((c.punish||c.flee)&&['dartLunge','pounceHop'].includes(id))n+=7;if(c.punish&&id==='quickPounce')n+=3;if(c.guard&&id==='feintJuke')n+=3;if(b.tactics.recent.at(-1)===id)n*=.15;return n;}
 function chooseAttack(p,c){const choices=Object.keys(MOVES).filter(id=>eligible(id,p)&&inRange(id,p)).map(id=>({id,weight:weight(id,c)}));
  if(b.time>=b.comboReadyAt)for(const [id,q]of Object.entries(COMBOS))if(b.phase>=q.phase&&q.moves.every(intact)&&eligible(q.moves[0],p)&&inRange(q.moves[0],p))choices.push({id,combo:true,weight:weight(q.moves[0],c)*(q.phase===2?1.4:.65)});
  while(choices.length){let roll=random()*choices.reduce((sum,q)=>sum+q.weight,0),index=choices.length-1;for(let i=0;i<choices.length;i++){roll-=choices[i].weight;if(roll<=0){index=i;break;}}const q=choices.splice(index,1)[0];if(q.combo?startCombo(q.id,p):startMove(q.id,p))return true;}return false;
 }
 function navigate(heading,speed,dt,p){for(const offset of [0,b.tactics.side*.7,-b.tactics.side*.7,b.tactics.side*1.3,-b.tactics.side*1.3]){const a=heading+offset,to={x:b.x+Math.cos(a)*speed*k*dt,y:b.y+Math.sin(a)*speed*k*dt};if(!free(to,radius)||entry(b,to,p,radius+(p.r||13)+2)!=null)continue;const from={x:b.x,y:b.y},result=moveTo(to,dt);if(Math.hypot(b.x-from.x,b.y-from.y)>EPS)return;if(result.hit&&b.time>=b.tactics.sideReadyAt){b.tactics.side*=-1;b.tactics.sideReadyAt=b.time+.8;}}}
 function maneuver(p,c,dt){turn(c.a,dt,2.8);if(c.pressure&&c.distance<85){behavior('backstep');navigate(c.a+PI,config.speed*.7,dt,p);return;}
  if(c.distance>135){behavior(c.punish?'punishOpening':c.flee?'pursue':'approach');if(b.inBrush&&b.time<b.nextAt&&!c.punish&&!c.flee){behavior('brushWatch');return;}const brush=b.time<b.nextAt&&!c.punish&&!c.flee?b.world.bushes.filter(q=>Math.hypot(q.x-b.x,q.y-b.y)<=110*k&&Math.hypot(q.x-p.x,q.y-p.y)<=c.distance*k+40*k&&pathFree(b,q)).sort((u,v)=>Math.hypot(u.x-b.x,u.y-b.y)-Math.hypot(v.x-b.x,v.y-b.y))[0]:null;const heading=brush?Math.atan2(brush.y-b.y,brush.x-b.x):c.a;navigate(heading,config.speed,dt,p);return;}
  if(c.rear){behavior('faceRear');return;}
  if(c.distance<65){behavior('baitRetreat');navigate(c.a+PI,config.speed*.45,dt,p);return;}
  behavior('flank');navigate(c.a+b.tactics.side*PI/2,config.speed*.42,dt,p);
 }
 function tick(dt,input){if(b.dead||b.suspended)return;b.time+=dt;b.elapsed+=dt;b.moving=0;setEnvironment(input.world);const p=input.player;if(!p||p.alive===false||![p.x,p.y].every(Number.isFinite)){if(b.move||b.follow||b.combo||b.hopQueue||p?.alive===false)cancelMove(p?.alive===false?'targetDefeated':'targetUnavailable');return;}if(b.observer&&b.observer.id!==(p.id||'player')&&(b.move||b.follow||b.combo||b.hopQueue||b.state==='counterHop')){cancelMove('targetChanged');b.observer=null;return;}b.observer={id:p.id||'player',x:p.x,y:p.y};if(b.targetId&&b.targetId!==(p.id||'player')){cancelMove('targetChanged');return;}observe(p,dt);b.stagger=Math.max(0,b.stagger-dt*10);
  if(b.state==='phaseRoar'){if(b.elapsed+EPS>=.8){state('approach');b.nextAt=b.time+.4;}return;}
  if(b.state==='counterHop'){const q=b.plan,u=clamp(b.elapsed/.3,0,1),result=moveTo({x:q.from.x+(q.to.x-q.from.x)*u,y:q.from.y+(q.to.y-q.from.y)*u},dt);if(result.hit||u>=1){b.plan=null;b.targetId=null;b.recoverFor=.8;state('recovery');}return;}
  if(['recovery','stagger'].includes(b.state)){if(b.elapsed+EPS>=b.recoverFor){clear('complete');state('approach');b.nextAt=b.time+1.9;}return;}
  if(b.state==='approach'){if(b.phase===1&&b.hp<=b.maxHp*.5){clear('phaseChange');b.phase=2;state('phaseRoar');emit('phase',{phase:2,x:b.x,y:b.y});return;}if(beginHop(p))return;if(continueCombo(p))return;if(b.follow){const next=b.follow;b.follow=null;if(next.targetId===(p.id||'player')&&startMove(next.id,p,true))return;}if(input.manual)return;const c=context(p);if(b.time+EPS>=b.nextAt){if(!b.started){b.started=true;if(startMove('circleStrafe',p))return;}if(chooseAttack(p,c))return;b.nextAt=b.time+.4;}maneuver(p,c,dt);return;}
  if(b.state==='windup'){const m=MOVES[b.move];if(!b.locked){turn(Math.atan2(p.y-b.y,p.x-b.x),dt,5);b.aim=Math.atan2(p.y-b.y,p.x-b.x);if(b.move==='dartLunge')b.plan.path=dashShape(b.aim,dashDistance(170));if(b.move==='nipSnap')b.plan.shape={type:'sector',x:b.x,y:b.y,r:78*k,angle:b.aim,half:.55};if(b.elapsed+EPS>=m.wind-m.lock)lock(p);}else if(b.move!=='tailFlick')turn(b.aim,dt,5);if(b.elapsed+EPS>=m.wind){state('active');emit('attack',{move:b.move,x:b.x,y:b.y});}return;}
  if(b.state==='active')active(dt,p);
 }
 function update(dt,input={}){if(Number.isFinite(dt)&&dt>0){b.acc+=Math.min(dt,.25);while(b.acc+EPS>=STEP){tick(STEP,input);b.acc-=STEP;if(Math.abs(b.acc)<EPS)b.acc=0;}}const out=b.events;b.events=[];return out;}
 function takeHit(h={}){if(b.dead||!Number.isFinite(h.damage)||h.damage<=0)return {accepted:false,damage:0};if(h.id!=null){if(b.seen.has(h.id))return {accepted:false,damage:0};b.seen.add(h.id);b.seenOrder.push(h.id);if(b.seenOrder.length>512)b.seen.delete(b.seenOrder.shift());}const multiplier=Object.values(b.parts).some(v=>v===0)?1.2:1,damage=Math.min(b.hp,h.damage*multiplier),part=h.part||'body';b.hp-=damage;b.tactics.lastHitAt=b.time;let broke=false;if(Object.hasOwn(b.parts,part)&&b.parts[part]>0){b.parts[part]=Math.max(0,b.parts[part]-h.damage);broke=b.parts[part]===0;if(broke)emit('partBreak',{part,x:b.x,y:b.y});}emit('damaged',{part,damage,hp:b.hp});if(b.hp<=0){b.dead=true;b.hp=0;clear('death');state('dead');emit('death',{x:b.x,y:b.y});return {accepted:true,damage,part,partBroken:broke};}b.stagger+=Number.isFinite(h.stagger)?clamp(h.stagger,0,200):0;if(broke){interrupt('partBreak',1.2);b.stagger=0;}else if(b.stagger>=config.staggerLimit){interrupt('posture',1.2);b.stagger=0;}else counterHit(h);return {accepted:true,damage,part,partBroken:broke};}
 function getHurtboxes(){if(b.dead)return [];const r=solveRig(b),a=b.angle,t=r.tail,tip={x:t.x-Math.cos(a+t.angle-b.angle)*43*k,y:t.y-Math.sin(a+t.angle-b.angle)*43*k};return [circle(r.body.x,r.body.y,28*k,{part:'body'}),circle(r.head.x,r.head.y,18*k,{part:b.parts.head>0?'head':'body'}),circle(t.x,t.y,15*k,{part:b.parts.tail>0?'tail':'body'}),circle((t.x+tip.x)/2,(t.y+tip.y)/2,16*k,{part:b.parts.tail>0?'tail':'body'}),circle(tip.x,tip.y,13*k,{part:b.parts.tail>0?'tail':'body'}),...r.legs.map(l=>circle(l.x-Math.sin(a)*(l.id.endsWith('L')?-13:13)*k,l.y+Math.cos(a)*(l.id.endsWith('L')?-13:13)*k,9*k,{part:'body'}))];}
 function getTelegraphs(){if(b.dead||b.suspended||!b.move||!['windup','active'].includes(b.state))return [];const id=b.move,m=MOVES[id],q=b.plan,base={move:id,locked:b.locked,progress:clamp(b.elapsed/m.wind,0,1),parryable:m.parryable,damage:m.damage};let out=[];
  if(id==='nipSnap'&&b.state==='windup')out=[q.shape];if(id==='dartLunge'&&b.state==='windup')out=[q.path];if(id==='tailFlick'&&b.state==='windup')out=[q.shape];
  if(id==='circleStrafe')out=[circle(q.center.x,q.center.y,q.r,{nonDamaging:true,role:'orbit',direction:q.direction})];
  if(id==='pounceHop'&&b.state==='windup')out=[circle(q.target.x,q.target.y,44*k)];
  if(id==='quickPounce'&&(b.state==='windup'||b.elapsed<.20-EPS))out=[circle(q.target.x,q.target.y,30*k,{role:'quickLanding',locked:true,progress:clamp((b.state==='windup'?b.elapsed:m.wind+b.elapsed)/(m.wind+.20),0,1)})];
  if(id==='briarBurst')for(const [i,at]of [.1,.65].entries())if(b.state==='windup'||b.elapsed<at-EPS)out.push(circle(q.points[i].x,q.points[i].y,40*k,{step:i,locked:true,progress:clamp((b.state==='windup'?b.elapsed:m.wind+b.elapsed)/(m.wind+at),0,1)}));
  if(id==='feintJuke'){if(q.realIndex==null)out=q.choices.map(s=>({...s,locked:false,role:'feintChoice'}));else if(b.elapsed<1.05-EPS)out=[{...q.choices[q.realIndex],locked:true,role:'feintReal',progress:clamp((b.elapsed-.25)/.8,0,1)}];}
  if(id==='zigDash'){if(b.state==='windup'||b.elapsed<.25)out.push(capsule(q.points[0].x,q.points[0].y,q.points[1].x,q.points[1].y,24*k,{step:0,locked:true}));if(b.state==='windup'||b.elapsed<.85)out.push(capsule(q.points[2].x,q.points[2].y,q.points[3].x,q.points[3].y,24*k,{step:1,locked:true}));if(b.state==='windup')out.push(capsule(q.points[1].x,q.points[1].y,q.points[2].x,q.points[2].y,10*k,{nonDamaging:true,role:'connector'}));}
  return copy(out.map(s=>({...base,...s})));
 }
 function getHitboxes(){return copy(shapes());}
 function snapshot(){return {id:b.id,x:b.x,y:b.y,angle:b.angle,hp:b.hp,maxHp:b.maxHp,parts:{...b.parts},phase:b.phase,state:b.state,move:b.move,elapsed:b.elapsed,time:b.time,inBrush:b.inBrush,locked:b.locked,plan:copy(b.plan),follow:copy(b.follow),combo:copy(b.combo),tactics:copy(b.tactics),counterHop:copy(b.hopQueue),suspended:b.suspended,dead:b.dead,config:{...config},bounds:{...bounds}};}
 Object.assign(b,{update,takeHit,startMove,startCombo,getHurtboxes,getHitboxes,getTelegraphs,snapshot,cancelMove,resume,setEnvironment});const start=clampPoint(b,radius);b.x=start.x;b.y=start.y;setEnvironment(options.world);return b;
}
return {create,solveRig,contains,entry,nearest,clamp,smooth,wrap,copy,MOVES,COMBOS,PARTS,DEFAULTS,fixedStep:STEP,version:'1.2.0'};
});

(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./thicketfox.js'));else root.BIOHunter.ThicketFoxSkin=factory(root.BIOHunter.ThicketFox);})(typeof globalThis!=='undefined'?globalThis:this,function(A){
'use strict';const TAU=Math.PI*2;
const LAYOUT={basis:[1024,1536],pixelsPerUnit:12,parts:{
 body:{pivot:[512,660],poly:[[403,315],[620,315],[674,485],[690,740],[655,920],[570,975],[449,975],[358,916],[334,741],[347,485]]},
 head:{pivot:[512,330],poly:[[471,16],[552,16],[612,116],[673,243],[650,361],[578,437],[442,437],[374,359],[349,243],[410,116]],holes:['earL','earR']},
 tail:{pivot:[512,900],poly:[[435,861],[586,861],[666,1000],[700,1223],[653,1440],[521,1535],[399,1455],[326,1270],[348,1050]]},
 foreL:{pivot:[386,485],poly:[[309,310],[355,313],[410,389],[440,491],[409,560],[355,542],[295,443],[278,353]]},
 foreR:{pivot:[638,485],poly:[[715,310],[669,313],[614,389],[584,491],[615,560],[669,542],[729,443],[746,353]]},
 hindL:{pivot:[386,840],poly:[[350,752],[418,785],[431,875],[384,930],[319,923],[277,863],[278,807]]},
 hindR:{pivot:[638,840],poly:[[674,752],[606,785],[593,875],[640,930],[705,923],[747,863],[746,807]]},
 earL:{pivot:[400,250],poly:[[337,115],[402,140],[484,179],[482,257],[428,335],[371,345],[332,286]]},
 earR:{pivot:[624,250],poly:[[687,115],[622,140],[540,179],[542,257],[596,335],[653,345],[692,286]]}
}};
function shape(g,s){g.beginPath();if(s.type==='circle')g.arc(s.x,s.y,s.r,0,TAU);else if(s.type==='capsule'){const a=Math.atan2(s.by-s.ay,s.bx-s.ax);g.arc(s.bx,s.by,s.r,a-Math.PI/2,a+Math.PI/2);g.arc(s.ax,s.ay,s.r,a+Math.PI/2,a+Math.PI*1.5);g.closePath();}else if(s.type==='sector'){g.moveTo(s.x,s.y);g.arc(s.x,s.y,s.r,s.angle-s.half,s.angle+s.half);g.closePath();}}
function makeRenderer(image,canvasFactory){const parts={},raster=!!image?.width,factory=canvasFactory||((w,h)=>{if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c;}),sx=raster?image.width/1024:1,sy=raster?image.height/1536:1;
 function path(g,p){p.forEach(([x,y],i)=>i?g.lineTo(x*sx,y*sy):g.moveTo(x*sx,y*sy));g.closePath();}
 if(raster)for(const [id,src]of Object.entries(LAYOUT.parts)){const xs=src.poly.map(p=>p[0]*sx),ys=src.poly.map(p=>p[1]*sy),x=Math.floor(Math.min(...xs)),y=Math.floor(Math.min(...ys)),w=Math.ceil(Math.max(...xs))-x+1,h=Math.ceil(Math.max(...ys))-y+1,c=factory(w,h),g=c.getContext('2d');g.save();g.translate(-x,-y);g.beginPath();path(g,src.poly);for(const hole of src.holes||[])path(g,LAYOUT.parts[hole].poly);g.clip('evenodd');g.drawImage(image,0,0);g.restore();parts[id]={canvas:c,x,y,w,h};}
 function piece(g,b,id,node){const p=parts[id],src=LAYOUT.parts[id];g.save();g.translate(node.x,node.y);g.rotate(node.angle+Math.PI/2);g.scale(b.config.scale/(12*sx),b.config.scale/(12*sy));g.drawImage(p.canvas,p.x-src.pivot[0]*sx,p.y-src.pivot[1]*sy);g.restore();}
 function draw(g,b,settings={}){const r=A.solveRig(b),k=b.config.scale;g.save();if(b.dead)g.globalAlpha=.45;else if(b.inBrush)g.globalAlpha=.85;if(raster){piece(g,b,'tail',r.tail);for(const leg of r.legs)piece(g,b,leg.id,leg);piece(g,b,'body',r.body);piece(g,b,'head',r.head);for(const ear of r.ears)piece(g,b,ear.id,ear);}else{g.save();g.translate(b.x,b.y);g.rotate(b.angle);g.fillStyle='#c27335';g.beginPath();g.ellipse(-36*k,0,33*k,13*k,.15,0,TAU);g.fill();g.fillStyle='#e4ceb0';g.beginPath();g.ellipse(-57*k,0,12*k,10*k,0,0,TAU);g.fill();g.fillStyle='#b6652b';g.beginPath();g.ellipse(0,0,32*k,19*k,0,0,TAU);g.fill();g.fillStyle='#d78e49';g.beginPath();g.moveTo(50*k,0);g.lineTo(23*k,17*k);g.lineTo(23*k,-17*k);g.closePath();g.fill();g.restore();}
  if(r.jaw>.05){g.save();g.translate(r.head.x+Math.cos(b.angle)*16*k,r.head.y+Math.sin(b.angle)*16*k);g.rotate(b.angle);g.fillStyle='#4c2e23';g.beginPath();g.ellipse(0,0,4*k,Math.max(.6,r.jaw*2.4)*k,0,0,TAU);g.fill();g.restore();}
  if(b.parts.tail===0){g.strokeStyle='#5d382a99';g.lineWidth=1.4*k;g.beginPath();g.moveTo(r.tail.x-4*k,r.tail.y);g.lineTo(r.tail.x+4*k,r.tail.y+3*k);g.stroke();}
  if(settings.rig){g.lineWidth=1;for(const h of b.getHurtboxes()){shape(g,h);g.strokeStyle=h.part==='head'?'#dbdf96aa':h.part==='tail'?'#f1c39c99':'#b6d0b677';g.stroke();}g.fillStyle='#ddf2ce';for(const node of [r.body,r.head,r.tail,...r.legs,...r.ears]){g.beginPath();g.arc(node.x,node.y,2*k,0,TAU);g.fill();}}
  g.restore();return r;
 }
 return {draw,artMode:raster?'painted-rig':'procedural-preview',parts,cacheCount:Object.keys(parts).length,source:raster?{width:image.width,height:image.height}:null};
}
function drawTelegraphs(g,b){g.save();g.beginPath();g.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);g.clip();for(const s of b.getTelegraphs()){g.save();shape(g,s);if(s.role==='orbit'){g.strokeStyle='#bac8a580';g.lineWidth=1.2;g.setLineDash([4,6]);g.stroke();}else if(s.role==='connector'){g.strokeStyle='#a6b09455';g.lineWidth=1;g.setLineDash([3,7]);g.stroke();}else{g.fillStyle=s.locked?'#dfac5020':'#c3b07b0d';g.strokeStyle=s.locked?'#f4c67ec9':'#d4c6a575';g.lineWidth=s.locked?1.8:1.1;g.setLineDash(s.locked?[]:[6,6]);g.fill();g.stroke();if(s.locked){g.setLineDash([]);g.strokeStyle='#f8ddb555';g.lineWidth=.8;g.stroke();}}g.restore();}g.restore();}
function drawEffects(g,b){const q=b.lastImpact;if(!q||b.time-q.time>.4)return;const t=A.clamp((b.time-q.time)/.4,0,1);g.save();g.globalAlpha=(1-t)*.65;g.strokeStyle=q.kind==='thorn'?'#b99459':'#d3b78c';g.lineWidth=1.3*b.config.scale;if(q.kind==='claw'){g.translate(q.x,q.y);g.rotate(q.angle);g.strokeStyle='#f1ddb5';g.lineWidth=1.2*b.config.scale;for(const side of [-1,1])for(let i=0;i<3;i++){g.beginPath();g.moveTo((-8+t*4)*b.config.scale,(side*(18+i*3))*b.config.scale);g.lineTo((9+t*7)*b.config.scale,(side*(15+i*3))*b.config.scale);g.stroke();}g.restore();return;}for(let i=0;i<8;i++){const a=i*TAU/8+.2,d=q.r*(.25+.5*t),x=q.x+Math.cos(a)*d,y=q.y+Math.sin(a)*d;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*9,y+Math.sin(a)*9);if(q.kind==='thorn'){g.moveTo(x+Math.cos(a)*4,y+Math.sin(a)*4);g.lineTo(x+Math.cos(a+.8)*7,y+Math.sin(a+.8)*7);}g.stroke();}g.restore();}
return {makeRenderer,drawTelegraphs,drawEffects,drawShape:shape,LAYOUT,version:'1.2.0'};
});

(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./thicketfox.js'));else root.BIOHunter.createThicketFoxAdapter=factory(root.BIOHunter.ThicketFox);})(typeof globalThis!=='undefined'?globalThis:this,function(A){
'use strict';return function createThicketFoxAdapter(options={}){if(typeof options.onDamage!=='function')throw new TypeError('Supply onDamage(event)');const boss=A.create({...options,hooks:{...options.hooks,resolveMovement:options.hooks?.resolveMovement??options.resolveMovement}});function forward(es){for(const e of es)if(e.type==='hit')options.onDamage(e);else options.onBossEvent?.(e);return es;}return {boss,update:(dt,player,world,manual=false)=>forward(boss.update(dt,{player,world,manual})),takeHit:h=>boss.takeHit(h),getHurtboxes:()=>boss.getHurtboxes(),getHitboxes:()=>boss.getHitboxes(),getTelegraphs:()=>boss.getTelegraphs(),snapshot:()=>boss.snapshot(),setEnvironment:w=>boss.setEnvironment(w),resume:()=>boss.resume(),cancelMove(reason){boss.cancelMove(reason);return forward(boss.update(0));},dispose(){boss.cancelMove('sceneExit');return forward(boss.update(0));}};};
});
