(function(){
const module=undefined;
// mirewhisker_geometry.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).MirewhiskerGeometry=factory();
})(globalThis,function(){
  'use strict';
  const EPS=1e-7,TAU=Math.PI*2,finite=Number.isFinite;
  const point=(x,y)=>({x,y}),clamp=(n,a,z)=>Math.max(a,Math.min(n,z));
  const distance=(a,z)=>Math.hypot(z.x-a.x,z.y-a.y),direction=(a,z)=>Math.atan2(z.y-a.y,z.x-a.x);
  const offset=(p,a,r)=>point(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);
  const boundsDefault={cx:480,cy:312,r:312};
  function segmentDistance(p,a,z) {
    const dx=z.x-a.x,dy=z.y-a.y;
    const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return distance(p,point(a.x+dx*t,a.y+dy*t));
  }
  function contains(shape,p,pad=p.r||0) {
    if(shape.safe)return false;
    pad+=shape.edgePadding||0;
    if(shape.holes?.some(h=>distance(h,p)+pad<=h.r+EPS))return false;
    const d=distance(shape,p);
    if(shape.type==='capsule')return segmentDistance(p,shape,point(shape.x2,shape.y2))<=shape.r+pad;
    if(shape.type==='circle')return d<=shape.r+pad;
    if(shape.type==='ring')return d<=shape.r+pad&&d+pad>(shape.innerR??shape.inner??0)+EPS;
    if(shape.type!=='sector'||d>shape.r+pad)return false;
    const delta=direction(shape,p)-shape.angle;
    return d<=pad||Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=shape.arc/2+Math.asin(clamp(pad/d,0,1));
  }
  function safeContains(shape,p){return !!shape.safe&&distance(shape,p)+(p.r||0)<=shape.r+EPS;}
  function fitPoint(p,r,rocks=[],bounds=boundsDefault) {
    const center=point(bounds.cx,bounds.cy),limit=Math.max(1,bounds.r-r);
    let result=point(p.x,p.y);
    for(let i=0;i<12;i++){
      for(const rock of rocks){
        const gap=distance(result,rock),stop=rock.r+r+.2;
        if(gap<stop)result=offset(rock,gap<EPS?direction(rock,center)+.19:direction(rock,result),stop);
      }
      if(distance(result,center)>limit)result=offset(center,direction(center,result),limit);
    }
    return result;
  }
  // Visibility graph around inflated obstacles, shared by walking and test fixtures.
  function pathTo(from,to,r,rocks,bounds) {
    const center=point(bounds.cx,bounds.cy);
    const valid=p=>distance(p,center)<=bounds.r-r+.01&&rocks.every(o=>distance(o,p)>o.r+r);
    const clear=(a,z)=>rocks.every(o=>segmentDistance(o,a,z)>o.r+r);
    if(!valid(from)||!valid(to))return null;
    if(clear(from,to))return {points:[from,to],length:distance(from,to)};
    const nodes=[from,to], costs=[0], prev=[], visited=new Set();
    for(const o of rocks)for(let i=0;i<16;i++){
      const p=offset(o,i*TAU/16,(o.r+r+1)/Math.cos(Math.PI/16));
      if(valid(p))nodes.push(p);
    }
    while(costs.length<nodes.length)costs.push(Infinity);
    while(visited.size<nodes.length){
      let a=-1;
      for(let i=0;i<nodes.length;i++)if(!visited.has(i)&&(a<0||costs[i]<costs[a]))a=i;
      if(a<=-1||!finite(costs[a])||a===1)break;
      visited.add(a);
      for(let z=1;z<nodes.length;z++)if(!visited.has(z)&&clear(nodes[a],nodes[z])){
        const cost=costs[a]+distance(nodes[a],nodes[z]);
        if(cost<costs[z]){costs[z]=cost;prev[z]=a;}
      }
    }
    if(!finite(costs[1]))return null;
    const points=[];
    for(let i=1;i!==undefined;i=prev[i])points.unshift(nodes[i]);
    return {points,length:costs[1]};
  }

  return {point,clamp,distance,direction,offset,contains,safeContains,fitPoint,pathTo,segmentDistance};
});
;
// mirewhisker_motion.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).MirewhiskerMotion=factory();
})(globalThis,function(){
  'use strict';
  const points={head:[[0,-70,24]],barbels:[[-58,-45,13],[58,-45,13],[-46,-17,13],[46,-17,13]],
    dorsal:[[0,10,21]],tail:[[0,75,24]],body:[[0,-24,29]],mouth:[[0,-97,0]]};
  const attach=b=>{b.motion={x:b.x,y:b.y,swim:0,pace:0,lean:0,bloat:0,sink:0};};
  function step(b,dt){
    const o=b.motion,delta=Math.hypot(b.x-o.x,b.y-o.y),ease=Math.min(1,dt*10);
    o.x=b.x;o.y=b.y;o.swim=(o.swim+delta*.105+dt*2.2)%(Math.PI*2);
    o.pace+=(Math.min(1,delta/(dt*120))-o.pace)*ease;
    o.lean+=((b.state==='fallen'?1:0)-o.lean)*ease;
    o.bloat+=((b.state==='windup'&&['plagueTide','bloatBurst'].includes(b.move)?1:0)-o.bloat)*ease;
    o.sink+=((b.submerged?1:0)-o.sink)*ease;
  }
  function pose(b){
    const k=b.config.scale,m=b.motion,angle=b.angle+Math.PI/2+m.lean*(b.splitSide==='water'?.72:-.46);
    return {x:b.x,y:b.y,angle,c:Math.cos(angle),s:Math.sin(angle),
      sx:k*(1+m.bloat*.22-m.lean*.31-m.sink*.13),sy:k*(1-m.lean*.09-m.sink*.09),
      swim:m.swim,flex:3+m.pace*9+m.sink*4};
  }
  const bend=(o,y)=>Math.sin(o.swim-y*.026)*Math.pow(Math.max(0,(y+31)/132),1.4)*o.flex;
  function transform(o,x,y){
    const u=(x+bend(o,y))*o.sx,v=y*o.sy;
    return {x:o.x+u*o.c-v*o.s,y:o.y+u*o.s+v*o.c};
  }
  function part(b,id){
    const o=pose(b);
    return (points[id]||points.body).map(([x,y,r])=>({...transform(o,x,y),r:r*b.config.scale}));
  }
  return {attach,step,pose,bend,part};
});
;
// mirewhisker.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./mirewhisker_geometry.js'),require('./mirewhisker_motion.js'));
  else (root.BIOHunter??={}).Mirewhisker=factory(root.BIOHunter.MirewhiskerGeometry,root.BIOHunter.MirewhiskerMotion);
})(globalThis,function(G,Motion){
  'use strict';
  const VERSION='1.2.0',STEP=1/120,EPS=1e-7,TAU=Math.PI*2,WATER='water',DISEASE='disease';
  const {clamp,point,distance,direction,offset,fitPoint,pathTo,segmentDistance,contains,safeContains}=G;
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),finite=Number.isFinite;
  const copy=value=>JSON.parse(JSON.stringify(value));
  const pos=p=>point(p.x,p.y),mix=(a,z,u)=>point(a.x+(z.x-a.x)*u,a.y+(z.y-a.y)*u);
  const circle=(p,r)=>({type:'circle',...pos(p),r});
  const sector=(p,a,span,r)=>({...circle(p,r),type:'sector',angle:a,arc:span*Math.PI/180});
  const capsule=(a,z,r)=>({type:'capsule',...pos(a),x2:z.x,y2:z.y,r});
  const ring=(p,innerR,r)=>({...circle(p,r),type:'ring',innerR,inner:innerR});
  const turn=(a,z)=>Math.atan2(Math.sin(z-a),Math.cos(z-a));
  const skill=(th,element,phase,tele,active,recovery,damage,range,extra={})=>
    Object.freeze({th,element,phase,tele,active,recovery,damage,range,...extra});
  const MOVES=Object.freeze({
    gulpBite:skill('งับกลืน',WATER,1,.75,.20,.90,28,143,{parryable:true}),
    barbelLash:skill('ฟาดหนวด',DISEASE,1,.70,.20,.80,20,132),
    tailSweep:skill('ฟาดหาง',WATER,1,.80,.45,.90,24,145),
    bankRush:skill('ไถลตัดน้ำ',WATER,1,.85,.45,1.25,26,225,{solo:true,cooldown:6.4}),
    mudDive:skill('มุดโคลน',WATER,1,.70,1.40,.80,26,300,{solo:true,cooldown:9.5}),
    sporeSpray:skill('พ่นสปอร์',DISEASE,1,.90,.30,1,18,226),
    whirlpool:skill('น้ำวน',WATER,2,1,2,1.20,6,225,{solo:true,cooldown:11}),
    bloatBurst:skill('ตัวพองระเบิด',DISEASE,2,1.10,.30,1.30,30,122),
    sporeChain:skill('ฟองสปอร์ลามแอ่ง',DISEASE,2,.90,.90,1.20,16,325,{solo:true,cooldown:10.5}),
    mireSurge:skill('คลื่นโคลน',WATER,3,1.10,.50,1.30,22,290),
    deepRot:skill('เน่าลึก',DISEASE,3,2.40,.60,1.60,32,400,{mixed:true,solo:true,cooldown:32}),
    plagueTide:skill('กระแสระบาด',WATER,1,1.50,.30,1.20,24,330,{mixed:true,solo:true,cooldown:24})
  });
  const PARTS=Object.freeze({
    barbels:{th:'หนวดถุงสปอร์',element:DISEASE,hp:900},dorsal:{th:'ครีบหลัง',element:WATER,hp:800},
    tail:{th:'หาง',element:WATER,hp:700},head:{th:'หัว',element:DISEASE,hp:null},body:{th:'ลำตัว',element:WATER,hp:null}
  });
  const TUNING=Object.freeze({phase2:.66,phase3:.33,balanceDivisor:.00032,decay:3,advantage:1.5,
    fuseAt:60,fuseBonus:15,fuseStagger:1,splitFall:3,barbelWeak:6,diseaseLock:8,
    tiltPoolsAt:50,waterPoolInterval:2,diseasePoolInterval:1.5,poolRadius:53,rotTick:5,
    poolSlow:.75,mistLife:4,mistRadius:120,whirlpoolForce:50,rushReach:228,rushWidth:26,rushPush:54,
    sporeGap:.40,sporeCap:28,retreatThreshold:65,cutoffLead:.38,cutoffSpeed:1.14,evadeCounterWindow:.85,
    comboLength:[2,3,3],comboGap:[.45,.38,.30],comboRest:[.90,.70,.50]});
  const ARENA=Object.freeze({id:'arena_hd_mirewhisker',th:'หนองรากจม',region:'marsh',
    bounds:Object.freeze({cx:480,cy:312,r:312})});
  const DIAGONALS=[[-115,-90],[115,-90],[-115,90],[115,90]],DEEP_DIVE_AT=.45;
  const comboMoves=Object.keys(MOVES).filter(id=>!MOVES[id].solo);

  function create(options={}){
    const config={hp:4000,scale:1,intensity:1,pressureAI:true,huntAI:true,evadeAI:true,deathReason:'retreat',...options.config};
    config.hp=finite(config.hp)&&config.hp>0?config.hp:4000;
    config.scale=finite(config.scale)?clamp(config.scale,.55,1.65):1;
    config.intensity=finite(config.intensity)?clamp(config.intensity,0,4):1;
    const k=config.scale,bodyR=40*k,hooks=options.hooks||{};
    const bounds={...ARENA.bounds,...options.bounds};
    for(const key of Object.keys(ARENA.bounds))if(!finite(bounds[key]))bounds[key]=ARENA.bounds[key];
    bounds.r=Math.max(120,bounds.r);
    const center=point(bounds.cx,bounds.cy);
    let world=options.world||{},player=null,threats=[],seed=(options.seed??7212)>>>0||1;
    const rocks=()=>[...(world.rocks||[]),...(world.obstacles||[])].filter(o=>valid(o)&&finite(o.r)&&o.r>0&&o.solid!==false);
    const start=fitPoint(point(finite(options.x)?options.x:bounds.cx,finite(options.y)?options.y:bounds.cy),bodyR,rocks(),bounds);
    const b={id:options.id||'mirewhisker',kind:'mirewhisker',arenaId:ARENA.id,elements:[WATER,DISEASE],element:WATER,config,bounds,
      ...start,r:bodyR,angle:finite(options.angle)?options.angle:-Math.PI/2,hp:config.hp,maxHp:config.hp,time:0,tick:0,
      phase:1,state:'approach',elapsed:0,move:null,dead:false,suspended:false,submerged:false,splitSide:null,
      balance:finite(config.initialBalance)?clamp(config.initialBalance,-99.99,99.99):0,
      parts:Object.fromEntries(Object.entries(PARTS).map(([id,p])=>[id,p.hp]))};
    Motion.attach(b);
    const pools=DIAGONALS.map(([x,y],i)=>({
      ...circle({x:center.x+x*bounds.r/312,y:center.y+y*bounds.r/312},Math.min(TUNING.poolRadius*k,bounds.r*.23)),
      id:b.id+':pool:'+(i+1),objectId:b.id+':pool:'+(i+1),kind:'pool',state:'clean'
    }));
    const hitIds=new Set(),threatIds=new Set(),parries=new Map(),cooldowns={};
    let events=[],boxes=[],carry=0,eventSerial=0,castSerial=0,attackSerial=0,comboSerial=0,cloudSerial=0;
    let plan=null,combo=null,mist=null,evade=null,counter=null,route=null,routeAt=0,behavior='idle',nextAt=.52,lastMove=null;
    let fallenUntil=0,weakUntil=0,lockUntil=0,firstBreak=false,nextEvade=0;
    let lastBalance=0,poolTilt=0,poolShiftAt=0,nextPoolHit=-Infinity,nextMistHit=-Infinity;
    const alive=()=>player&&player.alive!==false;
    const emit=(type,data={})=>events.push({time:b.time,bossId:b.id,eventId:b.id+':event:'+(++eventSerial),...pos(b),...copy(data),type});
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/4294967296;
    }
    function remember(set,id,max=1024){
      set.add(id);if(set.size>max)set.delete(set.values().next().value);
    }
    function mode(value,goal){
      if(behavior===value)return;
      behavior=value;emit('behavior',{behavior:value,goal:goal?pos(goal):null});
    }
    function balance(value,reason,force=false){
      b.balance=clamp(value,-100,100);
      if(force||Math.abs(b.balance-lastBalance)>=5-EPS||b.balance===0&&lastBalance!==0){
        lastBalance=b.balance;emit('balance',{value:b.balance,reason});
      }
    }
    function setPool(h,state,reason){
      if(h.state===state)return false;
      h.state=state;emit('poolChange',{objectId:h.objectId,state,reason,x:h.x,y:h.y,r:h.r});
      const pulse=plan?.spores?.find(o=>o.pool===h);
      if(state==='clean'&&pulse&&!pulse.started&&!pulse.cancelled){
        pulse.cancelled=true;
        emit('sporeExtinguished',{move:plan.id,castId:plan.castId,objectId:h.objectId,strike:pulse.strike,
          reason,x:h.x,y:h.y,r:h.r});
      }
      return true;
    }
    const sortedPools=(p)=>pools.slice().sort((a,z)=>distance(a,p)-distance(z,p));
    function clearMist(reason){
      if(mist){emit('hazardFade',{id:mist.id,reason});mist=null;}
    }
    function submerge(q,extra={}){
      if(b.submerged)return;
      b.submerged=true;
      emit('submerge',{move:q.id,castId:q.castId,...extra});
    }
    function emerge(q,reason='complete'){
      if(!b.submerged)return;
      b.submerged=false;
      if(q)emit('emerge',{move:q.id,castId:q.castId,reason});
    }
    function abort(reason){
      if(plan?.id==='plagueTide'&&!plan.fuseHandled){
        emit('fuseBroken',{castId:plan.castId,reason,bonusApplied:false,delta:0,value:b.balance});
      }
      if(plan)emit('moveCancel',{move:plan.id,castId:plan.castId,reason});
      if(combo)emit('comboEnd',{id:combo.id,reason});
      if(evade)emit('evade',{stage:'cancel',reason,threatId:evade.threatId});
      emerge(plan,reason);
      plan=null;combo=null;evade=null;counter=null;route=null;b.move=null;boxes=[];
    }
    function die(){
      if(b.dead)return;
      b.dead=true;abort('death');clearMist('death');parries.clear();
      b.state='calm';b.elapsed=0;
      emit('death',{reason:config.deathReason==='final'?'final':'retreat'});
    }
    function phaseCheck(){
      const f=b.hp/b.maxHp,phase=f<=TUNING.phase3?3:f<=TUNING.phase2?2:1;
      if(phase<=b.phase)return;
      const from=b.phase;b.phase=phase;
      if(phase===3)cooldowns.deepRot=Math.max(cooldowns.deepRot??0,b.time+3.5);
      emit('phase',{from,to:phase,phase,hp:b.hp});
    }
    function split(){
      const side=b.balance<0?WATER:DISEASE;
      abort('elementSplit');clearMist('elementSplit');parries.clear();
      b.splitSide=side;fallenUntil=b.time+TUNING.splitFall;b.state='fallen';b.elapsed=0;
      if(side===WATER){
        weakUntil=b.time+TUNING.barbelWeak;
        for(const h of pools)setPool(h,'clean','waterSplit');
      }else{
        lockUntil=b.time+TUNING.diseaseLock;
        const id=b.id+':mist:'+(++cloudSerial);
        mist={...circle(b,TUNING.mistRadius*k),id,kind:'rotMist',element:DISEASE,spawn:b.time,life:TUNING.mistLife};
        nextMistHit=b.time;emit('hazardSpawn',{...mist,shapeType:'circle'});
      }
      mode('fallen');
      emit('elementSplit',{side,duration:TUNING.splitFall,barbelWeakDuration:side===WATER?TUNING.barbelWeak:0,
        diseaseLockDuration:side===DISEASE?TUNING.diseaseLock:0});
      balance(0,'split',true);
    }
    function breakFuse(reason){
      if(plan?.id!=='plagueTide'||b.state!=='windup'||plan.fuseHandled)return false;
      const q=plan,delta=q.fuseSign*TUNING.fuseBonus;
      q.fuseHandled=true;balance(b.balance+delta,'fuseBroken',true);
      emit('fuseBroken',{castId:q.castId,reason,bonusApplied:true,delta,value:b.balance});
      if(Math.abs(b.balance)>=100-EPS)split();
      else{
        abort('fuseBroken');b.state='stagger';b.elapsed=0;
        nextAt=b.time+TUNING.fuseStagger;mode('stagger');
      }
      return true;
    }
    function scorch(h){
      if(h.element!=='fire'||!finite(h.damage)||h.damage<=0)return false;
      const target=pools.find(o=>o.objectId===h.objectId);
      return !!target&&setPool(target,'clean','fire');
    }
    function takeHit(h={}){
      if(b.dead||b.suspended||typeof h.id!=='string'||!h.id||hitIds.has(h.id)||!finite(h.damage)||h.damage<0)return false;
      if(h.objectId){
        if(!scorch(h))return false;
        remember(hitIds,h.id);return true;
      }
      if(b.submerged)return false;
      if(h.kind==='parry'){
        if(plan?.id!=='plagueTide'||b.state!=='windup'||h.castId&&h.castId!==plan.castId||
          !valid(h.source)||distance(h.source,b)>130)return false;
        remember(hitIds,h.id);return breakFuse('parry');
      }
      if(h.damage<=0)return false;
      remember(hitIds,h.id);
      if(evade)evade.wasHit=true;
      const part=Object.hasOwn(PARTS,h.part)?h.part:'body',element=PARTS[part].element;
      const multiplier=(firstBreak?1.15:1)*(part==='barbels'&&b.time<weakUntil?1.30:1);
      const damage=Math.min(b.hp,h.damage*multiplier);
      b.hp-=damage;
      let broken=false;
      if(b.parts[part]>0){
        b.parts[part]=Math.max(0,b.parts[part]-h.damage);
        if(!b.parts[part]){
          firstBreak=true;broken=true;emit('partBreak',{part,element,name:PARTS[part].th});
        }
      }
      emit('damageTaken',{id:h.id,part,element,damage,multiplier,elementAdvantage:h.elementAdvantage===true});
      if(b.hp<=0){die();return true;}
      phaseCheck();
      if(b.state==='fallen')return true;
      const delta=h.damage/(b.maxHp*TUNING.balanceDivisor)*(h.elementAdvantage===true?TUNING.advantage:1);
      balance(b.balance+(element===WATER?delta:-delta),'confirmedHit');
      if(Math.abs(b.balance)>=100-EPS)split();
      else if(h.kind==='heavy'||h.damage>=b.maxHp*.015||h.stagger>=35||broken)breakFuse(h.kind==='heavy'?'heavy':'stagger');
      return true;
    }

    function clearLine(a,z,r,physical=rocks()){
      return distance(z,center)<=bounds.r-r+.01&&physical.every(o=>segmentDistance(o,a,z)>=o.r+r-EPS);
    }
    function limit(a,z,r){
      const physical=rocks();
      if(clearLine(a,z,r,physical))return z;
      let low=0,high=1;
      for(let i=0;i<16;i++){
        const t=(low+high)/2;
        if(clearLine(a,mix(a,z,t),r,physical))low=t;else high=t;
      }
      return mix(a,z,low);
    }
    function moveTo(target,speed){
      const from=pos(b),gap=distance(from,target);
      if(gap<.001)return false;
      const z=gap>speed*STEP?offset(from,direction(from,target),speed*STEP):target;
      const clipped=limit(from,z,b.r);
      const p=hooks.resolveMovement?.({from,to:{...clipped},radius:b.r});
      const result=valid(p)&&distance(from,p)<=distance(from,clipped)+.01&&clearLine(from,p,b.r)?p:clipped;
      b.x=result.x;b.y=result.y;
      return !!result.hit||distance(result,z)>.3;
    }
    function follow(path,fraction){
      let left=path.length*clamp(fraction,0,1),goal=path.points.at(-1);
      for(let i=1;i<path.points.length;i++){
        const a=path.points[i-1],z=path.points[i],d=distance(a,z);
        if(left<=d&&d>EPS){goal=mix(a,z,left/d);break;}
        left-=d;
      }
      if(distance(b,goal)>.01){
        b.angle+=clamp(turn(b.angle,direction(b,goal)),-13*STEP,13*STEP);
        return moveTo(goal,distance(b,goal)/STEP);
      }
      return false;
    }
    const routeTo=(a,z,r=b.r)=>pathTo(pos(a),pos(z),r,rocks(),bounds);
    function fitPoolForBoss(h){
      const q=fitPoint(h,b.r,rocks(),bounds);
      return distance(h,q)<=h.r*.62?q:null;
    }
    function diveSetup(p){
      const options=sortedPools(b).map(h=>({h,spot:fitPoolForBoss(h)})).filter(o=>o.spot);
      for(const entry of options){
        const approach=routeTo(b,entry.spot);
        if(!approach||approach.length>210*k)continue;
        const exits=options.filter(o=>o!==entry)
          .map(o=>({...o,path:routeTo(entry.spot,o.spot)}))
          .filter(o=>o.path&&o.path.length<=(b.parts.dorsal===0?245:425)*k)
          .sort((a,z)=>b.parts.dorsal===0?a.path.length-z.path.length:distance(a.spot,p)-distance(z.spot,p));
        if(exits.length)return {entry,exit:exits[0],approach};
      }
      return null;
    }
    function safePoolRoute(p,h){
      const r=finite(p.r)&&p.r>0?p.r:14,allow=h.r-r-2;
      if(allow<=0)return null;
      const goals=[pos(h),...Array.from({length:8},(_,i)=>offset(h,i*TAU/8,allow*.80))];
      return goals.map(g=>({goal:g,path:routeTo(p,g,r)})).filter(o=>o.path).sort((a,z)=>a.path.length-z.path.length)[0]??null;
    }
    function deepSetup(p){
      const candidates=pools.filter(h=>h.state==='clean'),choices=candidates.length?candidates:pools;
      const reachable=choices.map(h=>({h,way:safePoolRoute(p,h)}))
        .filter(o=>o.way&&o.way.path.length<=305)
        .sort((a,z)=>a.way.path.length-z.way.path.length);
      const safe=reachable[0];
      if(!safe)return null;
      const staging=fitPoint(center,b.r,rocks(),bounds),approach=routeTo(b,staging);
      if(!approach)return null;
      const zones=candidates.length?candidates:[safe.h];
      const tele=Math.max(MOVES.deepRot.tele,Math.ceil((safe.way.path.length/(180*TUNING.poolSlow)+.30)/STEP)*STEP);
      return {safe,zones,tele,approach,staging,purify:!candidates.length};
    }
    function rayEnd(origin,angle){
      const dx=Math.cos(angle),dy=Math.sin(angle),x=origin.x-center.x,y=origin.y-center.y;
      const dot=dx*x+dy*y,exit=-dot+Math.sqrt(Math.max(0,dot*dot+bounds.r*bounds.r-x*x-y*y));
      return offset(origin,angle,exit);
    }
    function velocityOf(p){
      return finite(p.vx)&&finite(p.vy)?point(p.vx,p.vy):point(0,0);
    }
    function leadTarget(p,time){
      const v=velocityOf(p),factor=time*Math.min(1,180/(Math.hypot(v.x,v.y)||1));
      return fitPoint(point(p.x+v.x*factor,p.y+v.y*factor),finite(p.r)&&p.r>0?p.r:14,rocks(),bounds);
    }
    function isRetreating(p){
      const gap=distance(b,p);
      if(gap<90*k)return false;
      const v=velocityOf(p);
      return ((p.x-b.x)*v.x+(p.y-b.y)*v.y)/gap>=TUNING.retreatThreshold;
    }
    function allowed(id,force=false){
      const m=MOVES[id];
      return !!m&&(force||b.phase>=m.phase&&b.time>=(cooldowns[id]??0)-EPS)&&
        !(b.time<lockUntil-EPS&&(m.element===DISEASE||m.mixed))&&
        (force||id!=='plagueTide'||Math.abs(b.balance)>=TUNING.fuseAt);
    }
    function startMove(id,p=player,force=false){
      if(!valid(p)||b.dead||b.suspended||b.state!=='approach'||!allowed(id,force))return false;
      const m=MOVES[id],start=pos(b),aim=direction(b,id==='bankRush'&&!force?leadTarget(p,TUNING.cutoffLead):p);
      const q={id,m,castId:b.id+':cast:'+(++castSerial),origin:start,aim,age:0,tele:m.tele,fired:new Set(),
        hitLedger:new Map(),fuseSign:Math.sign(b.balance)||1};
      if(id==='mudDive'){
        q.dive=diveSetup(force?p:leadTarget(p,.50));
        if(!q.dive)return false;
      }
      if(id==='bankRush'){
        const intended=offset(start,aim,TUNING.rushReach*k),end=limit(start,intended,b.r);
        if(distance(start,end)<36*k)return false;
        q.rush={end,clipped:distance(end,intended)>.3,done:false};
      }
      if(id==='sporeChain'){
        q.spores=sortedPools(force?p:leadTarget(p,.40)).filter(h=>h.state==='rot').slice(0,b.phase===3?3:2)
          .map((pool,i)=>({pool,strike:i+1,delay:i*TUNING.sporeGap,started:false,cancelled:false}));
        if(!q.spores.length)return false;
      }
      if(id==='deepRot'){
        q.deep=deepSetup(p);
        if(!q.deep){emit('moveDeferred',{move:id,reason:'noSafeRoute'});return false;}
        q.tele=q.deep.tele;
        if(q.deep.purify)setPool(q.deep.safe.h,'clean','deepRotRefuge');
      }
      if(id==='whirlpool')q.focus=fitPoint(offset(b,aim,clamp(distance(b,p)-14*k,0,155*k)),0,rocks(),bounds);
      if(id==='mireSurge')q.lanes=[-.51,0,.51].map(delta=>capsule(start,rayEnd(start,aim+delta),30*k));
      plan=q;player=p;counter=null;route=null;b.state='windup';b.move=id;b.elapsed=0;b.angle=aim+(id==='tailSweep'?Math.PI:0);
      if(m.cooldown)cooldowns[id]=b.time+m.cooldown;
      mode('attack');emit('move',{move:id,stage:'windup',castId:q.castId,duration:q.tele});
      if(id==='plagueTide')emit('fuseStart',{castId:q.castId,side:q.fuseSign<0?WATER:DISEASE,value:b.balance,duration:q.tele});
      return true;
    }

    function tideShape(q,age){
      const radius=k*(80+180*clamp(age/(q.m.active-STEP),0,1));
      return ring(q.origin,Math.max(80*k,radius-24*k),radius);
    }
    function tiles(q){
      const {id,origin,aim}=q;
      switch(id){
        case 'gulpBite':return [sector(origin,aim,70,130*k)];
        case 'barbelLash':return [sector(origin,aim,160,120*k)];
        case 'tailSweep':return [
          {...sector(origin,aim-.15,180,134*k),strike:1},
          ...(b.parts.tail>0?[{...sector(origin,aim+.15,180,134*k),delay:.40,strike:2}]:[])
        ];
        case 'bankRush':return q.rush.done?[]:[capsule(b.state==='active'?b:origin,q.rush.end,TUNING.rushWidth*k)];
        case 'sporeSpray':return [sector(origin,aim,50,220*k)];
        case 'mudDive':return [{...circle(q.dive.exit.spot,90*k),delay:1.20}];
        case 'whirlpool':return [circle(q.focus,140*k)];
        case 'bloatBurst':return [circle(origin,110*k)];
        case 'sporeChain':return q.spores.filter(p=>!p.cancelled).map(({pool,strike,delay})=>({
          ...circle(pool,pool.r+25*k),objectId:pool.objectId,strike,delay
        }));
        case 'mireSurge':return q.lanes;
        case 'deepRot':{
          const holes=q.deep.zones.map(h=>circle(h,h.r));
          return [{...circle(center,bounds.r),holes},...holes.map(h=>({...h,safe:true,goal:q.deep.safe.way.goal}))];
        }
        case 'plagueTide':return [b.state==='active'?tideShape(q,b.elapsed):ring(origin,80*k,260*k)];
        default:return [];
      }
    }
    function getTelegraphs(){
      if(!plan||!['windup','active'].includes(b.state))return [];
      const active=b.state==='active',q=plan;
      return tiles(q).flatMap(({delay=0,strike,...s})=>{
        if((q.id==='tailSweep'||q.id==='sporeChain')&&active&&b.elapsed>delay+.09)return [];
        const remaining=q.tele+delay-q.age;
        return [{...s,move:q.id,castId:q.castId,element:q.m.element,mixed:!!q.m.mixed,locked:true,
          strike:strike??1,parryable:!!q.m.parryable,safe:!!s.safe,active:active&&remaining<=EPS,
          progress:clamp(1-remaining/(q.tele+delay),0,1),timeToImpact:Math.max(0,remaining)}];
      });
    }
    function hit(shape,q,step,raw,options={}){
      const {interval=.35,cap=raw,element=q.m.element,...extra}=options;
      const damage=raw*config.intensity;
      boxes.push({...shape,move:q.id,castId:q.castId,damage,element,parryable:!!extra.parryable});
      if(!alive()||player.invulnerable||!contains(shape,player))return false;
      const key=player.id||'player',ledger=q.hitLedger.get(key)??{steps:new Set(),time:-Infinity,total:0};
      if(ledger.steps.has(step)||b.time-ledger.time<interval-EPS||ledger.total>=cap-EPS)return false;
      const amount=Math.min(raw,cap-ledger.total);
      ledger.time=b.time;ledger.steps.add(step);ledger.total+=amount;q.hitLedger.set(key,ledger);
      return hitEvent(shape,q.id,q.castId,element,amount,extra);
    }
    function hitEvent(shape,move,castId,element,raw,extra={}){
      const attackId=b.id+':attack:'+(++attackSerial),targetId=player.id||'player';
      if(extra.parryable)parries.set(attackId,{targetId,move,time:b.time,castId});
      emit('hit',{targetId,attackId,move,castId,element,damage:raw*config.intensity,parryable:false,
        unblockable:false,shape,x:player.x,y:player.y,...extra});
      return true;
    }
    const infect=t=>({status:'infect',statusT:t});
    function once(q,key,fn){
      if(q.fired.has(key))return;
      q.fired.add(key);fn();
    }
    function impact(q,shape,strike=1){
      emit('impact',{move:q.id,castId:q.castId,shape,strike,x:shape.x,y:shape.y});
    }
    function inRefuge(p){
      return plan?.id==='deepRot'&&b.state!=='recovery'&&plan.deep.zones.some(h=>safeContains({...h,safe:true},p));
    }
    function terrain(){
      if(mist&&b.time>=mist.spawn+mist.life-EPS)clearMist('expired');
      if(plan?.id!=='deepRot'){
        const tilt=b.balance<-TUNING.tiltPoolsAt?-1:b.balance>TUNING.tiltPoolsAt?1:0;
        const interval=tilt<0?TUNING.waterPoolInterval:TUNING.diseasePoolInterval;
        if(tilt!==poolTilt){poolTilt=tilt;poolShiftAt=b.time+interval;}
        if(tilt&&b.time>=poolShiftAt-EPS){
          const h=sortedPools(b).find(o=>o.state===(tilt<0?'rot':'clean'));
          if(h)setPool(h,tilt<0?'clean':'rot',tilt<0?'waterBalance':'diseaseBalance');
          poolShiftAt=b.time+interval;
        }
      }
      if(!alive()||player.invulnerable||inRefuge(player))return;
      if(b.time>=nextPoolHit-EPS){
        const h=pools.find(o=>o.state==='rot'&&contains(o,player,0));
        if(h){
          nextPoolHit=b.time+1;hitEvent(circle(h,h.r),'rotPool',h.objectId,DISEASE,TUNING.rotTick,
            {...infect(1.25),objectId:h.objectId});
        }
      }
      if(mist&&b.time>=nextMistHit-EPS&&contains(mist,player)){
        nextMistHit=b.time+1;hitEvent(circle(mist,mist.r),'rotMist',mist.id,DISEASE,0,infect(1.2));
      }
    }
    function activate(q){
      if(q.id==='mudDive'){
        if(distance(b,q.dive.entry.spot)>.8){
          emit('moveBlocked',{move:q.id,castId:q.castId,reason:'entryBlocked'});return false;
        }
        setPool(q.dive.entry.h,'rot','dive');
        submerge(q,{objectId:q.dive.entry.h.objectId});
      }
      if(q.id==='deepRot'){
        if(distance(b,q.deep.staging)>.8){
          emit('moveBlocked',{move:q.id,castId:q.castId,reason:'centerBlocked'});return false;
        }
        submerge(q);
      }
      if(q.id==='plagueTide'){
        q.fuseHandled=true;balance(0,'fuseEnd',true);
        for(const h of pools)setPool(h,'rot','plagueTide');
        emit('fuseEnd',{castId:q.castId});
      }
      b.state='active';b.elapsed=0;
      emit('move',{move:q.id,stage:'active',castId:q.castId,duration:q.m.active,shapes:tiles(q)});
      return true;
    }
    function strike(q){
      const a=b.elapsed,m=q.m,ss=tiles(q),s=ss[0];
      switch(q.id){
        case 'gulpBite':hit(s,q,0,m.damage,{parryable:true});break;
        case 'barbelLash':
        case 'sporeSpray':{
          const base=q.id==='barbelLash'?1.6:2;
          hit(s,q,0,m.damage,infect(base*(b.parts.barbels===0?.5:1)));break;
        }
        case 'tailSweep':
          for(const tile of ss){
            const delay=tile.delay??0;
            if(a<delay-EPS||a>=delay+.085-EPS)continue;
            once(q,'sweep:'+tile.strike,()=>impact(q,tile,tile.strike));
            hit(tile,q,tile.strike,tile.strike===1?24:10,{cap:34});
          }
          break;
        case 'bankRush':{
          if(q.rush.done)break;
          const from=pos(b),blocked=moveTo(q.rush.end,TUNING.rushReach*k/(m.active-STEP));
          const collided=distance(from,b)>EPS&&hit(capsule(from,b,TUNING.rushWidth*k),q,0,m.damage,{knockback:{
            x:Math.cos(q.aim)*TUNING.rushPush*k,y:Math.sin(q.aim)*TUNING.rushPush*k,duration:.24
          }});
          if(collided){q.rush.done=true;impact(q,circle(player,48*k));break;}
          if(blocked||distance(b,q.rush.end)<.25){
            q.rush.done=true;
            if(blocked||q.rush.clipped)emit('rushBrake',{move:q.id,castId:q.castId,reason:blocked?'movementBlocked':'terrain'});
          }
          break;
        }
        case 'mudDive':
          if(a<1.20-EPS){follow(q.dive.exit.path,a/1.16);break;}
          if(distance(b,q.dive.exit.spot)<.8){
            emerge(q);
            once(q,'emerge',()=>impact(q,s));hit(s,q,0,m.damage);
          }else{
            emerge(q,'exitBlocked');
            once(q,'blocked',()=>emit('moveBlocked',{move:q.id,castId:q.castId,reason:'exitBlocked'}));
          }
          break;
        case 'whirlpool':{
          const step=Math.min(3,Math.floor((a+EPS)/.5));
          hit(s,q,step,m.damage,{interval:.50,cap:24});
          if(alive()&&!player.invulnerable&&contains(s,player,0)){
            const d=distance(player,s),speed=Math.min(TUNING.whirlpoolForce*k,d/STEP);
            const angle=direction(player,s);
            emit('playerForce',{targetId:player.id||'player',castId:q.castId,move:q.id,
              vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,duration:STEP});
          }
          break;
        }
        case 'bloatBurst':
          once(q,'burst',()=>{setPool(sortedPools(b)[0],'rot','bloatBurst');impact(q,s);});
          hit(s,q,0,m.damage);break;
        case 'sporeChain':
          for(const tile of ss){
            if(a<tile.delay-EPS||a>=tile.delay+.085-EPS)continue;
            const pulse=q.spores[tile.strike-1];
            if(!pulse.started){pulse.started=true;impact(q,tile,tile.strike);}
            hit(tile,q,tile.strike,m.damage,{cap:TUNING.sporeCap,objectId:tile.objectId,...infect(1.35)});
          }
          break;
        case 'mireSurge':
          for(const tile of ss)hit(tile,q,0,m.damage);
          break;
        case 'deepRot':
          once(q,'rot',()=>{
            for(const h of pools)impact(q,{...circle(h,h.r),safe:q.deep.zones.includes(h)});
          });
          hit(s,q,0,m.damage,infect(2.2));break;
        case 'plagueTide':hit(s,q,0,m.damage,infect(2));break;
      }
    }
    function endMove(q){
      emerge(q);
      plan=null;b.move=null;b.state='approach';b.elapsed=0;
      lastMove=q.id;emit('moveEnd',{move:q.id,castId:q.castId});
      if(combo&&++combo.index<combo.moves.length){
        nextAt=b.time+TUNING.comboGap[b.phase-1];return;
      }
      if(combo){emit('comboEnd',{id:combo.id,reason:'finished'});combo=null;}
      nextAt=b.time+TUNING.comboRest[b.phase-1];
    }
    function tickPlan(){
      const q=plan;
      q.age+=STEP;
      if(q.age<q.tele-EPS){
        b.elapsed=q.age;
        if(q.dive)follow(q.dive.approach,q.age/(q.tele*.94));
        if(q.deep&&q.age>=DEEP_DIVE_AT-EPS){
          submerge(q);
          follow(q.deep.approach,(q.age-DEEP_DIVE_AT)/(q.tele*.68-DEEP_DIVE_AT));
        }
        return;
      }
      const activeAge=q.age-q.tele;
      if(b.state==='windup'&&!activate(q)){
        abort('movementBlocked');b.state='approach';b.elapsed=0;nextAt=b.time+.80;return;
      }
      if(activeAge<q.m.active-EPS){b.elapsed=Math.max(0,activeAge);strike(q);return;}
      if(b.state==='active'){
        emerge(q);
        b.state='recovery';
        emit('move',{move:q.id,stage:'recover',castId:q.castId,duration:q.m.recovery});
      }
      b.elapsed=activeAge-q.m.active;
      if(b.elapsed>=q.m.recovery-EPS)endMove(q);
    }

    function walk(){
      const cutoff=isRetreating(player),pursuit=cutoff?'cutoff':'pursue';
      const lead=leadTarget(player,cutoff?TUNING.cutoffLead:.22);
      const gap=cutoff?70:[102,90,82][b.phase-1];
      const target=fitPoint(offset(lead,direction(lead,b),gap*k),b.r,rocks(),bounds);
      if(distance(target,b)<4*k){b.angle+=clamp(turn(b.angle,direction(b,player)),-7*STEP,7*STEP);mode('stalk');return;}
      if(!route||route.mode!==pursuit||b.time>=routeAt||distance(route.target,target)>28){
        const path=routeTo(b,target);route=path?{...path,target,mode:pursuit}:null;routeAt=b.time+.32;
      }
      if(!route){mode('blocked');return;}
      if(route.points.length>2&&distance(b,route.points[1])<4*k)route.points.splice(1,1);
      const goal=route.points[1];
      b.angle+=clamp(turn(b.angle,direction(b,goal)),-8*STEP,8*STEP);mode(pursuit,goal);
      if(moveTo(goal,[123,139,155][b.phase-1]*k*(cutoff?TUNING.cutoffSpeed:1)))route=null;
    }
    function tryEvade(){
      if(!config.evadeAI||combo||b.time<nextEvade-EPS)return false;
      for(const t of threats){
        const left=t.impactAt-b.time;
        if(threatIds.has(t.id)||left<.25||left>.75||!contains(t.shape,b,b.r))continue;
        remember(threatIds,t.id,256);
        if(random()>.68)continue;
        const origin=pos(b),away=direction(player,b),reach=82*k;
        const dest=[Math.PI/2,-Math.PI/2,.55,-.55,0].map(a=>offset(b,away+a,reach)).find(p=>
          clearLine(b,p,b.r)&&threats.every(h=>{
            if(h.impactAt<b.time)return true;
            const fraction=clamp((h.impactAt-b.time-.15)/.30,0,1);
            const at=mix(origin,p,fraction);
            if(contains(h.shape,at,b.r))return false;
            if(!Object.hasOwn(PARTS,h.part))return true;
            return Motion.part(b,h.part).every(o=>!contains(h.shape,
              {x:o.x+at.x-origin.x,y:o.y+at.y-origin.y},o.r+2*k));
          }));
        if(!dest)continue;
        evade={origin,dest,age:0,threatId:t.id};route=null;b.state='evadeWindup';b.elapsed=0;nextEvade=b.time+5;
        mode('evade',dest);emit('evade',{stage:'windup',threatId:t.id,to:dest,duration:.15});return true;
      }
      return false;
    }
    function tickEvade(){
      const e=evade;e.age+=STEP;
      if(e.age<.15-EPS){b.elapsed=e.age;return;}
      if(b.state==='evadeWindup'){
        b.state='evade';emit('evade',{stage:'active',threatId:e.threatId,duration:.30});
      }
      b.elapsed=e.age-.15;
      const blocked=moveTo(e.dest,distance(e.origin,e.dest)/.30);
      if(!blocked&&e.age<.45-EPS)return;
      evade=null;b.state='stagger';b.elapsed=0;nextAt=b.time+.45;mode('stagger');
      if(!blocked&&!e.wasHit)counter={threatId:e.threatId,expires:nextAt+TUNING.evadeCounterWindow};
      emit('evade',{stage:'end',threatId:e.threatId,blocked});
    }
    function startCombo(pattern,p=player,force=false){
      if(!Array.isArray(pattern)||!pattern.length||combo||b.state!=='approach')return false;
      const moves=pattern.filter(id=>comboMoves.includes(id)&&allowed(id,force)).slice(0,TUNING.comboLength[b.phase-1]);
      if(!moves.length||!startMove(moves[0],p,force))return false;
      combo={id:b.id+':combo:'+(++comboSerial),moves,index:0,force};
      emit('comboStart',{id:combo.id,moves});return true;
    }
    function decide(){
      if(b.time<nextAt-EPS)return;
      const gap=distance(b,player),inRange=id=>gap<=MOVES[id].range*k;
      if(combo){
        const next=combo.moves[combo.index];
        if((combo.force||inRange(next))&&startMove(next,player,combo.force))return;
        emit('comboEnd',{id:combo.id,reason:'rangeOrLock'});combo=null;
        nextAt=b.time+TUNING.comboRest[b.phase-1];return;
      }
      if(allowed('plagueTide')&&startMove('plagueTide'))return;
      if(allowed('deepRot')){
        if(startMove('deepRot'))return;
        cooldowns.deepRot=b.time+2;
      }
      if(counter){
        const {threatId,expires}=counter;counter=null;
        if(b.time<=expires){
          for(const id of ['tailSweep','bankRush','sporeSpray']){
            if(inRange(id)&&startMove(id)){
              emit('counterStrike',{move:id,castId:plan.castId,threatId});return;
            }
          }
        }
      }
      if(isRetreating(player)&&inRange('bankRush')&&startMove('bankRush'))return;
      if(allowed('sporeChain')&&inRange('sporeChain')){
        const lead=leadTarget(player,.40);
        if(pools.some(h=>h.state==='rot'&&distance(h,lead)<=h.r+29*k)&&startMove('sporeChain'))return;
      }
      const solo=['mudDive','whirlpool'].filter(id=>allowed(id)&&inRange(id));
      if(solo.length&&(gap>175*k||random()<.28)){
        const first=Math.floor(random()*solo.length);
        if(startMove(solo[first]))return;
      }
      const rear=Math.abs(turn(b.angle,direction(b,player)))>=Math.PI*.55;
      const choices=comboMoves.filter(id=>allowed(id)&&inRange(id)&&(id!=='tailSweep'||rear||gap<90*k));
      if(!choices.length)return;
      const openers=choices.filter(id=>id!==lastMove);
      const order=openers.length?openers:choices;
      const first=order[Math.floor(random()*order.length)];
      if(!config.pressureAI){startMove(first);return;}
      const pattern=[first],others=choices.filter(id=>id!==first);
      while(others.length&&pattern.length<TUNING.comboLength[b.phase-1]){
        pattern.push(others.splice(Math.floor(random()*others.length),1)[0]);
      }
      if(pattern.length>1)startCombo(pattern);else startMove(first);
    }
    function tick(manual){
      b.time=++b.tick*STEP;boxes=[];
      if(b.dead)return;
      for(const [id,e] of parries)if(b.time-e.time>2)parries.delete(id);
      if(b.balance!==0&&b.state!=='fallen'){
        balance(Math.sign(b.balance)*Math.max(0,Math.abs(b.balance)-TUNING.decay*STEP),'decay');
      }
      if(plan)tickPlan();
      else if(evade)tickEvade();
      else if(b.state==='fallen'){
        b.elapsed+=STEP;
        if(b.time>=fallenUntil-EPS){b.state='approach';b.elapsed=0;nextAt=b.time+.18;emit('splitEnd',{side:b.splitSide});}
      }else if(b.state==='stagger'){
        b.elapsed+=STEP;
        if(b.time>=nextAt-EPS){b.state='approach';b.elapsed=0;}
      }else if(!manual&&alive()&&!tryEvade()){
        if(config.huntAI)walk();
        decide();
      }
      terrain();Motion.step(b,STEP);
    }
    function cancelMove(reason='hostCancel'){
      if(b.dead)return false;
      const wasRecovering=b.state==='recovery'&&plan;
      const recovery=wasRecovering?Math.max(0,plan.m.recovery-b.elapsed):0;
      abort(reason);clearMist(reason);parries.clear();threats=[];
      b.suspended=['targetDefeated','sceneExit'].includes(reason);
      b.state=b.time<fallenUntil-EPS?'fallen':'stagger';b.elapsed=0;
      nextAt=b.time+Math.max(.80,recovery);
      if(b.suspended)for(const h of pools)setPool(h,'clean','sceneReset');
      emit('cancel',{reason,suspended:b.suspended});return true;
    }
    function update(dt,input={}){
      if(input.world)world=input.world;
      if(valid(input.player))player=input.player;
      threats=Array.isArray(input.threats)?input.threats.slice(0,16).filter(t=>t&&t.hostile!==false&&
        typeof t.id==='string'&&t.id&&finite(t.timeToImpact)&&t.timeToImpact>=0&&t.timeToImpact<=2&&
        valid(t.shape)&&finite(t.shape.r)&&t.shape.r>0).map(t=>({...t,impactAt:b.time+t.timeToImpact})):[];
      if(player?.alive===false&&!b.dead&&!b.suspended)cancelMove('targetDefeated');
      if(finite(dt)&&dt>0&&!b.suspended&&!b.dead){
        carry+=clamp(dt,.004,.25);
        while(carry>=STEP-EPS&&!b.suspended&&!b.dead){carry-=STEP;tick(!!input.manual);}
      }
      const out=events;events=[];return out;
    }
    function getHurtboxes(){
      if(b.dead||b.submerged)return [];
      return Object.entries(PARTS).flatMap(([part,spec])=>Motion.part(b,part).map((p,i)=>({
        ...p,type:'circle',part,element:spec.element,id:b.id+':part:'+part+':'+i,
        broken:b.parts[part]===0,weak:part==='barbels'&&b.time<weakUntil,submerged:false
      })));
    }
    function getHazards(){
      if(b.dead||b.suspended)return [];
      const list=pools.map(h=>({...h,element:h.state==='rot'?DISEASE:WATER,damage:0,
        slowMultiplier:h.state==='clean'?TUNING.poolSlow:1,reserved:plan?.deep?.zones.includes(h)??false}));
      if(mist)list.push({...mist,damage:0,remaining:Math.max(0,mist.spawn+mist.life-b.time),status:'infect'});
      return copy(list);
    }
    function snapshot(){
      return copy({version:VERSION,id:b.id,kind:b.kind,arenaId:b.arenaId,elements:b.elements,x:b.x,y:b.y,r:b.r,angle:b.angle,
        time:b.time,tick:b.tick,hp:b.hp,maxHp:b.maxHp,phase:b.phase,state:b.state,elapsed:b.elapsed,move:b.move,
        dead:b.dead,suspended:b.suspended,submerged:b.submerged,balance:b.balance,parts:b.parts,cooldowns,
        castId:plan?.castId??null,moveAge:plan?.age??0,combo,behavior:{mode:behavior,goal:route?.target??null,evade,counter},
        splitState:{side:b.splitSide,fallenRemaining:Math.max(0,fallenUntil-b.time),barbelWeakRemaining:Math.max(0,weakUntil-b.time),
          diseaseLockRemaining:Math.max(0,lockUntil-b.time)},safeGoal:plan?.deep?.safe.way.goal??null,
        safePath:plan?.deep?.safe.way.path??null,pools:getHazards().filter(h=>h.kind==='pool'),seed});
    }
    if(b.balance!==0)balance(b.balance,'initial',true);
    return Object.assign(b,{update,takeHit,getHurtboxes,getMouth:()=>Motion.part(b,'mouth')[0],
      getHitboxes:()=>copy(boxes),getTelegraphs:()=>copy(getTelegraphs()),getHazards,getObstacles:()=>copy(rocks()),
      snapshot,cancelMove,startMove,startCombo,
      resume(){
        if(b.dead)return false;
        b.suspended=false;emit('resume');return true;
      },
      setEnvironment(next){
        if(b.dead)return false;
        const held=b.suspended;cancelMove('environmentChange');b.suspended=held;world=next||{};
        Object.assign(b,fitPoint(b,b.r,rocks(),bounds));route=null;return true;
      },
      interact(h={}){
        if(h.action==='scorchPool')return takeHit(h);
        const e=parries.get(h.attackId);
        if(h.action!=='parry'||b.dead||b.suspended||!e||e.targetId!==h.playerId)return false;
        parries.delete(h.attackId);emit('parry',{attackId:h.attackId,...e});return true;
      }});
  }
  return {VERSION,STEP,MOVES,PARTS,TUNING,ARENA,create,geometry:G,contains,safeContains,fitPoint,pathTo};
});
;
// mirewhisker_vfx.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./mirewhisker_motion.js'));
  else (root.BIOHunter??={}).MirewhiskerVFX=factory(root.BIOHunter.MirewhiskerMotion);
})(globalThis,function(Motion){
  'use strict';
  const TAU=Math.PI*2,WATER='117,225,242',ROT='242,190,103',SAFE='161,250,178',WHITE='241,255,231';
  const rgba=(c,a)=>'rgba('+c+','+Math.max(0,Math.min(1,a))+')';
  const ready=im=>!!im&&(im.naturalWidth||im.width)>0&&im.complete!==false;
  function disc(c,x,y,r){
    c.moveTo(x+r,y);c.arc(x,y,Math.max(0,r),0,TAU);
  }
  function trace(c,s){
    c.beginPath();
    if(s.type==='capsule'){
      const angle=Math.atan2(s.y2-s.y,s.x2-s.x);
      c.arc(s.x,s.y,s.r,angle+Math.PI/2,angle+Math.PI*1.50);
      c.arc(s.x2,s.y2,s.r,angle-Math.PI/2,angle+Math.PI/2);
    }else if(s.type==='sector'){
      c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,s.angle-s.arc/2,s.angle+s.arc/2);
    }else{
      disc(c,s.x,s.y,s.r);
      if(s.type==='ring'&&s.innerR)disc(c,s.x,s.y,s.innerR);
      for(const h of s.holes||[])disc(c,h.x,h.y,h.r);
    }
    c.closePath();
  }
  function glow(c,p,r,color,strength){
    const grad=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    grad.addColorStop(0,rgba(color,strength));grad.addColorStop(.42,rgba(color,strength*.44));grad.addColorStop(1,rgba(color,0));
    c.beginPath();disc(c,p.x,p.y,r);c.fillStyle=grad;c.fill();
  }
  function strokeRing(c,p,r,color,a,width=1.7){
    c.beginPath();disc(c,p.x,p.y,r);c.strokeStyle=rgba(color,a);c.lineWidth=width;c.stroke();
  }
  function motes(c,p,r,time,color,intensity,count=18){
    for(let i=0;i<count;i++){
      const angle=i*2.39996+time*.38,d=r*(.2+(i*7%15)/19),size=1.15+(i%4)*.54;
      const x=p.x+Math.cos(angle)*d,y=p.y+Math.sin(angle)*d;
      c.beginPath();disc(c,x,y,size);c.fillStyle=rgba(color,intensity*(.33+.67*Math.sin(i*2.1+time)**2));c.fill();
    }
  }
  function atlas(c,im,row,p,size,progress,alpha){
    if(!ready(im))return;
    const x=(im.naturalWidth||im.width)/4,y=(im.naturalHeight||im.height)/4;
    const col=Math.min(3,Math.max(0,Math.floor(progress*4)));
    c.save();c.globalAlpha=alpha;c.drawImage(im,col*x,row*y,x,y,p.x-size/2,p.y-size/2,size,size);c.restore();
  }
  function colorOf(s){return s.safe?SAFE:s.element==='disease'||s.mixed?ROT:WATER;}

  function pools(c,b,image){
    c.save();
    for(const h of b.getHazards()){
      if(h.kind==='rotMist'){
        glow(c,h,h.r,ROT,.25);motes(c,h,h.r,b.time*5,ROT,.62,35);
        strokeRing(c,h,h.r,ROT,.42,1.5);continue;
      }
      const rot=h.state==='rot',color=rot?ROT:WATER;
      trace(c,h);c.fillStyle=rot?'#47401fc4':'#103c42ae';c.fill();
      if(ready(image)){
        const w=(image.naturalWidth||image.width)/2,height=image.naturalHeight||image.height;
        c.save();c.clip();
        c.drawImage(image,rot?w:0,0,w,height,h.x-h.r,h.y-h.r,h.r*2,h.r*2);c.restore();
      }
      strokeRing(c,h,h.r,'11,20,20',.82,3.2);
      strokeRing(c,h,h.r,color,rot?.70:.51,1.4);
      const ripple=(b.time*.41+(h.x+h.y)*.013)%1;
      if(rot)motes(c,h,h.r,b.time*2.2,ROT,.73,13);
      else strokeRing(c,h,h.r*(.36+.64*ripple),WATER,.38*(1-ripple),1.25);
    }
    c.restore();
  }
  function warnings(c,b){
    c.save();
    for(const s of b.getTelegraphs()){
      const tone=colorOf(s);
      trace(c,s);
      c.fillStyle=rgba(tone,s.safe?.07:s.active?.27:.10+.12*s.progress);
      c.fill('evenodd');
      c.strokeStyle='rgba(19,26,19,.92)';c.lineWidth=s.safe?5:4.3;c.stroke();
      c.setLineDash(s.active?[]:s.safe?[4,4]:s.parryable?[2,4]:[9,6]);c.lineDashOffset=-b.time*20;
      c.strokeStyle=rgba(tone,s.active?1:.91);c.lineWidth=s.safe?2.8:2.25;c.stroke();c.setLineDash([]);
      if(s.safe){
        c.textAlign='center';c.textBaseline='middle';c.font='600 15px system-ui';
        c.strokeStyle='#192b1d';c.lineWidth=4;c.strokeText('ปลอดภัย',s.x,s.y);
        c.fillStyle=rgba(SAFE,1);c.fillText('ปลอดภัย',s.x,s.y);
      }else if(s.type==='circle'&&!s.holes&&s.progress<1){
        strokeRing(c,s,s.r*(.31+.69*s.progress),tone,.53,1.35);
        if(s.move==='sporeChain'){
          c.textAlign='center';c.textBaseline='middle';c.font='600 19px system-ui';
          c.strokeStyle='#252717';c.lineWidth=4;c.strokeText(s.strike,s.x,s.y-18);
          c.fillStyle=rgba(ROT,1);c.fillText(s.strike,s.x,s.y-18);
        }
      }else if(s.move==='bankRush'&&!s.active){
        const a=Math.atan2(s.y2-s.y,s.x2-s.x);
        for(const f of [.28,.55,.82]){
          const x=s.x+(s.x2-s.x)*f,y=s.y+(s.y2-s.y)*f;
          c.beginPath();c.moveTo(x-Math.cos(a-.56)*14,y-Math.sin(a-.56)*14);
          c.lineTo(x,y);c.lineTo(x-Math.cos(a+.56)*14,y-Math.sin(a+.56)*14);
          c.strokeStyle=rgba(WATER,.84);c.lineWidth=2.4;c.stroke();
        }
      }
    }
    c.restore();
  }
  function dartFan(c,s,t,alpha){
    c.save();trace(c,s);c.clip();
    const rot=s.element==='disease',color=rot?ROT:WATER;
    for(let i=0;i<(rot?29:13);i++){
      const wave=(t*(.95+(i%3)*.21)+i*.113)%1;
      const a=s.angle+((i*13%25)/24-.5)*s.arc*.91,r=s.r*wave;
      const p={x:s.x+Math.cos(a)*r,y:s.y+Math.sin(a)*r};
      glow(c,p,rot?6+i%4:4,color,alpha*Math.sin(Math.PI*wave));
    }
    c.restore();
  }
  function swirl(c,s,time){
    c.save();trace(c,s);c.clip();
    for(let i=0;i<4;i++){
      c.beginPath();
      for(let j=0;j<=32;j++){
        const t=j/32,a=time*-4+i*TAU/4+t*5.6,r=s.r*(.12+.85*t);
        const x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*r;
        if(j)c.lineTo(x,y);else c.moveTo(x,y);
      }
      c.strokeStyle=rgba(WATER,.66-i*.06);c.lineWidth=2.7-i*.39;c.stroke();
    }
    c.restore();
  }
  function movingCrest(c,s,time,duration){
    c.save();trace(c,s);c.clip();
    const a=Math.atan2(s.y2-s.y,s.x2-s.x),total=Math.hypot(s.x2-s.x,s.y2-s.y);
    for(let i=0;i<4;i++){
      const d=total*(time/duration-i*.09+.11);
      if(d<0||d>total)continue;
      const x=s.x+Math.cos(a)*d,y=s.y+Math.sin(a)*d;
      c.beginPath();
      c.moveTo(x+Math.sin(a)*s.r,y-Math.cos(a)*s.r);
      c.quadraticCurveTo(x+Math.cos(a)*31,y+Math.sin(a)*31,x-Math.sin(a)*s.r,y+Math.cos(a)*s.r);
      c.strokeStyle=rgba(i%2?'206,171,113':WATER,.92-i*.13);c.lineWidth=3.8-i*.45;c.stroke();
    }
    c.restore();
  }
  function bodyCues(c,b){
    if(b.submerged)return;
    const power=Math.abs(b.balance)/100;
    if(power>.025){
      const rot=b.balance>0,color=rot?ROT:WATER;
      const spots=rot?Motion.part(b,'barbels'):[...Motion.part(b,'dorsal'),...Motion.part(b,'tail')];
      for(const [i,p] of spots.entries()){
        const pulse=.70+.30*Math.sin(b.time*(5+10*power)+i);
        glow(c,p,(9+p.r)*(.85+.35*power),color,power*.82*pulse);
        if(power>.48)motes(c,p,p.r*(.72+.52*power),b.time*6+i,color,power*.92,rot?8:10);
        if(!rot)strokeRing(c,p,p.r*(.56+.46*pulse),WATER,power*.66,1.3);
      }
    }
    if(b.splitSide==='water'){
      for(const h of b.getHurtboxes().filter(h=>h.weak)){
        const a=.51+.24*Math.sin(b.time*9);
        glow(c,h,h.r*1.45,WHITE,a*.65);strokeRing(c,h,h.r*.68,WHITE,a,1.45);
      }
    }
  }
  function effects(c,b,cues,image){
    c.save();
    const active=b.getTelegraphs().filter(s=>s.active&&!s.safe);
    for(const s of active){
      if(['sporeSpray','barbelLash','gulpBite','tailSweep'].includes(s.move)){
        dartFan(c,s,b.elapsed*3,1);
      }else if(s.move==='whirlpool'){
        swirl(c,s,b.elapsed);
        atlas(c,image,3,s,s.r*1.4,(b.elapsed*.72)%1,.58);
      }else if(s.move==='mireSurge'){
        movingCrest(c,s,b.elapsed,.5);
      }else if(s.move==='deepRot'){
        trace(c,s);c.fillStyle=rgba(ROT,.19*(1-b.elapsed/.60));c.fill('evenodd');
      }else if(s.move==='plagueTide'){
        strokeRing(c,s,s.r,WATER,.88,4);strokeRing(c,s,(s.innerR+s.r)/2,ROT,.63,2.4);
        motes(c,s,s.r,b.time*9,ROT,.7,28);
      }
    }
    if(b.state==='active'&&b.move==='bankRush'&&b.getHitboxes().some(s=>s.move==='bankRush')){
      const k=b.config.scale,wake={x:b.x-Math.cos(b.angle)*45*k,y:b.y-Math.sin(b.angle)*45*k};
      glow(c,wake,60*k,WATER,.49);
      motes(c,wake,44*k,b.time*17,WHITE,.73,22);
      atlas(c,image,0,wake,101*k,(b.elapsed*12)%1,.83);
    }
    for(const e of cues){
      const u=(b.time-e.time)/e.life;
      if(u<0||u>=1)continue;
      const f=1-u,p=e.shape||e,k=b.config.scale;
      const isRot=e.side==='disease'||e.state==='rot'||e.move==='bloatBurst'||
        e.move==='deepRot'&&!p.safe||e.move==='sporeChain'&&e.type==='impact';
      const color=e.type==='fuseBroken'&&!e.bonusApplied?WHITE:isRot?ROT:WATER;
      const radius=p.r||((e.type==='elementSplit'||e.type==='fuseBroken')?92:42)*k;
      glow(c,p,radius*(.7+.55*u),color,.66*f);
      strokeRing(c,p,radius*(.31+.78*u),color,.83*f,1.4+2.9*f);
      motes(c,p,radius*(.45+.61*u),u*7,color,.94*f,22);
      if(e.type==='impact'&&e.move==='sporeChain'){
        const swell=Math.sin(Math.PI*Math.min(1,u*1.55));
        for(let i=0;i<9;i++){
          const a=i*TAU/9+e.strike,dist=radius*(.29+.39*u);
          const bubble={x:p.x+Math.cos(a)*dist,y:p.y+Math.sin(a)*dist};
          glow(c,bubble,(7+8*swell)*k,ROT,.67*f);
          strokeRing(c,bubble,(2+6*swell)*k,WHITE,.76*f,1.2);
        }
      }
      const row=isRot?2:e.move==='mudDive'?1:0;
      atlas(c,image,row,p,radius*2,u,.67*f);
    }
    bodyCues(c,b);
    c.restore();
  }
  return {VERSION:'1.2.0',trace,disc,strokeRing,glow,rgba,ready,pools,warnings,effects,WATER,ROT,SAFE,WHITE};
});
;
// mirewhisker_skin.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./mirewhisker_motion.js'),require('./mirewhisker_vfx.js'));
  else (root.BIOHunter??={}).MirewhiskerSkin=factory(root.BIOHunter.MirewhiskerMotion,root.BIOHunter.MirewhiskerVFX);
})(globalThis,function(Motion,VFX){
  'use strict';
  function fallback(c,o){
    c.fillStyle='#526d4d';
    c.beginPath();c.moveTo(0,-94);c.bezierCurveTo(-60,-96,-52,-37,-22,20);
    c.quadraticCurveTo(-15,70,0,82);c.quadraticCurveTo(15,70,22,20);
    c.bezierCurveTo(52,-37,60,-96,0,-94);c.fill();
    c.fillStyle='#51a4a0';
    c.beginPath();c.moveTo(-47,-35);c.lineTo(-64,10);c.lineTo(-19,-2);c.lineTo(17,-2);
    c.lineTo(64,10);c.lineTo(47,-35);c.fill();
    c.beginPath();c.moveTo(Motion.bend(o,58),58);c.lineTo(Motion.bend(o,94)-32,94);
    c.lineTo(Motion.bend(o,74),77);c.lineTo(Motion.bend(o,94)+32,94);c.closePath();c.fill();
    c.beginPath();c.moveTo(1,-24);c.quadraticCurveTo(-14,18,Motion.bend(o,57),57);
    c.quadraticCurveTo(22,13,1,-24);c.fill();
    for(const side of [-1,1]){
      c.beginPath();VFX.disc(c,side*16,-73,3.5);c.fillStyle='#f4d17c';c.fill();
      for(const [x,y] of [[58,-45],[46,-17]]){
        c.beginPath();c.moveTo(side*25,-76);c.quadraticCurveTo(side*(x+5),-65,side*x,y);
        c.strokeStyle='#c3ab68';c.lineWidth=2.2;c.stroke();c.beginPath();VFX.disc(c,side*x,y,5);c.fill();
      }
    }
  }
  function sprite(c,image,pose){
    const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height,rows=30;
    for(let i=0;i<rows;i++){
      const a=h*i/rows,z=h*(i+1)/rows,y=212*i/rows-106;
      c.drawImage(image,0,a,w,z-a,Motion.bend(pose,y)-69,y,138,212/rows+.32);
    }
  }
  function makeRenderer(image){
    let pools=null,atlas=null,cues=[],session=null,mode='fallback';
    const visible=new Set(['impact','elementSplit','fuseBroken','fuseEnd','poolChange','submerge','emerge','partBreak',
      'evade','rushBrake','sporeExtinguished']);
    return {
      setImage(value){image=value;},
      setEffectImages(set={}){atlas=set.mire||set.atlas||null;},
      setEnvironmentImages(set={}){pools=set.pool||set.pools||null;},
      getEnvironmentImages(){return {pools};},
      observe(b,events){
        if(session!==b){session=b;cues=[];}
        for(const e of events){
          if(e.type==='cancel'||e.type==='death'){cues=[];continue;}
          if(!visible.has(e.type)||e.type==='evade'&&e.stage!=='active')continue;
          if(e.type==='emerge'&&e.move==='mudDive'&&e.reason==='complete')continue;
          cues.push({...e,life:e.type==='elementSplit'?.95:e.type==='poolChange'?.72:.59});
        }
        cues=cues.filter(e=>b.time-e.time<e.life);
      },
      draw(c,b){
        if(b.submerged){mode='submerged';return;}
        const o=Motion.pose(b);
        c.save();c.translate(o.x,o.y);c.rotate(o.angle);c.scale(o.sx,o.sy);c.globalAlpha*=b.dead?.80:1;
        if(VFX.ready(image)){mode='painted';sprite(c,image,o);}
        else{mode='fallback';fallback(c,o);}
        c.restore();
      },
      drawEffects(c,b){VFX.effects(c,b,cues,atlas);},
      getStats(){return {mode,atlas:VFX.ready(atlas),pools:VFX.ready(pools),cues:cues.length};}
    };
  }
  function drawObstacles(c,b){
    c.save();
    for(const o of b.getObstacles()){
      if(o.hidden)continue;
      c.beginPath();VFX.disc(c,o.x,o.y,o.r);c.fillStyle='#41463b';c.fill();
      c.lineWidth=2;c.strokeStyle='#899484';c.stroke();
      c.beginPath();c.moveTo(o.x-.63*o.r,o.y);c.lineTo(o.x-.25*o.r,o.y-.67*o.r);c.lineTo(o.x+.51*o.r,o.y-.37*o.r);
      c.lineWidth=2.2;c.strokeStyle='#697463';c.stroke();
    }
    c.restore();
  }
  function drawHazards(c,b,renderer){VFX.pools(c,b,renderer?.getEnvironmentImages().pools);}
  return {VERSION:'1.2.0',makeRenderer,drawTelegraphs:VFX.warnings,drawObstacles,drawHazards};
});
;
// host_adapter.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./mirewhisker.js'),require('./mirewhisker_skin.js'));
  else (root.BIOHunter??={}).createMirewhiskerAdapter=factory(root.BIOHunter.Mirewhisker,root.BIOHunter.MirewhiskerSkin);
})(globalThis,function(Core,Skin){
  'use strict';
  return function createMirewhiskerAdapter(options={}){
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setEffectImages(options.effectImages);renderer.setEnvironmentImages(options.environmentImages);
    const adapter={boss,renderer,update(dt,input){
      const events=boss.update(dt,input);renderer.observe(boss,events);return events;
    },draw(c){
      Skin.drawHazards(c,boss,renderer);Skin.drawObstacles(c,boss);Skin.drawTelegraphs(c,boss);
      renderer.draw(c,boss);renderer.drawEffects(c,boss);
    }};
    for(const method of ['takeHit','getMouth','getHurtboxes','getHitboxes','getTelegraphs','getHazards','getObstacles',
      'snapshot','cancelMove','resume','setEnvironment','startMove','startCombo','interact']){
      adapter[method]=(...args)=>boss[method](...args);
    }
    return adapter;
  };
});
})();
if(typeof module==='object'&&module.exports)module.exports=globalThis.BIOHunter;
