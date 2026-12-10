(function(){
const module=undefined;
// duskflitter_geometry.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).DuskflitterGeometry=factory();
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
// duskflitter_motion.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).DuskflitterMotion=factory();
})(globalThis,function(){
  'use strict';
  const SCALE=.126,TAU=Math.PI*2;
  const REST=Object.freeze({
    origin:[640,658],head:[640,501],mouth:[640,395],body:[640,699],
    earL:[550,469],earR:[729,468],wingL:[327,628],wingR:[953,628],wingTipL:[100,544],wingTipR:[1180,544]
  });
  const smooth=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
  function attach(b){b.motion={x:b.x,y:b.y,travel:0,gait:0,spread:0,fold:0,invert:0};}
  function step(b,dt){
    const m=b.motion,d=Math.hypot(b.x-m.x,b.y-m.y),quick=Math.min(1,dt*12);
    m.gait=(m.gait+d*.085+dt*10)%TAU;m.x=b.x;m.y=b.y;
    m.travel+=(Math.min(1,d/dt/125)-m.travel)*quick;
    const spread=b.state==='active'&&['wingGust','swoopPass','galeSpin'].includes(b.move)?1:
      b.move==='echoPulse'&&b.state==='windup'?.42:0;
    m.spread+=(spread-m.spread)*quick;
    const fold=b.state==='fallen'?(b.splitSide==='dark'?1:.60):b.move==='nightGale'?.48:0;
    m.fold+=(fold-m.fold)*quick;
    const invert=b.move==='nightGale'&&b.state==='windup'?1:0;
    m.invert+=(invert-m.invert)*Math.min(1,dt*8);
  }
  function rig(b){
    const m=b.motion;
    const spin=b.state==='fallen'&&b.splitSide==='wind'?smooth(b.elapsed/.58)*TAU:0;
    return {x:b.x,y:b.y-b.height,angle:b.angle+Math.PI/2+spin+m.invert*Math.PI,
      scale:b.config.scale,t:b.time,gait:m.gait,spread:m.spread,fold:m.fold,travel:m.travel,
      brokenL:b.parts.wingL===0,brokenR:b.parts.wingR===0};
  }
  function mapPoint(r,u,v){
    const x=u-REST.origin[0],y=v-REST.origin[1];
    const wing=smooth((Math.abs(x)-108)/380)*smooth((918-v)/182)*smooth((v-365)/107);
    const ears=smooth((550-v)/155)*(1-smooth((Math.abs(x)-72)/172));
    const hurt=x<0?r.brokenL:r.brokenR;
    const beat=Math.sin(r.gait+Math.abs(x)*.003)*(16+32*r.travel+18*r.spread)*(hurt?.45:1);
    const dx=x+Math.sign(x)*wing*(r.spread*37-r.fold*96+beat*.42-(hurt?37:0));
    const dy=y+wing*(beat+r.fold*42)+Math.sin(r.t*13)*11*ears;
    const k=SCALE*r.scale,c=Math.cos(r.angle),s=Math.sin(r.angle);
    return {x:r.x+(dx*c-dy*s)*k,y:r.y+(dx*s+dy*c)*k};
  }
  function point(b,name){return mapPoint(rig(b),...(REST[name]||REST.origin));}
  return {VERSION:'1.0.0',SCALE,REST,attach,step,point,rig,mapPoint};
});
;
// duskflitter.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./duskflitter_geometry.js'),require('./duskflitter_motion.js'));
  else (root.BIOHunter??={}).Duskflitter=factory(root.BIOHunter.DuskflitterGeometry,root.BIOHunter.DuskflitterMotion);
})(globalThis,function(Geometry,Motion){
  'use strict';
  const VERSION='1.1.0',STEP=1/120,TAU=Math.PI*2,EPS=1e-7;
  const {point,clamp,distance,direction,offset,contains,safeContains,fitPoint,pathTo,segmentDistance}=Geometry;
  const finite=Number.isFinite,valid=p=>p&&finite(p.x)&&finite(p.y),copy=v=>JSON.parse(JSON.stringify(v));
  const circle=(p,r)=>({type:'circle',x:p.x,y:p.y,r});
  const sector=(p,angle,arc,r)=>({type:'sector',x:p.x,y:p.y,angle,arc:arc*Math.PI/180,r});
  const capsule=(p,end,r)=>({type:'capsule',x:p.x,y:p.y,x2:end.x,y2:end.y,r});
  const annulus=(p,inner,r)=>({...circle(p,r),type:'ring',inner});
  const mix=(a,z,u)=>point(a.x+(z.x-a.x)*u,a.y+(z.y-a.y)*u);
  const mixed=Object.freeze(['wind','dark']);
  const move=(th,element,phase,tele,active,recovery,damage,extra={})=>
    Object.freeze({th,element,phase,tele,active,recovery,damage,...extra});
  const MOVES=Object.freeze({
    fangNip:move('งับเขี้ยว','dark',1,.70,.15,.70,12,{range:90,parryable:true}),
    wingGust:move('ตีปีกลม','wind',1,.75,.20,.80,10,{range:148}),
    swoopPass:move('โฉบผ่าน','wind',1,.85,.35,.90,14,{range:217}),
    echoPulse:move('คลื่นเสียงสะท้อน','dark',1,.90,.30,.90,0,{range:220,min:65}),
    echoShards:move('ระเบิดผลึกสะท้อน','dark',1,.85,.25,.95,13,{range:212,min:72,cooldown:7}),
    flockDive:move('ฝูงพุ่ง','wind',1,.80,.40,1.00,6,{range:228,min:53,cap:12}),
    crosswind:move('ฝูงโฉบไขว้','wind',2,.95,.80,1.20,7,{range:195,min:70,cap:14,cooldown:11}),
    galeSpin:move('พายุวน','wind',2,1.00,1.20,1.20,6,{range:110,cap:18,cooldown:9}),
    nightGale:move('รัตติกาลหวน','wind',1,1.40,.30,1.20,0,{elements:mixed,solo:true,cooldown:22})
  });
  const PARTS=Object.freeze({
    wingL:{th:'ปีกซ้าย',element:'wind',hp:220},wingR:{th:'ปีกขวา',element:'wind',hp:220},
    ears:{th:'ใบหูเรดาร์',element:'dark',hp:240},body:{th:'ลำตัว',element:'dark',hp:null},head:{th:'หัว',element:'dark',hp:null}
  });
  const TUNING=Object.freeze({gaugeDivisor:.00125,advantage:1.5,firstBreak:1.15,splitTime:3,earWeak:6,
    miniReturn:6,allMiniReturn:8,fuseThreshold:60});
  const defaultBounds={cx:480,cy:312,r:312};
  const flankOffsets=[-.90,.90,-1.66,1.66];
  const isDive=id=>id==='flockDive'||id==='crosswind';

  function create(options={}){
    const config={hp:1000,scale:1,intensity:1,huntAI:true,pressureAI:true,evadeAI:true,deathReason:'retreat',...options.config};
    config.hp=finite(config.hp)&&config.hp>0?config.hp:1000;
    config.scale=finite(config.scale)?clamp(config.scale,.5,2):1;
    config.intensity=finite(config.intensity)?clamp(config.intensity,0,4):1;
    const k=config.scale,hooks=options.hooks||{},bounds={...defaultBounds,...options.bounds};
    for(const key of ['cx','cy','r'])if(!finite(bounds[key]))bounds[key]=defaultBounds[key];
    bounds.r=Math.max(110,bounds.r);
    const center=point(bounds.cx,bounds.cy);
    let world=options.world||{},player=null,threats=[],seed=(options.seed??2307)>>>0||1;
    const orbitSeed=seed%37;
    const rocks=()=>[...(world.rocks||[]),...(world.obstacles||[])].filter(o=>valid(o)&&finite(o.r)&&o.r>0&&o.solid!==false);
    const b={id:options.id||'duskflitter',kind:'duskflitter',elements:mixed,config,bounds,
      x:finite(options.x)?options.x:bounds.cx,y:finite(options.y)?options.y:bounds.cy,
      angle:finite(options.angle)?options.angle:-Math.PI/2,r:30*k,height:6*k,hp:config.hp,maxHp:config.hp,
      state:'approach',phase:1,elapsed:0,time:0,tick:0,move:null,dead:false,suspended:false,balance:0,
      parts:Object.fromEntries(Object.entries(PARTS).map(([id,p])=>[id,p.hp]))};
    Object.assign(b,fitPoint(b,b.r,rocks(),bounds));Motion.attach(b);
    const minis=Array.from({length:4},(_,slot)=>({slot,id:b.id+':mini:'+(slot+1),returnAt:0}));
    let events=[],sequence=0,castSequence=0,hitSequence=0,comboSequence=0,hazardSequence=0,acc=0;
    let cast=null,combo=null,lastMove=null,wait=.42,nextRoute=0,route=null,behavior='idle',goal=null,evade=null,nextEvade=0;
    let formation=0,formationAngle=b.angle,formationMode='orbit',regroup=null,nextRegroup=0;
    let fallenUntil=0,earWeakUntil=0,splitSide=null,staggerMeter=0,firstBreak=false,published=0,boxes=[],hazards=[];
    const cooldowns={},seenHits=new Set(),seenThreats=new Set(),parries=new Map();
    const emit=(type,data={})=>{
      const e={time:b.time,bossId:b.id,eventId:b.id+':event:'+(++sequence),x:b.x,y:b.y,...copy(data),type};
      events.push(e);return e;
    };
    const alive=()=>player&&player.alive!==false;
    const available=m=>!b.dead&&m.returnAt<=b.time+EPS;
    const wingsBroken=()=>Number(b.parts.wingL===0)+Number(b.parts.wingR===0);
    const glideRange=()=>220-33*wingsBroken();
    const spinRadius=()=>110*(1-.15*wingsBroken())*k;
    const body=()=>point(b.x,b.y);
    const angleDelta=(a,z)=>Math.atan2(Math.sin(z-a),Math.cos(z-a));
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;
    }
    function remember(set,id,limit){
      set.add(id);if(set.size>limit)set.delete(set.values().next().value);
    }
    function setBehavior(mode,target=null){
      if(mode===behavior&&(!target&&!goal||target&&goal&&distance(target,goal)<22))return;
      behavior=mode;goal=target?point(target.x,target.y):null;emit('behavior',{behavior,goal});
    }
    function setBalance(value,reason,force=false){
      b.balance=clamp(value,-100,100);
      if(force||Math.abs(b.balance-published)>=5-EPS||(b.balance===0&&published!==0)){
        published=b.balance;emit('balance',{value:b.balance,reason});
      }
    }
    if(finite(config.initialBalance))setBalance(clamp(config.initialBalance,-99.99,99.99),'initial',true);
    function stopCombo(reason){
      if(combo)emit('comboEnd',{comboId:combo.id,moves:combo.moves,reason});
      combo=null;
    }
    function abort(reason){
      if(cast?.id==='nightGale'&&!cast.completed)emit('fuseBroken',{castId:cast.castId,reason,bonusApplied:false});
      if(evade)emit('evade',{stage:'cancel',threatId:evade.id,reason});
      for(const h of hazards)emit('hazardFade',{id:h.id,kind:h.kind,reason});
      cast=null;evade=null;regroup=null;hazards=[];boxes=[];parries.clear();b.move=null;b.height=0;
      route=null;nextRoute=0;stopCombo(reason);setBehavior('idle');
    }
    function stagger(reason,duration){
      abort(reason);b.state='stagger';b.elapsed=0;wait=duration;emit('stagger',{reason,duration});
    }
    function orbit(m){
      const a=m.slot*TAU/4+orbitSeed*.17+b.time*(b.phase===1?1.19:1.46);
      let radius=(102+9*Math.sin(b.time*3+m.slot*1.9))*k;
      if(b.move==='nightGale'&&b.state==='windup')radius*=1-.51*clamp(b.elapsed/MOVES.nightGale.tele,0,1);
      const open=offset(b,a,radius),side=formationAngle+flankOffsets[m.slot]+.10*Math.sin(b.time*5+m.slot);
      const flank=offset(b,side,(m.slot<2?102:118)*k);
      const p=fitPoint(mix(open,flank,formation),12*k,rocks(),bounds);
      return {...p,angle:a+Math.PI/2+formation*angleDelta(a+Math.PI/2,formationAngle)};
    }
    function miniPoint(m){
      const o=orbit(m),plan=cast?.plan?.find(v=>v.slot===m.slot);
      if(!plan)return o;
      if(b.state==='windup')return {...mix(plan.preview,plan.from,clamp(b.elapsed/.64,0,1)),angle:direction(plan.from,plan.to)};
      if(b.state==='active')return {...mix(plan.from,plan.to,laneProgress(plan,b.elapsed)),angle:direction(plan.from,plan.to)};
      if(b.state==='recovery'){
        const u=clamp(b.elapsed/.65,0,1);
        const target=mix(plan.to,o,u);
        return {...target,angle:direction(plan.to,o)};
      }
      return o;
    }
    function disperse(m,duration,reason){
      const here=miniPoint(m),wasVisible=available(m);
      m.returnAt=Math.max(m.returnAt,b.time+duration);
      if(wasVisible)emit('miniDisperse',{objectId:m.id,slot:m.slot,reason,duration,x:here.x,y:here.y});
    }
    function split(){
      splitSide=b.balance<0?'wind':'dark';
      b.splitSide=splitSide;
      if(splitSide==='wind')for(const m of minis)disperse(m,TUNING.allMiniReturn,'windSplit');
      else earWeakUntil=b.time+TUNING.earWeak;
      abort('split');b.state='fallen';b.elapsed=0;fallenUntil=b.time+TUNING.splitTime;
      emit('elementSplit',{side:splitSide,duration:TUNING.splitTime,
        flockDuration:splitSide==='wind'?TUNING.allMiniReturn:0,earWeakDuration:splitSide==='dark'?TUNING.earWeak:0});
      setBalance(0,'split',true);
    }
    function breakFuse(reason){
      const q=cast,delta=q.fuseSign*15;q.completed=true;
      setBalance(b.balance+delta,'fuseBroken',true);
      emit('fuseBroken',{castId:q.castId,reason,bonusApplied:true,delta,value:b.balance});
      if(Math.abs(b.balance)>=100-EPS)split();else stagger('fuseBroken',1);
    }
    function takeHit(h={}){
      if(b.dead||b.suspended||typeof h.id!=='string'||!h.id||seenHits.has(h.id)||!finite(h.damage)||h.damage<0)return false;
      if(h.objectId||h.part==='mini'){
        const m=minis.find(o=>o.id===h.objectId);
        if(!m||!available(m)||h.damage<=0)return false;
        remember(seenHits,h.id,4096);disperse(m,TUNING.miniReturn,'hit');return true;
      }
      const charging=cast?.id==='nightGale'&&b.state==='windup';
      if(h.kind==='parry'&&(!charging||h.castId&&h.castId!==cast.castId))return false;
      remember(seenHits,h.id,4096);
      const part=Object.hasOwn(PARTS,h.part)?h.part:'body';
      const multiplier=(firstBreak?TUNING.firstBreak:1)*(part==='ears'&&b.time<earWeakUntil?1.30:1);
      const damage=Math.min(b.hp,h.damage*multiplier);
      b.hp=Math.max(0,b.hp-damage);
      emit('damageTaken',{id:h.id,part,element:PARTS[part].element,damage,multiplier});
      if(!b.hp){
        abort('death');b.state='calm';b.dead=true;
        emit('death',{reason:config.deathReason==='final'?'final':'retreat'});return true;
      }
      if(b.phase===1&&b.hp<=b.maxHp*.50){b.phase=2;emit('phase',{from:1,to:2,phase:2,hp:b.hp});}
      let broken=false;
      if(b.parts[part]>0){
        b.parts[part]=Math.max(0,b.parts[part]-h.damage);
        if(!b.parts[part]){
          broken=true;firstBreak=true;emit('partBreak',{part,name:PARTS[part].th,element:PARTS[part].element});
        }
      }
      if(b.state==='fallen')return true;
      if(h.damage){
        const delta=h.damage/(b.maxHp*TUNING.gaugeDivisor)*(h.elementAdvantage===true?TUNING.advantage:1);
        setBalance(b.balance+(PARTS[part].element==='wind'?delta:-delta),'confirmedHit');
      }
      if(finite(h.stagger)&&h.stagger>0)staggerMeter+=h.stagger;
      const full=staggerMeter>=100;
      if(full)staggerMeter=0;
      if(charging&&(h.kind==='parry'||h.kind==='heavy'||h.damage>=b.maxHp*.015||h.stagger>=35||broken||full)){
        breakFuse(h.kind==='parry'?'parry':broken?'partBreak':full?'stagger':'heavy');
      }else if(Math.abs(b.balance)>=100-EPS)split();
      else if(broken||full)stagger(broken?'partBreak':'meter',1.1);
      return true;
    }

    function clearLine(from,to,r,physical=rocks()){
      return distance(center,to)<=bounds.r-r+.01&&physical.every(o=>segmentDistance(o,from,to)>=o.r+r-EPS);
    }
    function limit(from,to,r,physical=rocks()){
      if(clearLine(from,to,r,physical))return to;
      let low=0,high=1;
      for(let i=0;i<15;i++){
        const mid=(low+high)/2;
        if(clearLine(from,mix(from,to,mid),r,physical))low=mid;else high=mid;
      }
      return mix(from,to,low);
    }
    function moveToward(target,speed){
      const from=body(),amount=Math.min(speed*STEP,distance(from,target));
      const to=limit(from,offset(from,direction(from,target),amount),b.r);
      const resolved=hooks.resolveMovement?.({from:{...from},to:{...to},radius:b.r});
      const actual=valid(resolved)&&distance(from,resolved)<=distance(from,to)+.01&&clearLine(from,resolved,b.r)?resolved:to;
      b.x=actual.x;b.y=actual.y;
    }
    function canUse(id,force=false){
      const m=MOVES[id];
      return !!m&&(force||m.phase<=b.phase)&&(force||(cooldowns[id]??0)<=b.time+EPS)
        &&(id!=='flockDive'||minis.some(available))&&(id!=='crosswind'||minis.filter(available).length>=2)
        &&(force||id!=='nightGale'||Math.abs(b.balance)>=TUNING.fuseThreshold);
    }
    function within(id,d){
      return d>=(MOVES[id].min??0)*k&&d<=MOVES[id].range*k;
    }
    function laneProgress(lane,elapsed){
      return clamp((elapsed-lane.launch)/lane.duration,0,1);
    }
    function planLane(m,from,target,physical,launch,r=9*k){
      const begin=fitPoint(from,r,physical,bounds),to=limit(begin,target,r,physical);
      const wall=hooks.resolveProjectile?.({from:{...begin},to:{...to},radius:r});
      const end=valid(wall)&&distance(begin,wall)<=distance(begin,to)+.01&&clearLine(begin,wall,r,physical)?wall:to;
      return {slot:m.slot,from:begin,to:point(end.x,end.y),r,launch,duration:.40,preview:orbit(m)};
    }
    function flockPlan(origin,aim,p){
      const physical=rocks().filter(o=>o.blocksProjectiles!==false);
      return minis.filter(available).map(m=>{
        const side=(m.slot-1.5)*32*k;
        const lane=offset(origin,aim+Math.PI/2,side);
        return planLane(m,offset(lane,aim,20*k),offset(lane,aim,clamp(distance(origin,p)+21*k,72*k,252*k)),physical,0);
      });
    }
    function crossPlan(aim,p){
      const physical=rocks().filter(o=>o.blocksProjectiles!==false);
      const target=fitPoint(p,p.r||14,physical,bounds);
      const selected=minis.filter(available),plans=[];
      for(const [i,a] of [aim+.69,aim+Math.PI-.69].entries()){
        const start=offset(target,a+Math.PI,76*k);
        const chosen=selected.reduce((best,m)=>!best||distance(orbit(m),start)<distance(orbit(best),start)?m:best,null);
        selected.splice(selected.indexOf(chosen),1);
        plans.push(planLane(chosen,start,offset(target,a,76*k),physical,i*.40,10*k));
      }
      return plans;
    }
    function startMove(id,p=player,force=false){
      if(b.dead||b.suspended||b.state!=='approach'||!valid(p)||!canUse(id,force))return false;
      const m=MOVES[id],origin=body(),aim=direction(origin,p);
      const landing=id==='swoopPass'?limit(origin,offset(origin,aim,Math.min(distance(origin,p),glideRange()*k)),b.r):null;
      const duration=m.tele+((id==='echoPulse'||id==='echoShards')&&b.parts.ears===0?.20:0);
      const target=offset(origin,aim,clamp(distance(origin,p),68*k,202*k));
      cast={id,m,castId:b.id+':cast:'+(++castSequence),origin,aim,landing,duration,
        plan:id==='flockDive'?flockPlan(origin,aim,p):id==='crosswind'?crossPlan(aim,p):null,
        bursts:id==='echoShards'?[-1,0,1].map(i=>circle(fitPoint(offset(target,aim+Math.PI/2,i*58*k),32*k,[],bounds),32*k)):null,
        spin:spinRadius(),fired:false,completed:false,
        fuseSign:Math.sign(b.balance)||1,steps:new Set(),lastHit:-Infinity,damage:0,strike:0};
      if(m.cooldown)cooldowns[id]=b.time+m.cooldown;
      player=p;b.angle=aim;b.move=id;b.state='windup';b.elapsed=0;route=null;regroup=null;
      setBehavior('attack');emit('move',{move:id,stage:'windup',castId:cast.castId,strike:1,duration});
      if(id==='nightGale')emit('fuseStart',{castId:cast.castId,side:cast.fuseSign<0?'wind':'dark',value:b.balance,duration});
      return true;
    }
    function wave(q,elapsed){
      const start=60*k,end=202*k;
      return start+(end-start)*clamp(elapsed/q.m.active,0,1);
    }
    function shapes(q,active=false){
      switch(q.id){
        case 'fangNip':return [sector(q.origin,q.aim,80,80*k)];
        case 'wingGust':return [sector(q.origin,q.aim,120,140*k)];
        case 'swoopPass':return [capsule(q.origin,q.landing,20*k)];
        case 'echoPulse':return active
          ?[annulus(q.origin,wave(q,b.elapsed-STEP),wave(q,b.elapsed)+18*k)]
          :[annulus(q.origin,60*k,220*k),{...circle(q.origin,60*k),safe:true}];
        case 'echoShards':return q.bursts;
        case 'flockDive':
        case 'crosswind':return q.plan.filter(o=>available(minis[o.slot])).map(o=>({
          ...capsule(o.from,o.to,o.r),objectId:minis[o.slot].id,slot:o.slot,launch:o.launch
        }));
        case 'galeSpin':return [circle(q.origin,q.spin)];
        case 'nightGale':return [{...circle(q.origin,92*k),safe:true,vision:true}];
        default:return [];
      }
    }
    function attack(q,shape,step,extra={}){
      const m=q.m;
      boxes.push({...shape,move:q.id,castId:q.castId,damage:m.damage*config.intensity,element:m.element,parryable:!!m.parryable});
      if(!alive()||player.invulnerable||!contains(shape,player)||q.steps.has(step)||b.time-q.lastHit<.35-EPS)return false;
      const damage=Math.min(m.damage,(m.cap??m.damage)-q.damage);
      if(damage<=0&&m.damage>0)return false;
      q.steps.add(step);q.lastHit=b.time;q.damage+=damage;
      const hit=emit('hit',{targetId:player.id||'player',attackId:b.id+':attack:'+(++hitSequence),
        castId:q.castId,move:q.id,element:m.element,damage:damage*config.intensity,
        parryable:!!m.parryable,unblockable:false,shape,x:player.x,y:player.y,...extra});
      if(hit.parryable)parries.set(hit.attackId,hit);
      return true;
    }
    function push(angle,length,duration){
      return {knockback:{x:Math.cos(angle)*length*k,y:Math.sin(angle)*length*k,duration}};
    }
    function activate(q){
      b.state='active';b.elapsed=0;
      emit('move',{move:q.id,stage:'active',castId:q.castId,duration:q.m.active,strike:1,shapes:shapes(q)});
      if(q.id==='nightGale'){
        q.completed=true;setBalance(0,'fuseEnd',true);
        const h={...circle(center,bounds.r),kind:'nightGale',id:b.id+':hazard:'+(++hazardSequence),
          move:q.id,castId:q.castId,element:'wind',elements:mixed,visionRadius:180,life:5,damage:0,spawn:b.time};
        hazards.push(h);
        emit('hazardSpawn',{...h,type:'hazardSpawn',shapeType:'circle'});
        emit('fuseEnd',{castId:q.castId,visionRadius:180,duration:5});
      }
    }
    function strike(q){
      if(q.id==='swoopPass'){
        const before=body();
        moveToward(q.landing,distance(q.origin,q.landing)/q.m.active);
        b.height=(6+13*Math.sin(Math.PI*clamp(b.elapsed/q.m.active,0,1)))*k;
        attack(q,capsule(before,b,20*k),'swoop');return;
      }
      if(isDive(q.id)){
        for(const [i,lane] of q.plan.entries()){
          if(!available(minis[lane.slot]))continue;
          if(b.elapsed<lane.launch-EPS||b.elapsed>lane.launch+lane.duration+EPS)continue;
          if(q.id==='crosswind'&&b.elapsed<lane.launch+STEP/2){
            emit('flockLaunch',{move:q.id,castId:q.castId,strike:i+1,objectId:minis[lane.slot].id,
              shape:capsule(lane.from,lane.to,lane.r)});
          }
          const u=laneProgress(lane,b.elapsed-STEP),v=laneProgress(lane,b.elapsed);
          const s={...capsule(mix(lane.from,lane.to,u),mix(lane.from,lane.to,v),lane.r),objectId:minis[lane.slot].id};
          attack(q,s,lane.slot,{objectId:s.objectId});
        }
        return;
      }
      const s=shapes(q,true)[0];
      if(q.id==='echoPulse'){
        attack(q,s,'wave',{status:'numb',statusT:1});return;
      }
      if(q.id==='galeSpin'){
        if(q.strike<3&&b.elapsed>=.05+q.strike*.40-EPS){
          const pull=alive()?Math.min(18,distance(player,b)/k*.34):0;
          attack(q,s,q.strike,push(alive()?direction(player,b):0,pull,.22));
          emit('spinBeat',{move:q.id,castId:q.castId,strike:q.strike+1,shape:s});q.strike++;
        }
        return;
      }
      if(q.fired||b.elapsed<.025-EPS)return;
      q.fired=true;
      if(q.id==='fangNip')attack(q,s,'fang');
      if(q.id==='wingGust')attack(q,s,'gust',push(q.aim,90,.36));
      if(q.id==='echoShards'){
        for(const burst of q.bursts)attack(q,burst,'shards',{status:'numb',statusT:.65});
        emit('echoShatter',{move:q.id,castId:q.castId,shapes:q.bursts});
      }
    }
    function terrain(){
      for(const m of minis){
        if(!m.returnAt||m.returnAt>b.time+EPS)continue;
        m.returnAt=0;
        const p=miniPoint(m);emit('miniReturn',{objectId:m.id,slot:m.slot,x:p.x,y:p.y});
      }
      for(const h of hazards.slice()){
        if(b.time<h.spawn+h.life-EPS)continue;
        hazards=hazards.filter(o=>o!==h);emit('hazardFade',{id:h.id,kind:h.kind,reason:'expired'});
      }
    }
    function finish(){
      emit('moveEnd',{move:cast.id,castId:cast.castId});
      cast=null;b.state='approach';b.elapsed=0;b.move=null;
      if(combo&&combo.index===0){
        b.state='link';wait=b.phase===1?.50:.42;
        emit('comboLink',{comboId:combo.id,index:0,duration:wait});
      }else{
        stopCombo('complete');setBehavior('idle');wait=b.phase===1?1:.8;
      }
    }
    function moveTick(){
      const q=cast;
      b.elapsed+=STEP;
      if(b.state==='windup'&&b.elapsed>=q.duration-EPS)activate(q);
      if(b.state==='active'){
        strike(q);
        if(b.elapsed>=q.m.active-EPS){
          b.state='recovery';b.elapsed=0;setBehavior('recover');
          emit('move',{move:q.id,stage:'recover',castId:q.castId,duration:q.m.recovery});
        }
      }else if(b.state==='recovery'&&b.elapsed>=q.m.recovery-EPS)finish();
    }
    function pursue(){
      if(!config.huntAI)return;
      const d=distance(b,player);
      if(d<76*k)return;
      const vx=finite(player.vx)?player.vx:0,vy=finite(player.vy)?player.vy:0;
      const lead=Math.min(1,180/(Math.hypot(vx,vy)||1))*.24;
      const p=point(player.x+vx*lead,player.y+vy*lead);
      const target=fitPoint(offset(p,direction(p,b),68*k),b.r,rocks(),bounds);
      if(!route||b.time>=nextRoute||distance(route.target,target)>36){
        const path=pathTo(b,target,b.r,rocks(),bounds);
        route=path?{...path,target}:null;nextRoute=b.time+.3;
      }
      if(!route){setBehavior('blocked',target);return;}
      if(route.points.length>2&&distance(b,route.points[1])<4)route.points.splice(1,1);
      const dest=route.points[1];
      const desired=direction(b,dest);
      b.angle+=clamp(angleDelta(b.angle,desired),-STEP*12,STEP*12);
      setBehavior('pursue',target);moveToward(dest,(b.phase===1?116:131)*k);
    }
    function tryEvade(){
      if(!config.evadeAI||b.time<nextEvade||combo)return false;
      const warning=threats.find(t=>!seenThreats.has(t.id)&&t.timeToImpact>=.43&&t.timeToImpact<=.98&&contains(t.shape,b,b.r*.68));
      if(!warning)return false;
      remember(seenThreats,warning.id,256);
      if(random()>=.48)return false;
      const a=direction(warning.shape,b),r=(76-8*wingsBroken())*k;
      const candidates=[Math.PI/2,-Math.PI/2,0].map(delta=>offset(b,a+delta,r));
      const target=candidates.find(p=>clearLine(b,p,b.r)&&threats.every(t=>!contains(t.shape,p,b.r*.68)));
      if(!target)return false;
      evade={id:warning.id,target,from:body(),age:0,active:false};
      nextEvade=b.time+6;b.state='evade';b.elapsed=0;setBehavior('evade',target);
      emit('evade',{stage:'windup',threatId:warning.id,to:target,duration:.19,cooldown:6});return true;
    }
    function evadeTick(){
      const a=evade;a.age+=STEP;
      if(a.age>=.19-EPS&&a.age<.49-EPS){
        if(!a.active){
          a.active=true;b.angle=direction(b,a.target);
          emit('evade',{stage:'active',threatId:a.id,duration:.30});
        }
        moveToward(a.target,distance(a.from,a.target)/(.30-STEP));
        b.height=(6+4*Math.sin(Math.PI*clamp((a.age-.19)/.30,0,1)))*k;
      }
      if(a.age>=.90-EPS){
        evade=null;b.state='approach';b.elapsed=0;wait=.22;setBehavior('idle');emit('evade',{stage:'end',threatId:a.id});
      }
    }
    function updateFormation(manual){
      const range=alive()?distance(b,player):Infinity;
      const flank=!manual&&config.huntAI&&!regroup&&['approach','link'].includes(b.state)&&
        range>=68*k&&range<202*k&&minis.filter(available).length>=2;
      const mode=flank?'flank':'orbit';
      if(mode!==formationMode){
        formationMode=mode;emit('formation',{formation:mode});
      }
      formation+=((flank?1:0)-formation)*STEP*5;
      if(flank)formationAngle+=clamp(angleDelta(formationAngle,direction(b,player)),-STEP*6,STEP*6);
    }
    function tryRegroup(){
      if(!config.huntAI||b.time<nextRegroup||distance(b,player)>108*k||minis.filter(available).length>1)return false;
      const away=direction(player,b),physical=rocks();
      const target=[.58,-.58,0].map(a=>offset(b,away+a,56*k)).find(p=>clearLine(b,p,b.r,physical));
      if(!target)return false;
      regroup={target,end:b.time+.57};nextRegroup=b.time+5;
      setBehavior('regroup',target);return true;
    }
    function regroupTick(){
      b.angle=direction(b,player);
      moveToward(regroup.target,112*k);
      if(b.time>=regroup.end-EPS||distance(b,regroup.target)<1*k){
        regroup=null;wait=.12;setBehavior('idle');
      }
    }
    function decide(){
      if(canUse('nightGale')&&startMove('nightGale'))return;
      const d=distance(b,player);
      const possible=Object.keys(MOVES).filter(id=>!MOVES[id].solo&&canUse(id)&&within(id,d));
      if(!possible.length){pursue();return;}
      const priority=d<90*k?['fangNip','wingGust','galeSpin']:['swoopPass','echoPulse','echoShards','flockDive','crosswind','galeSpin'];
      const choices=possible.filter(id=>priority.includes(id)&&id!==lastMove),list=choices.length?choices:possible;
      const lead=list[Math.floor(random()*list.length)];
      if(!startMove(lead))return;
      lastMove=lead;
      const next=possible.filter(id=>id!==lead);
      if(config.pressureAI&&next.length){
        const moves=[lead,next[Math.floor(random()*next.length)]];
        combo={id:b.id+':combo:'+(++comboSequence),moves,index:0};
        emit('comboStart',{comboId:combo.id,moves});
        emit('comboStep',{comboId:combo.id,index:0,move:lead});
      }
    }
    function tick(manual){
      b.time=++b.tick*STEP;boxes=[];
      if(b.dead)return;
      for(const [id,e] of parries)if(b.time-e.time>2)parries.delete(id);
      if(b.balance&&b.state!=='fallen'){
        const next=Math.max(0,Math.abs(b.balance)-STEP*(b.phase===1?3:2));
        setBalance(Math.sign(b.balance)*next,'regen');
      }
      if(b.state!=='fallen')b.height=(6+1.7*Math.sin(b.time*12))*k;
      if(cast)moveTick();
      else if(evade)evadeTick();
      else if(regroup&&alive()&&!manual)regroupTick();
      else if(b.state==='fallen'){
        b.elapsed+=STEP;b.height=0;
        if(b.time>=fallenUntil-EPS){b.state='approach';b.elapsed=0;wait=.22;emit('splitEnd',{side:splitSide});}
      }else{
        wait-=STEP;
        if(b.state==='stagger'&&wait<=EPS){b.state='approach';b.elapsed=0;wait=.20;}
        if(b.state==='link'&&wait<=EPS){
          const id=combo?.moves[1];b.state='approach';
          if(!manual&&id&&alive()&&within(id,distance(b,player))&&startMove(id)){
            combo.index=1;emit('comboStep',{comboId:combo.id,index:1,move:id});
          }else{stopCombo('outOfRange');wait=.58;}
        }else if(b.state==='approach'&&!manual&&alive()&&!tryEvade()){
          if(!tryRegroup()){
            if(wait<=EPS)decide();else if(distance(b,player)>182*k)pursue();
          }
        }
      }
      terrain();updateFormation(manual);Motion.step(b,STEP);
    }
    function cancelMove(reason='hostCancel'){
      if(b.dead)return false;
      const fallen=b.state==='fallen';
      abort(reason);b.suspended=['sceneExit','targetDefeated'].includes(reason);
      if(!fallen){b.state='stagger';b.elapsed=0;wait=.8;}
      emit('cancel',{reason,suspended:b.suspended});return true;
    }
    function update(dt,input={}){
      if(input.world)world=input.world;
      if(valid(input.player))player=input.player;
      threats=(Array.isArray(input.threats)?input.threats:[]).slice(0,16).filter(t=>
        t?.hostile!==false&&typeof t?.id==='string'&&finite(t.timeToImpact)&&t.timeToImpact>=0&&t.timeToImpact<=2
        &&valid(t.shape)&&finite(t.shape.r)&&t.shape.r>0&&t.shape.r<=2000&&['circle','sector','capsule','ring'].includes(t.shape.type));
      if(player?.alive===false&&!b.dead&&!b.suspended)cancelMove('targetDefeated');
      if(finite(dt)&&dt>0&&!b.suspended){
        acc+=clamp(dt,.004,.25);
        while(acc>=STEP-EPS){acc-=STEP;tick(!!input.manual);}
      }
      const out=events;events=[];return out;
    }
    function getTelegraphs(){
      if(!cast||!['windup','active'].includes(b.state))return [];
      const q=cast,active=b.state==='active';
      if(q.id==='crosswind'){
        return copy(q.plan.flatMap((lane,i)=>{
          const m=minis[lane.slot],delay=(active?0:q.duration)+lane.launch-b.elapsed;
          if(!available(m)||active&&delay<=-lane.duration+EPS)return [];
          const from=active?mix(lane.from,lane.to,laneProgress(lane,b.elapsed)):lane.from;
          return [{...capsule(from,lane.to,lane.r),objectId:m.id,slot:m.slot,move:q.id,castId:q.castId,
            locked:true,strike:i+1,active:active&&delay<=0,safe:false,parryable:false,
            progress:clamp(1-delay/(q.duration+lane.launch),0,1),timeToImpact:Math.max(0,delay)}];
        }));
      }
      return copy(shapes(q,active).map(s=>({...s,move:q.id,castId:q.castId,active,locked:true,strike:q.strike+1,
        safe:!!s.safe,parryable:!!q.m.parryable,progress:active?clamp(b.elapsed/q.m.active,0,1):clamp(b.elapsed/q.duration,0,1),
        timeToImpact:active?0:Math.max(0,q.duration-b.elapsed)})));
    }
    function getMinis(){
      const active=b.state==='active'&&isDive(cast?.id);
      return minis.map(m=>{
        const lane=active?cast.plan.find(lane=>lane.slot===m.slot):null;
        return {...miniPoint(m),id:m.id,objectId:m.id,slot:m.slot,visible:available(m),
          remaining:Math.max(0,m.returnAt-b.time),
          inDive:!!(lane&&b.elapsed>=lane.launch-EPS&&b.elapsed<lane.launch+lane.duration-EPS)};
      });
    }
    function getHurtboxes(){
      if(b.dead)return [];
      const main=[['head','head',14],['body','body',23],['ears','earL',10],['ears','earR',10],
        ['wingL','wingL',21],['wingR','wingR',21]].map(([part,joint,r])=>({
          ...circle(Motion.point(b,joint),r*k),id:b.id+':'+joint,part,element:PARTS[part].element,
          broken:b.parts[part]===0,weak:part==='ears'&&b.time<earWeakUntil
        }));
      const swarm=getMinis().filter(m=>m.visible).map(m=>({...circle(m,11*k),id:m.id,objectId:m.id,
        part:'mini',kind:'flockMember',element:'wind',lockable:false,targetable:false,hp:null}));
      return [...main,...swarm];
    }
    function snapshot(){
      return copy({version:VERSION,id:b.id,kind:b.kind,x:b.x,y:b.y,angle:b.angle,r:b.r,height:b.height,
        state:b.state,elapsed:b.elapsed,time:b.time,tick:b.tick,move:b.move,phase:b.phase,hp:b.hp,maxHp:b.maxHp,
        dead:b.dead,suspended:b.suspended,balance:b.balance,parts:b.parts,cooldowns,combo,
        castId:cast?.castId??null,minis:getMinis(),behavior:{mode:behavior,goal,nextEvade,evade,formation:formationMode,nextRegroup},
        splitState:{side:splitSide,fallenRemaining:Math.max(0,fallenUntil-b.time),earWeakRemaining:Math.max(0,earWeakUntil-b.time)}});
    }
    return Object.assign(b,{update,takeHit,getHurtboxes,getTelegraphs,getHitboxes:()=>copy(boxes),
      getHazards:()=>copy(hazards.map(h=>({...h,remaining:Math.max(0,h.spawn+h.life-b.time)}))),getObstacles:()=>copy(rocks()),
      getMouth:()=>Motion.point(b,'mouth'),getMinis,snapshot,startMove,cancelMove,
      resume(){if(b.dead)return false;b.suspended=false;emit('resume');return true;},
      setEnvironment(next){
        const suspended=b.suspended;cancelMove('environmentChange');b.suspended=suspended;
        world=next||{};route=null;Object.assign(b,fitPoint(b,b.r,rocks(),bounds));
      },
      interact(e={}){
        if(e.action==='hitObject')return takeHit(e.hit??e);
        const h=parries.get(e.attackId);
        if(e.action!=='parry'||b.dead||b.suspended||!h||h.targetId!==e.playerId)return false;
        parries.delete(e.attackId);emit('parry',{attackId:e.attackId,targetId:e.playerId,move:h.move});return true;
      }});
  }
  return {VERSION,STEP,MOVES,PARTS,TUNING,create,contains,safeContains,fitPoint,pathTo,segDist:segmentDistance,geometry:Geometry};
});
;
// duskflitter_mesh.js
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./duskflitter_motion.js'));else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.DuskflitterMesh=factory(root.BIOHunter.DuskflitterMotion);}})(typeof globalThis!=='undefined'?globalThis:this,function(Motion){
'use strict';
const xs=Array.from({length:9},(_,i)=>i*160),ys=Array.from({length:11},(_,i)=>i*128),vertices=ys.flatMap(y=>xs.map(x=>({x,y}))),faces=[];
for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){const a=j*xs.length+i,z=a+1,c=a+xs.length,d=c+1;faces.push([a,z,d],[a,d,c]);}
function jacobian(uv,p){const [a,z,c]=uv,[u,v,w]=p,den=(z.x-a.x)*(c.y-a.y)-(c.x-a.x)*(z.y-a.y);return((v.x-u.x)*(w.y-u.y)-(w.x-u.x)*(v.y-u.y))/den;}
function triangle(ctx,image,uv,p){const [u0,u1,u2]=uv,[p0,p1,p2]=p,du1=u1.x-u0.x,dv1=u1.y-u0.y,du2=u2.x-u0.x,dv2=u2.y-u0.y,den=du1*dv2-du2*dv1,dx1=p1.x-p0.x,dy1=p1.y-p0.y,dx2=p2.x-p0.x,dy2=p2.y-p0.y,a=(dx1*dv2-dx2*dv1)/den,c=(dx2*du1-dx1*du2)/den,b=(dy1*dv2-dy2*dv1)/den,d=(dy2*du1-dy1*du2)/den,e=p0.x-a*u0.x-c*u0.y,f=p0.y-b*u0.x-d*u0.y,cx=(p0.x+p1.x+p2.x)/3,cy=(p0.y+p1.y+p2.y)/3;
 ctx.save();ctx.beginPath();p.forEach((q,i)=>{const prev=p[(i+2)%3],next=p[(i+1)%3],la=Math.hypot(q.x-prev.x,q.y-prev.y)||1,lz=Math.hypot(next.x-q.x,next.y-q.y)||1,n1={x:(q.y-prev.y)/la,y:-(q.x-prev.x)/la},n2={x:(next.y-q.y)/lz,y:-(next.x-q.x)/lz},den=Math.max(.005,1+n1.x*n2.x+n1.y*n2.y),dx=(n1.x+n2.x)*.65/den,dy=(n1.y+n2.y)*.65/den,x=q.x+dx,y=q.y+dy;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(image,0,0,image.width,image.height,0,0,1280,1280);ctx.restore();}
function makeRenderer(image,canvasFactory){let stats={triangles:0,inverted:0,minJacobian:0,mode:'duskflitter-deformation'},surface=null;const factory=canvasFactory||(()=>typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(1,1));return{draw(ctx,rig){const points=vertices.map(v=>Motion.mapPoint(rig,v.x,v.y));if(!surface)surface=factory();const side=Math.ceil(480*rig.scale+64),quality=2,x=rig.x-side/quality/2,y=rig.y-side/quality/2;if(surface.width!==side){surface.width=side;surface.height=side;}const target=surface.getContext('2d');target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,side,side);target.setTransform(quality,0,0,quality,-x*quality,-y*quality);target.globalCompositeOperation='source-over';stats={triangles:0,inverted:0,minJacobian:Infinity,mode:'duskflitter-deformation'};for(const ids of faces){const uv=ids.map(i=>vertices[i]),p=ids.map(i=>points[i]),j=jacobian(uv,p);if(!Number.isFinite(j))continue;stats.minJacobian=Math.min(stats.minJacobian,j);if(j<=0){stats.inverted++;continue;}triangle(target,image,uv,p);stats.triangles++;}ctx.drawImage(surface,x,y,side/quality,side/quality);},getStats:()=>({...stats}),layout:{sourceSize:[1280,1280],vertices,faces,rest:Motion.REST,renderScale:Motion.SCALE}};}
return{VERSION:'1.0.0',makeRenderer,vertices,faces,jacobian};
});
;
// duskflitter_vfx.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./duskflitter.js'));
  else (root.BIOHunter??={}).DuskflitterVFX=factory(root.BIOHunter.Duskflitter);
})(globalThis,function(Core){
  'use strict';
  const TAU=Math.PI*2,wind='129,232,246',dark='213,167,250',pale='233,250,252',safe='159,234,190';
  const clamp=n=>Math.max(0,Math.min(1,n));
  const rgba=(color,alpha)=>'rgba('+color+','+clamp(alpha)+')';
  function ring(c,x,y,r){c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);}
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
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,rgba(color,alpha));g.addColorStop(.4,rgba(color,alpha*.44));g.addColorStop(1,rgba(color,0));
    ring(c,p.x,p.y,r);c.fillStyle=g;c.fill();
  }
  const tone=move=>Core.MOVES[move]?.elements?pale:Core.MOVES[move]?.element==='dark'?dark:wind;
  function telegraphs(c,b){
    c.save();
    for(const s of b.getTelegraphs()){
      const inner=s.safe&&s.move==='echoPulse',color=inner?safe:s.move==='crosswind'&&s.strike===2?dark:tone(s.move);
      trace(c,s);c.fillStyle=rgba(color,s.active?.31:inner?.08:s.safe?.04:.10+.17*s.progress);c.fill();
      c.setLineDash(s.active?[]:s.parryable?[2,3]:inner?[5,6]:[8,5]);c.lineDashOffset=-b.time*26;
      c.strokeStyle=rgba(color,s.active?.94:.72);c.lineWidth=s.move==='echoPulse'?2.4:1.8;c.stroke();c.setLineDash([]);
      if(s.type==='capsule'&&!s.active){
        const a=Math.atan2(s.y2-s.y,s.x2-s.x);
        const u=.22+.70*s.progress,x=s.x+(s.x2-s.x)*u,y=s.y+(s.y2-s.y)*u;
        c.beginPath();c.moveTo(x-Math.cos(a-.58)*12,y-Math.sin(a-.58)*12);c.lineTo(x,y);
        c.lineTo(x-Math.cos(a+.58)*12,y-Math.sin(a+.58)*12);c.stroke();
      }
      if(s.type==='ring'&&s.active){
        const middle=(s.inner+s.r)/2;
        ring(c,s.x,s.y,middle);c.strokeStyle=rgba(pale,.91);c.lineWidth=2.9;c.stroke();
      }
      if(s.move==='echoShards'&&!s.active){
        ring(c,s.x,s.y,s.r*(.32+s.progress*.68));c.lineWidth=1.5;c.strokeStyle=rgba(pale,.65*s.progress);c.stroke();
        const h=2+3*s.progress;c.beginPath();c.moveTo(s.x,s.y-h);c.lineTo(s.x+h,s.y);
        c.lineTo(s.x,s.y+h);c.lineTo(s.x-h,s.y);c.closePath();c.fillStyle=rgba(dark,.93);c.fill();
      }
    }
    c.restore();
  }
  function vision(c,b,viewer){
    const effect=b.getHazards().find(h=>h.kind==='nightGale');
    if(!effect)return false;
    const p=viewer&&Number.isFinite(viewer.x)&&Number.isFinite(viewer.y)?viewer:b,r=effect.visionRadius;
    const a=Math.min(1,(b.time-effect.spawn)*3,effect.remaining*2.4);
    const g=c.createRadialGradient(p.x,p.y,r*.65,p.x,p.y,r*1.14);
    g.addColorStop(0,rgba('14,14,36',0));g.addColorStop(.66,rgba('14,14,36',.38*a));
    g.addColorStop(1,rgba('9,9,28',.72*a));
    c.save();ring(c,b.bounds.cx,b.bounds.cy,b.bounds.r);c.fillStyle=g;c.fill();c.restore();
    return Math.hypot(p.x-b.x,p.y-b.y)>r+5;
  }
  function flecks(c,p,r,age,color,a,n=25){
    for(let i=0;i<n;i++){
      const angle=i*2.39996+age*.6,d=r*(.19+(i%7)/8)*(.76+.24*Math.sin(age+i));
      ring(c,p.x+Math.cos(angle)*d,p.y+Math.sin(angle)*d,1+i%4*.56);
      c.fillStyle=rgba(color,a*(.43+i%4*.14));c.fill();
    }
  }
  function atlas(c,im,row,p,size,u,a){
    if(!im||im.complete===false||!(im.naturalWidth||im.width))return;
    const cell=(im.naturalWidth||im.width)/4;
    c.save();c.globalAlpha=clamp(a);
    c.drawImage(im,Math.min(3,Math.floor(u*4))*cell,row*cell,cell,cell,p.x-size/2,p.y-size/2,size,size);
    c.restore();
  }
  function swirl(c,b,p,r,a){
    for(let i=0;i<5;i++){
      const angle=b.time*10+i*TAU/5;
      c.beginPath();c.arc(p.x,p.y,r*(.48+i*.105),angle,angle+.86+i*.05);
      c.strokeStyle=rgba(i%2?wind:pale,a*(.61+i*.04));c.lineWidth=1.6+i*.53;c.stroke();
      glow(c,{x:p.x+Math.cos(angle)*r*(.48+i*.105),y:p.y+Math.sin(angle)*r*(.48+i*.105)},8,wind,a*.74);
    }
  }
  function draw(c,b,cues,image,showSource){
    c.save();
    const k=b.config.scale;
    for(const e of cues){
      const u=(b.time-e.time)/e.life;
      if(u<0||u>=1)continue;
      if(!showSource&&['fuseEnd','fuseBroken','partBreak','elementSplit','miniReturn','miniDisperse'].includes(e.type))continue;
      const f=1-u,color=e.side==='dark'?dark:e.side==='wind'?wind:tone(e.move);
      if(e.type==='echoShatter'){
        for(const s of e.shapes){
          glow(c,s,s.r*(1+.44*u),dark,.84*f);
          ring(c,s.x,s.y,s.r*(.22+.78*u));c.lineWidth=2+3*f;c.strokeStyle=rgba(pale,.85*f);c.stroke();
          for(let i=0;i<12;i++){
            const a=i*TAU/12,d=s.r*(.35+u*.69);
            c.save();c.translate(s.x+Math.cos(a)*d,s.y+Math.sin(a)*d);c.rotate(a);
            c.beginPath();c.moveTo(-2,-1);c.lineTo(9*f+2,0);c.lineTo(-2,2.2);c.closePath();
            c.fillStyle=rgba(i%2?pale:dark,.94*f);c.fill();c.restore();
          }
          atlas(c,image,0,s,s.r*2.2,u,.57*f);
        }
      }else if(e.type==='flockLaunch'){
        const s=e.shape,hue=e.strike===1?wind:dark,p={x:s.x+(s.x2-s.x)*clamp(u*1.3),y:s.y+(s.y2-s.y)*clamp(u*1.3)};
        glow(c,p,17*k,hue,.85*f);flecks(c,p,23*k,u*2,hue,.78*f,12);
      }else if(e.type==='spinBeat'){
        swirl(c,b,e.shape,e.shape.r,f);
        atlas(c,image,1,e.shape,e.shape.r*2.1,u,.54*f);
      }else if(e.type==='move'&&['fangNip','wingGust','swoopPass'].includes(e.move)){
        for(const s of e.shapes){
          trace(c,s);c.fillStyle=rgba(color,.28*f);c.fill();c.strokeStyle=rgba(color,.92*f);
          c.lineWidth=(1+3*f)*k;c.stroke();
          if(s.type==='sector')for(let i=0;i<4;i++){
            c.beginPath();c.arc(s.x,s.y,s.r*(.39+i*.195),s.angle-s.arc*.43,s.angle+s.arc*.43);
            c.lineWidth=1.4+i*.6;c.strokeStyle=rgba(i%2?color:pale,f*.58);c.stroke();
          }
        }
        atlas(c,image,e.move==='fangNip'?2:1,e,130*k,u,.56*f);
      }else if(e.type==='move'&&e.move==='echoPulse'){
        atlas(c,image,0,e,(85+220*u)*k,u,.49*f);
        flecks(c,e,(60+150*u)*k,u*4,dark,.72*f);
      }else{
        const small=e.type==='miniDisperse'||e.type==='miniReturn',r=(small?27:e.type==='elementSplit'?110:70)*k;
        glow(c,e,r,color,.45*f);
        flecks(c,e,r*(.53+.55*u),u*3,color,f,small?12:30);
        if(!small||e.type==='miniReturn'){
          ring(c,e.x,e.y,r*(.22+.78*u));c.strokeStyle=rgba(color,.75*f);c.lineWidth=1+2*f;c.stroke();
        }
        atlas(c,image,small?3:2,e,r*1.50,u,.69*f);
      }
    }
    if(showSource&&b.state==='windup'&&b.move==='nightGale'){
      const charge=clamp(b.elapsed/1.4);
      swirl(c,b,b,(86-22*charge)*k,.55+charge*.34);
      flecks(c,b,(64-29*charge)*k,b.time*2,dark,.62+charge*.3);
    }
    if(showSource&&b.state==='windup'&&['echoPulse','echoShards'].includes(b.move)){
      const origin=b.getMouth(),charge=clamp(b.elapsed/Core.MOVES[b.move].tele);
      glow(c,origin,(12+17*charge)*k,dark,.33+.62*charge);
      for(let i=0;i<3;i++){
        const p=(charge*1.8+i/3)%1;
        ring(c,origin.x,origin.y,(10+25*p)*k);c.strokeStyle=rgba(pale,.55*(1-p)*charge);c.lineWidth=1.7;c.stroke();
      }
    }
    if(b.move==='galeSpin'&&b.state==='active'){
      const s=b.getTelegraphs()[0];if(s)swirl(c,b,s,s.r,.73);
    }
    c.restore();
  }
  return {VERSION:'1.0.0',trace,ring,glow,rgba,wind,dark,pale,safe,vision,telegraphs,draw};
});
;
// duskflitter_skin.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(
    require('./duskflitter_motion.js'),require('./duskflitter_mesh.js'),require('./duskflitter_vfx.js'));
  else (root.BIOHunter??={}).DuskflitterSkin=factory(root.BIOHunter.DuskflitterMotion,root.BIOHunter.DuskflitterMesh,root.BIOHunter.DuskflitterVFX);
})(globalThis,function(Motion,Mesh,VFX){
  'use strict';
  const {glow,ring,rgba,wind,dark}=VFX;
  const good=im=>!!im&&(im.naturalWidth||im.width)>0&&im.complete!==false;
  function ellipse(c,x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function silhouette(c,span,depth,color,flap){
    c.beginPath();c.moveTo(0,-depth*.25);
    for(const side of [-1,1]){
      c.quadraticCurveTo(side*span*.37,-depth*.63,side*span,-depth*.65+flap);
      c.quadraticCurveTo(side*span*.86,-depth*.31,side*span*.97,depth*.12+flap);
      c.quadraticCurveTo(side*span*.76,-depth*.15,side*span*.63,depth*.53);
      c.quadraticCurveTo(side*span*.42,depth*.17,side*span*.23,depth*.59);
      c.lineTo(0,depth*.61);
    }
    c.closePath();c.fillStyle=color;c.fill();
    c.lineWidth=1.25;c.strokeStyle='#9ac9df';c.stroke();
    ellipse(c,0,0,span*.23,depth*.59,'#30243d');
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(0,-depth*.34);c.lineTo(side*span*.27,-depth*.90);c.lineTo(side*span*.35,-depth*.16);
      c.fillStyle='#9a7eb0';c.fill();
    }
  }
  function fallback(c,r){
    c.save();c.translate(r.x,r.y);c.rotate(r.angle);c.scale(r.scale,r.scale);
    silhouette(c,66-16*r.fold,40,'#526c86',Math.sin(r.gait)*6);c.restore();
  }
  function drawMini(c,m,b,im){
    const k=b.config.scale,frame=(Math.floor(b.time*11+m.slot*2)%4+4)%4,size=38*k;
    c.save();c.translate(m.x,m.y);c.rotate(m.angle+Math.PI/2);
    if(m.inDive){
      c.beginPath();c.moveTo(0,26*k);c.quadraticCurveTo(5*k,13*k,0,0);
      c.lineWidth=2*k;c.strokeStyle=rgba(wind,.67);c.stroke();
    }
    if(good(im)){
      const cell=(im.naturalWidth||im.width)/4;
      c.drawImage(im,frame*cell,0,cell,im.naturalHeight||im.height,-size/2,-size/2,size,size);
    }else silhouette(c,14*k,11*k,'#6a91b3',Math.sin(b.time*22+m.slot)*4*k);
    c.restore();
  }
  function makeRenderer(image){
    let mesh=null,atlas=null,mini=null,cues=[],session=null,mode='fallback';
    const activeSet=new Set(['fangNip','wingGust','swoopPass','echoPulse']);
    const cueSet=new Set(['miniDisperse','miniReturn','spinBeat','echoShatter','flockLaunch','fuseEnd','fuseBroken','partBreak','elementSplit','phase']);
    return {
      setImage(im){image=im;mesh=null;},
      setEffectImages(value={}){atlas=value.echo||value.atlas||null;},
      setEnvironmentImages(value={}){mini=value.mini||null;},
      observe(b,events){
        if(b!==session){session=b;cues=[];}
        for(const e of events){
          if(e.type==='cancel'||e.type==='death'){cues=[];continue;}
          if(e.type==='move'&&e.stage==='active'&&activeSet.has(e.move))cues.push({...e,life:.58});
          else if(cueSet.has(e.type))cues.push({...e,life:e.type==='elementSplit'?.99:.63});
        }
        cues=cues.filter(e=>b.time-e.time<e.life);
      },
      draw(c,b){
        const r=Motion.rig(b),k=b.config.scale,s=b.snapshot();
        c.save();
        ellipse(c,b.x,b.y,38*k,13*k,'rgba(7,15,27,.40)');
        if(b.dead)c.globalAlpha*=.76;
        if(good(image)){mesh??=Mesh.makeRenderer(image);mesh.draw(c,r);mode='mesh';}
        else{fallback(c,r);mode='fallback';}
        if(!b.dead){
          const w=Math.max(0,-b.balance/100),d=Math.max(0,b.balance/100),pulse=.91+.09*Math.sin(b.time*9);
          for(const side of ['L','R']){
            const tip=Motion.point(b,'wingTip'+side),ear=Motion.point(b,'ear'+side);
            glow(c,tip,(11+13*w)*k,wind,(.19+.60*w)*pulse);
            glow(c,ear,(10+13*d)*k,dark,(.13+.68*d+s.splitState.earWeakRemaining/16)*pulse);
            if(w>.24){
              c.beginPath();c.moveTo(tip.x,tip.y);c.lineTo(tip.x-12*k*Math.cos(b.angle),tip.y-12*k*Math.sin(b.angle));
              c.strokeStyle=rgba(wind,w*.62);c.lineWidth=1.5;c.stroke();
            }
          }
          for(const m of b.getMinis())if(m.visible)drawMini(c,m,b,mini);
        }
        c.restore();
      },
      drawEffects(c,b,showSource=true){if(!b.dead)VFX.draw(c,b,cues,atlas,showSource);},
      getStats(){return {mode,mesh:mesh?.getStats()||null,atlas:good(atlas),mini:good(mini),cues:cues.length};}
    };
  }
  function drawObstacles(c,b){
    c.save();
    for(const o of b.getObstacles()){
      if(o.hidden)continue;
      ellipse(c,o.x,o.y,o.r,o.r,'#173544');ring(c,o.x,o.y,o.r);
      c.strokeStyle='#66858e';c.lineWidth=1.6;c.stroke();
    }
    c.restore();
  }
  return {VERSION:'1.0.0',makeRenderer,drawTelegraphs:VFX.telegraphs,drawVision:VFX.vision,drawObstacles};
});
;
// host_adapter.js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports=factory(require('./duskflitter.js'),require('./duskflitter_skin.js'));
  else (root.BIOHunter ??= {}).createDuskflitterAdapter=factory(root.BIOHunter.Duskflitter,root.BIOHunter.DuskflitterSkin);
})(globalThis, function (Core,Skin) {
  'use strict';
  return function createDuskflitterAdapter(options={}){
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setEffectImages(options.effectImages);renderer.setEnvironmentImages(options.environmentImages);
    let viewer=null;
    const adapter={boss,renderer,update(dt,input){
      if(input?.player)viewer=input.player;
      const events=boss.update(dt,input);renderer.observe(boss,events);return events;
    },draw(c,player=viewer){
      Skin.drawObstacles(c,boss);
      const dim=Skin.drawVision(c,boss,player);
      Skin.drawTelegraphs(c,boss);
      c.save();if(dim)c.globalAlpha*=.54;
      renderer.draw(c,boss);c.restore();renderer.drawEffects(c,boss);
    }};
    for(const method of ['takeHit','getMouth','getMinis','getHurtboxes','getHitboxes','getTelegraphs','getHazards',
      'getObstacles','snapshot','cancelMove','resume','setEnvironment','startMove','interact']){
      adapter[method]=(...args)=>boss[method](...args);
    }
    return adapter;
  };
});

})();
if (typeof module === 'object' && module.exports) module.exports = globalThis.BIOHunter;
