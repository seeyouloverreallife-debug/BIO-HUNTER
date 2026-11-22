(function(){
const module=undefined;
// tundrahorn_geometry.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).TundrahornGeometry=factory();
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
  function safeContains(shape,p){
    if(!shape.safe)return false;
    const d=distance(shape,p),r=p.r||0;
    return d+r<=shape.r+EPS&&(shape.type!=='ring'||d-r>shape.innerR+EPS);
  }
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
// tundrahorn_motion.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).TundrahornMotion=factory();
})(globalThis,function(){
  'use strict';
  const TAU=Math.PI*2,STRIDE_LENGTH=72;
  const FOOT_ORDER=Object.freeze(['legHL','legFL','legHR','legFR']);
  const LANDMARKS={
    tusks:[[-33,-66,21],[33,-66,21]],legFL:[[-47,-54,18]],legFR:[[47,-54,18]],
    legHL:[[-63,33,17]],legHR:[[63,33,17]],backrock:[[4,70,42]],
    trunk:[[0,-102,14],[0,-62,14]],head:[[0,-8,26]],body:[[0,27,31]]
  };
  const clamp=(n,a,z)=>Math.max(a,Math.min(z,n)),fraction=n=>n-Math.floor(n);
  const attach=b=>{b.motion={x:b.x,y:b.y,stride:0,pace:0,kneel:0,rear:0};};
  function step(b,dt){
    const m=b.motion,d=Math.hypot(b.x-m.x,b.y-m.y),ease=Math.min(1,dt*11),k=b.config.scale;
    const walking=b.state==='approach'&&d>1e-5;
    const last=Math.floor(m.stride*FOOT_ORDER.length);
    m.x=b.x;m.y=b.y;
    if(walking)m.stride+=d/(STRIDE_LENGTH*k);
    m.pace+=(clamp(walking?d/(dt*52*k):0,0,1)-m.pace)*ease;
    m.kneel+=(Number(b.state==='fallen'||b.dead)-m.kneel)*ease;
    const rising=b.state==='windup'&&['avalanche','permafrost','glacierRupture'].includes(b.move);
    m.rear+=(Number(rising)-m.rear)*ease;
    const planted=Math.floor(m.stride*FOOT_ORDER.length);
    return planted>last?FOOT_ORDER[(planted-1)%FOOT_ORDER.length]:null;
  }
  function pose(b){
    const k=b.config.scale,m=b.motion,angle=b.angle+Math.PI/2+m.kneel*(b.splitSide==='earth'?.20:-.26);
    const pace=m.pace*(1-m.kneel)*(1-m.rear),step=m.stride*TAU;
    const stance=b.stompFoot&&b.state==='windup'?Math.sin(clamp(b.elapsed/b.stompTele,0,1)*Math.PI/2):0;
    const feet=FOOT_ORDER.map((id,i)=>{
      const [x,y]=LANDMARKS[id][0],p=fraction(m.stride-(i+1)/FOOT_ORDER.length);
      const length=p<.66?-5+p*9/.66:4-(p-.66)*9/.34;
      const lift=p<.66?0:Math.sin((p-.66)/.34*Math.PI);
      const stamp=id===b.stompFoot?stance:0;
      return {x,y,dx:-Math.sign(x)*(1.6*lift*pace+4*stamp),dy:length*pace+(y<0?6:-6)*stamp};
    });
    return {x:b.x,y:b.y,angle,c:Math.cos(angle),s:Math.sin(angle),
      sx:k*(1+.16*m.kneel+Math.sin(step)*.021*pace+.024*stance),sy:k*(1-.15*m.kneel-.09*m.rear),
      lean:(-m.rear*8+Math.sin(2*step)*1.4*pace)*k,feet,animated:pace>.025||stance>.005};
  }
  function deform(o,x,y){
    let u=x,v=y;
    for(const f of o.feet){
      const w=Math.max(0,1-((x-f.x)/34)**2-((y-f.y)/38)**2);
      u+=w*w*f.dx;v+=w*w*f.dy;
    }
    return {x:u,y:v};
  }
  function restPoint(b,id){
    const [u,v,r]=LANDMARKS[id][0],a=b.angle+Math.PI/2,k=b.config.scale;
    return {x:b.x+(u*Math.cos(a)-v*Math.sin(a))*k,y:b.y+(u*Math.sin(a)+v*Math.cos(a))*k,r:r*k};
  }
  function part(b,id){
    const o=pose(b),{x,y,s,c,sx,sy,lean}=o;
    return (LANDMARKS[id]||LANDMARKS.body).map(([u,v,r])=>{
      const n=deform(o,u,v);
      return {x:x+n.x*sx*c-(n.y*sy+lean)*s,y:y+n.x*sx*s+(n.y*sy+lean)*c,r:r*b.config.scale};
    });
  }
  return {attach,step,pose,deform,part,restPoint,FOOT_ORDER,STRIDE_LENGTH};
});
;
// tundrahorn.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./tundrahorn_geometry.js'),require('./tundrahorn_motion.js'));
  else (root.BIOHunter??={}).Tundrahorn=factory(root.BIOHunter.TundrahornGeometry,root.BIOHunter.TundrahornMotion);
})(globalThis,function(G,Motion){
  'use strict';
  const VERSION='1.2.0',STEP=1/120,EPS=1e-7,TAU=Math.PI*2,ICE='ice',EARTH='earth';
  const ULTIMATE='glacierRupture';
  const RUPTURE_BANDS=[.36,.68,1],RUPTURE_GAP=.425,RUPTURE_WINDOW=.25;
  const {clamp,point,distance,direction,offset,fitPoint,pathTo,segmentDistance,contains,safeContains}=G;
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),finite=Number.isFinite;
  const clone=v=>JSON.parse(JSON.stringify(v)),pos=p=>point(p.x,p.y);
  const mix=(a,z,t)=>point(a.x+(z.x-a.x)*t,a.y+(z.y-a.y)*t);
  const turn=(a,z)=>Math.atan2(Math.sin(z-a),Math.cos(z-a));
  const circle=(p,r)=>({type:'circle',...pos(p),r});
  const sector=(p,a,span,r)=>({...circle(p,r),type:'sector',angle:a,arc:span*Math.PI/180});
  const capsule=(a,z,r)=>({type:'capsule',...pos(a),x2:z.x,y2:z.y,r});
  const ring=(p,innerR,r)=>({...circle(p,r),innerR,inner:innerR,type:'ring'});
  const part=(th,element,hp=null)=>Object.freeze({th,element,hp});
  const move=(th,element,phase,tele,active,recovery,damage,range,extra={})=>
    Object.freeze({th,element,phase,tele,active,recovery,damage,range,...extra});
  const LEGS=['legFL','legFR','legHL','legHR'],TUSK_MOVES=['tuskScoop','twinTusk'];
  const PARTS=Object.freeze({
    tusks:part('งาน้ำแข็ง',ICE,1000),legFL:part('ขาหน้าซ้าย',ICE,450),legFR:part('ขาหน้าขวา',ICE,450),
    legHL:part('ขาหลังซ้าย',ICE,450),legHR:part('ขาหลังขวา',ICE,450),backrock:part('เกราะหินหลัง',EARTH,1200),
    trunk:part('งวง',EARTH),head:part('หัว',EARTH),body:part('ลำตัว',EARTH)
  });
  const MOVES=Object.freeze({
    tuskScoop:move('ช้อนงา',ICE,1,.85,.25,1,30,164,{parryable:true}),
    trunkSlam:move('ฟาดงวง',EARTH,1,.75,.20,.90,26,204),
    stomp:move('กระทืบ',EARTH,1,.95,.20,1.15,24,144,{cooldown:4.5}),
    frostBreath:move('ลมหายใจเยือก',ICE,1,.95,1,1.10,6,255),
    charge:move('พุ่งชน',EARTH,1,1.10,.70,1.30,34,335,{solo:true,cooldown:11}),
    rockShed:move('สะบัดหิน',EARTH,2,1,.30,1.10,16,230,{cooldown:6}),
    iceQuake:move('แผ่นดินเยือก',ICE,2,1.10,.40,1.30,26,245,{cooldown:8}),
    twinTusk:move('งาคู่',ICE,3,.85,.25,1.30,28,185,{secondTele:.65,secondActive:.25,secondDamage:32,cooldown:6.5}),
    avalanche:move('หิมะถล่ม',ICE,3,2.60,.60,1.80,36,500,{mixed:true,solo:true,cooldown:30}),
    permafrost:move('ยุคน้ำแข็ง',ICE,1,1.60,.30,1.30,24,500,{mixed:true,solo:true,cooldown:26}),
    [ULTIMATE]:move('มหาวิบัติธารน้ำแข็ง',ICE,3,2.65,1.10,2.05,76,500,{mixed:true,solo:true,cooldown:43})
  });
  const ARENA=Object.freeze({id:'arena_hd_glacier',th:'เชิงเขาธารน้ำแข็ง',bounds:Object.freeze({cx:480,cy:312,r:312})});
  const TUNING=Object.freeze({bodyRadius:70,pillarHp:120,pillarLife:25,pillarRadius:25,maxPillars:3,pillarBoost:1.5,
    tiltAt:50,chargeDaze:2,legFall:4,splitFall:3,iceWeak:6,iceLock:8,fuseAt:60,fuseBonus:15,
    balanceDivisor:.00029,balanceDecay:3,advantage:1.5,slickSlow:.82,comboSize:[2,2,3],
    comboGap:[.50,.42,.34],comboRest:[1,.8,.6],walkSpeed:[52,56,60],walkTurn:[.91,1.02,1.15],
    stalkAt:[106,102,98],stompNear:123,stompRadius:100});

  function create(options={}){
    const config={hp:4400,scale:1,intensity:1,huntAI:true,pressureAI:true,deathReason:'retreat',...options.config};
    config.hp=finite(config.hp)&&config.hp>0?config.hp:4400;
    config.scale=finite(config.scale)?clamp(config.scale,.55,1.55):1;
    config.intensity=finite(config.intensity)?clamp(config.intensity,0,4):1;
    const k=config.scale,hooks=options.hooks||{},bounds={...ARENA.bounds,...options.bounds};
    for(const key of Object.keys(ARENA.bounds))if(!finite(bounds[key]))bounds[key]=ARENA.bounds[key];
    bounds.r=Math.max(125,bounds.r);
    const center=point(bounds.cx,bounds.cy),r=TUNING.bodyRadius*k;
    let world=options.world||{},player=null,seed=(options.seed??6192)>>>0||1,pillars=[];
    const rocks=()=>[...(world.rocks||[]),...(world.obstacles||[])].filter(o=>valid(o)&&finite(o.r)&&o.r>0&&o.solid!==false);
    const physical=()=>[...rocks(),...pillars];
    const start=point(finite(options.x)?options.x:bounds.cx,finite(options.y)?options.y:bounds.cy);
    const b={id:options.id||'tundrahorn',kind:'tundrahorn',arenaId:ARENA.id,elements:[ICE,EARTH],element:ICE,config,bounds,
      ...fitPoint(start,r,rocks(),bounds),r,angle:finite(options.angle)?options.angle:-Math.PI/2,
      hp:config.hp,maxHp:config.hp,phase:1,time:0,tick:0,move:null,state:'approach',elapsed:0,dead:false,suspended:false,
      stompFoot:null,stompTele:MOVES.stomp.tele,walkingSpeed:0,
      balance:finite(config.initialBalance)?clamp(config.initialBalance,-99.99,99.99):0,splitSide:null,
      parts:Object.fromEntries(Object.entries(PARTS).map(([id,p])=>[id,p.hp]))};
    Motion.attach(b);
    const hitsSeen=new Set(),parries=new Map(),cooldowns={};
    let plan=null,combo=null,route=null,routeAt=0,nextAt=.52,behavior='idle',lastMove=null;
    let events=[],boxes=[],shots=[],eventId=0,attackId=0,castId=0,pillarId=0,comboId=0,carry=0;
    let published=0,fellUntil=0,dazedUntil=0,weakUntil=0,lockUntil=0,pairs=0,firstBreak=false;
    const emit=(type,data={})=>events.push({time:b.time,bossId:b.id,eventId:b.id+':event:'+(++eventId),...pos(b),...clone(data),type});
    const alive=()=>player&&player.alive!==false;
    const pillarMax=()=>TUNING.pillarHp*(b.balance>TUNING.tiltAt?TUNING.pillarBoost:1);
    const playerR=p=>finite(p.r)&&p.r>0?p.r:14;
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/4294967296;
    }
    function setBehavior(mode,goal){
      if(behavior===mode)return;
      behavior=mode;emit('behavior',{behavior:mode,goal:goal?pos(goal):null});
    }
    function setBalance(value,reason,force=false){
      b.balance=clamp(value,-100,100);
      if(force||Math.abs(b.balance-published)>=5-EPS||b.balance===0&&published!==0){
        published=b.balance;emit('balance',{value:b.balance,reason});
      }
    }
    function pillarView(o){
      return {id:o.objectId,objectId:o.objectId,kind:'pillar',solid:true,x:o.x,y:o.y,r:o.r,
        hp:o.ratio*pillarMax(),maxHp:pillarMax(),life:TUNING.pillarLife,
        remaining:Math.max(0,o.expires-b.time),state:o.ratio<=.55?'cracked':'intact'};
    }
    function breakPillar(o,reason){
      if(!pillars.includes(o))return false;
      pillars=pillars.filter(p=>p!==o);route=null;
      emit('pillarBreak',{...pillarView(o),reason});
      if(plan?.shelter?.pillar===o&&b.state!=='recovery'){
        abort('shelterLost');
        b.state='dazed';b.elapsed=0;dazedUntil=b.time+.80;
        emit('avalancheCancel',{reason:'shelterLost',objectId:o.objectId});
      }
      return true;
    }
    function clearPillars(reason){for(const o of [...pillars])breakPillar(o,reason);}
    function scatterPillar(q){
      const radius=TUNING.pillarRadius*k,obstacles=physical();
      for(const length of [124,148,174])for(const delta of [.62,-.62,1.20,-1.20,Math.PI]){
        const p=offset(b,q.aim+delta,length*k);
        if(distance(p,center)>bounds.r-radius-8||alive()&&distance(p,player)<radius+playerR(player)+8||
          obstacles.some(o=>distance(p,o)<radius+o.r+8))continue;
        if(pillars.length>=TUNING.maxPillars)breakPillar(pillars[0],'capacity');
        const o={...p,r:radius,objectId:b.id+':pillar:'+(++pillarId),ratio:1,expires:b.time+TUNING.pillarLife};
        pillars.push(o);route=null;emit('pillarSpawn',pillarView(o));return;
      }
    }
    function abort(reason){
      if(plan?.id==='permafrost'&&!plan.fuseHandled){
        emit('fuseBroken',{castId:plan.castId,reason,bonusApplied:false,delta:0,value:b.balance});
      }
      if(plan)emit('moveCancel',{move:plan.id,castId:plan.castId,reason});
      if(combo)emit('comboEnd',{id:combo.id,reason});
      plan=null;combo=null;shots=[];route=null;b.move=null;b.stompFoot=null;b.walkingSpeed=0;boxes=[];parries.clear();
    }
    function die(){
      if(b.dead)return;
      b.dead=true;abort('death');clearPillars('death');b.state='calm';b.elapsed=0;
      emit('death',{reason:config.deathReason==='final'?'final':'retreat'});
    }
    function phaseCheck(){
      const f=b.hp/b.maxHp,phase=f<=.33?3:f<=.66?2:1;
      if(phase<=b.phase)return;
      const from=b.phase;b.phase=phase;
      if(phase===3){
        cooldowns.avalanche=Math.max(cooldowns.avalanche??0,b.time+3);
        cooldowns[ULTIMATE]=Math.max(cooldowns[ULTIMATE]??0,b.time+2.25);
      }
      emit('phase',{from,to:phase,phase,hp:b.hp});
    }
    function fall(duration,reason){
      if(b.state!=='fallen')abort(reason);
      fellUntil=Math.max(fellUntil,b.time+duration);
      b.state='fallen';b.elapsed=0;setBehavior('fallen');
    }
    function split(){
      const ice=b.balance<0;
      b.splitSide=ice?ICE:EARTH;
      fall(TUNING.splitFall,'elementSplit');
      let selfDamage=0;
      if(ice)weakUntil=b.time+TUNING.iceWeak;
      else{
        lockUntil=b.time+TUNING.iceLock;
        selfDamage=Math.min(b.hp,b.maxHp*.04);b.hp-=selfDamage;
        if(b.hp>0)phaseCheck();
      }
      emit('elementSplit',{side:b.splitSide,duration:TUNING.splitFall,selfDamage,
        backrockWeakDuration:ice?TUNING.iceWeak:0,iceLockDuration:ice?0:TUNING.iceLock});
      setBalance(0,'split',true);
      if(b.hp<=0)die();
    }
    function breakFuse(reason){
      if(plan?.id!=='permafrost'||b.state!=='windup'||plan.fuseHandled)return false;
      const q=plan,delta=q.fuseSign*TUNING.fuseBonus;
      q.fuseHandled=true;setBalance(b.balance+delta,'fuseBroken',true);
      emit('fuseBroken',{castId:q.castId,reason,bonusApplied:true,delta,value:b.balance});
      if(Math.abs(b.balance)>=100-EPS)split();
      else{abort('fuseBroken');b.state='dazed';b.elapsed=0;dazedUntil=b.time+1;setBehavior('dazed');}
      return true;
    }
    function recordHit(id){
      hitsSeen.add(id);if(hitsSeen.size>2048)hitsSeen.delete(hitsSeen.values().next().value);
    }
    function takeHit(h={}){
      if(b.dead||b.suspended||typeof h.id!=='string'||!h.id||hitsSeen.has(h.id)||!finite(h.damage)||h.damage<0)return false;
      if(h.objectId){
        const o=pillars.find(p=>p.objectId===h.objectId);
        if(!o||h.damage<=0)return false;
        recordHit(h.id);
        o.ratio=Math.max(0,o.ratio-h.damage/pillarMax());emit('pillarDamage',pillarView(o));
        if(o.ratio<=EPS)breakPillar(o,'playerHit');
        return true;
      }
      if(h.kind==='parry'){
        if(plan?.id!=='permafrost'||b.state!=='windup'||h.castId&&h.castId!==plan.castId||
          !valid(h.source)||distance(h.source,b)>130*k)return false;
        recordHit(h.id);return breakFuse('parry');
      }
      if(h.damage<=0)return false;
      recordHit(h.id);
      const key=Object.hasOwn(PARTS,h.part)?h.part:'body',element=PARTS[key].element;
      const multiplier=(firstBreak?1.15:1)*(key==='backrock'&&b.time<weakUntil?1.30:1);
      const damage=Math.min(b.hp,h.damage*multiplier);
      b.hp-=damage;
      let broken=false;
      if(b.parts[key]>0){
        b.parts[key]=Math.max(0,b.parts[key]-h.damage);
        if(!b.parts[key]){
          firstBreak=true;broken=true;emit('partBreak',{part:key,name:PARTS[key].th,element});
          if(key==='tusks'&&TUSK_MOVES.includes(b.move)){
            abort('tuskBreak');b.state='dazed';b.elapsed=0;dazedUntil=b.time+.65;
          }
        }
      }
      emit('damageTaken',{id:h.id,part:key,element,damage,multiplier,elementAdvantage:h.elementAdvantage===true});
      if(b.hp<=0){die();return true;}
      phaseCheck();
      if(b.state!=='fallen'){
        const delta=h.damage/(b.maxHp*TUNING.balanceDivisor)*(h.elementAdvantage===true?TUNING.advantage:1);
        setBalance(b.balance+(element===ICE?delta:-delta),'confirmedHit');
        if(Math.abs(b.balance)>=100-EPS)split();
        else if(h.kind==='heavy'||h.damage>=b.maxHp*.015||h.stagger>=35||broken)breakFuse(h.kind==='heavy'?'heavy':'stagger');
      }
      const count=LEGS.filter(id=>b.parts[id]===0).length,next=Math.floor(count/2);
      if(!b.dead&&next>pairs){
        pairs=next;fall(TUNING.legFall,'legBreak');
        emit('legKneel',{count,pair:next,duration:TUNING.legFall});
      }
      return true;
    }
    function clear(a,z,radius,objects=physical()){
      return distance(z,center)<=bounds.r-radius+.01&&objects.every(o=>segmentDistance(o,a,z)>=o.r+radius-EPS);
    }
    function limit(a,z,radius,objects=physical()){
      if(clear(a,z,radius,objects))return z;
      let lo=0,hi=1;
      for(let i=0;i<17;i++){
        const t=(lo+hi)/2;
        if(clear(a,mix(a,z,t),radius,objects))lo=t;else hi=t;
      }
      return mix(a,z,lo);
    }
    function travel(from,to,radius,projectile=false){
      const objects=physical().filter(o=>!projectile||o.blocksProjectiles!==false);
      const clipped=limit(from,to,radius,objects),hook=projectile?hooks.resolveProjectile:hooks.resolveMovement;
      const custom=hook?.({from:pos(from),to:pos(clipped),radius});
      const accepted=valid(custom)&&distance(from,custom)<=distance(from,clipped)+.01&&clear(from,custom,radius,objects);
      const at=accepted?pos(custom):clipped;
      return {at,blocked:distance(at,to)>.20||!!(accepted&&custom.hit),wallId:accepted?custom.wallId:undefined};
    }
    function walkTo(to,speed){
      const from=pos(b),d=distance(from,to);
      if(d<.001)return {blocked:false};
      const z=offset(from,direction(from,to),Math.min(d,speed*STEP));
      const result=travel(from,z,b.r);
      b.x=result.at.x;b.y=result.at.y;return result;
    }
    function aimAt(p,amount){
      const vx=finite(p.vx)?p.vx:0,vy=finite(p.vy)?p.vy:0,f=amount*Math.min(1,180/(Math.hypot(vx,vy)||1));
      return fitPoint(point(p.x+vx*f,p.y+vy*f),playerR(p),physical(),bounds);
    }
    function shelterFor(p){
      const radius=43*k,objects=[...physical(),circle(b,b.r)],rP=playerR(p),areas=[];
      for(const pillar of pillars){
        const heading=direction(b,pillar);
        for(const d of [64,78,94]){
          const z=offset(pillar,heading,d*k);
          if(distance(z,center)>bounds.r-rP-2||objects.some(o=>distance(z,o)<o.r+rP+1))continue;
          const route=pathTo(pos(p),z,rP,objects,bounds);
          if(!route)continue;
          const tell=Math.max(MOVES.avalanche.tele,Math.ceil((route.length/(180*TUNING.slickSlow)+.30)/STEP)*STEP);
          if(pillar.expires-b.time>=tell+MOVES.avalanche.active+STEP)areas.push({pillar,position:z,route,radius,tell});
        }
      }
      if(!areas.length)return null;
      return areas.sort((a,z)=>a.route.length-z.route.length)[0];
    }
    function ruptureFor(p,force){
      const rP=playerR(p),radius=bounds.r*.77,safe={...ring(center,radius,bounds.r),safe:true,refuge:'rim'};
      if(!force&&!contains(circle(center,radius),p))return null;
      const inner=radius+rP+6,outer=bounds.r-rP-1;
      if(inner>outer)return null;
      const objects=physical();
      if(distance(b,p)>b.r+rP)objects.push(circle(b,b.r));
      const heading=direction(center,p),points=[];
      if(safeContains(safe,p))points.push(pos(p));
      for(const r of [inner,(inner+outer)/2,outer]){
        for(let i=0;i<24;i++)points.push(offset(center,heading+i*TAU/24,r));
      }
      points.sort((a,z)=>distance(p,a)-distance(p,z));
      for(const position of points){
        const route=pathTo(pos(p),position,rP,objects,bounds);
        if(!route)continue;
        const tele=Math.max(MOVES[ULTIMATE].tele,Math.ceil((route.length/(180*TUNING.slickSlow*.74)+.45)/STEP)*STEP);
        if(tele>4.25)continue;
        const bands=RUPTURE_BANDS.map((fraction,i)=>({
          ...(i===0?circle(center,radius*fraction):ring(center,radius*RUPTURE_BANDS[i-1],radius*fraction)),
          strike:i+1,delay:i*RUPTURE_GAP,activeLength:RUPTURE_WINDOW
        }));
        return {safe,bands,position,route,tele};
      }
      return null;
    }
    function rockLanes(q){
      const count=b.parts.backrock===0?3:5,objects=physical().filter(o=>o.blocksProjectiles!==false);
      return Array.from({length:count},(_,i)=>{
        const angle=q.aim+i*TAU/count,radius=12*k;
        const origin=limit(q.origin,offset(q.origin,angle,47*k),radius,objects);
        const end=limit(origin,offset(origin,angle,184*k),radius,objects);
        return {...capsule(origin,end,radius),angle,strike:i+1};
      });
    }
    function iceDrops(p,count){
      const radius=22*k,out=[];
      const add=(v)=>{
        const z=fitPoint(v,radius,[],bounds);
        if(out.every(o=>distance(o,z)>=radius*1.9))out.push(circle(z,radius));
      };
      add(p);
      for(let i=0;i<28&&out.length<count;i++){
        const t=i*2.39996,length=(75+17*Math.floor(i/5))*k;
        add(offset(i<12?p:center,t,length));
      }
      return out;
    }
    function allowed(id,force=false){
      const m=MOVES[id];
      return !!m&&(force||b.phase>=m.phase&&b.time>=(cooldowns[id]??0)-EPS)&&
        !(b.time<lockUntil-EPS&&(m.element===ICE||m.mixed))&&
        !(b.parts.tusks===0&&TUSK_MOVES.includes(id))&&
        (force||id!=='permafrost'||Math.abs(b.balance)>=TUNING.fuseAt);
    }
    function nearestFoot(p){
      const feet=LEGS.map(part=>({part,point:Motion.restPoint(b,part)}));
      return feet.sort((a,z)=>distance(p,a.point)-distance(p,z.point))[0];
    }
    function announce(q,stage){
      b.state=stage.kind;b.elapsed=0;
      if(stage.kind==='active'&&q.id==='permafrost'){
        q.fuseHandled=true;setBalance(0,'fuseEnd',true);emit('fuseEnd',{castId:q.castId});
      }
      emit('move',{move:q.id,stage:stage.kind==='recovery'?'recover':stage.kind,duration:stage.duration,
        castId:q.castId,strike:stage.strike,foot:q.foot?.part});
    }
    function startMove(id,p=player,force=false){
      if(!valid(p)||b.dead||b.suspended||b.state!=='approach'||!allowed(id,force))return false;
      const m=MOVES[id],origin=pos(b),aim=direction(b,id==='charge'&&!force?aimAt(p,.27):p);
      const q={id,m,castId:b.id+':cast:'+(++castId),origin,aim,tele:m.tele,age:0,index:0,
        marks:new Set(),ledger:new Map(),fuseSign:Math.sign(b.balance)||1};
      if(id==='stomp')q.foot=nearestFoot(p);
      if(id==='avalanche'){
        q.shelter=shelterFor(p);
        if(!q.shelter){emit('moveDeferred',{move:id,reason:'noReachablePillar'});return false;}
        q.tele=q.shelter.tell;
      }
      if(id===ULTIMATE){
        q.rupture=ruptureFor(p,force);
        if(!q.rupture)return false;
        q.tele=q.rupture.tele;
      }
      if(id==='charge'){
        const intended=offset(b,aim,360*k),end=limit(origin,intended,b.r);
        if(distance(origin,end)<15*k)return false;
        q.charge={end,clipped:distance(end,intended)>.25,done:false};
      }
      if(id==='rockShed')q.lanes=rockLanes(q);
      if(id==='permafrost')q.drops=iceDrops(p,b.parts.backrock===0?5:10);
      const layout=[['windup',q.tele,1],['active',m.active,1]];
      if(id==='twinTusk')layout.push(['windup',m.secondTele,2],['active',m.secondActive,2]);
      layout.push(['recovery',m.recovery,null]);
      let cursor=0;
      q.timeline=layout.map(([kind,duration,strike])=>{
        const start=cursor;cursor+=duration;return {kind,duration,strike,start,end:cursor};
      });
      plan=q;player=p;route=null;b.move=id;b.stompFoot=q.foot?.part??null;b.walkingSpeed=0;
      if(force&&id!=='stomp'&&id!==ULTIMATE)b.angle=aim;
      if(m.cooldown)cooldowns[id]=b.time+m.cooldown;
      setBehavior('attack');announce(q,q.timeline[0]);
      if(id==='permafrost')emit('fuseStart',{castId:q.castId,side:q.fuseSign<0?ICE:EARTH,value:b.balance,duration:q.tele});
      return true;
    }
    function quake(q){
      if(b.state!=='active')return ring(q.origin,90*k,230*k);
      const radius=k*(90+140*clamp(b.elapsed/(q.m.active-STEP),0,1));
      return ring(q.origin,Math.max(90*k,radius-22*k),radius);
    }
    function tiles(q){
      const {id,origin,aim,m}=q;
      switch(id){
        case 'tuskScoop':return [{...sector(origin,aim,110,150*k),parryable:true}];
        case 'trunkSlam':return [capsule(origin,offset(origin,aim,180*k),25*k)];
        case 'stomp':return [{...circle(q.foot.point,TUNING.stompRadius*k),foot:q.foot.part}];
        case 'frostBreath':return [sector(origin,aim,60,(b.parts.tusks===0?160:240)*k)];
        case 'charge':return q.charge.done?[]:[capsule(b.state==='active'?b:origin,q.charge.end,40*k)];
        case 'rockShed':return q.marks.has('launch')?[]:q.lanes;
        case 'iceQuake':return [quake(q)];
        case 'twinTusk':return [
          {...sector(origin,aim-.13,104,170*k),strike:1,activeLength:m.active},
          {...sector(origin,aim+.13,112,171*k),strike:2,delay:m.active+m.secondTele,activeLength:m.secondActive,parryable:true}
        ];
        case 'avalanche':{
          const safe=circle(q.shelter.position,q.shelter.radius);
          return [{...circle(center,bounds.r),holes:[safe]},{...safe,safe:true,pillarId:q.shelter.pillar.objectId}];
        }
        case 'permafrost':return q.drops.map((s,i)=>({...s,strike:i+1}));
        case ULTIMATE:return [...q.rupture.bands,{...q.rupture.safe,guide:q.rupture.position}];
        default:return [];
      }
    }
    function getTelegraphs(){
      if(!plan||b.state==='recovery')return [];
      const q=plan,active=b.state==='active';
      return tiles(q).flatMap(({delay=0,strike=1,activeLength=q.m.active,...s})=>{
        const elapsed=q.age-q.tele-delay;
        if(elapsed>=activeLength-EPS)return [];
        return [{...s,move:q.id,castId:q.castId,element:q.m.element,mixed:!!q.m.mixed,
          locked:true,strike,safe:!!s.safe,parryable:!!s.parryable,active:active&&elapsed>=-EPS,
          progress:clamp(1+elapsed/(q.tele+delay),0,1),timeToImpact:Math.max(0,-elapsed)}];
      });
    }
    function hit(q,s,step,damage,options={}){
      const {cap=damage,parryable=false,...extra}=options;
      boxes.push({...s,move:q.id,castId:q.castId,element:q.m.element,damage:damage*config.intensity,parryable});
      if(!alive()||player.invulnerable||!contains(s,player))return false;
      const id=player.id||'player',ledger=q.ledger.get(id)??{steps:new Set(),last:-Infinity,total:0};
      if(ledger.steps.has(step)||b.time-ledger.last<.35-EPS||ledger.total>=cap-EPS)return false;
      const amount=Math.min(damage,cap-ledger.total),identifier=b.id+':attack:'+(++attackId);
      ledger.steps.add(step);ledger.last=b.time;ledger.total+=amount;q.ledger.set(id,ledger);
      if(parryable)parries.set(identifier,{targetId:id,move:q.id,castId:q.castId,at:b.time});
      emit('hit',{move:q.id,castId:q.castId,attackId:identifier,targetId:id,element:q.m.element,damage:amount*config.intensity,
        parryable,unblockable:false,shape:s,x:player.x,y:player.y,...extra});
      return true;
    }
    function once(q,key,fn){
      if(q.marks.has(key))return;
      q.marks.add(key);fn();
    }
    function impact(q,s,strike=1){
      emit('impact',{move:q.id,castId:q.castId,shape:s,strike,x:s.x,y:s.y,element:q.m.element});
    }
    function strike(q,stage){
      const m=q.m,ss=tiles(q),s=ss[0],a=b.elapsed;
      switch(q.id){
        case 'tuskScoop':hit(q,s,0,30,{parryable:true});break;
        case 'trunkSlam':once(q,0,()=>impact(q,s));hit(q,s,0,26);break;
        case 'stomp':
          once(q,0,()=>{scatterPillar(q);impact(q,s);});
          hit(q,s,0,24);break;
        case 'frostBreath':{
          const step=Math.floor((a+EPS)/.40);
          hit(q,s,step,6,{cap:18,status:'slow',statusT:.75,slowMultiplier:.74});break;
        }
        case 'charge':{
          if(q.charge.done)break;
          const from=pos(b),result=walkTo(q.charge.end,360*k/(m.active-STEP));
          if(distance(from,b)>EPS)hit(q,capsule(from,b,40*k),0,34);
          const reached=distance(b,q.charge.end)<.25;
          if(result.blocked||reached){
            q.charge.done=true;
            const pillar=pillars.find(o=>distance(b,o)<=b.r+o.r+.7);
            if(pillar){
              breakPillar(pillar,'charge');abort('pillarCrash');
              b.state='dazed';b.elapsed=0;dazedUntil=b.time+TUNING.chargeDaze;setBehavior('dazed');
              emit('chargeCrash',{move:q.id,castId:q.castId,objectId:pillar.objectId,duration:TUNING.chargeDaze}); 
            }else if(result.blocked||q.charge.clipped)emit('moveBlocked',{move:q.id,castId:q.castId,reason:'terrain'});
          }
          break;
        }
        case 'rockShed':
          once(q,'launch',()=>{
            for(const s of q.lanes){
              const id=q.castId+':rock:'+s.strike,remaining=distance(s,point(s.x2,s.y2));
              if(remaining<.3)continue;
              shots.push({id,q,angle:s.angle,x:s.x,y:s.y,r:s.r,remaining});
              emit('projectile',{stage:'spawn',id,move:q.id,x:s.x,y:s.y});
            }
          });break;
        case 'iceQuake':hit(q,s,0,26);break;
        case 'twinTusk':{
          const second=stage.strike===2,tile=ss[stage.strike-1];
          once(q,'sweep:'+stage.strike,()=>impact(q,tile,stage.strike));
          hit(q,tile,stage.strike,second?32:28,{cap:36,parryable:second,strike:stage.strike});break;
        }
        case 'avalanche':
          once(q,'snow',()=>impact(q,s));
          hit(q,s,0,36);break;
        case 'permafrost':
          once(q,'stones',()=>ss.forEach((tile,i)=>impact(q,tile,i+1)));
          for(const tile of ss)hit(q,tile,0,24);
          break;
        case ULTIMATE:{
          const pulse=q.rupture.bands.find(tile=>a>=tile.delay-EPS&&a<tile.delay+tile.activeLength-EPS);
          if(!pulse)break;
          once(q,pulse.strike,()=>impact(q,pulse,pulse.strike));
          hit(q,pulse,0,m.damage,{strike:pulse.strike});
          break;
        }
      }
    }
    function terrain(){
      for(const o of [...pillars])if(b.time>=o.expires-EPS)breakPillar(o,'expired');
      for(const s of [...shots]){
        const from=pos(s),d=Math.min(330*k*STEP,s.remaining);
        const hitWall=travel(from,offset(from,s.angle,d),s.r,true);
        s.x=hitWall.at.x;s.y=hitWall.at.y;s.remaining-=d;
        const landed=hit(s.q,capsule(from,s,s.r),0,16);
        if(landed||hitWall.blocked||s.remaining<=EPS){
          shots=shots.filter(p=>p!==s);emit('projectile',{stage:'impact',id:s.id,move:'rockShed',x:s.x,y:s.y});
        }
      }
    }
    function endMove(q){
      plan=null;b.move=null;b.stompFoot=null;b.state='approach';b.elapsed=0;
      lastMove=q.id;emit('moveEnd',{move:q.id,castId:q.castId});
      if(combo&&++combo.index<combo.moves.length){nextAt=b.time+TUNING.comboGap[b.phase-1];return;}
      if(combo){emit('comboEnd',{id:combo.id,reason:'finished'});combo=null;}
      nextAt=b.time+TUNING.comboRest[b.phase-1];
    }
    function tickPlan(){
      const q=plan;q.age+=STEP;
      let stage=q.timeline[q.index];
      if(q.age>=stage.end-EPS){
        stage=q.timeline[++q.index];
        if(!stage){endMove(q);return;}
        announce(q,stage);
      }
      b.elapsed=Math.max(0,q.age-stage.start);
      if(stage.kind==='windup'&&!q.foot&&q.id!==ULTIMATE){
        b.angle+=clamp(turn(b.angle,q.aim),-2.3*STEP,2.3*STEP);
      }
      if(stage.kind==='active')strike(q,stage);
    }
    function walk(){
      const lead=aimAt(player,.18),angle=direction(lead,b);
      const turnSpeed=TUNING.walkTurn[b.phase-1];
      const target=fitPoint(offset(lead,angle,TUNING.stalkAt[b.phase-1]*k),b.r,physical(),bounds);
      if(distance(b,target)<4*k){
        b.walkingSpeed=0;
        b.angle+=clamp(turn(b.angle,direction(b,player)),-turnSpeed*STEP,turnSpeed*STEP);setBehavior('stalk');return;
      }
      if(!route||b.time>=routeAt||distance(route.target,target)>28*k){
        const path=pathTo(pos(b),target,b.r,physical(),bounds);
        route=path?{...path,target}:null;routeAt=b.time+.32;
      }
      if(!route){b.walkingSpeed=0;setBehavior('blocked');return;}
      if(route.points.length>2&&distance(b,route.points[1])<3*k)route.points.splice(1,1);
      const to=route.points[1];
      const heading=direction(b,to),error=turn(b.angle,heading);
      b.angle+=clamp(error,-turnSpeed*STEP,turnSpeed*STEP);
      const desired=TUNING.walkSpeed[b.phase-1]*k*clamp((1.24-Math.abs(error))/.72,0,1);
      b.walkingSpeed+=clamp(desired-b.walkingSpeed,-115*k*STEP,75*k*STEP);
      setBehavior(desired<.1?'turn':'pursue',to);
      const cadence=.94+.06*Math.cos(b.motion.stride*TAU*4);
      if(b.walkingSpeed>EPS&&walkTo(to,b.walkingSpeed*cadence).blocked){route=null;b.walkingSpeed=0;}
    }
    function startCombo(pattern,p=player,force=false){
      if(!Array.isArray(pattern)||combo||b.state!=='approach')return false;
      const moves=pattern.filter(id=>MOVES[id]&&!MOVES[id].solo&&allowed(id,force)).slice(0,TUNING.comboSize[b.phase-1]);
      if(!moves.length||!startMove(moves[0],p,force))return false;
      combo={id:b.id+':combo:'+(++comboId),moves,index:0,force};emit('comboStart',{id:combo.id,moves});return true;
    }
    function decide(){
      if(b.time<nextAt-EPS)return;
      const d=distance(b,player),inRange=id=>d<=MOVES[id].range*k;
      const turning=Math.abs(turn(b.angle,direction(b,player)))>1.18;
      if(combo){
        const id=combo.moves[combo.index];
        if((combo.force||inRange(id)&&!turning)&&startMove(id,player,combo.force))return;
        emit('comboEnd',{id:combo.id,reason:'rangeOrLock'});combo=null;nextAt=b.time+TUNING.comboRest[b.phase-1];return;
      }
      if(allowed(ULTIMATE)&&inRange(ULTIMATE)){
        if(startMove(ULTIMATE))return;
        cooldowns[ULTIMATE]=b.time+1.5;
      }
      if(allowed('permafrost')&&startMove('permafrost'))return;
      if(allowed('avalanche')&&pillars.length){
        if(startMove('avalanche'))return;
        cooldowns.avalanche=b.time+2;
      }
      const stompReady=allowed('stomp');
      if(d<=TUNING.stompNear*k&&stompReady){
        const foot=nearestFoot(player);
        if(distance(foot.point,player)<=TUNING.stompRadius*k+playerR(player)&&startMove('stomp')){
          emit('proximityStomp',{move:'stomp',castId:plan.castId,foot:foot.part,distance:d});
          return;
        }
      }
      if(turning)return;
      const vx=finite(player.vx)?player.vx:0,vy=finite(player.vy)?player.vy:0;
      const retreat=(vx*(player.x-b.x)+vy*(player.y-b.y))/(d||1);
      if((d>253*k||d>204*k&&retreat>85)&&inRange('charge')&&allowed('charge')&&startMove('charge'))return;
      const closingForStomp=stompReady&&b.walkingSpeed>18*k&&d>(TUNING.stalkAt[b.phase-1]+4)*k;
      if(d>143*k||closingForStomp)return;
      const choices=Object.keys(MOVES).filter(id=>id!=='stomp'&&!MOVES[id].solo&&allowed(id)&&inRange(id));
      if(!choices.length)return;
      const order=choices.filter(id=>id!==lastMove),pool=order.length?order:choices;
      const first=pool[Math.floor(random()*pool.length)];
      if(!config.pressureAI){startMove(first);return;}
      const rest=choices.filter(id=>id!==first),pattern=[first];
      while(rest.length&&pattern.length<TUNING.comboSize[b.phase-1]){
        pattern.push(rest.splice(Math.floor(random()*rest.length),1)[0]);
      }
      if(pattern.length>1)startCombo(pattern);else startMove(first);
    }
    function tick(manual){
      b.time=++b.tick*STEP;boxes=[];
      if(b.dead)return;
      for(const [id,e] of parries)if(b.time-e.at>2)parries.delete(id);
      if(b.balance!==0&&b.state!=='fallen'){
        setBalance(Math.sign(b.balance)*Math.max(0,Math.abs(b.balance)-TUNING.balanceDecay*STEP),'decay');
      }
      if(plan)tickPlan();
      else if(b.state==='fallen'||b.state==='dazed'){
        b.elapsed+=STEP;
        if(b.time>=(b.state==='fallen'?fellUntil:dazedUntil)-EPS){
          emit('rise',{from:b.state});b.state='approach';b.elapsed=0;nextAt=b.time+.15;
        }
      }else if(!manual&&alive()){
        if(config.huntAI)walk();
        decide();
      }
      if(manual||!alive()||b.state!=='approach')b.walkingSpeed=0;
      terrain();
      const foot=Motion.step(b,STEP);
      if(foot){
        const p=Motion.part(b,foot)[0];
        emit('footfall',{foot,x:p.x,y:p.y,r:p.r});
      }
    }
    function cancelMove(reason='hostCancel'){
      if(b.dead)return false;
      const recovery=b.state==='recovery'&&plan?plan.m.recovery-b.elapsed:0;
      abort(reason);b.suspended=['sceneExit','targetDefeated'].includes(reason);
      if(b.suspended)clearPillars(reason);
      b.state=b.time<fellUntil-EPS?'fallen':'dazed';b.elapsed=0;
      dazedUntil=Math.max(dazedUntil,b.time+Math.max(.8,recovery));
      emit('cancel',{reason,suspended:b.suspended});return true;
    }
    function update(dt,input={}){
      if(input.world)world=input.world;
      if(valid(input.player))player=input.player;
      if(player?.alive===false&&!b.dead&&!b.suspended)cancelMove('targetDefeated');
      if(finite(dt)&&dt>0&&!b.suspended&&!b.dead){
        carry+=clamp(dt,.004,.25);
        while(carry>=STEP-EPS&&!b.suspended&&!b.dead){carry-=STEP;tick(!!input.manual);}
      }
      const out=events;events=[];return out;
    }
    function getHurtboxes(){
      if(b.dead)return [];
      return Object.entries(PARTS).flatMap(([key,spec])=>Motion.part(b,key).map((p,i)=>({
        ...p,type:'circle',part:key,element:spec.element,id:b.id+':part:'+key+':'+i,
        weak:key==='backrock'&&b.time<weakUntil,broken:b.parts[key]===0
      })));
    }
    const getHazards=()=>b.dead||b.suspended||b.balance>=-TUNING.tiltAt?[]:[{
      ...circle(b,112*k),kind:'slick',id:b.id+':ice',element:ICE,slowMultiplier:TUNING.slickSlow,traction:.38,damage:0
    }];
    const getProjectiles=()=>shots.map(({q,...s})=>({...s,move:q.id,castId:q.castId,element:q.m.element}));
    function snapshot(){
      return clone({version:VERSION,id:b.id,kind:b.kind,arenaId:b.arenaId,elements:b.elements,...pos(b),r:b.r,angle:b.angle,
        time:b.time,tick:b.tick,hp:b.hp,maxHp:b.maxHp,phase:b.phase,state:b.state,elapsed:b.elapsed,move:b.move,
        dead:b.dead,suspended:b.suspended,balance:b.balance,parts:b.parts,cooldowns,combo,
        castId:plan?.castId??null,moveAge:plan?.age??0,timeline:plan?.timeline??null,
        splitState:{side:b.splitSide,fallenRemaining:Math.max(0,fellUntil-b.time),dazedRemaining:Math.max(0,dazedUntil-b.time),
          backrockWeakRemaining:Math.max(0,weakUntil-b.time),iceLockRemaining:Math.max(0,lockUntil-b.time),legPairs:pairs},
        pillars:pillars.map(pillarView),behavior:{mode:behavior,goal:route?.target??null,walkingSpeed:b.walkingSpeed,
          stride:b.motion.stride%1},stompFoot:b.stompFoot,
        safeGoal:plan?.shelter?.position??plan?.rupture?.position??null,
        safePath:plan?.shelter?.route??plan?.rupture?.route??null,seed});
    }
    if(b.balance!==0)setBalance(b.balance,'initial',true);
    return Object.assign(b,{update,takeHit,getHurtboxes,getTelegraphs:()=>clone(getTelegraphs()),getProjectiles,
      getMouth:()=>Motion.part(b,'trunk')[0],getHitboxes:()=>clone(boxes),getHazards,
      getObstacles:()=>clone([...rocks(),...pillars.map(pillarView)]),snapshot,cancelMove,startMove,startCombo,
      resume(){if(b.dead)return false;b.suspended=false;emit('resume');return true;},
      setEnvironment(next){
        if(b.dead)return false;
        const held=b.suspended;cancelMove('environmentChange');clearPillars('environmentChange');b.suspended=held;
        world=next||{};Object.assign(b,fitPoint(b,b.r,rocks(),bounds));return true;
      },
      interact(h={}){
        if(h.action==='hitPillar')return takeHit(h);
        const e=parries.get(h.attackId);
        if(h.action!=='parry'||b.dead||b.suspended||!e||e.targetId!==h.playerId)return false;
        parries.delete(h.attackId);emit('parry',{attackId:h.attackId,...e});return true;
      }});
  }
  return {VERSION,STEP,MOVES,PARTS,TUNING,ARENA,create,geometry:G,fitPoint,pathTo,contains,safeContains};
});
;
// tundrahorn_vfx.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./tundrahorn_motion.js'));
  else (root.BIOHunter??={}).TundrahornVFX=factory(root.BIOHunter.TundrahornMotion);
})(globalThis,function(Motion){
  'use strict';
  const TAU=Math.PI*2,ICE='142,225,255',ROCK='245,190,132',SAFE='168,249,188',WHITE='242,252,255',MIX='210,196,255';
  const rgba=(rgb,a)=>'rgba('+rgb+','+Math.max(0,Math.min(1,a))+')';
  const ready=im=>!!im&&(im.naturalWidth||im.width)>0&&im.complete!==false;
  function disc(c,x,y,r){
    c.moveTo(x+r,y);c.arc(x,y,Math.max(0,r),0,TAU);
  }
  function trace(c,s){
    c.beginPath();
    if(s.type==='sector'){
      c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,s.angle-s.arc/2,s.angle+s.arc/2);
    }else if(s.type==='capsule'){
      const a=Math.atan2(s.y2-s.y,s.x2-s.x);
      c.arc(s.x,s.y,s.r,a+Math.PI/2,a+3*Math.PI/2);
      c.arc(s.x2,s.y2,s.r,a-Math.PI/2,a+Math.PI/2);
    }else{
      disc(c,s.x,s.y,s.r);
      if(s.type==='ring'&&s.innerR>0)disc(c,s.x,s.y,s.innerR);
      for(const h of s.holes||[])disc(c,h.x,h.y,h.r);
    }
    c.closePath();
  }
  function ring(c,p,r,color,alpha,width=1.7){
    c.beginPath();disc(c,p.x,p.y,r);c.strokeStyle=rgba(color,alpha);c.lineWidth=width;c.stroke();
  }
  function glow(c,p,r,color,alpha){
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,rgba(color,alpha));g.addColorStop(.4,rgba(color,alpha*.37));g.addColorStop(1,rgba(color,0));
    c.beginPath();disc(c,p.x,p.y,r);c.fillStyle=g;c.fill();
  }
  function dust(c,p,r,t,color,strength,count=22){
    for(let i=0;i<count;i++){
      const a=i*2.39996+t*.24,d=r*(.18+(i*7%18)/20),x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
      c.beginPath();disc(c,x,y,1+(i%4)*.55);c.fillStyle=rgba(color,strength*(.27+.73*Math.sin(i+t)**2));c.fill();
    }
  }
  function atlas(c,image,row,p,worldSize,progress,strength){
    if(!ready(image))return;
    const w=(image.naturalWidth||image.width)/4,h=(image.naturalHeight||image.height)/4,col=Math.min(3,Math.floor(progress*4));
    c.save();c.globalAlpha=strength;c.drawImage(image,w*col,h*row,w,h,p.x-worldSize/2,p.y-worldSize/2,worldSize,worldSize);c.restore();
  }
  function fissures(c,p,r,progress,alpha){
    c.beginPath();
    for(let i=0;i<13;i++){
      const angle=i*TAU/13+(i%3)*.076,len=r*(.76+i%5*.056)*progress;
      for(let j=0;j<=7;j++){
        const a=angle+(j===0?0:Math.sin(i*1.8+j*5.1)*.11),d=len*j/7;
        const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d;
        if(!j)c.moveTo(x,y);else c.lineTo(x,y);
        if(j===3||j===5){
          const fork=angle+(j===3?.47:-.41);
          c.lineTo(x+Math.cos(fork)*len*.19,y+Math.sin(fork)*len*.19);c.moveTo(x,y);
        }
      }
    }
    c.lineJoin='round';c.strokeStyle=rgba('9,20,46',.92*alpha);c.lineWidth=6.5;c.stroke();
    c.strokeStyle=rgba('112,171,255',.76*alpha);c.lineWidth=3;c.stroke();
    c.strokeStyle=rgba(WHITE,.91*alpha);c.lineWidth=.95;c.stroke();
  }
  function ruptureWarnings(c,shapes,b){
    const refuge=shapes.find(s=>s.safe);
    c.save();c.beginPath();disc(c,refuge.x,refuge.y,refuge.r);c.clip();
    for(const s of shapes){
      if(s.safe||s.active)continue;
      const color=['255,161,111','235,155,202','185,170,255'][s.strike-1];
      trace(c,s);c.fillStyle=rgba(color,.07+.12*s.progress);c.fill('evenodd');
      ring(c,s,s.r,'19,22,49',.95,6);
      c.setLineDash([12,6]);c.lineDashOffset=-b.time*28;
      ring(c,s,s.r,color,.96,2.8);c.setLineDash([]);
      c.textAlign='center';c.textBaseline='middle';c.font='700 14px system-ui';
      const r=(s.r+(s.innerR??0))*.5;
      for(const a of [-Math.PI/2,Math.PI/2]){
        const x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*r;
        c.strokeStyle='#131b30';c.lineWidth=5;c.strokeText(String(s.strike),x,y);
        c.fillStyle=rgba(color,1);c.fillText(String(s.strike),x,y);
      }
    }
    trace(c,refuge);c.fillStyle=rgba(SAFE,.17);c.fill('evenodd');
    ring(c,refuge,refuge.innerR+2,SAFE,.87,3);
    ring(c,refuge,refuge.r-3,SAFE,.57,2);
    const {guide}=refuge;
    if(guide){
      glow(c,guide,31,SAFE,.33);ring(c,guide,15,SAFE,.94,1.8);
      c.textAlign='center';c.textBaseline='middle';c.font='600 14px system-ui';
      c.strokeStyle='#142f2c';c.lineWidth=5;c.strokeText('หลบขอบลาน',guide.x,guide.y);
      c.fillStyle=rgba(SAFE,1);c.fillText('หลบขอบลาน',guide.x,guide.y);
    }
    if(b.state==='windup'){
      const progress=shapes[0].progress;
      c.save();c.beginPath();disc(c,refuge.x,refuge.y,refuge.innerR);c.clip();
      fissures(c,refuge,refuge.innerR,.44+.56*progress,.42+.58*progress);
      c.restore();
    }
    c.restore();
  }
  function warnings(c,b){
    c.save();
    const shapes=b.getTelegraphs();
    const rupture=shapes.filter(s=>s.move==='glacierRupture');
    if(rupture.length)ruptureWarnings(c,rupture,b);
    for(const s of shapes){
      if(s.move==='glacierRupture')continue;
      const color=s.safe?SAFE:s.mixed?MIX:s.element==='ice'?ICE:ROCK;
      trace(c,s);
      c.fillStyle=rgba(color,s.safe?.09:s.active?.24:.09+.15*s.progress);c.fill('evenodd');
      c.strokeStyle='#102539e8';c.lineWidth=s.safe?5:4.6;c.stroke();
      c.setLineDash(s.active?[]:s.safe?[4,4]:s.parryable?[2,4]:[8,5]);c.lineDashOffset=-b.time*18;
      c.strokeStyle=rgba(color,.94);c.lineWidth=s.safe?2.9:1.9;c.stroke();c.setLineDash([]);
      if(s.safe){
        c.textAlign='center';c.textBaseline='middle';c.font='600 15px system-ui';
        c.strokeStyle='#10271c';c.lineWidth=4;c.strokeText('หลบหลังเสา',s.x,s.y);
        c.fillStyle=rgba(SAFE,1);c.fillText('หลบหลังเสา',s.x,s.y);
      }else if(s.type==='circle'&&!s.active&&!s.holes){
        ring(c,s,s.r*(.27+.73*s.progress),color,.60,1.2);
        if(s.foot){
          ring(c,s,16*b.config.scale,WHITE,.77,1.5);
          glow(c,s,26*b.config.scale,ROCK,.40*s.progress);
        }
      }else if(s.move==='charge'&&!s.active){
        const a=Math.atan2(s.y2-s.y,s.x2-s.x);
        for(const u of [.22,.45,.68,.89]){
          const x=s.x+(s.x2-s.x)*u,y=s.y+(s.y2-s.y)*u;
          c.beginPath();c.moveTo(x-Math.cos(a-.60)*17,y-Math.sin(a-.60)*17);
          c.lineTo(x,y);c.lineTo(x-Math.cos(a+.60)*17,y-Math.sin(a+.60)*17);
          c.strokeStyle=rgba(ROCK,.89);c.lineWidth=2.8;c.stroke();
        }
      }
    }
    c.restore();
  }
  function hazards(c,b){
    c.save();
    for(const h of b.getHazards()){
      glow(c,h,h.r,ICE,.34);
      ring(c,h,h.r,'14,53,72',.43,3);ring(c,h,h.r,ICE,.62,1.4);
      for(let i=0;i<8;i++){
        const a=i*2.4+b.time*.052,length=h.r*(.31+i%3*.24);
        c.beginPath();
        const x=h.x+Math.cos(a)*length,y=h.y+Math.sin(a)*length;
        c.moveTo(x,y);c.lineTo(x+Math.cos(a+.52)*18,y+Math.sin(a+.52)*18);
        c.lineTo(x+Math.cos(a+.20)*44,y+Math.sin(a+.20)*44);
        c.strokeStyle=rgba(ICE,.32);c.lineWidth=1.4;c.stroke();
      }
    }
    c.restore();
  }
  function obstacles(c,b,image){
    c.save();
    for(const o of b.getObstacles()){
      if(o.hidden)continue;
      if(o.kind==='pillar'){
        if(o.maxHp>120)glow(c,o,o.r*1.7,ROCK,.55);
        if(ready(image)){
          const w=(image.naturalWidth||image.width)/2,h=image.naturalHeight||image.height;
          c.drawImage(image,o.state==='cracked'?w:0,0,w,h,o.x-o.r,o.y-o.r,o.r*2,o.r*2);
        }else{
          c.beginPath();
          for(let i=0;i<8;i++){
            const a=i*TAU/8,x=o.x+Math.cos(a)*o.r,y=o.y+Math.sin(a)*o.r;
            if(i)c.lineTo(x,y);else c.moveTo(x,y);
          }
          c.closePath();c.fillStyle='#516372';c.fill();
          c.strokeStyle='#a9e6f4';c.lineWidth=2;c.stroke();
          c.beginPath();c.moveTo(o.x-o.r*.75,o.y-o.r*.35);c.lineTo(o.x+o.r*.2,o.y+.10*o.r);
          c.lineTo(o.x-o.r*.10,o.y+.74*o.r);c.strokeStyle=o.state==='cracked'?'#edf7fb':'#7d9eab';c.stroke();
        }
        ring(c,o,o.r,'17,29,44',.74,2);
        c.fillStyle='#15293a';c.fillRect(o.x-o.r*.66,o.y-o.r-6,o.r*1.32,3);
        c.fillStyle=o.maxHp>120?'#e9b67c':'#aae2f1';c.fillRect(o.x-o.r*.66,o.y-o.r-6,o.r*1.32*o.hp/o.maxHp,3);
      }else{
        c.beginPath();disc(c,o.x,o.y,o.r);c.fillStyle='#40546b';c.fill();
        c.lineWidth=2;c.strokeStyle='#9eb4c8';c.stroke();
      }
    }
    c.restore();
  }
  function gust(c,s,t){
    c.save();trace(c,s);c.clip();
    for(let i=0;i<33;i++){
      const u=(t*(.75+i%3*.24)+i*.101)%1,a=s.angle+(i*13%31/30-.5)*s.arc,r=u*s.r;
      const x=s.x+Math.cos(a)*r,y=s.y+Math.sin(a)*r;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*15,y+Math.sin(a)*15);
      c.lineWidth=1+i%3*.54;c.strokeStyle=rgba(ICE,.77*Math.sin(Math.PI*u));c.stroke();
    }
    c.restore();
  }
  function avalanche(c,s,t){
    c.save();trace(c,s);c.clip('evenodd');
    const sheet=c.createLinearGradient(s.x-s.r,s.y,s.x+s.r,s.y+60);
    sheet.addColorStop(0,rgba(WHITE,.13));sheet.addColorStop(.47,rgba(ICE,.27));sheet.addColorStop(1,rgba(WHITE,.10));
    c.fillStyle=sheet;c.fillRect(s.x-s.r,s.y-s.r,s.r*2,s.r*2);
    for(let i=0;i<84;i++){
      const x=s.x-s.r+((i*97+t*443)%(s.r*2)),y=s.y-s.r+(i*149%(s.r*2));
      c.beginPath();c.moveTo(x,y);c.lineTo(x+16+i%5*6,y+6+i%3*3);
      c.strokeStyle=rgba(WHITE,.28+i%4*.11);c.lineWidth=1.1+i%3*.55;c.stroke();
    }
    c.restore();
  }
  function body(c,b){
    const intensity=Math.abs(b.balance)/100;
    if(intensity>.025){
      const ice=b.balance<0,color=ice?ICE:ROCK,parts=ice?['tusks','legFL','legFR','legHL','legHR']:['backrock'];
      for(const id of parts)for(const p of Motion.part(b,id)){
        const pulse=.72+.28*Math.sin(b.time*(5+12*intensity)+p.x*.07);
        glow(c,p,p.r*1.25,color,intensity*.90*pulse);
        if(intensity>.45)dust(c,p,p.r*.93,b.time*5,color,intensity*.86,ice?7:24);
      }
    }
    if(b.state==='dazed'){
      const p=Motion.part(b,'head')[0];
      c.setLineDash([3,4]);ring(c,p,p.r*.9,ROCK,.60,1.55);c.setLineDash([]);
      dust(c,p,p.r*.98,b.time*3,ROCK,.86,9);
    }
    for(const h of b.splitSide==='ice'?b.getHurtboxes().filter(o=>o.weak):[]){
      glow(c,h,h.r,WHITE,.39+.12*Math.sin(b.time*7));
      ring(c,h,h.r*.65,ICE,.84,1.55);
    }
  }
  function footsteps(c,b,cues){
    c.save();
    for(const e of cues){
      if(e.type!=='footfall')continue;
      const age=b.time-e.time,fade=1-age/e.life;
      if(age<0||fade<=0)continue;
      c.beginPath();c.ellipse(e.x,e.y,e.r*.55,e.r*.42,0,0,TAU);
      c.fillStyle=rgba('34,65,82',.32*fade);c.fill();
      c.strokeStyle=rgba(ICE,.52*fade);c.lineWidth=1.15;c.stroke();
      if(age<.25)dust(c,e,e.r*(.46+2*age),age*13,WHITE,.43*(1-age/.25),10);
    }
    c.restore();
  }
  function ruptureImpact(c,b,e,u,image){
    const s=e.shape,fade=1-u,inner=s.innerR??0,width=s.r-inner;
    c.save();c.beginPath();disc(c,b.bounds.cx,b.bounds.cy,b.bounds.r);c.clip();
    trace(c,s);c.fillStyle=rgba('149,196,255',.35*fade**3);c.fill('evenodd');
    fissures(c,s,s.r,1,.61*fade);
    const wave=inner+width*(.17+.83*(1-(1-u)**4));
    ring(c,s,wave,ICE,.46*fade,17*fade+2);
    ring(c,s,wave,WHITE,.98*fade,5.4*fade+1);
    ring(c,s,wave-width*.15,ICE,.65*fade,2.8);
    for(let i=0;i<20+e.strike*5;i++){
      const a=i*2.39996+e.strike*.91,dist=inner+width*(.20+(i*13%29)/47)+u*26;
      const x=s.x+Math.cos(a)*dist,y=s.y+Math.sin(a)*dist;
      const rise=Math.sin(Math.PI*Math.min(1,u*1.3))*((i*17%53)+38),length=15+i%6*5;
      const tipX=x+Math.cos(a)*rise*.34,tipY=y+Math.sin(a)*rise*.22-rise;
      const half=2+(i%4)*1.5;
      c.beginPath();c.moveTo(x-half,y);c.lineTo(tipX,tipY-length*fade);
      c.lineTo(x+half*1.8,y-rise*.22);c.lineTo(x+half,y+half);c.closePath();
      const light=c.createLinearGradient(x,y,tipX,tipY-length*fade);
      light.addColorStop(0,rgba('26,72,145',.98*fade));
      light.addColorStop(.65,rgba('122,213,255',.91*fade));light.addColorStop(1,rgba(WHITE,.98*fade));
      c.fillStyle=light;c.fill();
      c.strokeStyle=rgba(ICE,.75*fade);c.lineWidth=1;c.stroke();
      if(i%5===0)glow(c,{x,y},24+u*26,ICE,.28*fade);
      if(i%3===0){
        const shard={x:x+Math.cos(a)*(3+53*u),y:y-19-57*u};
        c.beginPath();c.moveTo(shard.x,shard.y);c.lineTo(shard.x+half*1.6,shard.y-8);
        c.lineTo(shard.x+half,shard.y+1);c.closePath();c.fillStyle=rgba(WHITE,.79*fade);c.fill();
      }
    }
    if(e.strike===1){
      glow(c,s,s.r*1.42,ICE,.77*fade**2);
      atlas(c,image,3,s,s.r*2.4,u,.72*fade);
    }
    c.restore();
  }
  function effects(c,b,cues,image){
    c.save();
    for(const s of b.getTelegraphs().filter(s=>s.active&&!s.safe)){
      if(s.move==='frostBreath')gust(c,s,b.elapsed);
      if(s.move==='avalanche')avalanche(c,s,b.elapsed);
      if(s.move==='iceQuake'){
        ring(c,s,s.r,ICE,.90,3.4);ring(c,s,s.innerR,WHITE,.55,2);
      }
    }
    if(b.state==='active'&&b.move==='charge'&&b.getHitboxes().some(s=>s.move==='charge')){
      const k=b.config.scale,p={x:b.x-Math.cos(b.angle)*58*k,y:b.y-Math.sin(b.angle)*58*k};
      glow(c,p,62*k,ROCK,.40);dust(c,p,67*k,b.time*12,WHITE,.76,26);
      atlas(c,image,0,p,123*k,(b.elapsed*9)%1,.66);
    }
    for(const s of b.getProjectiles()){
      c.save();c.translate(s.x,s.y);c.rotate(s.angle+b.time*7);
      c.beginPath();c.moveTo(-s.r,-.3*s.r);c.lineTo(-.2*s.r,-s.r);c.lineTo(s.r,-.6*s.r);
      c.lineTo(.68*s.r,.7*s.r);c.lineTo(-.25*s.r,s.r);c.closePath();
      c.fillStyle='#807e7e';c.fill();c.strokeStyle='#e4cdb0';c.lineWidth=1.7;c.stroke();c.restore();
    }
    for(const e of cues){
      const u=(b.time-e.time)/e.life;
      if(u<0||u>=1||e.type==='footfall'||e.move==='avalanche'&&e.type==='impact')continue;
      if(e.move==='glacierRupture'){ruptureImpact(c,b,e,u,image);continue;}
      const f=1-u,p=e.shape??e;
      const stone=e.element==='earth'||e.kind==='pillar'||e.type==='legKneel'||e.type==='chargeCrash'||e.side==='earth';
      const color=stone?ROCK:e.move==='permafrost'?MIX:ICE;
      const radius=Math.min(124,p.r??(e.type==='elementSplit'?b.r*1.16:44)*b.config.scale);
      if(e.move==='stomp'){
        fissures(c,p,radius*.79,.56+.44*u,.67*f);
        ring(c,p,radius*(.32+.68*u),ROCK,.75*f,7*f);
        dust(c,p,radius*(.5+.48*u),u*6,WHITE,.7*f,30);
      }
      glow(c,p,radius*(.6+.62*u),color,.62*f);
      ring(c,p,radius*(.27+.78*u),color,.85*f,1+2.5*f);
      dust(c,p,radius*(.48+.46*u),u*6,color,.89*f,21);
      atlas(c,image,stone?1:2,p,radius*(e.move==='permafrost'?3.2:1.9),u,.78*f);
    }
    body(c,b);c.restore();
  }
  return {ready,rgba,trace,disc,ring,glow,warnings,hazards,obstacles,footsteps,effects,ICE,ROCK,SAFE,WHITE};
});
;
// tundrahorn_skin.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./tundrahorn_motion.js'),require('./tundrahorn_vfx.js'));
  else (root.BIOHunter??={}).TundrahornSkin=factory(root.BIOHunter.TundrahornMotion,root.BIOHunter.TundrahornVFX);
})(globalThis,function(Motion,VFX){
  'use strict';
  const X=[-78,-63,-47,-25,0,25,47,63,78],Y=[-116,-81,-54,-27,4,33,64,92,116];
  const vertices=Y.flatMap(y=>X.map(x=>({x,y}))),faces=[];
  for(let y=0;y<Y.length-1;y++)for(let x=0;x<X.length-1;x++){
    const n=y*X.length+x;
    faces.push([n,n+1,n+1+X.length],[n,n+1+X.length,n+X.length]);
  }
  function oval(c,x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function fallback(c,o){
    for(const sign of [-1,1]){
      const rear=Motion.deform(o,sign*63,33),front=Motion.deform(o,sign*47,-54);
      oval(c,rear.x,rear.y,16,21,'#7798a9');oval(c,front.x,front.y,17,21,'#9cc2cf');
    }
    oval(c,0,43,56,62,'#564a42');oval(c,4,68,43,39,'#4a535f');
    oval(c,0,-8,42,34,'#877263');oval(c,0,-64,12,48,'#9a8575');
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(sign*23,-31);c.quadraticCurveTo(sign*30,-63,sign*43,-90);
      c.lineWidth=9;c.strokeStyle='#b0ebfc';c.lineCap='round';c.stroke();
    }
  }
  function triangle(c,image,source,target){
    const [a,d,e]=source,[p,q,r]=target;
    const ux=d.x-a.x,uy=d.y-a.y,vx=e.x-a.x,vy=e.y-a.y,den=ux*vy-vx*uy;
    const dx=q.x-p.x,dy=q.y-p.y,ex=r.x-p.x,ey=r.y-p.y;
    if(dx*ey-ex*dy<=0)return false;
    const xx=(dx*vy-ex*uy)/den,xy=(dy*vy-ey*uy)/den;
    const yx=(ex*ux-dx*vx)/den,yy=(ey*ux-dy*vx)/den;
    const midX=(p.x+q.x+r.x)/3,midY=(p.y+q.y+r.y)/3;
    c.save();c.beginPath();
    // Slight overlap prevents hairline seams between neighbouring triangles.
    for(const [i,point] of target.entries()){
      const x=midX+(point.x-midX)*1.035,y=midY+(point.y-midY)*1.035;
      if(i)c.lineTo(x,y);else c.moveTo(x,y);
    }
    c.closePath();c.clip();
    c.transform(xx,xy,yx,yy,p.x-xx*a.x-yx*a.y,p.y-xy*a.x-yy*a.y);
    c.drawImage(image,-78,-116,156,232);c.restore();
    return true;
  }
  function makeRenderer(image){
    let effects=null,pillars=null,cues=[],session=null,mode='fallback',triangles=0,inverted=0;
    const shown=new Set(['impact','partBreak','legKneel','elementSplit','fuseBroken','pillarSpawn','pillarBreak','chargeCrash','footfall']);
    return {
      setImage(value){image=value;},
      setEffectImages(set={}){effects=set.quake||set.atlas||null;},
      setEnvironmentImages(set={}){pillars=set.pillar||null;},
      getEnvironmentImages(){return {pillars};},
      observe(b,list){
        if(session!==b){session=b;cues=[];}
        for(const e of list){
          if(e.type==='cancel'||e.type==='death'){cues=[];continue;}
          if(e.type==='moveCancel'&&e.move==='glacierRupture'){
            cues=cues.filter(cue=>cue.castId!==e.castId);continue;
          }
          if(shown.has(e.type)||e.type==='projectile'&&e.stage==='impact'){
            const life=e.move==='glacierRupture'?1.40:e.type==='footfall'?1.19:e.type==='elementSplit'?.96:.67;
            cues.push({...e,life});
          }
        }
        cues=cues.filter(e=>b.time-e.time<e.life);
      },
      draw(c,b){
        const o=Motion.pose(b);
        VFX.footsteps(c,b,cues);
        c.save();c.translate(o.x,o.y);c.rotate(o.angle);c.translate(0,o.lean);c.scale(o.sx,o.sy);
        c.globalAlpha*=b.dead?.76:1;
        triangles=0;inverted=0;
        if(VFX.ready(image)){
          mode='painted';
          if(o.animated){
            const deformed=vertices.map(p=>Motion.deform(o,p.x,p.y));
            for(const ids of faces){
              if(triangle(c,image,ids.map(id=>vertices[id]),ids.map(id=>deformed[id])))triangles++;
              else inverted++;
            }
          }else c.drawImage(image,-78,-116,156,232);
        }else{mode='fallback';fallback(c,o);}
        c.restore();
      },
      drawEffects(c,b){VFX.effects(c,b,cues,effects);},
      getStats(){return {mode,atlas:VFX.ready(effects),pillarAtlas:VFX.ready(pillars),cues:cues.length,triangles,inverted};}
    };
  }
  return {VERSION:'1.2.0',makeRenderer,drawHazards:VFX.hazards,drawTelegraphs:VFX.warnings,
    drawObstacles(c,b,renderer){VFX.obstacles(c,b,renderer?.getEnvironmentImages().pillars);}};
});
;
// host_adapter.js
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./tundrahorn.js'),require('./tundrahorn_skin.js'));
  else (root.BIOHunter??={}).createTundrahornAdapter=factory(root.BIOHunter.Tundrahorn,root.BIOHunter.TundrahornSkin);
})(globalThis,function(Core,Skin){
  'use strict';
  return function createTundrahornAdapter(options={}){
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setEffectImages(options.effectImages);renderer.setEnvironmentImages(options.environmentImages);
    const adapter={boss,renderer,update(dt,input){
      const events=boss.update(dt,input);renderer.observe(boss,events);return events;
    },draw(c){
      Skin.drawHazards(c,boss);Skin.drawObstacles(c,boss,renderer);Skin.drawTelegraphs(c,boss);
      renderer.draw(c,boss);renderer.drawEffects(c,boss);
    }};
    for(const method of ['takeHit','getMouth','getHurtboxes','getHitboxes','getTelegraphs','getHazards','getObstacles',
      'getProjectiles','snapshot','cancelMove','resume','setEnvironment','startMove','startCombo','interact']){
      adapter[method]=(...args)=>boss[method](...args);
    }
    return adapter;
  };
});
})();
if(typeof module==='object'&&module.exports)module.exports=globalThis.BIOHunter;
