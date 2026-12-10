(function(){
const module=undefined;
// gloomvulture_geometry.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).GloomvultureGeometry=factory();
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
// gloomvulture_motion.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).GloomvultureMotion=factory();
})(globalThis,function(){
  'use strict';
  const SCALE=.122;
  const REST=Object.freeze({
    origin:[640,688],mouth:[640,95],head:[640,232],crop:[640,388],body:[640,770],
    wingL:[292,662],wingR:[988,662],wingTipL:[133,657],wingTipR:[1147,657]
  });
  const smooth=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
  function attach(b){
    b.motion={gait:0,travel:0,spread:0,bow:0,fall:0,x:b.x,y:b.y};
  }
  function step(b,dt){
    const m=b.motion,distance=Math.hypot(b.x-m.x,b.y-m.y),running=b.state==='active';
    m.gait=(m.gait+distance*.12)%(Math.PI*2);
    m.x=b.x;m.y=b.y;
    const spread=running&&['shadowSwoop','rotDive','gloomCircle','wingBuffet','ashTalon'].includes(b.move)?1:
      b.move==='carrionNight'||b.move==='rotRing'?.7:b.state==='fallen'?-.6:0;
    const bow=b.move==='carrionFeed'?smooth(b.elapsed*2.8):b.move==='beakStab'&&running?.40:0;
    m.travel+=(Math.min(1,distance/(dt*105))-m.travel)*Math.min(1,dt*10);
    m.spread+=(spread-m.spread)*Math.min(1,dt*10);
    m.bow+=(bow-m.bow)*Math.min(1,dt*10);
    m.fall+=(Number(b.state==='fallen')-m.fall)*Math.min(1,dt*12);
  }
  function rig(b){
    const m=b.motion;
    return {x:b.x,y:b.y-b.height,angle:b.angle+Math.PI/2+m.fall*.38,
      scale:b.config.scale,t:b.time,gait:m.gait,travel:m.travel,spread:m.spread,bow:m.bow,fall:m.fall,
      brokenL:b.parts.wingL===0,brokenR:b.parts.wingR===0};
  }
  function mapPoint(r,u,v){
    const [ox,oy]=REST.origin,x=u-ox,y=v-oy;
    const wing=smooth((Math.abs(x)-100)/350)*smooth((v-285)/155)*smooth((1180-v)/250);
    const neck=smooth((625-v)/460)*(1-smooth((Math.abs(x)-72)/238));
    const broken=x<0?r.brokenL:r.brokenR;
    const flap=(36*r.spread+Math.sin(r.t*16+Math.abs(x)*.002)*24*(.16+Math.max(0,r.spread)))*(broken?.41:1);
    const dx=x*(1+.07*r.fall)+Math.sign(x)*(wing*(flap-(broken?33:0)))+
      Math.sin(r.gait)*r.travel*14*neck;
    const dy=y*(1-.22*r.fall)-r.bow*81*neck+wing*flap*.45+Math.sin(r.gait*2)*r.travel*14;
    const k=SCALE*r.scale,c=Math.cos(r.angle),s=Math.sin(r.angle);
    return {x:r.x+(dx*c-dy*s)*k,y:r.y+(dx*s+dy*c)*k};
  }
  function point(b,name){return mapPoint(rig(b),...(REST[name]||REST.origin));}
  return {VERSION:'1.0.0',SCALE,REST,attach,step,rig,mapPoint,point};
});
;
// gloomvulture.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./gloomvulture_geometry.js'),require('./gloomvulture_motion.js'));
  else (root.BIOHunter??={}).Gloomvulture=factory(root.BIOHunter.GloomvultureGeometry,root.BIOHunter.GloomvultureMotion);
})(globalThis,function(Geometry,Motion){
  'use strict';
  const VERSION='1.1.0',STEP=1/120,TAU=Math.PI*2,EPS=1e-7;
  const {point,clamp,distance,direction,offset,contains,safeContains,fitPoint,pathTo,segmentDistance}=Geometry;
  const finite=Number.isFinite,copy=value=>JSON.parse(JSON.stringify(value));
  const validPoint=p=>p&&finite(p.x)&&finite(p.y);
  const circle=(p,r)=>({type:'circle',x:p.x,y:p.y,r});
  const sector=(p,angle,arc,r)=>({type:'sector',x:p.x,y:p.y,angle,arc:arc*Math.PI/180,r});
  const capsule=(from,to,r)=>({type:'capsule',x:from.x,y:from.y,x2:to.x,y2:to.y,r});
  const mixed=Object.freeze(['dark','disease']);
  const spec=(th,element,phase,tele,active,recovery,damage,extra={})=>
    Object.freeze({th,element,phase,tele,active,recovery,damage,...extra});
  const MOVES=Object.freeze({
    beakStab:spec('จิกงับ','disease',1,.65,.15,.75,18,{range:111,parryable:true}),
    wingBuffet:spec('ตบปีก','dark',1,.75,.20,.85,16,{range:124}),
    shadowSwoop:spec('โฉบเงา','dark',1,.90,.35,1.20,22,{range:238}),
    sporeRetch:spec('สำรอกสปอร์','disease',1,.85,.25,1,5,{range:207}),
    carrionFeed:spec('กินซาก','disease',1,1.60,0,.60,0,{solo:true,cooldown:18}),
    nightVeil:spec('ม่านราตรี','dark',2,1,.30,1.10,0,{solo:true,range:104,cooldown:17}),
    ashTalon:spec('กรงเล็บเถ้าคู่','dark',2,.80,.70,1,11,{range:166,cooldown:8.5}),
    rotDive:spec('ดิ่งซาก','dark',2,1.10,.30,1.40,28,{elements:mixed,range:193}),
    rotRing:spec('วงแหวนสปอร์','disease',3,1.10,.25,1.30,24,{range:151,minRange:84,cooldown:13}),
    gloomCircle:spec('วนเงามรณะ','dark',3,1.20,2.40,1.50,12,{solo:true,cooldown:31}),
    carrionNight:spec('เมฆซากราตรี','dark',1,1.30,.30,1.20,0,{elements:mixed,solo:true,cooldown:22})
  });
  const PARTS=Object.freeze({
    wingL:{th:'ปีกซ้าย',element:'dark',hp:420},wingR:{th:'ปีกขวา',element:'dark',hp:420},
    crop:{th:'กระเพาะซาก',element:'disease',hp:520},head:{th:'หัวไร้ขน',element:'disease',hp:null},
    body:{th:'ลำตัว',element:'dark',hp:null}
  });
  const TUNING=Object.freeze({balanceDivisor:.00048,advantage:1.5,splitTime:3,weakTime:6,diseaseLock:8,
    feedThreshold:.92,consumeBoost:.04,respawn:40,fuseThreshold:60,firstBreak:1.15});
  const DEFAULT_BOUNDS={cx:480,cy:312,r:312};
  const TALON_IMPACTS=[.25,.65];

  function create(options={}){
    const config={hp:2600,scale:1,intensity:1,huntAI:true,pressureAI:true,evadeAI:true,deathReason:'retreat',...options.config};
    config.hp=finite(config.hp)&&config.hp>0?config.hp:2600;
    config.scale=finite(config.scale)?clamp(config.scale,.5,2):1;
    config.intensity=finite(config.intensity)?clamp(config.intensity,0,4):1;
    const k=config.scale,hooks=options.hooks||{};
    const bounds={...DEFAULT_BOUNDS,...options.bounds};
    for(const key of ['cx','cy','r'])if(!finite(bounds[key]))bounds[key]=DEFAULT_BOUNDS[key];
    bounds.r=Math.max(110,bounds.r);
    const center=point(bounds.cx,bounds.cy);
    let world=options.world||{},player=null,threats=[],seed=(options.seed??4219)>>>0||1;
    const rocks=()=>[...(world.rocks||[]),...(world.obstacles||[])]
      .filter(o=>validPoint(o)&&finite(o.r)&&o.r>0&&o.solid!==false&&o.kind!=='carcass');
    const b={id:options.id||'gloomvulture',kind:'gloomvulture',elements:mixed,config,bounds,
      x:finite(options.x)?options.x:bounds.cx,y:finite(options.y)?options.y:bounds.cy,
      angle:finite(options.angle)?options.angle:-Math.PI/2,r:42*k,height:0,hp:config.hp,maxHp:config.hp,
      state:'approach',phase:1,elapsed:0,time:0,tick:0,move:null,dead:false,suspended:false,balance:0,
      parts:Object.fromEntries(Object.entries(PARTS).map(([id,p])=>[id,p.hp]))};
    Object.assign(b,fitPoint(b,b.r,rocks(),bounds));
    Motion.attach(b);
    let queue=[],acc=0,serial=0,castSerial=0,hitSerial=0,hazardSerial=0,comboSerial=0;
    let cast=null,combo=null,wait=.38,behavior='idle',goal=null,route=null,nextRoute=0,lastMove=null;
    let hazards=[],boxes=[],nextSporeTick=0,nextBlindTick=0;
    let fallenUntil=0,weakUntil=0,lockUntil=0,splitSide=null,published=0,hitStagger=0,firstBreak=false;
    let refillAt=null,evade=null,nextEvade=0,counterUntil=0,nextCounter=0,strafeSide=1;
    const seenHits=new Set(),seenThreats=new Set(),parries=new Map(),cooldowns={};
    const emit=(type,data={})=>{
      const e={time:b.time,bossId:b.id,eventId:b.id+':event:'+(++serial),x:b.x,y:b.y,...copy(data),type};
      queue.push(e);return e;
    };
    const carcasses=[{angle:Math.PI*.82,depth:.57},{angle:Math.PI*.13,depth:.62},{angle:-Math.PI*.45,depth:.61}]
      .map(({angle,depth},i)=>{
        const home=offset(center,angle,bounds.r*depth);
        return {type:'circle',kind:'carcass',id:b.id+':carcass:'+(i+1),objectId:b.id+':carcass:'+(i+1),
          home,r:23*k,hp:90,maxHp:90,state:'intact',solid:false,fadeAt:0,...fitPoint(home,23*k,rocks(),bounds)};
      });
    const body=()=>point(b.x,b.y);
    const wingDamage=()=>Number(b.parts.wingL===0)+Number(b.parts.wingR===0);
    const huntSpeed=()=>[124,139,153][b.phase-1]*k;
    const alivePlayer=()=>player&&player.alive!==false;
    const sig=id=>b.id+':'+id+':'+(++castSerial);
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;
    }
    function note(set,id,max){
      set.add(id);if(set.size>max)set.delete(set.values().next().value);
    }
    function setBehavior(mode,to=null){
      if(behavior===mode&&((!to&&!goal)||(to&&goal&&distance(to,goal)<20)))return;
      behavior=mode;goal=to?point(to.x,to.y):null;emit('behavior',{behavior:mode,goal});
    }
    function balance(value,reason,force=false){
      b.balance=clamp(value,-100,100);
      if(force||Math.abs(b.balance-published)>=5-EPS||(b.balance===0&&published!==0)){
        published=b.balance;emit('balance',{value:b.balance,reason});
      }
    }
    if(finite(config.initialBalance))balance(clamp(config.initialBalance,-99.99,99.99),'initial',true);
    function phaseCheck(){
      const ratio=b.hp/b.maxHp;
      const next=ratio<=.33?3:ratio<=.66?2:1;
      if(next>b.phase){const from=b.phase;b.phase=next;emit('phase',{from,to:next,phase:next,hp:b.hp});}
    }
    function clearHazards(reason){
      for(const h of hazards)emit('hazardFade',{id:h.id,kind:h.kind,move:h.move,reason,x:h.x,y:h.y});
      hazards=[];boxes=[];nextSporeTick=0;nextBlindTick=0;parries.clear();
    }
    function stopCombo(reason){
      if(combo)emit('comboEnd',{comboId:combo.id,moves:combo.moves,reason});
      combo=null;
    }
    function abort(reason){
      if(cast?.id==='carrionNight'&&!cast.fuseDone)emit('fuseBroken',{castId:cast.castId,reason,bonusApplied:false});
      if(cast?.id==='carrionFeed'&&!cast.fed)emit('feedInterrupted',{castId:cast.castId,objectId:cast.carcass.objectId,reason});
      if(evade)emit('evade',{stage:'cancel',threatId:evade.id,reason});
      evade=null;counterUntil=0;cast=null;b.move=null;b.height=0;route=null;nextRoute=0;
      clearHazards(reason);stopCombo(reason);setBehavior('idle');
    }
    function stagger(reason,duration){
      abort(reason);b.state='stagger';b.elapsed=0;wait=duration;
      emit('stagger',{reason,duration});
    }
    function addHazard(kind,where,r,life,extra={}){
      const h={...circle(where,r),kind,id:b.id+':hazard:'+(++hazardSerial),spawn:b.time,life,...extra};
      hazards.push(h);const {type:shapeType,...data}=h;emit('hazardSpawn',{...data,shapeType});return h;
    }
    function split(){
      splitSide=b.balance<0?'dark':'disease';
      abort('split');b.state='fallen';b.elapsed=0;fallenUntil=b.time+TUNING.splitTime;
      if(splitSide==='dark')weakUntil=b.time+TUNING.weakTime;
      else{
        lockUntil=b.time+TUNING.diseaseLock;
        addHazard('infectionCloud',b,90*k,4,{move:'elementSplit',damage:0,element:'disease',status:'infect'});
      }
      emit('elementSplit',{side:splitSide,duration:TUNING.splitTime,
        wingWeakDuration:splitSide==='dark'?TUNING.weakTime:0,diseaseLockDuration:splitSide==='disease'?TUNING.diseaseLock:0});
      balance(0,'split',true);
    }
    function breakFuse(reason){
      const q=cast;
      q.fuseDone=true;
      const delta=q.fuseSign*15;
      balance(b.balance+delta,'fuseBroken',true);
      emit('fuseBroken',{castId:q.castId,reason,bonusApplied:true,delta,value:b.balance});
      if(Math.abs(b.balance)>=100-EPS)split();else stagger('fuseBroken',1);
    }
    function dropCarcass(o,state){
      o.hp=0;o.state=state;o.fadeAt=b.time+1;
      refillAt??=b.time+TUNING.respawn;
      emit(state==='consumed'?'carcassConsumed':'carcassBroken',{objectId:o.objectId,x:o.x,y:o.y,respawnAfter:refillAt-b.time});
    }
    function hitCarcass(h){
      const o=carcasses.find(o=>o.objectId===h.objectId&&o.state==='intact');
      if(!o||h.damage<=0)return false;
      const damage=Math.min(o.hp,h.damage*(h.element==='fire'?2:1));
      o.hp-=damage;
      emit('carcassHit',{objectId:o.objectId,x:o.x,y:o.y,damage,hp:o.hp,element:h.element||null});
      if(!o.hp){
        dropCarcass(o,'broken');
        if(cast?.id==='carrionFeed'&&cast.carcass===o&&b.state==='windup')stagger('carcassDestroyed',1.5);
      }
      return true;
    }
    function takeHit(h={}){
      if(b.dead||b.suspended||typeof h.id!=='string'||!h.id||seenHits.has(h.id)||!finite(h.damage)||h.damage<0)return false;
      if(h.objectId){
        if(!hitCarcass(h))return false;
        note(seenHits,h.id,4096);return true;
      }
      const fusing=cast?.id==='carrionNight'&&b.state==='windup';
      if(h.kind==='parry'&&(!fusing||(h.castId&&h.castId!==cast.castId)))return false;
      note(seenHits,h.id,4096);
      const part=Object.hasOwn(PARTS,h.part)?h.part:'body';
      const wing=part==='wingL'||part==='wingR';
      const multiplier=(firstBreak?TUNING.firstBreak:1)*(wing&&b.time<weakUntil?1.3:1);
      const damage=Math.min(b.hp,h.damage*multiplier);
      b.hp=Math.max(0,b.hp-damage);
      emit('damageTaken',{id:h.id,part,element:PARTS[part].element,damage,multiplier});
      if(!b.hp){
        abort('death');b.state='calm';b.dead=true;
        emit('death',{reason:config.deathReason==='final'?'final':'retreat'});return true;
      }
      phaseCheck();
      let broken=false;
      if(b.parts[part]>0){
        b.parts[part]=Math.max(0,b.parts[part]-h.damage);
        if(!b.parts[part]){
          broken=true;firstBreak=true;emit('partBreak',{part,name:PARTS[part].th,element:PARTS[part].element});
        }
      }
      if(b.state==='fallen')return true;
      if(h.damage>0){
        const delta=h.damage/(b.maxHp*TUNING.balanceDivisor)*(h.elementAdvantage===true?TUNING.advantage:1);
        balance(b.balance+(PARTS[part].element==='dark'?delta:-delta),'confirmedHit');
      }
      const feeding=cast?.id==='carrionFeed'&&b.state==='windup';
      if(feeding&&part==='head')cast.headDamage+=h.damage;
      if(finite(h.stagger)&&h.stagger>0)hitStagger+=h.stagger;
      const meter=hitStagger>=100;
      if(meter)hitStagger=0;
      if(fusing&&(h.kind==='parry'||h.kind==='heavy'||h.damage>=b.maxHp*.015||h.stagger>=35||broken||meter)){
        breakFuse(h.kind==='parry'?'parry':broken?'partBreak':meter?'stagger':'heavy');
      }else if(Math.abs(b.balance)>=100-EPS)split();
      else if(feeding&&cast.headDamage>=50)stagger('feedHeadHit',1.5);
      else if(broken||meter)stagger(broken?'partBreak':'meter',1.15);
      return true;
    }

    function clearLine(from,to,r,physical=rocks()){
      return distance(center,to)<=bounds.r-r+.01&&physical.every(o=>segmentDistance(o,from,to)>=o.r+r-EPS);
    }
    function limitTravel(from,to,r,physical=rocks()){
      if(clearLine(from,to,r,physical))return to;
      const a=direction(from,to),d=distance(from,to);
      let lo=0,hi=d;
      for(let i=0;i<16;i++){
        const mid=(lo+hi)/2;
        if(clearLine(from,offset(from,a,mid),r,physical))lo=mid;else hi=mid;
      }
      return offset(from,a,lo);
    }
    function featherLane(from,to,r,physical){
      const fit=limitTravel(from,to,r,physical);
      const resolved=hooks.resolveProjectile?.({from:{...from},to:{...fit},radius:r});
      const end=validPoint(resolved)&&distance(from,resolved)<=distance(from,fit)+.01&&clearLine(from,resolved,r,physical)
        ?resolved:fit;
      return {...capsule(from,end,r),feather:true};
    }
    function moveToward(target,speed){
      const from=body(),amount=Math.min(distance(from,target),speed*STEP);
      const fit=limitTravel(from,offset(from,direction(from,target),amount),b.r);
      const resolved=hooks.resolveMovement?.({from:{...from},to:{...fit},radius:b.r});
      const chosen=validPoint(resolved)&&distance(from,resolved)<=distance(from,fit)+.01&&clearLine(from,resolved,b.r)?resolved:fit;
      b.x=chosen.x;b.y=chosen.y;
    }
    function walkTo(target,mode,stop=0){
      if(distance(b,target)<=stop)return true;
      if(!config.huntAI)return false;
      const fit=fitPoint(target,b.r,rocks(),bounds);
      if(!route||b.time>=nextRoute||distance(route.goal,fit)>35){
        const path=pathTo(b,fit,b.r,rocks(),bounds);
        route=path?{...path,goal:fit}:null;nextRoute=b.time+.32;
      }
      if(!route){setBehavior('blocked',fit);return false;}
      if(route.points.length>2&&distance(b,route.points[1])<4)route.points.splice(1,1);
      const next=route.points[1];
      b.angle=direction(b,next);setBehavior(mode,fit);moveToward(next,huntSpeed());
      return distance(b,target)<=stop;
    }
    function canUse(id,force){
      const m=MOVES[id];
      return !!m&&(force||b.phase>=m.phase)&&!(b.time<lockUntil&&(m.element==='disease'||m.elements?.includes('disease')))
        &&(force||(cooldowns[id]??0)<=b.time+EPS)
        &&(force||id!=='carrionNight'||Math.abs(b.balance)>=TUNING.fuseThreshold);
    }
    function inRange(id,d){
      const m=MOVES[id];
      return d>=(m.minRange??0)*k&&d<=m.range*k;
    }
    function nearestCarcass(){
      return carcasses.filter(o=>o.state==='intact').sort((a,z)=>distance(b,a)-distance(b,z))[0];
    }
    function flightPlan(p){
      const playerRadius=p.r||14,physical=rocks(),safe=circle(center,Math.min(155,bounds.r*.52));
      const safeStart=fitPoint(p,playerRadius,physical,bounds);
      const goals=[center];
      for(let i=0;i<12;i++)goals.push(offset(center,i*TAU/12,safe.r*.52));
      const escape=goals.map(g=>fitPoint(g,playerRadius,physical,bounds))
        .filter(g=>distance(g,center)+playerRadius<safe.r)
        .map(g=>({goal:g,path:pathTo(safeStart,g,playerRadius,physical,bounds)}))
        .filter(g=>g.path).sort((a,z)=>a.path.length-z.path.length)[0];
      if(!escape)return null;
      const entryAngle=distance(center,b)>1?direction(center,b):direction(center,p)+Math.PI;
      const maxRadius=bounds.r-b.r-8;
      const orbit=[.69,.61,.77,.54,.85].map(n=>bounds.r*n).filter(r=>r<=maxRadius)
        .map(r=>({r,entry:offset(center,entryAngle,r)}))
        .find(o=>physical.every(rock=>Math.abs(distance(center,rock)-o.r)>rock.r+b.r+1)&&clearLine(b,o.entry,b.r,physical));
      if(!orbit)return null;
      const start=direction(center,p),featherWidth=10*k,outer=bounds.r-Math.max(15,featherWidth+.5),inner=safe.r+featherWidth+3;
      const projectileRocks=physical.filter(o=>o.blocksProjectiles!==false);
      const rows=[0,.5].map(shift=>Array.from({length:12},(_,i)=>{
        const a=start+(i+shift)*TAU/12;
        return featherLane(offset(center,a,outer),offset(center,a,inner),featherWidth,projectileRocks);
      }));
      return {safe:{...safe,safe:true,goal:escape.goal},orbit,entryAngle,rows,
        duration:Math.ceil(Math.max(1.20,escape.path.length/180+.28,distance(b,orbit.entry)/(230*k))/STEP)*STEP};
    }
    function startMove(id,p=player,force=false){
      if(b.dead||b.suspended||b.state!=='approach'||!validPoint(p)||!canUse(id,force))return false;
      const m=MOVES[id],origin=body(),aim=direction(origin,p);
      const food=id==='carrionFeed'?nearestCarcass():null;
      if(id==='carrionFeed'&&(!food||distance(b,food)>63*k))return false;
      const flight=id==='gloomCircle'?flightPlan(p):null;
      if(id==='gloomCircle'&&!flight){
        if(!force)cooldowns[id]=b.time+3;
        emit('moveDeferred',{move:id,reason:'noSafeRoute'});return false;
      }
      const reach=id==='shadowSwoop'?(240-36*wingDamage())*k:id==='rotDive'?184*k:id==='ashTalon'?112*k:0;
      const travel=Math.max(0,distance(origin,p)-(id==='ashTalon'?64*k:0));
      const landing=reach?limitTravel(origin,offset(origin,aim,Math.min(reach,travel)),b.r):null;
      const pools=id==='sporeRetch'?Array.from({length:b.parts.crop===0?1:3},(_,i)=>{
        const shift=b.parts.crop===0?0:(i-1)*.47;
        return circle(fitPoint(offset(origin,aim+shift,clamp(distance(origin,p),55*k,200*k)),14,[],bounds),50*k);
      }):[];
      const duration=flight?.duration??(food&&b.parts.crop===0?2.10:m.tele);
      cast={id,m,castId:sig('cast'),origin,aim,landing,pools,flight,duration,carcass:food,headDamage:0,
        fired:false,fuseSign:Math.sign(b.balance)||1,fuseDone:false,steps:new Set(),lastHit:-Infinity,strike:0};
      if(m.cooldown)cooldowns[id]=b.time+m.cooldown;
      player=p;b.angle=food?direction(b,food):aim;b.move=id;b.state='windup';b.elapsed=0;route=null;
      setBehavior(id==='carrionFeed'?'feeding':'attack');
      emit('move',{move:id,stage:'windup',castId:cast.castId,strike:1,duration});
      if(food)emit('feedStart',{castId:cast.castId,objectId:food.objectId,x:food.x,y:food.y,duration});
      if(id==='carrionNight')emit('fuseStart',{castId:cast.castId,side:cast.fuseSign<0?'dark':'disease',value:b.balance,duration});
      return true;
    }
    function shapes(q){
      switch(q.id){
        case 'beakStab':return [sector(q.origin,q.aim,70,100*k)];
        case 'wingBuffet':return [sector(q.origin,q.aim,140,120*k)];
        case 'shadowSwoop':return [capsule(q.origin,q.landing,22*k)];
        case 'sporeRetch':return q.pools;
        case 'carrionFeed':return [{...circle(q.carcass,35*k),safe:true,objectId:q.carcass.objectId}];
        case 'nightVeil':return [circle(q.origin,(wingDamage()?82.5:110)*k)];
        case 'ashTalon':return [-1,1].map((side,i)=>({...sector(q.landing,q.aim+side*.33,94,83*k),strike:i+1}));
        case 'rotDive':return [circle(q.landing,90*k)];
        case 'rotRing':{
          const inner=Math.max(84*k,b.r+36);
          return [{...circle(q.origin,154*k),type:'ring',inner},{...circle(q.origin,inner-2*k),safe:true}];
        }
        case 'gloomCircle':return [...q.flight.rows[q.strike],q.flight.safe];
        case 'carrionNight':return [{...circle(q.origin,105*k),safe:true,vision:true}];
        default:return [];
      }
    }
    function hit(move,m,castId,shape,damage,extra={}){
      return emit('hit',{targetId:player.id||'player',attackId:b.id+':attack:'+(++hitSerial),castId,move,
        element:m.element,...(m.elements?{elements:m.elements}:{}),damage:damage*config.intensity,
        parryable:!!m.parryable,unblockable:false,x:player.x,y:player.y,shape,...extra});
    }
    function attack(q,shape,step,extras={}){
      boxes.push({...shape,move:q.id,castId:q.castId,damage:q.m.damage*config.intensity,element:q.m.element,parryable:!!q.m.parryable});
      if(!alivePlayer()||player.invulnerable||!contains(shape,player)||q.steps.has(step)||b.time-q.lastHit<.35-EPS)return false;
      q.steps.add(step);q.lastHit=b.time;
      const e=hit(q.id,q.m,q.castId,shape,q.m.damage,extras);
      if(e.parryable)parries.set(e.attackId,e);
      return true;
    }
    function spores(q,shape){
      addHazard('sporePool',shape,shape.r,5,{move:q.id,castId:q.castId,damage:5,element:'disease',status:'infect',
        armedAt:b.time+(q.id==='rotDive'?.60:0)});
    }
    function activate(q){
      const readyShapes=shapes(q);
      b.state='active';b.elapsed=0;
      emit('move',{move:q.id,stage:'active',castId:q.castId,strike:1,duration:q.m.active,shapes:readyShapes});
      if(q.id==='carrionNight'){
        q.fuseDone=true;balance(0,'fuseEnd',true);
        addHazard('carrionNight',center,bounds.r,6,{move:q.id,castId:q.castId,damage:0,element:'dark',visionRadius:160});
        emit('fuseEnd',{castId:q.castId,visionRadius:160,duration:6});
      }
      if(q.id==='carrionFeed'){
        const o=q.carcass;
        q.fed=true;dropCarcass(o,'consumed');
        const heal=Math.min(b.maxHp-b.hp,b.maxHp*TUNING.consumeBoost);
        b.hp+=heal;balance(b.balance+25,'carrionFeed',true);
        emit('feedEnd',{castId:q.castId,objectId:o.objectId,x:o.x,y:o.y,heal,hp:b.hp});
        if(b.balance>=100-EPS)split();
      }
    }
    function activeStrike(q){
      if(q.id==='ashTalon'){
        const leap=.20,d=distance(q.origin,q.landing);
        if(b.elapsed<=leap+EPS)moveToward(q.landing,d/leap);
        b.height=Math.sin(Math.PI*clamp(b.elapsed/leap,0,1))*13*k;
        if(q.strike<TALON_IMPACTS.length&&b.elapsed>=TALON_IMPACTS[q.strike]-EPS){
          if(distance(b,q.landing)>.5*k){
            q.strike=TALON_IMPACTS.length;
            emit('moveBlocked',{move:q.id,castId:q.castId,reason:'landingUnreachable'});
            return;
          }
          const s=shapes(q)[q.strike];
          b.angle=s.angle;attack(q,s,q.strike);
          emit('talonStrike',{move:q.id,castId:q.castId,strike:s.strike,shape:s,x:s.x,y:s.y});
          q.strike++;
        }
        return;
      }
      if(q.id==='gloomCircle'){
        const a=q.flight.entryAngle+b.elapsed/q.m.active*TAU*2;
        const goal=offset(center,a,q.flight.orbit.r);
        const orbitSpeed=q.flight.orbit.r*TAU*2/q.m.active;
        moveToward(goal,orbitSpeed+55*k);b.angle=a+Math.PI/2;b.height=(10+4*Math.sin(b.elapsed*12))*k;
        const row=q.strike;
        if(row<2&&b.elapsed>=(row===0?.98:2.18)-EPS){
          const lanes=q.flight.rows[row];
          for(const s of lanes)attack(q,s,row);
          emit('featherVolley',{move:q.id,castId:q.castId,row:row+1,shapes:lanes});
          q.strike++;
        }
        return;
      }
      if(q.id==='shadowSwoop'||q.id==='rotDive'){
        const before=body(),d=distance(q.origin,q.landing),duration=q.id==='rotDive'?.20:q.m.active;
        moveToward(q.landing,d/duration);
        b.height=Math.sin(Math.PI*clamp(b.elapsed/duration,0,1))*16*k;
        if(q.id==='shadowSwoop')attack(q,capsule(before,b,22*k),'swoop');
        if(q.id==='rotDive'&&!q.fired&&b.elapsed>=duration-EPS){
          q.fired=true;const s=shapes(q)[0];
          attack(q,s,'dive');spores(q,circle(s,50*k));
          emit('impact',{move:q.id,castId:q.castId,x:s.x,y:s.y,shape:s});
        }
        return;
      }
      if(q.fired||b.elapsed<.025-EPS)return;
      q.fired=true;
      const s=shapes(q)[0];
      if(q.id==='beakStab')attack(q,s,'beak',{status:'infect',statusT:1.4});
      else if(q.id==='wingBuffet'){
        const push=95*k*(1-.15*wingDamage());
        attack(q,s,'wings',{knockback:{x:Math.cos(q.aim)*push,y:Math.sin(q.aim)*push,duration:.36}});
      }else if(q.id==='sporeRetch')for(const o of q.pools)spores(q,o);
      else if(q.id==='nightVeil')addHazard('nightVeil',s,s.r,5,{move:q.id,castId:q.castId,damage:0,element:'dark',status:'blind'});
      else if(q.id==='rotRing'){
        attack(q,s,'ring',{status:'infect',statusT:2.1});
        emit('impact',{move:q.id,castId:q.castId,x:s.x,y:s.y,shape:s});
      }
    }
    function terrain(){
      for(const h of hazards.slice()){
        if(b.time<h.spawn+h.life-EPS)continue;
        hazards=hazards.filter(o=>o!==h);
        emit('hazardFade',{id:h.id,kind:h.kind,move:h.move,reason:'expired',x:h.x,y:h.y});
      }
      for(const o of carcasses){
        if(o.state!=='intact'&&o.state!=='empty'&&b.time>=o.fadeAt-EPS)o.state='empty';
      }
      if(refillAt!==null&&b.time>=refillAt-EPS){
        const o=carcasses.find(o=>o.state==='empty');
        if(o){
          Object.assign(o,fitPoint(o.home,o.r,rocks(),bounds));
          o.state='intact';o.hp=o.maxHp;emit('carcassSpawn',{objectId:o.objectId,x:o.x,y:o.y,hp:o.hp});
        }
        refillAt=carcasses.some(o=>o.state!=='intact')?b.time+TUNING.respawn:null;
      }
      if(!alivePlayer()||player.invulnerable)return;
      const covering=hazards.filter(h=>h.status&&(h.armedAt??0)<=b.time+EPS&&contains(h,player));
      const infectious=covering.filter(h=>h.status==='infect').sort((a,z)=>z.damage-a.damage)[0];
      if(infectious&&b.time>=nextSporeTick-EPS){
        nextSporeTick=b.time+1;
        hit(infectious.move,infectious,infectious.castId??infectious.id,infectious,infectious.damage,{status:'infect',statusT:1.6,kind:infectious.kind});
      }
      const blind=covering.find(h=>h.status==='blind');
      if(blind&&b.time>=nextBlindTick-EPS){
        nextBlindTick=b.time+.5;
        hit(blind.move,blind,blind.castId,blind,0,{status:'blind',statusT:.58,kind:'nightVeil'});
      }
    }
    function finishMove(){
      emit('moveEnd',{move:cast.id,castId:cast.castId});cast=null;b.move=null;b.height=0;b.elapsed=0;
      b.state='approach';
      if(combo&&combo.index+1<combo.moves.length){
        b.state='link';wait=[.45,.38,.30][b.phase-1];setBehavior('recover');
        emit('comboLink',{comboId:combo.id,index:combo.index,duration:wait});
      }else{
        stopCombo('complete');wait=[.9,.7,.5][b.phase-1];setBehavior('idle');
      }
    }
    function moveTick(){
      const q=cast;
      b.elapsed+=STEP;
      if(b.state==='windup'){
        if(q.flight){
          moveToward(q.flight.orbit.entry,230*k);
          b.angle=direction(center,q.flight.orbit.entry)+Math.PI/2;
        }
        if(b.elapsed>=q.duration-EPS)activate(q);
      }
      if(cast!==q)return;
      if(b.state==='active'){
        activeStrike(q);
        if(b.elapsed>=q.m.active-EPS){
          b.state='recovery';b.elapsed=0;b.height=0;setBehavior('recover');
          emit('move',{move:q.id,stage:'recover',castId:q.castId,duration:q.m.recovery});
        }
      }else if(b.state==='recovery'&&b.elapsed>=q.m.recovery-EPS)finishMove();
    }
    function tryEvade(){
      if(!config.evadeAI||b.time<nextEvade||combo)return false;
      const danger=threats.find(t=>!seenThreats.has(t.id)&&t.timeToImpact>=.32&&t.timeToImpact<=1.2&&contains(t.shape,b,b.r*.52));
      if(!danger)return false;
      note(seenThreats,danger.id,256);
      if(random()>=.62)return false;
      const backwards=direction(danger.shape,b);
      const n=82*k*(1-.15*wingDamage());
      const choices=[Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,0].map(a=>offset(b,backwards+a,n));
      const target=choices.find(p=>clearLine(b,p,b.r)&&threats.every(t=>!contains(t.shape,p,b.r*.52)));
      if(!target)return false;
      evade={id:danger.id,target,start:body(),age:0,active:false};
      nextEvade=b.time+5.5;b.state='evade';b.elapsed=0;setBehavior('evade',target);
      emit('evade',{stage:'windup',threatId:evade.id,to:target,duration:.18,cooldown:5.5});return true;
    }
    function evadeTick(){
      evade.age+=STEP;
      if(evade.age>=.18-EPS&&evade.age<.48-EPS){
        if(!evade.active){
          evade.active=true;b.angle=direction(b,evade.target);
          emit('evade',{stage:'active',threatId:evade.id,duration:.30});
        }
        moveToward(evade.target,distance(evade.start,evade.target)/(.30-STEP));
        b.height=Math.sin(Math.PI*clamp((evade.age-.18)/.30,0,1))*7*k;
      }else if(evade.age>=.48-EPS)b.height=0;
      if(evade.age>=.88-EPS){
        if(evade.active&&distance(b,evade.start)>22*k)counterUntil=b.time+.80;
        emit('evade',{stage:'end',threatId:evade.id});evade=null;b.state='approach';b.elapsed=0;wait=.15;setBehavior('idle');
      }
    }
    function pursue(){
      const vx=finite(player.vx)?player.vx:0,vy=finite(player.vy)?player.vy:0;
      const speed=Math.hypot(vx,vy),lead=Math.min(1,180/(speed||1))*(b.phase===1?.22:.38);
      const ahead=fitPoint(point(player.x+vx*lead,player.y+vy*lead),player.r||14,rocks(),bounds);
      const target=offset(ahead,direction(ahead,b),86*k);
      walkTo(target,speed>=35?'intercept':'pursue',8*k);
    }
    function strafe(d){
      if(!config.huntAI||b.phase===1||counterUntil>b.time||d<72*k||d>153*k)return;
      const aim=direction(b,player),physical=rocks();
      const step=side=>offset(b,aim+side*Math.PI/2,40*k);
      if(!clearLine(b,step(strafeSide),b.r,physical))strafeSide=-strafeSide;
      const target=step(strafeSide);
      if(!clearLine(b,target,b.r,physical))return;
      b.angle=aim;setBehavior('strafe',target);moveToward(target,huntSpeed()*.68);
    }
    function tryCounter(d){
      if(b.time>counterUntil||b.time<nextCounter||d>165*k)return false;
      const reply=['ashTalon','beakStab','wingBuffet'].find(id=>canUse(id)&&inRange(id,d));
      if(!reply||!startMove(reply))return false;
      counterUntil=0;nextCounter=b.time+6;
      setBehavior('counterattack');emit('counterAttack',{move:reply,castId:cast.castId});
      return true;
    }
    function decide(){
      const d=distance(b,player);
      if(tryCounter(d))return;
      if(canUse('carrionNight')&&startMove('carrionNight'))return;
      const food=canUse('carrionFeed')&&b.hp<=b.maxHp*TUNING.feedThreshold?nearestCarcass():null;
      if(food){
        if(distance(b,food)>63*k){
          if(config.huntAI){
            walkTo(food,'seekCarcass',63*k);
            if(behavior==='seekCarcass')return;
          }
        }
        if(startMove('carrionFeed'))return;
      }
      if(d<=MOVES.nightVeil.range*k&&canUse('nightVeil')&&startMove('nightVeil'))return;
      if(b.phase===3&&b.time>=2&&canUse('gloomCircle')&&startMove('gloomCircle'))return;
      const eligible=Object.keys(MOVES).filter(id=>!MOVES[id].solo&&canUse(id)&&inRange(id,d));
      if(!eligible.length){
        pursue();return;
      }
      const preference=d<105*k?['beakStab','wingBuffet','ashTalon','rotRing']:
        ['shadowSwoop','sporeRetch','rotDive','ashTalon','rotRing'];
      const options=eligible.filter(id=>preference.includes(id)&&id!==lastMove);
      const choices=options.length?options:eligible;
      const lead=choices[Math.floor(random()*choices.length)];
      lastMove=lead;
      if(!startMove(lead))return;
      const rest=eligible.filter(id=>id!==lead);
      if(config.pressureAI&&rest.length){
        if(rest.length>1&&random()>.5)rest.reverse();
        const list=[lead,...rest.slice(0,b.phase===1?1:2)];
        combo={id:b.id+':combo:'+(++comboSerial),moves:list,index:0};
        emit('comboStart',{comboId:combo.id,moves:list});
        emit('comboStep',{comboId:combo.id,index:0,move:lead});
      }
    }
    function tick(manual){
      b.time=++b.tick*STEP;boxes=[];
      if(b.dead)return;
      for(const [id,e] of parries)if(b.time-e.time>2)parries.delete(id);
      if(b.balance!==0&&b.state!=='fallen'){
        const next=Math.max(0,Math.abs(b.balance)-STEP*(b.phase===3?2:3));
        balance(Math.sign(b.balance)*next,'regen');
      }
      if(cast)moveTick();
      else if(evade)evadeTick();
      else if(b.state==='fallen'){
        b.elapsed+=STEP;
        if(b.time>=fallenUntil-EPS){
          b.state='approach';b.elapsed=0;wait=.30;emit('splitEnd',{side:splitSide});
        }
      }else{
        wait-=STEP;
        if(b.state==='stagger'&&wait<=EPS){b.state='approach';b.elapsed=0;wait=.20;}
        if(b.state==='link'&&wait<=EPS){
          b.state='approach';
          const index=(combo?.index??0)+1,id=combo?.moves[index];
          if(!manual&&id&&alivePlayer()&&inRange(id,distance(b,player))&&startMove(id)){
            combo.index=index;emit('comboStep',{comboId:combo.id,index,move:id});
          }else{stopCombo('outOfRange');wait=.60;}
        }else if(b.state==='approach'&&!manual&&alivePlayer()&&!tryEvade()){
          if(wait<=EPS)decide();
          else if(!combo){
            const d=distance(b,player);
            if(d>178*k)pursue();else strafe(d);
          }
        }
      }
      terrain();Motion.step(b,STEP);
    }
    function cancelMove(reason='hostCancel'){
      if(b.dead)return false;
      const fallen=b.state==='fallen';
      abort(reason);
      b.suspended=['sceneExit','targetDefeated'].includes(reason);
      if(!fallen){b.state='stagger';b.elapsed=0;wait=.8;}
      emit('cancel',{reason,suspended:b.suspended});return true;
    }
    function update(dt,input={}){
      if(input.world)world=input.world;
      if(validPoint(input.player))player=input.player;
      threats=(Array.isArray(input.threats)?input.threats:[]).slice(0,16).filter(t=>
        t?.hostile!==false&&typeof t?.id==='string'&&finite(t.timeToImpact)&&t.timeToImpact>=0&&t.timeToImpact<=2&&
        validPoint(t.shape)&&finite(t.shape.r)&&t.shape.r>0&&t.shape.r<=2000&&
        (['circle','sector','capsule'].includes(t.shape.type)||
          t.shape.type==='ring'&&finite(t.shape.inner)&&t.shape.inner>=0&&t.shape.inner<t.shape.r));
      if(player?.alive===false&&!b.dead&&!b.suspended)cancelMove('targetDefeated');
      if(finite(dt)&&dt>0&&!b.suspended){
        acc+=clamp(dt,.004,.25);
        while(acc>=STEP-EPS){acc-=STEP;tick(!!input.manual);}
      }
      const out=queue;queue=[];return out;
    }
    function getTelegraphs(){
      if(!cast||!['windup','active'].includes(b.state))return [];
      const q=cast,active=b.state==='active',flight=!!q.flight;
      if(q.id==='ashTalon'){
        return shapes(q).filter(s=>s.strike>q.strike).map(s=>{
          const impact=TALON_IMPACTS[s.strike-1],remaining=(active?0:q.duration)+impact-b.elapsed;
          return {...s,move:q.id,castId:q.castId,locked:true,safe:false,active:false,parryable:false,
            progress:clamp(1-remaining/(q.duration+impact),0,1),timeToImpact:Math.max(0,remaining)};
        });
      }
      const rowPending=flight&&active&&q.strike<2;
      if(flight&&active&&!rowPending)return copy([{...q.flight.safe,move:q.id,castId:q.castId,
        progress:1,timeToImpact:0,locked:true,active:true,parryable:false}]);
      const remaining=rowPending?(q.strike===0?.98:2.18)-b.elapsed:q.duration-b.elapsed;
      return copy(shapes(q).map(s=>({...s,move:q.id,castId:q.castId,locked:true,safe:!!s.safe,
        active:active&&!rowPending,parryable:!!q.m.parryable,strike:flight?q.strike+1:1,
        progress:active?(rowPending?clamp(1-remaining/1.2,0,1):1):clamp(b.elapsed/q.duration,0,1),
        timeToImpact:active&&!rowPending?0:Math.max(0,remaining)})));
    }
    function getHurtboxes(){
      if(b.dead)return [];
      return [['head',19],['wingL',22],['wingR',22],['crop',22],['body',36]]
        .map(([part,r])=>({...circle(Motion.point(b,part),r*k),id:b.id+':'+part,part,element:PARTS[part].element,
          broken:b.parts[part]===0,weak:part.startsWith('wing')&&b.time<weakUntil}));
    }
    const getCarcasses=()=>carcasses.filter(o=>o.state!=='empty')
      .map(({home,fadeAt,...o})=>({...o,remaining:o.state==='intact'?null:Math.max(0,fadeAt-b.time)}));
    function snapshot(){
      return copy({version:VERSION,id:b.id,kind:b.kind,x:b.x,y:b.y,r:b.r,height:b.height,angle:b.angle,
        time:b.time,tick:b.tick,elapsed:b.elapsed,state:b.state,phase:b.phase,hp:b.hp,maxHp:b.maxHp,
        move:b.move,castId:cast?.castId??null,combo,dead:b.dead,suspended:b.suspended,balance:b.balance,
        parts:b.parts,cooldowns,refillAt,carcasses:getCarcasses(),behavior:{mode:behavior,goal,nextEvade,nextCounter,evade},
        splitState:{side:splitSide,fallenRemaining:Math.max(0,fallenUntil-b.time),wingWeakRemaining:Math.max(0,weakUntil-b.time),
          diseaseLockRemaining:Math.max(0,lockUntil-b.time)}});
    }
    return Object.assign(b,{update,takeHit,getHurtboxes,getTelegraphs,getHitboxes:()=>copy(boxes),
      getHazards:()=>copy(hazards.map(h=>({...h,remaining:Math.max(0,h.spawn+h.life-b.time)}))),
      getObstacles:()=>copy([...rocks(),...getCarcasses()]),snapshot,cancelMove,startMove,getMouth:()=>Motion.point(b,'mouth'),
      resume(){if(b.dead)return false;b.suspended=false;emit('resume');return true;},
      setEnvironment(next){
        cancelMove('environmentChange');world=next||{};route=null;
        Object.assign(b,fitPoint(b,b.r,rocks(),bounds));
        for(const o of carcasses)Object.assign(o,fitPoint(o.home,o.r,rocks(),bounds));
      },
      interact(e={}){
        if(e.action==='hitObject')return takeHit(e.hit??e);
        const pending=parries.get(e.attackId);
        if(e.action!=='parry'||!pending||pending.targetId!==e.playerId||b.dead||b.suspended)return false;
        parries.delete(e.attackId);emit('parry',{attackId:e.attackId,targetId:e.playerId,move:pending.move});return true;
      }});
  }
  return {VERSION,STEP,MOVES,PARTS,TUNING,create,contains,safeContains,fitPoint,pathTo,segDist:segmentDistance,geometry:Geometry};
});
;
// gloomvulture_mesh.js
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./gloomvulture_motion.js'));else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.GloomvultureMesh=factory(root.BIOHunter.GloomvultureMotion);}})(typeof globalThis!=='undefined'?globalThis:this,function(Motion){
'use strict';
const xs=Array.from({length:9},(_,i)=>i*160),ys=Array.from({length:11},(_,i)=>i*128),vertices=ys.flatMap(y=>xs.map(x=>({x,y}))),faces=[];
for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){const a=j*xs.length+i,z=a+1,c=a+xs.length,d=c+1;faces.push([a,z,d],[a,d,c]);}
function jacobian(uv,p){const [a,z,c]=uv,[u,v,w]=p,den=(z.x-a.x)*(c.y-a.y)-(c.x-a.x)*(z.y-a.y);return((v.x-u.x)*(w.y-u.y)-(w.x-u.x)*(v.y-u.y))/den;}
function triangle(ctx,image,uv,p){const [u0,u1,u2]=uv,[p0,p1,p2]=p,du1=u1.x-u0.x,dv1=u1.y-u0.y,du2=u2.x-u0.x,dv2=u2.y-u0.y,den=du1*dv2-du2*dv1,dx1=p1.x-p0.x,dy1=p1.y-p0.y,dx2=p2.x-p0.x,dy2=p2.y-p0.y,a=(dx1*dv2-dx2*dv1)/den,c=(dx2*du1-dx1*du2)/den,b=(dy1*dv2-dy2*dv1)/den,d=(dy2*du1-dy1*du2)/den,e=p0.x-a*u0.x-c*u0.y,f=p0.y-b*u0.x-d*u0.y,cx=(p0.x+p1.x+p2.x)/3,cy=(p0.y+p1.y+p2.y)/3;
 ctx.save();ctx.beginPath();p.forEach((q,i)=>{const prev=p[(i+2)%3],next=p[(i+1)%3],la=Math.hypot(q.x-prev.x,q.y-prev.y)||1,lz=Math.hypot(next.x-q.x,next.y-q.y)||1,n1={x:(q.y-prev.y)/la,y:-(q.x-prev.x)/la},n2={x:(next.y-q.y)/lz,y:-(next.x-q.x)/lz},den=Math.max(.005,1+n1.x*n2.x+n1.y*n2.y),dx=(n1.x+n2.x)*.65/den,dy=(n1.y+n2.y)*.65/den,x=q.x+dx,y=q.y+dy;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(image,0,0,image.width,image.height,0,0,1280,1280);ctx.restore();}
function makeRenderer(image,canvasFactory){let stats={triangles:0,inverted:0,minJacobian:0,mode:'gloomvulture-deformation'},surface=null;const factory=canvasFactory||(()=>typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(1,1));return{draw(ctx,rig){const points=vertices.map(v=>Motion.mapPoint(rig,v.x,v.y));if(!surface)surface=factory();const side=Math.ceil(480*rig.scale+64),quality=2,x=rig.x-side/quality/2,y=rig.y-side/quality/2;if(surface.width!==side){surface.width=side;surface.height=side;}const target=surface.getContext('2d');target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,side,side);target.setTransform(quality,0,0,quality,-x*quality,-y*quality);target.globalCompositeOperation='source-over';stats={triangles:0,inverted:0,minJacobian:Infinity,mode:'gloomvulture-deformation'};for(const ids of faces){const uv=ids.map(i=>vertices[i]),p=ids.map(i=>points[i]),j=jacobian(uv,p);if(!Number.isFinite(j))continue;stats.minJacobian=Math.min(stats.minJacobian,j);if(j<=0){stats.inverted++;continue;}triangle(target,image,uv,p);stats.triangles++;}ctx.drawImage(surface,x,y,side/quality,side/quality);},getStats:()=>({...stats}),layout:{sourceSize:[1280,1280],vertices,faces,rest:Motion.REST,renderScale:Motion.SCALE}};}
return{VERSION:'1.0.0',makeRenderer,vertices,faces,jacobian};
});
;
// gloomvulture_vfx.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./gloomvulture.js'));
  else (root.BIOHunter??={}).GloomvultureVFX=factory(root.BIOHunter.Gloomvulture);
})(globalThis,function(Core){
  'use strict';
  const TAU=Math.PI*2,dark='201,166,252',rot='213,235,122',ash='237,221,198',safe='153,224,215';
  const clamp=n=>Math.max(0,Math.min(1,n));
  const rgba=(color,alpha)=>'rgba('+color+','+clamp(alpha)+')';
  const ring=(c,x,y,r)=>{c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);};
  function trace(c,s){
    c.beginPath();
    if(s.type==='capsule'){
      const a=Math.atan2(s.y2-s.y,s.x2-s.x);
      c.arc(s.x,s.y,s.r,a+Math.PI/2,a+3*Math.PI/2);
      c.arc(s.x2,s.y2,s.r,a-Math.PI/2,a+Math.PI/2);
    }else if(s.type==='sector'){
      c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,s.angle-s.arc/2,s.angle+s.arc/2);
    }else if(s.type==='ring'){
      c.arc(s.x,s.y,s.r,0,TAU);
      c.moveTo(s.x+s.inner,s.y);c.arc(s.x,s.y,s.inner,0,TAU,true);
    }else c.arc(s.x,s.y,s.r,0,TAU);
    c.closePath();
  }
  function glow(c,p,r,color,alpha){
    const gradient=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    gradient.addColorStop(0,rgba(color,alpha));gradient.addColorStop(.38,rgba(color,alpha*.38));
    gradient.addColorStop(1,rgba(color,0));
    ring(c,p.x,p.y,r);c.fillStyle=gradient;c.fill();
  }
  const colorOf=move=>Core.MOVES[move]?.elements?ash:Core.MOVES[move]?.element==='disease'?rot:dark;
  function telegraphs(c,b){
    c.save();
    for(const s of b.getTelegraphs()){
      const guaranteed=s.safe&&(s.move==='gloomCircle'||s.move==='rotRing');
      const tone=guaranteed?safe:colorOf(s.move);
      const delay=s.move==='ashTalon'&&s.strike===2?.60:1;
      trace(c,s);c.fillStyle=rgba(tone,guaranteed?.10:s.safe?.035:s.active?.25:(.09+.12*s.progress)*delay);c.fill();
      c.setLineDash(s.active?[]:guaranteed?[5,4]:s.parryable?[2,3]:[9,5]);
      c.lineDashOffset=-b.time*24;c.strokeStyle=rgba(tone,s.active?.95:.82*delay);
      c.lineWidth=guaranteed?2.6:s.feather?1.2:2.1;c.stroke();c.setLineDash([]);
      if(s.type==='circle'&&!s.active&&!guaranteed){
        ring(c,s.x,s.y,s.r*(.21+.79*s.progress));c.strokeStyle=rgba(tone,.45);c.lineWidth=1;c.stroke();
      }
      if(s.type==='capsule'&&!s.active){
        const u=.15+.76*s.progress,dx=s.x2-s.x,dy=s.y2-s.y,x=s.x+dx*u,y=s.y+dy*u;
        glow(c,{x,y},s.feather?13:29,tone,.46);
      }
    }
    c.restore();
  }
  function flecks(c,p,count,radius,age,color,alpha=1){
    for(let i=0;i<count;i++){
      const a=i*2.39996+age*.6,d=radius*(.18+(i%13)/15)*(.68+.32*Math.sin(age*.7+i));
      const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
      ring(c,x,y,1.1+i%5*.40);c.fillStyle=rgba(color,alpha*(.40+i%4*.16));c.fill();
    }
  }
  function hazards(c,b){
    c.save();
    for(const h of b.getHazards()){
      if(h.kind==='carrionNight')continue;
      const fade=Math.min(1,h.remaining*2.8),mist=h.kind==='nightVeil',tone=mist?dark:rot;
      glow(c,h,h.r,mist?'14,9,28':'118,139,34',fade*(mist?1:.67));
      ring(c,h.x,h.y,h.r);c.fillStyle=rgba(mist?'23,15,43':'87,103,27',fade*(mist?.66:.19));c.fill();
      c.setLineDash(mist?[]:[3,6]);c.strokeStyle=rgba(tone,fade*(mist?.66:.77));c.lineWidth=mist?2.2:1.45;c.stroke();c.setLineDash([]);
      flecks(c,h,mist?15:28,h.r*.99,b.time-h.spawn,tone,fade*(mist?.27:.74));
    }
    c.restore();
  }
  function vision(c,b,viewer){
    const effect=b.getHazards().find(h=>h.kind==='carrionNight');
    if(!effect)return false;
    const p=viewer&&Number.isFinite(viewer.x)&&Number.isFinite(viewer.y)?viewer:b;
    const fade=Math.min(1,(b.time-effect.spawn)*3,effect.remaining*2.4),r=effect.visionRadius;
    const veil=c.createRadialGradient(p.x,p.y,r*.66,p.x,p.y,r*1.12);
    veil.addColorStop(0,rgba('22,12,37',0));veil.addColorStop(.65,rgba('22,12,37',.40*fade));
    veil.addColorStop(1,rgba('10,7,24',.78*fade));
    c.save();ring(c,b.bounds.cx,b.bounds.cy,b.bounds.r);c.fillStyle=veil;c.fill();c.restore();
    return Math.hypot(p.x-b.x,p.y-b.y)>r+4;
  }
  function atlas(c,im,row,p,size,u,alpha){
    if(!im||im.complete===false||!(im.naturalWidth||im.width))return;
    const cell=(im.naturalWidth||im.width)/4;
    c.save();c.globalAlpha=clamp(alpha);
    c.drawImage(im,Math.min(3,Math.floor(u*4))*cell,row*cell,cell,cell,p.x-size/2,p.y-size/2,size,size);
    c.restore();
  }
  function swipe(c,s,age,tone){
    const fade=(1-age)**2;
    trace(c,s);c.fillStyle=rgba(tone,.29*fade);c.fill();
    c.strokeStyle=rgba(tone,.90*fade);c.lineWidth=2+6*fade;c.stroke();
    if(s.type==='sector'){
      const span=s.arc*.9;
      for(let i=0;i<3;i++){
        c.beginPath();c.arc(s.x,s.y,s.r*(.58+i*.18),s.angle-span/2,s.angle+span/2);
        c.lineWidth=1+i;c.strokeStyle=rgba(tone,.64*fade);c.stroke();
      }
    }
  }
  function draw(c,b,cues,image,showSource){
    c.save();
    const k=b.config.scale;
    for(const e of cues){
      const u=(b.time-e.time)/e.life;
      if(u<0||u>=1)continue;
      if(!showSource&&['fuseEnd','fuseBroken','partBreak','elementSplit','miniReturn','miniDisperse'].includes(e.type))continue;
      const tone=e.side==='disease'?rot:e.side==='dark'?dark:colorOf(e.move),fade=1-u;
      if(e.type==='talonStrike'){
        const s=e.shape,lines=[.60,.76,.92];
        swipe(c,s,u,dark);
        for(const [i,f] of lines.entries()){
          const a=s.angle+(i-1)*.12;
          c.beginPath();c.arc(s.x,s.y,s.r*f,a-s.arc*.45,a+s.arc*.40);
          c.lineWidth=(2+3*fade)*k;c.strokeStyle=rgba(i===1?ash:dark,fade*.97);c.stroke();
        }
        const tip={x:s.x+Math.cos(s.angle)*s.r*.67,y:s.y+Math.sin(s.angle)*s.r*.67};
        flecks(c,tip,20,31*k,u*2,ash,fade);
        atlas(c,image,2,tip,82*k,u,.68*fade);
      }else if(e.move==='rotRing'&&e.type==='impact'){
        const s=e.shape,wave=s.inner+(s.r-s.inner)*Math.min(1,u*1.3);
        trace(c,s);c.fillStyle=rgba(rot,.28*fade);c.fill();
        ring(c,s.x,s.y,wave);c.lineWidth=(2+6*fade)*k;c.strokeStyle=rgba(rot,.94*fade);c.stroke();
        for(let i=0;i<34;i++){
          const a=i*TAU/34+u*.14,r=wave*(.94+.055*Math.cos(i*2.4));
          glow(c,{x:s.x+Math.cos(a)*r,y:s.y+Math.sin(a)*r},(3+i%5)*k,rot,.86*fade);
        }
      }else if(e.type==='featherVolley'){
        for(const s of e.shapes){
          swipe(c,s,u,dark);
          for(let i=0;i<5;i++){
            const f=Math.min(1,u*1.5+i*.12),p={x:s.x+(s.x2-s.x)*f,y:s.y+(s.y2-s.y)*f};
            glow(c,p,12*k,dark,.9*fade);flecks(c,p,4,10*k,u,dark,fade);
          }
        }
      }else if(e.type==='move'&&['beakStab','wingBuffet','shadowSwoop'].includes(e.move)){
        for(const s of e.shapes)swipe(c,s,u,tone);
        atlas(c,image,e.move==='wingBuffet'?2:0,e,124*k,u,.73*fade);
      }else if(e.type==='move'&&e.move==='sporeRetch'){
        const mouth=b.getMouth();
        for(const s of e.shapes){
          for(let i=0;i<8;i++){
            const f=clamp(u*3-i*.07),lift=Math.sin(Math.PI*f)*(14+i%3*5)*k;
            const p={x:mouth.x+(s.x-mouth.x)*f,y:mouth.y+(s.y-mouth.y)*f-lift};
            glow(c,p,(4+i%5*1.8)*k,rot,fade*(.55+i%3*.13));
          }
        }
      }else{
        const radius=(e.move==='rotDive'?90:e.move==='nightVeil'?112:e.type==='elementSplit'?105:60)*k;
        glow(c,e,radius,tone,.36*fade);flecks(c,e,27,radius*(.50+.65*u),u*3,tone,fade);
        if(e.type==='impact'||e.type==='elementSplit'||e.type==='fuseBroken'){
          ring(c,e.x,e.y,radius*(.28+.72*u));c.strokeStyle=rgba(tone,.95*fade);c.lineWidth=1+4*fade;c.stroke();
        }
        const row=e.type==='fuseEnd'||e.move==='nightVeil'?3:e.side==='disease'||e.kind==='sporePool'?1:0;
        atlas(c,image,row,e,1.70*radius,u,.65*fade);
      }
    }
    if(showSource&&b.state==='windup'&&b.move==='carrionNight'){
      const u=b.elapsed/1.30,r=(88-54*u)*k;
      for(let i=0;i<26;i++){
        const a=i*2.39996+b.time*2.7,d=r+i%5*4*k,p={x:b.x+Math.cos(a)*d,y:b.y+Math.sin(a)*d};
        glow(c,p,4+i%3*2,i%2?rot:dark,.55+.34*u);
      }
    }
    if(showSource&&b.state==='windup'&&b.move==='sporeRetch'){
      const charge=clamp(b.elapsed/Core.MOVES.sporeRetch.tele);
      const origin=b.getMouth();
      glow(c,origin,(9+19*charge)*k,rot,.27+.61*charge);
      flecks(c,origin,12,(10+6*charge)*k,b.time,rot,.64*charge);
    }
    if(showSource&&b.state==='windup'&&b.move==='rotRing'){
      const charge=clamp(b.elapsed/Core.MOVES.rotRing.tele);
      glow(c,b,30*k,rot,.32+.45*charge);
      flecks(c,b,24,(48-18*charge)*k,b.time,rot,.44+.42*charge);
    }
    c.restore();
  }
  return {VERSION:'1.0.0',rgba,ring,glow,trace,telegraphs,hazards,vision,draw,dark,rot,ash,safe};
});
;
// gloomvulture_skin.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(
    require('./gloomvulture_motion.js'),require('./gloomvulture_mesh.js'),require('./gloomvulture_vfx.js'));
  else (root.BIOHunter??={}).GloomvultureSkin=factory(
    root.BIOHunter.GloomvultureMotion,root.BIOHunter.GloomvultureMesh,root.BIOHunter.GloomvultureVFX);
})(globalThis,function(Motion,Mesh,VFX){
  'use strict';
  const {rgba,ring,glow,dark,rot}=VFX;
  const good=image=>!!image&&(image.naturalWidth||image.width)>0&&image.complete!==false;
  function ellipse(c,x,y,a,b,tone,rotation=0){
    c.beginPath();c.ellipse(x,y,a,b,rotation,0,Math.PI*2);c.fillStyle=tone;c.fill();
  }
  function fallback(c,b,r){
    c.save();c.translate(r.x,r.y);c.rotate(r.angle);c.scale(r.scale,r.scale);
    for(const hand of [-1,1]){
      const broken=hand<0?r.brokenL:r.brokenR,extend=hand*(broken?34:44+9*r.spread);
      for(let i=0;i<5;i++)ellipse(c,extend-i*hand*3,-21+i*13,18,24,'#322a3b',hand*.48);
    }
    ellipse(c,0,10,33,48,'#362e41');
    ellipse(c,0,-32,29,16,b.parts.crop?'#a09e58':'#676747');
    ellipse(c,0,-41-r.bow*8,11,29,'#a38fa7');
    ellipse(c,0,-63-r.bow*8,14,13,'#af9ab0');
    c.beginPath();c.moveTo(-5,-65-r.bow*8);c.lineTo(0,-83-r.bow*8);c.lineTo(6,-65-r.bow*8);
    c.fillStyle='#c4b5a0';c.fill();c.restore();
  }
  function makeRenderer(image){
    let mesh=null,atlas=null,environment={},cues=[],session=null,mode='fallback';
    const activeSet=new Set(['beakStab','wingBuffet','shadowSwoop','sporeRetch','carrionFeed','nightVeil']);
    const cuesSet=new Set(['impact','hazardSpawn','featherVolley','talonStrike','fuseEnd','fuseBroken','feedEnd','feedInterrupted','carcassBroken','partBreak','elementSplit','phase']);
    return {
      setImage(value){image=value;mesh=null;},
      setEffectImages(value={}){atlas=value.rot||value.atlas||null;},
      setEnvironmentImages(value={}){environment=value;},
      getEnvironmentImages(){return environment;},
      observe(b,events){
        if(session!==b){session=b;cues=[];}
        for(const e of events){
          if(e.type==='cancel'||e.type==='death'){cues=[];continue;}
          if(e.type==='move'&&e.stage==='active'&&activeSet.has(e.move))cues.push({...e,life:.58});
          else if(cuesSet.has(e.type)){
            const life=e.type==='elementSplit'?.95:e.type==='featherVolley'||e.type==='talonStrike'?.45:.72;
            cues.push({...e,life});
          }
        }
        cues=cues.filter(e=>b.time-e.time<e.life);
      },
      draw(c,b){
        const r=Motion.rig(b),k=b.config.scale,s=b.snapshot();
        c.save();
        ellipse(c,b.x,b.y,38*k,24*k,'rgba(13,9,20,.46)',b.angle);
        if(b.dead)c.globalAlpha*=.76;
        if(good(image)){mesh??=Mesh.makeRenderer(image);mesh.draw(c,r);mode='mesh';}
        else{fallback(c,b,r);mode='fallback';}
        if(!b.dead){
          const shadow=Math.max(0,-b.balance/100),sick=Math.max(0,b.balance/100);
          const p=Motion.point(b,'crop'),pulse=.92+.08*Math.sin(b.time*9);
          glow(c,p,(23+12*sick)*k,rot,(.34+.58*sick)*pulse);
          if(b.move==='carrionFeed'){
            const food=b.getTelegraphs().find(g=>g.objectId);
            if(food){
              const mouth=Motion.point(b,'mouth');
              for(let i=0;i<7;i++){
                const f=(b.time*1.8+i/7)%1;
                glow(c,{x:food.x+(mouth.x-food.x)*f,y:food.y+(mouth.y-food.y)*f},(3+i%2)*k,rot,.52);
              }
            }
          }
          for(const suffix of ['L','R']){
            const w=Motion.point(b,'wingTip'+suffix);
            const strength=.12+.47*shadow+.12*Math.sin(b.time*6+suffix.charCodeAt(0))*shadow;
            glow(c,w,(14+13*shadow)*k,dark,strength+s.splitState.wingWeakRemaining/21);
            if(shadow>.2||s.splitState.wingWeakRemaining>0){
              for(let i=0;i<5;i++){
                const f=(b.time*1.4+i/5)%1;
                glow(c,{x:w.x+Math.sin(i*7+b.time)*f*13*k,y:w.y-f*23*k},(3+5*f)*k,dark,(1-f)*strength);
              }
            }
          }
          if(s.splitState.diseaseLockRemaining>0){
            ring(c,p.x,p.y,11*k);c.strokeStyle=rgba(rot,.62);c.setLineDash([2,3]);c.lineWidth=2;c.stroke();c.setLineDash([]);
          }
        }
        c.restore();
      },
      drawEffects(c,b,showSource=true){if(!b.dead)VFX.draw(c,b,cues,atlas,showSource);},
      getStats(){return {mode,mesh:mesh?.getStats()||null,cues:cues.length,atlas:good(atlas),carcass:good(environment.carcass)};}
    };
  }
  function drawObstacles(c,b,renderer){
    const im=renderer?.getEnvironmentImages().carcass;
    c.save();
    for(const object of b.getObstacles()){
      if(object.hidden)continue;
      if(object.kind!=='carcass'){
        ellipse(c,object.x,object.y,object.r,object.r,'#29262c');
        ring(c,object.x,object.y,object.r);c.strokeStyle='#7e737a';c.lineWidth=1.6;c.stroke();
        continue;
      }
      const intact=object.state==='intact',size=object.r*3;
      c.save();if(!intact)c.globalAlpha=Math.min(1,(object.remaining??0)*2);
      if(good(im)){
        const cell=(im.naturalWidth||im.width)/2;
        c.drawImage(im,intact?0:cell,0,cell,im.naturalHeight||im.height,object.x-size/2,object.y-size/2,size,size);
      }else{
        ellipse(c,object.x,object.y,object.r*(intact?1.08:.80),object.r*.60,intact?'#726665':'#4a4350',.43);
        ellipse(c,object.x+4,object.y-3,object.r*.62,object.r*.29,'#9a8e7d',.57);
      }
      if(intact){
        c.fillStyle='#1a151d';c.fillRect(object.x-13,object.y+19,26,3);
        c.fillStyle='#e0c790';c.fillRect(object.x-13,object.y+19,26*object.hp/object.maxHp,3);
      }
      c.restore();
    }
    c.restore();
  }
  return {VERSION:'1.0.0',makeRenderer,drawTelegraphs:VFX.telegraphs,drawHazards:VFX.hazards,drawVision:VFX.vision,drawObstacles};
});
;
// host_adapter.js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports=factory(require('./gloomvulture.js'),require('./gloomvulture_skin.js'));
  else (root.BIOHunter ??= {}).createGloomvultureAdapter=factory(root.BIOHunter.Gloomvulture,root.BIOHunter.GloomvultureSkin);
})(globalThis, function (Core,Skin) {
  'use strict';
  return function createGloomvultureAdapter(options={}){
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setEffectImages(options.effectImages);renderer.setEnvironmentImages(options.environmentImages);
    let viewer=null;
    const adapter={boss,renderer,update(dt,input){
      if(input?.player)viewer=input.player;
      const events=boss.update(dt,input);renderer.observe(boss,events);return events;
    },draw(c,player=viewer){
      Skin.drawObstacles(c,boss,renderer);Skin.drawHazards(c,boss);
      const dim=Skin.drawVision(c,boss,player);
      Skin.drawTelegraphs(c,boss);
      c.save();if(dim)c.globalAlpha*=.54;
      renderer.draw(c,boss);c.restore();renderer.drawEffects(c,boss);
    }};
    for(const method of ['takeHit','getMouth','getHurtboxes','getHitboxes','getTelegraphs','getHazards',
      'getObstacles','snapshot','cancelMove','resume','setEnvironment','startMove','interact']){
      adapter[method]=(...args)=>boss[method](...args);
    }
    return adapter;
  };
});

})();
if (typeof module === 'object' && module.exports) module.exports = globalThis.BIOHunter;
