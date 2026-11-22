(function(){
const module=undefined;
// frostotter_geometry.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).FrostotterGeometry=factory();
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
    const d=distance(shape,p);
    if(shape.type==='capsule')return segmentDistance(p,shape,point(shape.x2,shape.y2))<=shape.r+pad;
    if(shape.type==='circle')return d<=shape.r+pad;
    if(shape.type==='ring')return d<=shape.r+pad&&d+pad>shape.inner+EPS;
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
// frostotter_motion.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).FrostotterMotion=factory();
})(globalThis,function(){
  'use strict';
  const REST={body:[0,4],tail:[0,34],paws:[0,-16],mouth:[0,-42]};
  const angular=(a,z)=>Math.atan2(Math.sin(z-a),Math.cos(z-a));
  function attach(m){m.motion={x:m.x,y:m.y,pace:0,tilt:0,gait:0,fall:0,squash:0};}
  function step(m,dt){
    const o=m.motion,dist=Math.hypot(m.x-o.x,m.y-o.y),ease=Math.min(1,dt*12);
    o.gait=(o.gait+dist*.22+dt*3)%(Math.PI*2);o.x=m.x;o.y=m.y;
    o.pace+=(Math.min(1,dist/(dt*112))-o.pace)*ease;
    o.fall+=(Number(m.state==='fallen'||m.state==='down')-o.fall)*ease;
    const slide=m.state==='active'&&['bellySlide','chainSlide','snowBurrow'].includes(m.move);
    const smash=['iceSmash','iceRidge','shardFan'].includes(m.move)&&m.state==='windup';
    o.squash+=((slide?1:smash?-.42:0)-o.squash)*ease;
    o.tilt+=angular(o.tilt,(o.fall*.65+Math.sin(o.gait)*.07*o.pace))*ease;
  }
  function rig(m){
    const o=m.motion,hidden=m.move==='snowBurrow'&&m.state==='active';
    const down=m.state==='down'?1:o.fall,scale=m.scale;
    return {x:m.x,y:m.y-m.height+(Math.sin(o.gait)*o.pace*1.8)*scale,angle:m.angle+Math.PI/2+o.tilt,
      sx:(1+.11*down-.11*o.squash)*(hidden?.83:1)*scale,
      sy:(1-.20*down+.12*o.squash)*(hidden?.86:1)*scale,alpha:m.state==='down'?.66:hidden?.74:1};
  }
  function point(m,part){
    const r=rig(m),[u,v]=REST[part]||REST.body,x=u*r.sx,y=v*r.sy,c=Math.cos(r.angle),s=Math.sin(r.angle);
    return {x:r.x+x*c-y*s,y:r.y+x*s+y*c};
  }
  return {VERSION:'1.1.0',REST,attach,step,rig,point};
});
;
// frostotter.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./frostotter_geometry.js'),require('./frostotter_motion.js'));
  else (root.BIOHunter??={}).Frostotter=factory(root.BIOHunter.FrostotterGeometry,root.BIOHunter.FrostotterMotion);
})(globalThis,function(G,Motion){
  'use strict';
  const VERSION='1.1.0',STEP=1/120,EPS=1e-7,ICE='ice';
  const {point,clamp,distance,direction,offset,contains,safeContains,fitPoint,pathTo,segmentDistance}=G;
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),copy=v=>JSON.parse(JSON.stringify(v));
  const circle=(p,r)=>({type:'circle',x:p.x,y:p.y,r});
  const capsule=(p,q,r)=>({type:'capsule',x:p.x,y:p.y,x2:q.x,y2:q.y,r});
  const sector=(p,angle,span,r)=>({...circle(p,r),type:'sector',angle,arc:span*Math.PI/180});
  const mix=(a,z,u)=>point(a.x+(z.x-a.x)*u,a.y+(z.y-a.y)*u);
  const skill=(th,tele,active,recovery,damage,extra={})=>Object.freeze({th,tele,active,recovery,damage,element:ICE,phase:1,...extra});
  const MOVES=Object.freeze({
    bellySlide:skill('ไถลท้อง',.80,.50,.90,12,{actor:'middle',range:252,min:56,cooldown:3.2}),
    tailSlap:skill('ฟาดหาง',.65,.15,.70,10,{range:89,parryable:true}),
    snowball:skill('ขว้างก้อนหิมะ',.70,.10,.90,8,{actor:'pup',range:236,min:64,cooldown:3}),
    iceSmash:skill('ทุบน้ำแข็ง',.90,.20,1.20,18,{actor:'elder',range:122,cooldown:4.5}),
    pupPile:skill('กระโจนทับคู่',1.10,.30,1.20,22,{phase:2,pair:true,range:156,cooldown:12}),
    chainSlide:skill('ไถลไขว้',1,.80,1.20,9,{phase:2,pair:true,range:176,cap:18,cooldown:12}),
    snowBurrow:skill('มุดหิมะ',.65,1,.60,0,{actor:'pup',range:178,min:56,cooldown:6}),
    shardFan:skill('พัดสะเก็ดน้ำแข็ง',.75,.125,1,9,{actor:'pup',range:218,min:76,cooldown:6.5}),
    iceRidge:skill('สันน้ำแข็งไล่ระเบิด',.85,.65,1.10,15,{actor:'elder',phase:2,range:184,min:48,cooldown:7.5}),
    rally:skill('เรียกรวมฝูง',1,0,.60,0,{actor:'elder',cooldown:22})
  });
  const SHARD_ANGLES=[-.30,0,.30],RIDGE_STEPS=[0,.30,.60];
  const MEMBER_SPECS=Object.freeze({
    elder:{th:'ตัวพี่',weight:5/12,scale:1.08,r:27,speed:94,dx:-65,dy:-51,tail:96,paws:132},
    middle:{th:'ตัวกลาง',weight:4/12,scale:.94,r:24,speed:126,dx:0,dy:0,tail:80},
    pup:{th:'ตัวเล็ก',weight:3/12,scale:.78,r:20,speed:112,dx:50,dy:54,tail:62}
  });
  const PARTS=Object.freeze({body:{th:'ลำตัว',element:ICE},tail:{th:'หางน้ำแข็ง',element:ICE},paws:{th:'อุ้งทุบ',element:ICE}});
  const TUNING=Object.freeze({maxActors:2,slickLife:6,rollMultiplier:1.30,traction:.36,slideBoost:1.18,crashTime:1.5,
    heal:.03,rallyDamage:40,soloSpeed:1.15,firstBreak:1.15,dodgeTime:.24,dodgeCooldown:4.2,packDodgeCooldown:1.55});
  const DEFAULT_BOUNDS={cx:480,cy:312,r:312};

  function create(options={}){
    const config={hp:1200,scale:1,intensity:1,huntAI:true,pressureAI:true,evadeAI:true,deathReason:'retreat',...options.config};
    if(!Number.isFinite(config.hp)||config.hp<=0)config.hp=1200;
    config.scale=Number.isFinite(config.scale)?clamp(config.scale,.5,1.7):1;
    config.intensity=Number.isFinite(config.intensity)?clamp(config.intensity,0,4):1;
    const k=config.scale,bounds={...DEFAULT_BOUNDS,...options.bounds},hooks=options.hooks||{};
    for(const key of ['cx','cy','r'])if(!Number.isFinite(bounds[key]))bounds[key]=DEFAULT_BOUNDS[key];
    bounds.r=Math.max(110,bounds.r);
    const center=point(bounds.cx,bounds.cy),spawn=point(Number.isFinite(options.x)?options.x:center.x,Number.isFinite(options.y)?options.y:center.y);
    let world=options.world||{},player=null,seed=(options.seed??1224)>>>0||1;
    const rocks=()=>[...(world.rocks||[]),...(world.obstacles||[])]
      .filter(o=>valid(o)&&Number.isFinite(o.r)&&o.r>0&&o.solid!==false);
    const b={id:options.id||'frostotter',kind:'frostotter',element:ICE,elements:[ICE],config,bounds,
      x:spawn.x,y:spawn.y,r:38*k,phase:1,hp:config.hp,maxHp:config.hp,dead:false,suspended:false,time:0,tick:0,
      state:'approach',move:null};
    const members=Object.entries(MEMBER_SPECS).map(([id,s],i)=>{
      const location=options.positions?.[id],r=s.r*k;
      const hp=i===2?config.hp-config.hp*MEMBER_SPECS.elder.weight-config.hp*MEMBER_SPECS.middle.weight:config.hp*s.weight;
      const m={id,memberId:id,index:i,scale:s.scale*k,r,hp,maxHp:hp,parts:{body:null,tail:s.tail,...(s.paws?{paws:s.paws}:{})},
        ...fitPoint(valid(location)?location:point(spawn.x+s.dx*k,spawn.y+s.dy*k),r,rocks(),bounds),
        angle:Number.isFinite(options.angle)?options.angle:0,state:'approach',move:null,height:0,elapsed:0,
        castId:null,nextAt:.45+i*.24,fallenUntil:0,firstBreak:false,behavior:'idle',route:null,routeAt:0,
        dodge:null,dodgeAt:0,counterUntil:0,backingOff:false};
      Motion.attach(m);return m;
    });
    const byId=id=>members.find(m=>m.id===id);
    const living=()=>members.filter(m=>m.hp>0);
    const casts=new Map(),cooldowns={},seenHits=new Set(),parries=new Map();
    let events=[],serial=0,castSerial=0,attackSerial=0,hazardSerial=0,ballSerial=0,carry=0;
    let hazards=[],balls=[],boxes=[],threats=[],nextCastAt=.48,nextPairAt=0,nextDodgeAt=0,elderDownAt=null,fury=false;
    const evadedThreats=new Map(),flankSide=seed%2?1:-1;
    const emit=(type,data={})=>{
      const e={type,time:b.time,bossId:b.id,eventId:b.id+':event:'+(++serial),x:b.x,y:b.y,...copy(data)};
      events.push(e);return e;
    };
    const pointOf=m=>point(m.x,m.y);
    const canMove=m=>m?.hp>0&&m.state==='approach'&&!m.castId;
    const actorCount=()=>members.filter(m=>m.hp>0&&m.castId).length;
    const speedMult=()=>fury?TUNING.soloSpeed:1;
    const alivePlayer=()=>player&&player.alive!==false;
    const turn=(a,z)=>Math.atan2(Math.sin(z-a),Math.cos(z-a));
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;
    }
    function behavior(m,mode){
      if(m.behavior===mode)return;
      m.behavior=mode;emit('behavior',{memberId:m.id,behavior:mode,x:m.x,y:m.y});
    }
    function aggregate(){
      const left=living();
      b.hp=members.reduce((n,m)=>n+m.hp,0);
      if(left.length){
        b.x=left.reduce((n,m)=>n+m.x,0)/left.length;b.y=left.reduce((n,m)=>n+m.y,0)/left.length;
      }
      const q=casts.values().next().value;
      b.state=b.dead?'calm':q?.stage||'approach';b.move=q?.id??null;
    }
    function phaseCheck(){
      const left=living();
      if(b.phase===1&&(b.hp<=b.maxHp*.5+EPS||left.length<=2)){
        b.phase=2;nextPairAt=b.time+2.4;emit('phase',{from:1,to:2,phase:2,hp:b.hp});
      }
      if(left.length===1&&!fury){
        fury=true;emit('lastMember',{memberId:left[0].id,speedMultiplier:TUNING.soloSpeed});
      }
    }
    function release(q,reason){
      casts.delete(q.castId);
      for(const {m} of q.plans){
        m.castId=null;m.move=null;m.height=0;m.route=null;
        if(m.hp>0&&m.state!=='fallen'){m.state='approach';m.elapsed=0;m.nextAt=b.time+.36;}
      }
      if(reason)emit('moveCancel',{move:q.id,castId:q.castId,memberId:q.plans[0].m.id,reason});
      else emit('moveEnd',{move:q.id,castId:q.castId,memberId:q.plans[0].m.id});
    }
    function clearField(reason){
      for(const q of [...casts.values()])release(q,reason);
      for(const m of living()){
        if(m.dodge){m.dodge=null;m.height=0;m.state='approach';m.elapsed=0;behavior(m,'idle');}
        m.counterUntil=0;
      }
      for(const h of hazards)emit('hazardFade',{id:h.id,reason,memberId:h.memberId});
      for(const ball of balls)emit('projectile',{stage:'fade',id:ball.id,reason,memberId:ball.memberId});
      hazards=[];balls=[];boxes=[];threats=[];parries.clear();evadedThreats.clear();
    }
    function takeHit(h={}){
      if(b.dead||b.suspended||typeof h.id!=='string'||!h.id||seenHits.has(h.id)||!Number.isFinite(h.damage)||h.damage<=0)return false;
      const m=byId(h.memberId);
      if(!m||m.hp<=0||h.kind==='parry')return false;
      seenHits.add(h.id);if(seenHits.size>4096)seenHits.delete(seenHits.values().next().value);
      const part=Object.hasOwn(m.parts,h.part)?h.part:'body',multiplier=m.firstBreak?TUNING.firstBreak:1;
      const damage=Math.min(m.hp,h.damage*multiplier);
      m.hp=Math.max(0,m.hp-damage);
      emit('damageTaken',{id:h.id,memberId:m.id,part,element:ICE,damage,multiplier,x:m.x,y:m.y});
      const q=casts.get(m.castId);
      if(m.hp===0){
        if(q)release(q,'memberDown');
        m.state='down';m.height=0;m.move=null;m.dodge=null;m.counterUntil=0;behavior(m,'down');
        if(m.id==='elder')elderDownAt=b.time;
        emit('memberDown',{memberId:m.id,x:m.x,y:m.y});
        aggregate();
        if(!living().length){
          b.dead=true;clearField('death');b.state='calm';
          emit('death',{reason:config.deathReason==='final'?'final':'retreat'});
        }else phaseCheck();
        return true;
      }
      if(m.parts[part]>0){
        m.parts[part]=Math.max(0,m.parts[part]-h.damage);
        if(!m.parts[part]){
          m.firstBreak=true;emit('partBreak',{memberId:m.id,part,element:ICE,x:m.x,y:m.y});
        }
      }
      if(q?.id==='rally'&&q.stage==='windup'){
        q.rallyDamage+=h.damage;
        if(q.rallyDamage>=TUNING.rallyDamage){
          release(q,'rallyInterrupted');m.state='fallen';m.fallenUntil=b.time+1.1;
          emit('rallyInterrupted',{memberId:m.id,castId:q.castId,damage:q.rallyDamage,x:m.x,y:m.y});
        }
      }
      aggregate();phaseCheck();return true;
    }
    function clearLine(a,z,r,physical=rocks()){
      return distance(center,z)<=bounds.r-r+.01&&physical.every(o=>segmentDistance(o,a,z)>=o.r+r-EPS);
    }
    function limit(a,z,r,physical=rocks()){
      if(clearLine(a,z,r,physical))return z;
      let low=0,high=1;
      for(let i=0;i<16;i++){
        const u=(low+high)/2;
        if(clearLine(a,mix(a,z,u),r,physical))low=u;else high=u;
      }
      return mix(a,z,low);
    }
    function resolve(a,z,r,projectile=false){
      const block=rocks().filter(o=>!projectile||o.blocksProjectiles!==false);
      const fit=limit(a,z,r,block),hook=projectile?hooks.resolveProjectile:hooks.resolveMovement;
      const found=hook?.({from:{...a},to:{...fit},radius:r});
      if(valid(found)&&distance(a,found)<=distance(a,fit)+.01&&clearLine(a,found,r,block)){
        return {point:point(found.x,found.y),blocked:!!found.hit||distance(found,z)>.2,wallId:found.wallId};
      }
      return {point:fit,blocked:distance(fit,z)>.2};
    }
    function travel(m,target,speed){
      const a=pointOf(m),step=Math.min(speed*STEP,distance(a,target));
      if(step<EPS)return {blocked:false};
      const z=offset(a,direction(a,target),step),hit=resolve(a,z,m.r);
      m.x=hit.point.x;m.y=hit.point.y;return hit;
    }
    function slidePlan(m,origin,aim,length,launch,duration){
      const intended=offset(origin,aim,length),landing=limit(origin,intended,m.r);
      return {m,origin,aim,landing,duration,launch,length,blocked:distance(intended,landing)>.15,done:false};
    }
    function slideReach(m,d){
      return d*k*(m.parts.tail===0?.8:1)*speedMult();
    }
    function chooseActors(id,p,preferred){
      const m=MOVES[id];
      if(id==='chainSlide'){
        const pair=[byId('middle'),byId('pup')];
        return pair.every(canMove)?pair:[];
      }
      if(id==='pupPile')return members.filter(canMove).sort((a,z)=>distance(a,p)-distance(z,p)).slice(0,2);
      const actor=m.actor?byId(m.actor):preferred?byId(preferred):members.filter(canMove).sort((a,z)=>distance(a,p)-distance(z,p))[0];
      return canMove(actor)?[actor]:[];
    }
    function startMove(id,p=player,force=false,preferred){
      const m=MOVES[id];
      if(!m||!valid(p)||b.dead||b.suspended||!force&&(b.phase<m.phase||(cooldowns[id]??0)>b.time+EPS))return false;
      const actors=chooseActors(id,p,preferred);
      if(actors.length!==(m.pair?2:1)||actorCount()+actors.length>TUNING.maxActors)return false;
      const first=actors[0],target=fitPoint(p,Math.max(...actors.map(o=>o.r)),rocks(),bounds);
      const aim=direction(first,p);
      let plans=actors.map(actor=>({m:actor,origin:pointOf(actor),aim:direction(actor,p),launch:0}));
      if(id==='bellySlide')plans=[slidePlan(first,pointOf(first),aim,slideReach(first,260),0,.50)];
      if(id==='chainSlide'){
        plans=actors.map((actor,i)=>{
          const line=aim+(i===0?-.68:.68);
          const origin=fitPoint(offset(target,line+Math.PI,slideReach(actor,127)),actor.r,rocks(),bounds);
          const route=pathTo(actor,origin,actor.r,rocks(),bounds);
          return {...slidePlan(actor,origin,line,slideReach(actor,254),i*.40,.40),setup:route};
        });
        if(plans.some(o=>!o.setup||o.setup.length>228*k))return false;
      }
      if(id==='pupPile'){
        for(const [i,o] of plans.entries()){
          const side=offset(target,aim+Math.PI/2,(i?1:-1)*14*k);
          o.landing=limit(o.origin,fitPoint(side,o.m.r,rocks(),bounds),o.m.r);
          if(distance(o.landing,target)>64*k)return false;
        }
      }
      if(id==='snowBurrow'){
        const dest=fitPoint(offset(p,aim,62*k),first.r,rocks(),bounds);
        const route=pathTo(first,dest,first.r,rocks(),bounds);
        const landing=limit(first,dest,first.r);
        plans[0].route=route||{points:[pointOf(first),landing],length:distance(first,landing)};
      }
      if(id==='iceRidge'){
        const o=plans[0];
        o.ridge=[];
        for(const [i,delay] of RIDGE_STEPS.entries()){
          const p=offset(o.origin,o.aim,(51+52*i)*k);
          if(!clearLine(i?o.ridge[i-1]:o.origin,p,12*k))break;
          o.ridge.push({...circle(p,34*k),delay,strike:i+1});
        }
        if(!o.ridge.length||!o.ridge.some(s=>contains(s,p)))return false;
      }
      const q={id,m,plans,target,castId:b.id+':cast:'+(++castSerial),stage:'windup',age:0,rallyDamage:0,
        hitSteps:new Set(),lastHit:-Infinity,total:0,fired:false};
      casts.set(q.castId,q);
      if(m.cooldown)cooldowns[id]=b.time+m.cooldown;
      for(const o of plans){
        const t=o.m;t.castId=q.castId;t.move=id;t.state='windup';t.elapsed=0;t.angle=o.aim;t.counterUntil=0;behavior(t,'attack');
        emit('move',{move:id,stage:'windup',castId:q.castId,memberId:t.id,duration:m.tele,x:t.x,y:t.y});
      }
      player=p;aggregate();return true;
    }
    function snowLine(o,aim=o.aim,r=7*k,reach=390*k){
      const physical=rocks().filter(rock=>rock.blocksProjectiles!==false);
      const p=limit(o.origin,offset(o.origin,aim,26*k),r,physical);
      return capsule(p,limit(p,offset(p,aim,reach),r,physical),r);
    }
    function shapes(q,o){
      const m=o.m;
      switch(q.id){
        case 'bellySlide':
        case 'chainSlide':return o.done?[]:[capsule(o.origin,o.landing,18*k)];
        case 'tailSlap':return [sector(o.origin,o.aim,120,80*k)];
        case 'snowball':return q.fired?[]:[snowLine(o)];
        case 'shardFan':return q.fired?[]:SHARD_ANGLES.map((delta,i)=>({
          ...snowLine(o,o.aim+delta,6*k,260*k),strike:i+1
        }));
        case 'iceRidge':return o.ridge.filter(s=>q.stage==='windup'||q.age<s.delay+.08-EPS);
        case 'iceSmash':return [circle(offset(o.origin,o.aim,54*k),70*k)];
        case 'pupPile':return [circle(q.target,90*k)];
        case 'snowBurrow':return o.route.points.slice(1).map((p,i)=>({...capsule(o.route.points[i],p,15*k),safe:true}));
        case 'rally':return [{...circle(m,83*k),safe:true}];
        default:return [];
      }
    }
    function attack(q,o,s,step,extra={}){
      const m=q.m;
      boxes.push({...s,move:q.id,castId:q.castId,memberId:o.m.id,element:ICE,damage:m.damage*config.intensity});
      if(!alivePlayer()||player.invulnerable||!contains(s,player)||q.hitSteps.has(step)||b.time-q.lastHit<.35-EPS)return false;
      const damage=Math.min(m.damage,(m.cap??m.damage)-q.total);
      if(damage<=0)return false;
      q.hitSteps.add(step);q.lastHit=b.time;q.total+=damage;
      const e=emit('hit',{targetId:player.id||'player',memberId:o.m.id,attackId:b.id+':attack:'+(++attackSerial),castId:q.castId,
        move:q.id,element:ICE,damage:damage*config.intensity,parryable:!!m.parryable,unblockable:false,shape:s,x:player.x,y:player.y,...extra});
      if(e.parryable)parries.set(e.attackId,e);
      return true;
    }
    function addSlick(q,o,s){
      const h={...s,kind:'slick',memberId:o.m.id,id:b.id+':slick:'+(++hazardSerial),element:ICE,move:q.id,castId:q.castId,
        spawn:b.time,life:TUNING.slickLife,damage:0,traction:TUNING.traction,rollMultiplier:TUNING.rollMultiplier};
      hazards.push(h);
      const {type,...data}=h;emit('hazardSpawn',{...data,shapeType:type});
    }
    function follow(m,path,progress){
      let left=path.length*clamp(progress,0,1);
      let goal=path.points[path.points.length-1];
      for(let i=1;i<path.points.length;i++){
        const a=path.points[i-1],z=path.points[i],d=distance(a,z);
        if(left<=d&&d>EPS){goal=mix(a,z,left/d);break;}
        left-=d;
      }
      if(distance(m,goal)>.01){m.angle=direction(m,goal);travel(m,goal,distance(m,goal)/STEP);}
    }
    function finishSlide(q,o,crash,wallId){
      const m=o.m;
      if(o.done)return;
      o.done=true;m.height=0;
      if(distance(o.origin,m)>8*k)addSlick(q,o,capsule(o.origin,m,18*k));
      if(crash){
        m.state='fallen';m.elapsed=0;m.fallenUntil=b.time+TUNING.crashTime;
        behavior(m,'crashed');
        emit('slideCrash',{move:q.id,castId:q.castId,memberId:m.id,duration:TUNING.crashTime,wallId:wallId??null,x:m.x,y:m.y});
      }
    }
    function slideTick(q,o){
      const m=o.m,age=q.age-o.launch;
      if(o.done||age<-EPS)return;
      if(!o.started){
        o.started=true;
        if(distance(m,o.origin)>.8*k){
          o.done=true;
          emit('moveBlocked',{move:q.id,castId:q.castId,memberId:m.id,reason:'laneStartUnreachable',x:m.x,y:m.y});return;
        }
        emit('slideStart',{move:q.id,castId:q.castId,memberId:m.id,shape:capsule(o.origin,o.landing,18*k),x:m.x,y:m.y});
      }
      m.angle=o.aim;
      const from=pointOf(m),slick=hazards.some(h=>contains(h,m,0));
      if(slick&&!o.boosted){
        o.boosted=true;emit('slickBoost',{memberId:m.id,move:q.id,castId:q.castId,multiplier:TUNING.slideBoost,x:m.x,y:m.y});
      }
      const result=travel(m,o.landing,o.length/o.duration*(slick?TUNING.slideBoost:1));
      attack(q,o,capsule(from,m,18*k),m.id);
      const arrived=distance(m,o.landing)<.22;
      if(result.blocked||arrived||age>=o.duration-EPS)finishSlide(q,o,result.blocked||arrived&&o.blocked,result.wallId);
    }
    function terrain(){
      for(const h of hazards.slice()){
        if(b.time<h.spawn+h.life-EPS)continue;
        hazards=hazards.filter(o=>o!==h);emit('hazardFade',{id:h.id,memberId:h.memberId,reason:'expired'});
      }
      for(const p of balls.slice()){
        const a=point(p.x,p.y),d=Math.min(p.remaining,p.speed*STEP);
        const result=resolve(a,offset(a,p.angle,d),p.r,true);
        p.x=result.point.x;p.y=result.point.y;p.remaining-=d;
        if(attack(p.q,p.o,capsule(a,p,p.r),p.id,p.slow)||result.blocked||p.remaining<=EPS){
          balls=balls.filter(o=>o!==p);
          emit('projectile',{stage:'impact',id:p.id,move:p.q.id,memberId:p.memberId,x:p.x,y:p.y});
        }
      }
    }
    function rally(q){
      const healed=[];
      for(const m of living()){
        const amount=Math.min(m.maxHp-m.hp,m.maxHp*TUNING.heal);
        m.hp+=amount;healed.push({memberId:m.id,amount,hp:m.hp,x:m.x,y:m.y});
      }
      aggregate();emit('rallyEnd',{memberId:q.plans[0].m.id,castId:q.castId,healed});
    }
    function activate(q){
      q.stage='active';q.age=0;
      for(const o of q.plans){
        const m=o.m;m.state='active';m.elapsed=0;
        emit('move',{move:q.id,stage:'active',castId:q.castId,memberId:m.id,duration:q.m.active,shapes:shapes(q,o),x:m.x,y:m.y});
      }
      if(q.id==='rally')rally(q);
    }
    function launchShot(q,o,s,aim,reach,speed,slow){
      const p={id:b.id+':'+q.id+':'+(++ballSerial),move:q.id,memberId:o.m.id,x:s.x,y:s.y,angle:aim,r:s.r,
        remaining:reach*k,speed:speed*k,q,o,slow};
      balls.push(p);emit('projectile',{stage:'spawn',id:p.id,move:q.id,memberId:p.memberId,x:p.x,y:p.y});
    }
    function strike(q){
      const o=q.plans[0],m=o.m;
      if(q.id==='bellySlide'||q.id==='chainSlide'){
        for(const p of q.plans)slideTick(q,p);
        return;
      }
      if(q.id==='snowBurrow'){
        follow(m,o.route,q.age/q.m.active*speedMult());
        return;
      }
      if(q.id==='iceRidge'){
        for(const {delay,strike,...s} of o.ridge){
          if(q.age<delay-EPS||q.age>=delay+.08-EPS)continue;
          attack(q,o,s,strike,{status:'slow',statusT:1.5,slowMultiplier:.72});
          if(q.age<delay+STEP-EPS){
            emit('impact',{move:q.id,castId:q.castId,memberId:m.id,shape:s,strike,x:s.x,y:s.y});
          }
        }
        return;
      }
      if(q.id==='pupPile'){
        for(const p of q.plans){
          travel(p.m,p.landing,distance(p.origin,p.landing)/.25);
          p.m.height=Math.sin(Math.PI*clamp(q.age/.25,0,1))*22*k;
        }
        if(!q.fired&&q.age>=.25-EPS){
          q.fired=true;
          if(q.plans.every(p=>distance(p.m,p.landing)<.8*k)){
            const hit=shapes(q,o)[0];
            attack(q,o,hit,'pile');emit('impact',{move:q.id,castId:q.castId,memberId:m.id,shape:hit,x:hit.x,y:hit.y});
          }
        }
        return;
      }
      if(q.fired||q.age<.025-EPS||q.id==='rally')return;
      const tiles=shapes(q,o),s=tiles[0];q.fired=true;
      if(q.id==='tailSlap')attack(q,o,s,'tail');
      if(q.id==='iceSmash'){
        attack(q,o,s,'smash');addSlick(q,o,s);
        emit('impact',{move:q.id,castId:q.castId,memberId:m.id,shape:s,x:s.x,y:s.y});
      }
      if(q.id==='snowball'){
        launchShot(q,o,s,o.aim,390,300,{status:'slow',statusT:1,slowMultiplier:.78});
      }
      if(q.id==='shardFan'){
        tiles.forEach((line,i)=>launchShot(q,o,line,o.aim+SHARD_ANGLES[i],260,365,{
          status:'slow',statusT:.7,slowMultiplier:.86
        }));
      }
    }
    function tickCast(q){
      q.age+=STEP;
      for(const {m} of q.plans)if(m.state!=='fallen')m.elapsed=q.age;
      if(q.stage==='windup'){
        if(q.id==='chainSlide'){
          for(const o of q.plans)follow(o.m,o.setup,q.age/(q.m.tele*.96));
        }
        if(q.age>=q.m.tele-EPS)activate(q);
      }
      if(q.stage==='active'){
        strike(q);
        if(q.age>=q.m.active-EPS){
          q.stage='recovery';q.age=0;
          for(const {m} of q.plans){
            m.height=0;
            if(m.state!=='fallen'){m.state='recovery';m.elapsed=0;}
            emit('move',{move:q.id,stage:'recover',castId:q.castId,memberId:m.id,duration:q.m.recovery,x:m.x,y:m.y});
          }
        }
      }else if(q.stage==='recovery'&&q.age>=q.m.recovery-EPS)release(q);
    }
    function navigate(m,target,mode){
      const dest=fitPoint(target,m.r,rocks(),bounds);
      if(distance(m,dest)<4*k){behavior(m,mode);return;}
      if(!m.route||m.behavior!==mode||b.time>=m.routeAt||distance(m.route.dest,dest)>29){
        const p=pathTo(m,dest,m.r,rocks(),bounds);
        m.route=p?{...p,dest}:null;m.routeAt=b.time+.30;
      }
      if(!m.route){behavior(m,'blocked');return;}
      if(m.route.points.length>2&&distance(m,m.route.points[1])<4)m.route.points.splice(1,1);
      const next=m.route.points[1],aim=direction(m,next);
      m.angle+=clamp(turn(m.angle,aim),-10*STEP,10*STEP);behavior(m,mode);
      const sleek=hazards.some(h=>contains(h,m,0))?1.13:1;
      travel(m,next,MEMBER_SPECS[m.id].speed*k*speedMult()*sleek);
    }
    function walk(m){
      const middle=byId('middle'),elder=byId('elder');
      if(m.id==='pup'&&elderDownAt!==null&&b.time<elderDownAt+1.6&&middle.hp>0){
        navigate(m,offset(middle,direction(player,middle)+.48,55*k),'seekMiddle');return;
      }
      if(fury){
        navigate(m,offset(player,direction(player,m),(m.id==='pup'?77:57)*k),'soloHunt');return;
      }
      const lead=point(player.x+clamp((Number.isFinite(player.vx)?player.vx:0)*.19,-35*k,35*k),
        player.y+clamp((Number.isFinite(player.vy)?player.vy:0)*.19,-35*k,35*k));
      if(m.id==='middle'){
        const anchor=elder.hp>0?elder:byId('pup');
        const angle=direction(lead,anchor)+flankSide*(b.phase===2?1.76:1.28);
        navigate(m,offset(lead,angle,88*k),'flank');return;
      }
      if(m.id==='pup'){
        const gap=distance(m,player),angle=direction(player,m);
        m.backingOff=gap<(m.backingOff?118:87)*k;
        const range=m.backingOff?151:128;
        const offsets=m.backingOff?[0,-.68,.68,1.2,-1.2]:[0,.64,-.64];
        const target=offsets.map(turn=>fitPoint(offset(player,angle+turn,range*k),m.r,rocks(),bounds))
          .find(p=>distance(p,player)>=(m.backingOff?range*.76:range*.84)*k&&
            (m.backingOff||clearLine(p,player,6*k,rocks().filter(o=>o.blocksProjectiles!==false))));
        navigate(m,target??offset(player,angle,range*k),m.backingOff?'backstep':'keepRange');return;
      }
      navigate(m,offset(lead,direction(lead,m),62*k),'pursue');
    }
    function tryDodge(m){
      if(!config.evadeAI||b.time<m.dodgeAt||b.time<nextDodgeAt)return false;
      for(const t of threats){
        const until=t.impactAt-b.time;
        if(until<.16-EPS||until>.36+EPS||evadedThreats.has(t.id)||t.memberId&&t.memberId!==m.id||
          !contains(t.shape,m,m.r))continue;
        const origin=pointOf(m),a=direction(t.shape,m);
        const directions=[flankSide*1.6,-flankSide*1.6,0,flankSide*.85,-flankSide*.85];
        const dest=directions.map(delta=>offset(origin,a+delta,82*k)).find(p=>{
          const atImpact=mix(origin,p,clamp(until/TUNING.dodgeTime,0,1));
          return clearLine(origin,p,m.r)&&!contains(t.shape,atImpact,m.r+2*k)&&
            living().every(o=>o===m||distance(p,o)>m.r+o.r+3*k);
        });
        if(!dest)continue;
        m.dodge={origin,dest,threatId:t.id};
        m.dodgeAt=b.time+TUNING.dodgeCooldown;nextDodgeAt=b.time+TUNING.packDodgeCooldown;
        evadedThreats.set(t.id,b.time+8);
        m.elapsed=0;m.route=null;m.state='evade';m.angle=direction(m,player);behavior(m,'sidestep');
        emit('dodgeStart',{memberId:m.id,threatId:t.id,to:dest,duration:TUNING.dodgeTime,x:m.x,y:m.y});
        return true;
      }
      return false;
    }
    function tickDodge(m){
      const q=m.dodge;
      m.elapsed+=STEP;
      const result=travel(m,q.dest,distance(q.origin,q.dest)/TUNING.dodgeTime);
      m.height=Math.sin(Math.PI*clamp(m.elapsed/TUNING.dodgeTime,0,1))*14*k;
      if(!result.blocked&&m.elapsed<TUNING.dodgeTime-EPS)return;
      m.dodge=null;m.state='approach';m.elapsed=0;m.height=0;m.nextAt=b.time+.15;
      m.counterUntil=result.blocked?0:b.time+1.05;
      emit('dodgeEnd',{memberId:m.id,threatId:q.threatId,blocked:!!result.blocked,x:m.x,y:m.y});
    }
    function available(id){return b.phase>=MOVES[id].phase&&b.time>=(cooldowns[id]??0)-EPS;}
    function inRange(id,m){
      const d=distance(m,player),spec=MOVES[id];
      return d>=(spec.min??0)*k&&d<=spec.range*k;
    }
    function chooseMove(){
      if(b.time<nextCastAt||actorCount()>=TUNING.maxActors||!config.pressureAI&&casts.size)return;
      const near=living().filter(m=>distance(m,player)<=176*k);
      const pairReady=b.phase===2&&b.time>=nextPairAt&&near.length>=2&&
        (available('pupPile')||available('chainSlide')&&near.some(m=>m.id==='middle')&&near.some(m=>m.id==='pup'));
      if(pairReady){
        if(casts.size)return;
        const order=random()<.55?['chainSlide','pupPile']:['pupPile','chainSlide'];
        for(const id of order){
          if(available(id)&&startMove(id)){
            nextPairAt=b.time+7.8;nextCastAt=b.time+.68;return;
          }
        }
        nextPairAt=b.time+1.2;
      }
      const ready=living().filter(m=>canMove(m)&&b.time>=m.nextAt-EPS);
      if(!ready.length)return;
      for(const m of ready.filter(m=>m.counterUntil>b.time)){
        const counters=m.id==='elder'?['tailSlap','iceSmash']:m.id==='middle'?['tailSlap','bellySlide']:['tailSlap','shardFan','snowball'];
        const move=counters.find(id=>available(id)&&inRange(id,m));
        if(move&&startMove(move,player,false,m.id)){
          emit('packCounter',{memberId:m.id,move,castId:m.castId,x:m.x,y:m.y});
          nextCastAt=b.time+.58;return;
        }
      }
      const leader=ready.find(m=>m.id==='elder');
      if(leader&&ready.length>=1&&living().some(m=>m.hp<m.maxHp*.88)&&available('rally')&&startMove('rally')){
        nextCastAt=b.time+.62;return;
      }
      for(const m of ready){
        if(m.id==='pup'&&elderDownAt!==null&&b.time<elderDownAt+1.20&&byId('middle').hp>0)continue;
        const choices=m.id==='elder'?['iceSmash','tailSlap','iceRidge']:m.id==='middle'?['bellySlide','tailSlap']:
          ['snowball','tailSlap','snowBurrow','shardFan'];
        const options=choices.filter(id=>available(id)&&inRange(id,m));
        if(!options.length)continue;
        const first=Math.floor(random()*options.length);
        for(let i=0;i<options.length;i++){
          if(startMove(options[(first+i)%options.length],player,false,m.id)){
            nextCastAt=b.time+(fury?.48:b.phase===1?.72:.56);return;
          }
        }
      }
    }
    function tick(manual){
      b.time=++b.tick*STEP;boxes=[];
      if(b.dead)return;
      for(const [id,e] of parries)if(b.time-e.time>2)parries.delete(id);
      for(const [id,expires] of evadedThreats)if(b.time>=expires)evadedThreats.delete(id);
      for(const q of [...casts.values()])if(casts.has(q.castId))tickCast(q);
      for(const m of living()){
        if(m.state==='fallen'){
          m.elapsed+=STEP;
          if(b.time>=m.fallenUntil-EPS){
            m.state=m.castId?'recovery':'approach';m.elapsed=0;behavior(m,'idle');m.nextAt=b.time+.25;
            emit('memberRise',{memberId:m.id,x:m.x,y:m.y});
          }
        }else if(m.dodge)tickDodge(m);
        else if(!manual&&canMove(m)&&alivePlayer()&&!tryDodge(m)&&config.huntAI)walk(m);
        Motion.step(m,STEP);
      }
      if(!manual&&alivePlayer())chooseMove();
      terrain();aggregate();
    }
    function cancelMove(reason='hostCancel'){
      if(b.dead)return false;
      clearField(reason);b.suspended=['sceneExit','targetDefeated'].includes(reason);
      for(const m of living())m.nextAt=b.time+.55;
      nextCastAt=b.time+.55;aggregate();emit('cancel',{reason,suspended:b.suspended});return true;
    }
    function update(dt,input={}){
      if(input.world)world=input.world;
      if(valid(input.player))player=input.player;
      const supported=s=>valid(s)&&Number.isFinite(s.r)&&s.r>0&&
        (s.type==='circle'||s.type==='capsule'&&Number.isFinite(s.x2)&&Number.isFinite(s.y2)||
          s.type==='sector'&&Number.isFinite(s.arc)&&s.arc>0&&Number.isFinite(s.angle));
      threats=Array.isArray(input.threats)?input.threats.filter(t=>t&&typeof t.id==='string'&&t.id&&supported(t.shape)&&
        Number.isFinite(t.timeToImpact)&&t.timeToImpact>=0)
        .map(t=>({id:t.id,memberId:t.memberId,shape:t.shape,impactAt:b.time+t.timeToImpact})):[];
      if(player?.alive===false&&!b.dead&&!b.suspended)cancelMove('targetDefeated');
      if(Number.isFinite(dt)&&dt>0&&!b.suspended){
        carry+=clamp(dt,.004,.25);
        while(carry>=STEP-EPS){carry-=STEP;tick(!!input.manual);}
      }
      const out=events;events=[];return out;
    }
    function getTelegraphs(){
      const out=[];
      for(const q of casts.values()){
        if(q.stage==='recovery')continue;
        for(const [i,o] of q.plans.entries()){
          if(o.m.hp<=0||o.m.state==='fallen')continue;
          for(const {delay:extra=0,strike=i+1,...s} of shapes(q,o)){
            const delay=(q.stage==='windup'?q.m.tele:0)+o.launch+extra-q.age;
            const active=q.stage==='active'&&delay<=EPS;
            out.push({...s,move:q.id,memberId:o.m.id,castId:q.castId,locked:true,strike,active,safe:!!s.safe,
              parryable:!!q.m.parryable,progress:active?1:clamp(1-delay/(q.m.tele+o.launch+extra),0,1),timeToImpact:Math.max(0,delay)});
          }
        }
      }
      return copy(out);
    }
    function getHurtboxes(){
      const areas=[];
      for(const m of living()){
        for(const part of Object.keys(m.parts)){
          const p=Motion.point(m,part),r=(part==='tail'?12:part==='paws'?14:24)*m.scale;
          areas.push({...circle(p,r),part,memberId:m.id,id:b.id+':'+m.id+':'+part,element:ICE,broken:m.parts[part]===0});
        }
      }
      return areas;
    }
    const getMembers=()=>copy(members.map(({route,routeAt,fallenUntil,nextAt,dodge,dodgeAt,counterUntil,backingOff,...m})=>({
      ...m,fallenRemaining:m.state==='fallen'?Math.max(0,fallenUntil-b.time):0
    })));
    const getProjectiles=()=>balls.map(({q,o,slow,...p})=>({...p}));
    const getHazards=()=>copy(hazards.map(h=>({...h,remaining:Math.max(0,h.spawn+h.life-b.time)})));
    function snapshot(){
      return copy({version:VERSION,id:b.id,kind:b.kind,x:b.x,y:b.y,r:b.r,phase:b.phase,hp:b.hp,maxHp:b.maxHp,element:ICE,
        state:b.state,move:b.move,time:b.time,tick:b.tick,dead:b.dead,suspended:b.suspended,fury,speedMultiplier:speedMult(),
        activeActorCount:actorCount(),members:getMembers(),projectiles:getProjectiles(),cooldowns,
        casts:[...casts.values()].map(q=>({castId:q.castId,id:q.id,stage:q.stage,age:q.age,memberIds:q.plans.map(o=>o.m.id)}))});
    }
    aggregate();
    return Object.assign(b,{update,takeHit,getHurtboxes,getTelegraphs,getHitboxes:()=>copy(boxes),getHazards,
      getObstacles:()=>copy(rocks()),getMembers,getProjectiles,snapshot,cancelMove,startMove,
      getMouth(id){const m=byId(id)||living()[0]||members[0];return Motion.point(m,'mouth');},
      resume(){if(b.dead)return false;b.suspended=false;emit('resume');return true;},
      setEnvironment(next){
        if(b.dead)return false;
        const paused=b.suspended;cancelMove('environmentChange');b.suspended=paused;world=next||{};
        for(const m of living()){m.route=null;Object.assign(m,fitPoint(m,m.r,rocks(),bounds));}
        aggregate();return true;
      },
      interact(e={}){
        const h=parries.get(e.attackId);
        if(e.action!=='parry'||b.dead||b.suspended||!h||h.targetId!==e.playerId)return false;
        parries.delete(e.attackId);emit('parry',{attackId:e.attackId,targetId:e.playerId,memberId:h.memberId,move:h.move});return true;
      }});
  }
  return {VERSION,STEP,MOVES,MEMBER_SPECS,PARTS,TUNING,create,geometry:G,contains,safeContains,fitPoint,pathTo,segDist:segmentDistance};
});
;
// frostotter_vfx.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).FrostotterVFX=factory();
})(globalThis,function(){
  'use strict';
  const TAU=Math.PI*2,ice='145,228,255',white='230,249,255',teal='120,232,209',amber='255,219,161';
  const lavender='194,177,255',ridge='147,247,224';
  const alpha=n=>Math.min(1,Math.max(0,n)),rgba=(c,a)=>'rgba('+c+','+alpha(a)+')';
  function ring(c,x,y,r){c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);}
  function trace(c,s){
    c.beginPath();
    if(s.type==='capsule'){
      const a=Math.atan2(s.y2-s.y,s.x2-s.x);
      c.arc(s.x,s.y,s.r,a+Math.PI/2,a+3*Math.PI/2);
      c.arc(s.x2,s.y2,s.r,a-Math.PI/2,a+Math.PI/2);
    }else if(s.type==='sector'){
      c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,s.angle-s.arc/2,s.angle+s.arc/2);
    }else c.arc(s.x,s.y,s.r,0,TAU);
    c.closePath();
  }
  function glow(c,p,r,hue,strength){
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,rgba(hue,strength));g.addColorStop(.34,rgba(hue,strength*.38));g.addColorStop(1,rgba(hue,0));
    ring(c,p.x,p.y,r);c.fillStyle=g;c.fill();
  }
  function telegraphs(c,b){
    const seen=new Set();
    c.save();
    for(const s of b.getTelegraphs()){
      if(s.move==='pupPile'&&seen.has(s.castId))continue;
      seen.add(s.castId);
      const color=s.safe?teal:s.move==='iceRidge'?ridge:
        s.move==='shardFan'||s.move==='chainSlide'&&s.strike===2?lavender:ice;
      trace(c,s);c.fillStyle=rgba(color,s.active?.26:s.safe?.075:.14+.19*s.progress);c.fill();
      c.strokeStyle=rgba('11,28,53',s.active?.68:.82);c.lineWidth=s.type==='circle'?4.5:3.8;c.stroke();
      c.setLineDash(s.active?[]:s.safe?[5,6]:s.parryable?[2,3]:[9,5]);c.lineDashOffset=-b.time*22;
      c.strokeStyle=rgba(color,s.active?.93:.80);c.lineWidth=s.type==='circle'?2.4:1.65;c.stroke();c.setLineDash([]);
      if(s.type==='circle'&&!s.active){
        ring(c,s.x,s.y,s.r*(.27+.73*s.progress));c.lineWidth=1;c.stroke();
        if(s.move==='iceRidge'){
          c.textAlign='center';c.textBaseline='middle';c.font='600 18px system-ui';
          c.strokeStyle=rgba('11,28,53',.93);c.lineWidth=4;c.strokeText(s.strike,s.x,s.y);
          c.fillStyle=rgba(ridge,.95);c.fillText(s.strike,s.x,s.y);
        }
      }
      if(s.type==='capsule'&&!s.active){
        const f=.17+.74*s.progress,x=s.x+(s.x2-s.x)*f,y=s.y+(s.y2-s.y)*f,a=Math.atan2(s.y2-s.y,s.x2-s.x);
        c.beginPath();c.moveTo(x-Math.cos(a-.64)*12,y-Math.sin(a-.64)*12);c.lineTo(x,y);
        c.lineTo(x-Math.cos(a+.64)*12,y-Math.sin(a+.64)*12);c.stroke();
      }
    }
    c.restore();
  }
  function good(im){return !!im&&(im.naturalWidth||im.width)>0&&im.complete!==false;}
  function slicks(c,b,image){
    c.save();
    for(const s of b.getHazards()){
      const f=Math.min(1,s.remaining*2.2);
      c.save();trace(c,s);c.fillStyle=rgba(ice,.22*f);c.fill();
      c.strokeStyle=rgba(ice,.60*f);c.lineWidth=1.5;c.stroke();c.clip();
      if(s.type==='capsule'){
        const a=Math.atan2(s.y2-s.y,s.x2-s.x),length=Math.hypot(s.x2-s.x,s.y2-s.y);
        c.translate(s.x,s.y);c.rotate(a);
        if(good(image)){
          c.globalAlpha=f*.86;
          for(let x=-s.r;x<length+s.r;x+=104)c.drawImage(image,x,-s.r,104,s.r*2);
        }else for(let i=-2;i<=2;i++){
          c.beginPath();c.moveTo(-s.r,i*s.r*.32);c.lineTo(length+s.r,i*s.r*.32);
          c.strokeStyle=rgba(white,f*(.13+(i+2)*.055));c.lineWidth=1.4;c.stroke();
        }
      }else if(good(image)){
        c.globalAlpha=f*.58;c.drawImage(image,s.x-s.r,s.y-s.r,s.r*2,s.r*2);
      }else{
        ring(c,s.x,s.y,s.r*.68);c.strokeStyle=rgba(white,.44*f);c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  function particles(c,p,r,age,color,strength,n=28){
    for(let i=0;i<n;i++){
      const a=i*2.39996+age*.17,d=r*(.18+i%11/13);
      ring(c,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,1+i%4*.60);
      c.fillStyle=rgba(color,strength*(.39+i%5*.12));c.fill();
    }
  }
  function atlas(c,im,row,p,size,progress,strength){
    if(!good(im))return;
    const cell=(im.naturalWidth||im.width)/4;
    c.save();c.globalAlpha=alpha(strength);
    c.drawImage(im,Math.min(3,Math.floor(progress*4))*cell,row*cell,cell,cell,p.x-size/2,p.y-size/2,size,size);
    c.restore();
  }
  function crystal(c,x,y,length,width,rotation,light){
    c.save();c.translate(x,y);c.rotate(rotation);
    c.beginPath();c.moveTo(-length*.46,0);c.lineTo(-length*.06,-width/2);
    c.lineTo(length*.54,0);c.lineTo(-length*.06,width/2);c.closePath();
    c.fillStyle=light;c.fill();c.strokeStyle=rgba('29,39,81',.82);c.lineWidth=1.5;c.stroke();
    c.beginPath();c.moveTo(-length*.39,0);c.lineTo(length*.43,0);
    c.strokeStyle=rgba(white,.9);c.lineWidth=.85;c.stroke();c.restore();
  }
  function ridgeImpact(c,e,u){
    const s=e.shape,f=1-u;
    glow(c,e,s.r*1.45,ridge,.66*f);
    ring(c,s.x,s.y,s.r*(.30+.70*u));c.strokeStyle=rgba(ridge,.93*f);c.lineWidth=2+2*f;c.stroke();
    for(let i=0;i<7;i++){
      const a=i*2.39996+e.strike,d=s.r*(i%3)*.29;
      crystal(c,s.x+Math.cos(a)*d,s.y+Math.sin(a)*d,s.r*(.46+.5*Math.sin(Math.PI*Math.min(1,u*1.4))),
        s.r*.24,a,rgba(i%2?white:ridge,f*.97));
    }
    particles(c,e,s.r*(.45+.83*u),u*4,ridge,f*.9,19);
  }
  function draw(c,b,cues,image){
    c.save();
    for(const ball of b.getProjectiles()){
      if(ball.move==='shardFan'){
        const x=ball.x-Math.cos(ball.angle)*26,y=ball.y-Math.sin(ball.angle)*26;
        const trail=c.createLinearGradient(x,y,ball.x,ball.y);
        trail.addColorStop(0,rgba(lavender,0));trail.addColorStop(1,rgba(lavender,.87));
        c.beginPath();c.moveTo(x,y);c.lineTo(ball.x,ball.y);c.strokeStyle=trail;c.lineWidth=4;c.stroke();
        glow(c,ball,19,lavender,.62);crystal(c,ball.x,ball.y,ball.r*3,ball.r*1.6,ball.angle,rgba(lavender,1));
        continue;
      }
      glow(c,ball,17,ice,.61);
      ring(c,ball.x,ball.y,ball.r);c.fillStyle='#edfbff';c.fill();
      atlas(c,image,2,ball,26,(b.time*12)%1,.79);
    }
    const members=b.getMembers(),scale=b.config.scale;
    for(const m of members){
      if(m.state!=='active'||!['bellySlide','chainSlide','snowBurrow'].includes(m.move))continue;
      const drift=m.move==='snowBurrow'?11:24;
      const p={x:m.x-Math.cos(m.angle)*drift*m.scale,y:m.y-Math.sin(m.angle)*drift*m.scale};
      if(m.move==='chainSlide'&&!b.getHitboxes().some(h=>h.memberId===m.id&&h.move===m.move))continue;
      glow(c,p,22*m.scale,ice,.51);particles(c,p,21*m.scale,b.time*12,white,.60,13);
      atlas(c,image,3,p,64*m.scale,(b.time*12)%1,.47);
      if(m.move==='snowBurrow'){
        ring(c,m.x,m.y,24*m.scale);c.setLineDash([3,3]);c.lineWidth=1.65;c.strokeStyle=rgba(teal,.78);c.stroke();c.setLineDash([]);
      }
    }
    for(const e of cues){
      const u=(b.time-e.time)/e.life;
      if(u<0||u>=1)continue;
      const f=1-u;
      if(e.type==='move'&&e.move==='tailSlap'){
        for(const s of e.shapes){
          trace(c,s);c.fillStyle=rgba(ice,.25*f);c.fill();c.strokeStyle=rgba(white,.88*f);c.lineWidth=1+4*f;c.stroke();
        }
      }else if(e.type==='impact'&&e.move==='iceRidge'){
        ridgeImpact(c,e,u);
      }else if(e.type==='dodgeStart'){
        const trail={x:e.x+(e.to.x-e.x)*Math.min(u,1)*.5,y:e.y+(e.to.y-e.y)*Math.min(u,1)*.5};
        glow(c,trail,24*scale,teal,.49*f);
        particles(c,trail,(12+15*u)*scale,u*5,white,.78*f,16);
      }else if(e.type==='rallyEnd'){
        for(const p of e.healed){
          glow(c,p,48*scale,teal,.55*f);
          ring(c,p.x,p.y,(10+35*u)*scale);c.strokeStyle=rgba(teal,.87*f);c.lineWidth=2.2;c.stroke();
          particles(c,p,36*scale,u*4,teal,f,18);
        }
      }else{
        const impact=e.type==='impact'||e.type==='slideCrash';
        const r=(e.shape?.r??(impact?48:28))*scale;
        const color=e.type==='slideCrash'?amber:e.move==='shardFan'?lavender:ice;
        glow(c,e,r,ice,.56*f);particles(c,e,r*(.25+.70*u),u*3,color,f);
        if(impact){
          ring(c,e.x,e.y,r*(.16+.84*u));c.strokeStyle=rgba(color,.86*f);c.lineWidth=1+4*f;c.stroke();
        }
        atlas(c,image,impact?1:0,e,r*1.80,u,.68*f);
      }
    }
    c.restore();
  }
  return {VERSION:'1.1.0',trace,ring,glow,rgba,ice,white,teal,amber,good,telegraphs,slicks,draw};
});
;
// frostotter_skin.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./frostotter_motion.js'),require('./frostotter_vfx.js'));
  else (root.BIOHunter??={}).FrostotterSkin=factory(root.BIOHunter.FrostotterMotion,root.BIOHunter.FrostotterVFX);
})(globalThis,function(Motion,VFX){
  'use strict';
  const colors=['#d5eef7','#88d3ef','#e7e5fa'];
  function ellipse(c,x,y,a,z,tone){
    c.beginPath();c.ellipse(x,y,a,z,0,0,Math.PI*2);c.fillStyle=tone;c.fill();
  }
  function fallback(c,m){
    const hue=colors[m.index];
    ellipse(c,0,33,12,13,'#83b5d2');
    ellipse(c,-16,5,7,11,'#85b7d2');ellipse(c,16,5,7,11,'#85b7d2');
    ellipse(c,0,-1,17,31,hue);ellipse(c,0,-26,16,14,hue);
    ellipse(c,-11,-31,5,6,'#a7c8e0');ellipse(c,11,-31,5,6,'#a7c8e0');
    ellipse(c,0,-36,5,4,'#2b4358');
    ellipse(c,-7,-29,2,2,'#233d51');ellipse(c,7,-29,2,2,'#233d51');
  }
  function makeRenderer(image){
    let atlas=null,slick=null,cues=[],session=null,mode='fallback';
    const effects=new Set(['impact','slideCrash','slideStart','rallyEnd','rallyInterrupted','partBreak','memberDown','lastMember','dodgeStart']);
    return {
      setImage(value){image=value;},
      setEffectImages(set={}){atlas=set.snow||set.atlas||null;},
      setEnvironmentImages(set={}){slick=set.slick||null;},
      getEnvironmentImages(){return {slick};},
      observe(b,events){
        if(session!==b){session=b;cues=[];}
        for(const e of events){
          if(e.type==='cancel'){cues=[];continue;}
          if(e.type==='move'&&e.move==='tailSlap'&&e.stage==='active')cues.push({...e,life:.46});
          else if(effects.has(e.type)||e.type==='projectile'&&e.stage==='impact'){
            cues.push({...e,life:e.type==='rallyEnd'?.86:.56});
          }
        }
        cues=cues.filter(e=>b.time-e.time<e.life);
      },
      draw(c,b){
        const members=b.getMembers().sort((a,z)=>a.y-z.y);
        const valid=VFX.good(image),cell=valid?(image.naturalWidth||image.width)/3:0;
        mode=valid?'atlas-three':'fallback';
        for(const m of members){
          const rig=Motion.rig(m);
          c.save();ellipse(c,m.x,m.y,20*m.scale,11*m.scale,'rgba(12,29,53,.36)');
          c.globalAlpha*=rig.alpha;c.translate(rig.x,rig.y);c.rotate(rig.angle);c.scale(rig.sx,rig.sy);
          if(valid)c.drawImage(image,cell*m.index,0,cell,image.naturalHeight||image.height,-53,-53,106,106);
          else fallback(c,m);
          c.restore();
          if(m.hp>0){
            const x=m.x-17*m.scale,y=m.y-48*m.scale-m.height,width=34*m.scale;
            c.fillStyle='#152d43';c.fillRect(x,y,width,3.8);
            c.fillStyle=colors[m.index];c.fillRect(x,y,width*m.hp/m.maxHp,3.8);
            if(m.state==='fallen'){
              VFX.ring(c,m.x,m.y,28*m.scale);c.strokeStyle='#f7d7a2bc';c.setLineDash([3,4]);c.lineWidth=1.8;c.stroke();c.setLineDash([]);
            }
          }
        }
      },
      drawEffects(c,b){VFX.draw(c,b,cues,atlas);},
      getStats(){return {mode,members:3,atlas:VFX.good(atlas),slick:VFX.good(slick),cues:cues.length};}
    };
  }
  function drawObstacles(c,b){
    c.save();
    for(const o of b.getObstacles()){
      if(o.hidden)continue;
      VFX.ring(c,o.x,o.y,o.r);c.fillStyle='#355672';c.fill();
      c.strokeStyle='#bed6e7';c.lineWidth=1.8;c.stroke();
      c.beginPath();c.moveTo(o.x-o.r*.62,o.y+.1*o.r);c.lineTo(o.x-.18*o.r,o.y-o.r*.68);
      c.lineTo(o.x+o.r*.57,o.y-o.r*.26);c.strokeStyle='#6789a2';c.lineWidth=2.2;c.stroke();
    }
    c.restore();
  }
  function drawHazards(c,b,renderer){VFX.slicks(c,b,renderer?.getEnvironmentImages().slick);}
  return {VERSION:'1.1.0',makeRenderer,drawTelegraphs:VFX.telegraphs,drawHazards,drawObstacles};
});
;
// host_adapter.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./frostotter.js'),require('./frostotter_skin.js'));
  else (root.BIOHunter??={}).createFrostotterAdapter=factory(root.BIOHunter.Frostotter,root.BIOHunter.FrostotterSkin);
})(globalThis,function(Core,Skin){
  'use strict';
  return function createFrostotterAdapter(options={}){
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setEffectImages(options.effectImages);renderer.setEnvironmentImages(options.environmentImages);
    const adapter={boss,renderer,update(dt,input){
      const events=boss.update(dt,input);renderer.observe(boss,events);return events;
    },draw(c){
      Skin.drawHazards(c,boss,renderer);Skin.drawObstacles(c,boss);Skin.drawTelegraphs(c,boss);
      renderer.draw(c,boss);renderer.drawEffects(c,boss);
    }};
    for(const method of ['takeHit','getMouth','getMembers','getProjectiles','getHurtboxes','getHitboxes','getTelegraphs',
      'getHazards','getObstacles','snapshot','cancelMove','resume','setEnvironment','startMove','interact']){
      adapter[method]=(...args)=>boss[method](...args);
    }
    return adapter;
  };
});

})();
if (typeof module === 'object' && module.exports) module.exports = globalThis.BIOHunter;
