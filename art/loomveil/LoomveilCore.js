/* Loomveil 1.3.0 — portable deterministic encounter. No DOM, networking or dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LoomveilCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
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
  var MOVES = {
    needle:{name:'Fang Needle',th:'เขี้ยวแทง',wind:.62,active:.22,recover:.68,damage:13,parry:true},
    cross:{name:'Cross Stitch',th:'ขาไขว้สองจังหวะ',wind:.78,active:.76,recover:.88,damage:12,parry:true},
    zip:{name:'Silk Rail',th:'ดึงตัวตามใย',wind:1.02,active:.48,recover:.92,damage:18,parry:true},
    pounce:{name:'Canopy Pounce',th:'กระโจนปักพื้น',wind:.96,active:.52,recover:1.0,damage:20,parry:false},
    scissor:{name:'Ivory Scissors',th:'กรรไกรงาช้าง',wind:.92,active:.30,recover:.92,damage:18,parry:true},
    reel:{name:'Reel & Riposte',th:'ดึงถอยเตรียมสวน',wind:.60,active:.34,recover:.48,damage:0,parry:false},
    weave:{name:'Reweave',th:'ทอเส้นทางใหม่',wind:1.0,active:.48,recover:.65,damage:0,parry:false},
    brood:{name:'Broodwake',th:'ฝูงฟักใต้ม่านไหม',wind:1.50,active:1.35,recover:1.80,damage:0,parry:false},
    storm:{name:'Silk Storm',th:'พายุใย',wind:1.35,active:.98,recover:1.2,damage:0,parry:false},
    spit:{name:'Silk Spit Volley',th:'พ่นใยลงพื้น ×5',wind:.9,active:2.62,recover:1.0,damage:0,parry:false},
    cone:{name:'Web Counter',th:'พ่นใยสวนเป็นกรวย',wind:.72,active:.5,recover:.9,damage:12,parry:true},
    glue:{name:'Silk Drench',th:'ราดใยเหนียวลงพื้นตามเส้นใย',wind:1.1,active:.8,recover:.95,damage:0,parry:false},
    pluck:{name:'Web Pluck',th:'ดีดเส้นใยสั่นสะท้าน',wind:1.0,active:.7,recover:1.0,damage:0,parry:false}
  };
  // v18.10.195 "ขึงใยเยอะ": more strands per nest (cap 7/8/9, up to 3 woven per Reweave), sticky ground mats laid along the strands (Silk Drench)
  // and Web Pluck (every live strand rings and hurts anyone on it). Standing on a mat for WEB.linger seconds = webbed. Cut strands remove both threats.
  var REST=.75; /* v199: เวลาฟื้นตัวหลังทุกท่า ×0.75 */
  var WEB={cap:[7,8,9],perWeave:[1,2,3],weaveCd:[3.2,2.6,2.2]};
  var GLUE={step:64,r:36,life:9,max:34,cooldown:[12,10,8],first:7,linger:1.1,webbed:1.2};
  var PLUCK={width:17,damage:13,cooldown:[9,8,6.5],first:5};
  // Silk Spit Volley (host addition v18.10.194): 5 globs, each aimed where the Warden stands, land after a visible warning; a hit = damage + 'webbed' (cannot walk).
  // Web Counter: sustained melee on the spider builds heat; when it boils over the spider answers with a short cone of web (parryable); a hit = 'webbed'.
  var SPIT={count:5,gap:.5,warn:.62,r:46,pool:3,damage:9,webbed:2.2,cooldown:[13,11,9],first:8,minRange:110,maxRange:340};
  var CONE={range:205,half:.62,thr:10,max:12,meleeR:125,decay:.6,cooldown:6,webbed:2.0};
  // Silk Storm (host addition v18.10.193): strands shoot out in every direction, hold, then snap back and yank anything left on a strand.
  // Safe spots = the gaps between strands (the first gap is aimed at the Warden when the telegraph starts). Parrying the release breaks the move.
  var STORM={rays:[6,7,8],reach:250,width:15,release:.38,hold:.26,reel:.34,cooldown:[11,9.5,8],first:6,minRange:60,maxRange:330,damageRelease:9,damageReel:22,crush:52,pull:78};
  var BROOD={counts:[48,64,80],cap:80,waves:4,waveGap:.32,cooldown:[22,20,18],
    speed:[121,135,149],turn:3.4,hatch:.42,life:7.5,r:5,biteRange:29,biteWind:.38,
    biteActive:.13,biteTravel:20,damage:7,hitGap:.65,sacThreshold:80};
  // Game-inspired spider pursuit: sense, commit a short sideways burst, then reacquire.
  // Running never damages by contact; all actual attacks retain their full warning.
  var PURSUIT={speed:[265,295,315],burst:[.42,.40,.38],sense:[.27,.22,.18],railCooldown:[7,6.5,6],
    angle:[.52,.66,.76],lead:[.08,.14,.18],maxLead:36,maxBursts:2,mountLimit:1.6};
  var HUNT_LABELS={sense:'จับแรงสั่น',flank:'วิ่งตัดข้าง',cutoff:'ดักทางหนี',skitter:'วิ่งเฉียงเข้าหา',threadrun:'เข้าจับเส้นใย',rest:''};
  function Encounter(o) {
    o=o||{};this.seed=(o.seed||3117)>>>0;this.x=o.x==null?175:o.x;this.y=o.y||0;this.dir=o.dir==null?Math.PI:o.dir;
    this.arena=o.arena||{cx:0,cy:0,r:330};this.obstacles=o.obstacles||[];
    this.r=39;this.maxHp=o.maxHp||1850;this.hp=this.maxHp;this.phase=1;this.pendingPhase=1;
    this.state='idle';this.stateT=0;this.stateDur=.8;this.attack=null;this.clock=0;this.walk=0;
    this.webs=[];this.nextWeb=1;this.webCooldown=2.5;this.zipCooldown=1.6;this.reelCooldown=2;
    this.stormCooldown=STORM.first;this.spitCooldown=SPIT.first;this.spits=[];this.nextSpit=1;this.heat=0;this.coneCooldown=3;this.mats=[];this.glueCooldown=GLUE.first;this.pluckCooldown=PLUCK.first;this.brood=[];this.broodCast=null;this.nextBrood=1;this.broodCooldown=8;this.broodHitT=0;this.broodRustleT=0;this.lastBroodShot=null;
    this.lastMove='';this.lastHitPart='';this.queue='';this.exposed=0;this.dead=false;
    this.parts={forelegs:{hp:230,max:230,broken:false},spinnerets:{hp:190,max:190,broken:false}};
    this.events=[];this.contacts=[];this.feet=[];this.lastX=this.x;this.lastY=this.y;
    this.metrics={cuts:0,loadedCuts:0,zips:0,attacks:0,weaves:0,partBreaks:0,senses:0,skitters:0,flanks:0,cutoffs:0,railIntercepts:0,broodCasts:0,broodSpawned:0,broodKilled:0,broodBites:0,broodInterrupted:0};this.attackSerial=0;
    this.hunt={mode:'rest',t:0,duration:0,target:null,look:null,side:this.seed%2?1:-1,cycle:0,bursts:0,blocked:0};
    this.perception={last:null,vx:0,vy:0,speed:0};this.gaitGroup=0;this.moveSpeed=0;this.velocity=point(0,0);this.airborne=false;
    this._initialWebs();this._feet(0,true);
  }
  Encounter.prototype.random=function(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296;};
  Encounter.prototype.local=function(x,y){var c=Math.cos(this.dir),s=Math.sin(this.dir);return point(this.x+c*x-s*y,this.y+s*x+c*y);};
  Encounter.prototype.bound=function(p,margin){var a=this.arena,dx=p.x-a.cx,dy=p.y-a.cy,d=Math.hypot(dx,dy),r=a.r-(margin||58);return d>r?point(a.cx+dx/d*r,a.cy+dy/d*r):p;};
  Encounter.prototype.event=function(type,data){var ev={type:type,time:this.clock};Object.assign(ev,data||{});this.events.push(ev);};
  Encounter.prototype._web=function(a,b){
    if(this.webs.filter(function(w){return !w.dead;}).length>=this.webCap()||blocked(a,b,this.obstacles,8)||length(a,b)<130)return null;
    var w={id:this.nextWeb++,a:a,b:b,hp:5,dead:false,loaded:false,lastAction:null,flash:0,cutT:0};
    // Recycle dead records; hard cap storage independently of reweave count.
    var dead=this.webs.findIndex(function(v){return v.dead&&v.cutT>1;});if(dead>=0)this.webs[dead]=w;else this.webs.push(w);
    if(this.webs.length>16)this.webs=this.webs.slice(-16);return w;
  };
  Encounter.prototype._initialWebs=function(){
    var a=this.arena,r=a.r*.65;
    var ends=[[-.88,-.46],[.88,.46],[-.80,.50],[.80,-.50],[-.22,-.92],[.22,.92],[.92,-.22],[-.92,.22]];
    for(var k=0;k<4;k++){
      var p=point(a.cx+ends[k*2][0]*r,a.cy+ends[k*2][1]*r),q=point(a.cx+ends[k*2+1][0]*r,a.cy+ends[k*2+1][1]*r);
      if(!this._web(p,q)){for(var j=0;j<8;j++){var ang=(j+k*.5)*Math.PI/4,side=(k?1:-1)*r*.44;
        p=point(a.cx+Math.cos(ang)*r-Math.sin(ang)*side,a.cy+Math.sin(ang)*r+Math.cos(ang)*side);
        q=point(a.cx-Math.cos(ang)*r-Math.sin(ang)*side,a.cy-Math.sin(ang)*r+Math.cos(ang)*side);if(this._web(p,q))break;}}
    }
  };
  Encounter.prototype._newWeb=function(p,skip){
    if(this.parts.spinnerets.broken)return null;
    var a=this.bound(this.local(-65,0)),r=this.arena.r*.76;
    for(var i=(skip||0)*2;i<(skip||0)*2+14;i++){
      var ang=Math.atan2(p.y-this.y,p.x-this.x)+(i%2?1:-1)*(.42+Math.floor(i/2)*.27);
      var b=this.bound(point(this.x+Math.cos(ang)*r,this.y+Math.sin(ang)*r));
      var w=this._web(a,b);if(w){this.metrics.weaves++;this.event('web_woven',{web:w.id});return w;}
    }return null;
  };
  Encounter.prototype.setState=function(s,d){
    this.state=s;this.stateT=0;this.stateDur=d||0;
    if(this.hunt){this.hunt.mode='rest';this.hunt.target=null;this.hunt.look=null;this.hunt.t=0;
      if(s==='stalk'){this.hunt.bursts=0;this._sense(Math.max(PURSUIT.sense[this.phase-1],d||0));}}
  };
  Encounter.prototype.interrupt=function(duration,why){
    if(this.dead)return;
    this.webs.forEach(function(w){w.loaded=false;});this.attack=null;this.queue='';this.mount=null;
    this.contacts=[];this.broodCast=null;this.scatterBrood(why||'stagger');this.spits=this.spits.filter(function(s){return s.state==='pool';});
    this.exposed=Math.max(this.exposed,duration||1.2);this.setState('stagger',duration||1.2);
    this.event('interrupt',{reason:why||'stagger'});
  };
  Encounter.prototype.defeat=function(){if(this.dead)return;this.dead=true;this.hp=0;this.attack=null;this.queue='';this.mount=null;this.contacts=[];this.brood=[];this.broodCast=null;this.webs.forEach(function(w){w.loaded=false;});this.setState('downed',0);this.event('downed');};
  Encounter.prototype.broodCount=function(){return this.brood.filter(function(b){return b.state!=='dead'&&b.state!=='flee';}).length;};
  Encounter.prototype.scatterBrood=function(reason){
    var n=0;for(var i=0;i<this.brood.length;i++){var b=this.brood[i];if(b.state==='dead'||b.state==='flee')continue;
      b.state='flee';b.t=0;b.angle=Math.atan2(b.y-this.y,b.x-this.x);n++;}
    if(n)this.event('brood_scatter',{count:n,reason:reason});
  };
  Encounter.prototype.damageBroodSac=function(amount){
    var a=this.broodCast;if(!a||!(amount>0)||this.dead)return false;
    a.sacDamage=(a.sacDamage||0)+amount;
    if(a.sacDamage<BROOD.sacThreshold)return false;this.broodCast=null;
    this.metrics.broodInterrupted++;this.interrupt(2,'brood_sac');this.event('brood_interrupt');return true;
  };
  Encounter.prototype._spawnBrood=function(wave){
    if(!this.broodCast)return;
    var count=BROOD.counts[this.phase-1]/BROOD.waves,vent=this.local(-44,0),n=0;
    // Cohorts spread away from the abdomen before turning toward the Warden.
    for(var i=0;i<count&&this.brood.length<BROOD.cap;i++){
      var id=this.nextBrood++,angle=this.dir+Math.PI+(i/(count-1)-.5)*4.3+wave*.33+Math.sin(id*12.71)*.18;
      var pos=this.bound(point(vent.x+Math.cos(angle)*(8+i%4*3),vent.y+Math.sin(angle)*(8+i%4*3)),9);
      if(blocked(pos,pos,this.obstacles,BROOD.r))continue;
      this.brood.push({id:id,x:pos.x,y:pos.y,r:BROOD.r,angle:angle,state:'hatch',t:0,age:0,
        walk:id*1.71,speed:BROOD.speed[this.phase-1]*(.74+(id%11)*.047),fan:.16+(id%5)*.045,seed:id*2.39996});n++;
    }
    this.metrics.broodSpawned+=n;this.event('brood_wave',{wave:wave+1,count:n,x:vent.x,y:vent.y});
  };
  Encounter.prototype.strikeBrood=function(action){
    if(this.dead||!action||action.id==null||!(action.reach>0)||(action.shot&&this.lastBroodShot===action.id))return 0;
    var p=point(action.x,action.y),angle=action.angle||0,end=point(p.x+Math.cos(angle)*action.reach,p.y+Math.sin(angle)*action.reach),hits=[],n=0;
    for(var i=0;i<this.brood.length;i++){var b=this.brood[i];if(b.state==='dead'||b.state==='flee')continue;
      if(blocked(p,b,this.obstacles,0))continue;
      var d=length(p,b),t;
      if(action.shot){t=circleRay(p,end,b,b.r+(action.width||3));if(t===null)continue;}
      else{if(d>b.r+action.reach||Math.abs(diff(Math.atan2(b.y-p.y,b.x-p.x),angle))>(action.arc||.7)+Math.atan2(b.r,Math.max(1,d)))continue;t=d;}
      hits.push({b:b,t:t});
    }
    if(action.shot&&hits.length){hits.sort(function(a,b){return a.t-b.t;});var first=hits[0].b;
      if(action.heavy){hits=[];for(var j=0;j<this.brood.length;j++){var v=this.brood[j];if(v.state!=='dead'&&v.state!=='flee'&&length(first,v)<=44&&!blocked(first,v,this.obstacles,0))hits.push({b:v});}}
      else hits=hits.slice(0,1);
    }
    for(var k=0;k<hits.length;k++){hits[k].b.state='dead';hits[k].b.t=0;n++;}
    if(n){if(action.shot)this.lastBroodShot=action.id;this.metrics.broodKilled+=n;this.event('brood_cleared',{count:n,x:p.x,y:p.y});}return n;
  };
  Encounter.prototype._tickBrood=function(dt,p){
    this.broodCooldown-=dt;this.broodHitT=Math.max(0,this.broodHitT-dt);this.broodRustleT-=dt;
    for(var i=0;i<this.brood.length;i++){
      var b=this.brood[i];b.age+=dt;b.t+=dt;
      if(b.state==='dead')continue;
      if(b.age>=BROOD.life&&b.state!=='flee'){b.state='flee';b.t=0;b.angle=Math.atan2(b.y-this.y,b.x-this.x);}
      if(b.state==='flee'&&b.t>.65){b.state='dead';b.t=0;continue;}
      if(b.state==='hatch'){if(b.t>=BROOD.hatch){b.state='run';b.t=0;}continue;}
      var previous=point(b.x,b.y),next=previous;
      if(b.state==='run'||b.state==='flee'){
        if(b.state==='run'){
          if(length(b,p)<=BROOD.biteRange){b.state='wind';b.t=0;b.target=point(p.x,p.y);b.origin=point(b.x,b.y);b.angle=Math.atan2(p.y-b.y,p.x-b.x);continue;}
          var desired=Math.atan2(p.y-b.y,p.x-b.x)+Math.sin(b.seed+b.age*8)*.32+Math.cos(b.seed*1.3+b.age*5)*.10;
          // Newborns fan outward briefly; pursuit turns are bounded, never homing snaps.
          if(b.t>(b.fan||.25)){var turn=BROOD.turn*(.8+(b.id%6)*.08)*dt;b.angle+=clamp(diff(desired,b.angle),-turn,turn);}
        }
        var speed=b.speed*(b.state==='flee'?1.15:1);next=this.bound(point(b.x+Math.cos(b.angle)*speed*dt,b.y+Math.sin(b.angle)*speed*dt),9);
      }else if(b.state==='wind'){
        if(b.t>=BROOD.biteWind){b.state='bite';b.t=0;}continue;
      }else if(b.state==='bite'){
        var u=clamp(b.t/BROOD.biteActive,0,1);next=this.bound(point(b.origin.x+Math.cos(b.angle)*BROOD.biteTravel*u,b.origin.y+Math.sin(b.angle)*BROOD.biteTravel*u),9);
        if(this.broodHitT<=0&&!blocked(previous,next,this.obstacles,b.r)&&shapeHit({type:'capsule',ax:previous.x,ay:previous.y,bx:next.x,by:next.y,r:b.r},p)){
          this.contacts.push({damage:BROOD.damage,x:b.x,y:b.y,parryable:false,move:'brood_bite',serial:b.id,beat:'swarm'});
          this.broodHitT=BROOD.hitGap;this.metrics.broodBites++;
        }
        if(b.t>=BROOD.biteActive){b.state='dead';b.t=0;}
      }
      if(!blocked(previous,next,this.obstacles,b.r)){b.x=next.x;b.y=next.y;b.walk+=length(previous,next)*.36;}
      else b.angle+=dt*5;
    }
    this.brood=this.brood.filter(function(b){return b.state!=='dead'||b.t<.3;});
    if(this.broodRustleT<=0&&this.broodCount()>0){this.broodRustleT=.28;this.event('brood_rustle',{count:this.broodCount()});}
  };
  Encounter.prototype.damagePart=function(id,amount){
    var part=this.parts[id];if(!part||part.broken||!(amount>0)||this.dead)return false;
    part.hp=Math.max(0,part.hp-amount);
    if(part.hp===0){part.broken=true;this.metrics.partBreaks++;this.event('part_broken',{part:id});
      if(id==='spinnerets'&&this.attack&&this.attack.id==='weave')this.interrupt(1.4,'spinnerets');
      if(id==='forelegs'&&this.attack&&/^(cross|scissor)$/.test(this.attack.id))this.interrupt(1.4,'forelegs');
      return true;}return false;
  };
  Encounter.prototype.partHurtboxes=function(){
    var h=this.local(25,0),b=this.local(-26,0),s=this.local(-67,0);
    return [{id:'horn',part:'forelegs',x:h.x,y:h.y,r:25},{id:'flank',part:'body',x:b.x,y:b.y,r:35},{id:'hind',part:'spinnerets',x:s.x,y:s.y,r:18}];
  };
  Encounter.prototype.strikeTarget=function(action){
    var boxes=this.partHurtboxes(),best=null,bestT=Infinity,p=point(action.x,action.y),ang=action.angle||0,range=action.reach||90,arc=action.arc||.7;
    for(var i=0;i<boxes.length;i++){
      var b=boxes[i],d=length(p,b),at;
      if(action.shot){at=circleRay(p,point(p.x+Math.cos(ang)*range,p.y+Math.sin(ang)*range),b,b.r+(action.width||3));if(at===null)continue;}
      else{if(d-b.r>range||Math.abs(diff(Math.atan2(b.y-p.y,b.x-p.x),ang))>arc+Math.atan2(b.r,Math.max(1,d)))continue;at=Math.max(0,d-b.r)/range;}
      if(at<bestT&&!blocked(p,b,this.obstacles,0)){bestT=at;best=b;}
    }return best;
  };
  Encounter.prototype.strikeWebs=function(action){
    if(this.dead||!action||action.id==null||!(action.reach>0))return 0;
    var p=point(action.x,action.y),angle=action.angle||0,n=0;
    for(var i=0;i<this.webs.length;i++){
      var w=this.webs[i];if(w.dead||w.lastAction===action.id)continue;
      var hit=null;
      if(action.shot){
        var end=point(p.x+Math.cos(angle)*action.reach,p.y+Math.sin(angle)*action.reach);
        hit=intersection(p,end,w.a,w.b);
        if(!hit&&segmentDistance(w.a,p,end)<(action.width||5))hit=w.a;
        if(!hit&&segmentDistance(w.b,p,end)<(action.width||5))hit=w.b;
      }else hit=sectorPoint(w.a,w.b,p,action.reach,angle,action.arc||.7);
      if(!hit||blocked(p,hit,this.obstacles,0))continue;
      w.lastAction=action.id;w.hp-=action.cut||(action.heavy?2:1);w.flash=.25;n++;
      if(w.hp<=0){var loaded=w.loaded;w.dead=true;w.loaded=false;w.cutT=0;this.metrics.cuts++;
        this.event('web_cut',{web:w.id,loaded:loaded,x:hit.x,y:hit.y});
        if(loaded){this.metrics.loadedCuts++;this.interrupt(2.25,'loaded_web');this.event('silk_break',{x:hit.x,y:hit.y});}
      }
    }return n;
  };
  Encounter.prototype._rail=function(player,tactical){
    var best=null,score=Infinity,here=point(this.x,this.y);
    for(var i=0;i<this.webs.length;i++){var w=this.webs[i];if(w.dead||blocked(w.a,w.b,this.obstacles,this.r*.65))continue;
      var c=closest(here,w.a,w.b),d=length(here,c);
      if(!tactical||!player){if(d<score){score=d;best={web:w,entry:c,d:d};}continue;}
      if(d>145)continue;
      for(var j=0;j<2;j++){
        var end=j?w.b:w.a,travel=length(c,end),gap=length(here,player),after=length(end,player);
        var crossing=segmentDistance(player,c,end);
        if(travel<105||blocked(here,c,this.obstacles,this.r*.65))continue;
        if(!(after<gap-28||(crossing<100&&travel>150)||(gap>280&&after<gap)))continue;
        var value=d*.85+after*.80+travel*.10-(crossing<100?80:0);
        if(value<score){score=value;best={web:w,entry:c,d:d,target:point(end.x,end.y),score:value};}
      }
    }
    return best;
  };
  Encounter.prototype.start=function(id,p,rail){
    if(this.dead||!MOVES[id])return false;
    if(id==='brood'){if(this.brood.length>0||this.broodCast)return false;
      this.broodCast={t:0,tele:MOVES.brood.wind,total:MOVES.brood.wind+MOVES.brood.active,waves:0,sacDamage:0};this.broodCooldown=BROOD.cooldown[this.phase-1];this.metrics.broodCasts++;this.event('brood_warn',{x:this.x,y:this.y});return true;} /* v199: ฟักลูกเป็นท่าเบื้องหลัง — แมงมุมยังใช้ท่าอื่นระหว่างฟักได้ */
    if((id==='glue'||id==='pluck')&&this.webs.filter(function(w){return !w.dead;}).length<2)return false;
    if((id==='weave'&&this.parts.spinnerets.broken)||(/^(cross|scissor)$/.test(id)&&this.parts.forelegs.broken))return false;
    if(id==='zip'){
      rail=rail||this._rail();if(!rail||rail.d>20)return false;
      var w=rail.web;if(!w||w.dead)return false;
      var target=rail.target|| (length(this,w.a)>length(this,w.b)?w.a:w.b);
      if(length(this,target)<85||blocked(this,target,this.obstacles,this.r*.7))return false;
      w.loaded=true;
    }
    var d=MOVES[id],v=this.bound(point(p.x,p.y)),to=Math.atan2(p.y-this.y,p.x-this.x);
    this.attack={id:id,serial:++this.attackSerial,def:d,angle:to,origin:point(this.x,this.y),target:v,t:0,hit:{},stage:'tele',duration:d.wind};
    if(id==='zip'){this.attack.web=w.id;this.attack.target=point(target.x,target.y);this.attack.angle=Math.atan2(target.y-this.y,target.x-this.x);this.zipCooldown=PURSUIT.railCooldown[this.phase-1];this.metrics.zips++;}
    if(id==='pounce'){var dl=Math.min(length(this,v),245);this.attack.target=this.bound(point(this.x+Math.cos(to)*dl,this.y+Math.sin(to)*dl));}
    if(id==='reel'){this.attack.target=this.bound(point(this.x-Math.cos(to)*95,this.y-Math.sin(to)*95));this.reelCooldown=6;}
    if(id==='weave')this.webCooldown=WEB.weaveCd[this.phase-1];
    if(id==='storm'){var sn=STORM.rays[this.phase-1];this.attack.base=to+Math.PI/sn;this.attack.reeled=false;this.stormCooldown=STORM.cooldown[this.phase-1];this.spitCooldown=Math.max(this.spitCooldown,2.5);this.event('storm_warn',{x:this.x,y:this.y,rays:sn});}
    if(id==='spit'){this.attack.shots=0;this.spitCooldown=SPIT.cooldown[this.phase-1];this.stormCooldown=Math.max(this.stormCooldown,2.5);this.event('spit_warn',{x:this.x,y:this.y});}
    if(id==='cone'){this.coneCooldown=CONE.cooldown;this.heat=0;this.event('cone_warn',{x:this.x,y:this.y});}
    if(id==='glue'){this.glueCooldown=GLUE.cooldown[this.phase-1];this.attack.laid=false;this.event('glue_warn',{x:this.x,y:this.y});}
    if(id==='pluck'){this.pluckCooldown=PLUCK.cooldown[this.phase-1];this.attack.rang=false;this.event('pluck_warn',{x:this.x,y:this.y});}
    if(id==='storm'||id==='spit'||id==='glue'||id==='pluck'){var gp=this;['stormCooldown','spitCooldown','glueCooldown','pluckCooldown'].forEach(function(k){if(k!==id+'Cooldown')gp[k]=Math.max(gp[k],2.5);});}
    if(id==='brood'){this.attack.waves=0;this.attack.sacDamage=0;this.broodCooldown=BROOD.cooldown[this.phase-1];this.metrics.broodCasts++;this.event('brood_warn',{x:this.x,y:this.y});}
    this.mount=null;this.lastMove=id;this.metrics.attacks++;this.setState('tele',d.wind);this.event('attack',{move:id});return true;
  };
  Encounter.prototype._choose=function(p){
    var d=length(this,p),live=this.webs.filter(function(w){return !w.dead;}).length;
    if(!this.parts.spinnerets.broken&&this.webCooldown<=0&&live<this.webCap())return 'weave';
    if(d<100&&this.reelCooldown<=0&&this.random()<.5)return 'reel';
    if(d>195&&this.lastMove!=='pounce')return 'pounce';
    if(!this.parts.forelegs.broken&&this.phase>=2&&d<155&&this.lastMove!=='scissor'&&this.random()<.43)return 'scissor';
    if(!this.parts.forelegs.broken&&d<165&&this.lastMove!=='cross')return 'cross';
    return 'needle';
  };
  Encounter.prototype._move=function(target,speed,dt,look){
    var d=length(this,target);if(d<1)return true;
    var step=Math.min(d,speed*dt),ang=Math.atan2(target.y-this.y,target.x-this.x),p=this.bound(point(this.x+Math.cos(ang)*step,this.y+Math.sin(ang)*step));
    if(blocked(this,p,this.obstacles,this.r*.65)){
      for(var i=0;i<2;i++){var a=ang+(i?1:-1)*Math.PI/2,q=this.bound(point(this.x+Math.cos(a)*step,this.y+Math.sin(a)*step));if(!blocked(this,q,this.obstacles,this.r*.65)){p=q;break;}}
    }
    if(!blocked(this,p,this.obstacles,this.r*.65)){this.x=p.x;this.y=p.y;}
    var face=look?Math.atan2(look.y-this.y,look.x-this.x):ang;
    this.dir+=clamp(diff(face,this.dir),-dt*4.3,dt*4.3);return d<15;
  };
  Encounter.prototype._observe=function(p,dt){
    var v=this.perception;if(!(dt>0))return;
    if(v.last){
      var dx=p.x-v.last.x,dy=p.y-v.last.y,sp=Math.hypot(dx,dy)/dt;
      // Never infer a huge intercept from a teleport, respawn, or high-speed dodge.
      var scale=sp>265?265/sp:1,alpha=1-Math.exp(-dt*9);
      if(Math.hypot(dx,dy)>90){v.vx=v.vy=0;}else{v.vx=lerp(v.vx,dx/dt*scale,alpha);v.vy=lerp(v.vy,dy/dt*scale,alpha);}
    }
    v.speed=Math.hypot(v.vx,v.vy);v.last=point(p.x,p.y);
  };
  Encounter.prototype._sense=function(duration){
    var h=this.hunt;h.mode='sense';h.t=0;h.duration=duration==null?PURSUIT.sense[this.phase-1]:duration;
    h.target=null;h.look=null;h.blocked=0;this.metrics.senses++;
  };
  Encounter.prototype.pursuitCue=function(){return this.state==='stalk'?HUNT_LABELS[this.hunt.mode]||'':'';};
  Encounter.prototype._planHunt=function(p){
    var h=this.hunt,v=this.perception,index=this.phase-1,d=length(this,p),lead=PURSUIT.lead[index];
    var lx=v.vx*lead,ly=v.vy*lead,ld=Math.hypot(lx,ly),cap=PURSUIT.maxLead;
    if(ld>cap){lx*=cap/ld;ly*=cap/ld;}
    var predict=point(p.x+lx,p.y+ly),angle=Math.atan2(this.y-p.y,this.x-p.x);
    // Alternate the preferred side by cycle; commit to it until this burst ends.
    if(h.cycle%2===0)h.side*=-1;
    var flank=h.bursts===0&&d>115,cutoff=!flank&&v.speed>60;
    h.mode=flank?'flank':cutoff?'cutoff':'skitter';
    var turn=flank?h.side*PURSUIT.angle[index]:h.side*.15;
    var radius=flank?clamp(d*.52,105,155):92;
    var target=this.bound(point(predict.x+Math.cos(angle+turn)*radius,predict.y+Math.sin(angle+turn)*radius));
    // Use the opposite shoulder if the preferred flank is immediately blocked.
    if(blocked(this,target,this.obstacles,this.r*.65)){
      turn=-turn;h.side*=-1;target=this.bound(point(predict.x+Math.cos(angle+turn)*radius,predict.y+Math.sin(angle+turn)*radius));
    }
    h.target=target;h.look=point(p.x,p.y);h.t=0;h.duration=PURSUIT.burst[index];h.blocked=0;h.bursts++;h.cycle++;
    this.metrics.skitters++;if(flank)this.metrics.flanks++;if(cutoff)this.metrics.cutoffs++;
    this.event('pursuit',{mode:h.mode,x:target.x,y:target.y});
  };
  Encounter.prototype._pursue=function(p,dt,slow){
    var h=this.hunt,d=length(this,p),index=this.phase-1;
    if(this.heat>=CONE.thr&&this.coneCooldown<=0&&d<=CONE.range-20){this.mount=null;this.start('cone',p);return;}
    if(this.mount){
      var mount=this.mount;mount.age=(mount.age||0)+dt;h.mode='threadrun';h.t+=dt;
      if(mount.web.dead||mount.age>PURSUIT.mountLimit){this.mount=null;this.zipCooldown=1.2;this._sense(.18);return;}
      var ready=this._move(mount.entry,(this.phase===3?245:205)*(slow==null?1:slow),dt,p);
      if(ready){mount.d=length(this,mount.entry);this.mount=null;
        if(!this.start('zip',p,mount)){this.zipCooldown=1.2;this._sense(.18);}}
      return;
    }
    if(h.mode==='rest')this._sense();
    h.t+=dt;
    if(h.mode==='sense'){
      this.dir+=clamp(diff(Math.atan2(p.y-this.y,p.x-this.x),this.dir),-dt*5.0,dt*5.0);
      if(h.t<h.duration)return;
      if(this.broodCooldown<=0&&this.brood.length===0){this.start('brood',p);return;}
      var live=this.webs.filter(function(w){return !w.dead;}).length;
      if(!this.parts.spinnerets.broken&&this.webCooldown<=0&&live<this.webCap()){this.start('weave',p);return;}
      if(this.stormCooldown<=0&&d>=STORM.minRange&&d<=STORM.maxRange){this.start('storm',p);return;}
      if(this.spitCooldown<=0&&d>=SPIT.minRange&&d<=SPIT.maxRange){this.start('spit',p);return;}
      if(this.glueCooldown<=0&&live>=2&&d<=380){if(this.start('glue',p))return;}
      if(this.pluckCooldown<=0&&live>=2&&d<=380){if(this.start('pluck',p))return;}
      // Very close prey is bitten; at medium range first flank on foot, then attack or shortcut.
      if(d<=105||(d<=158&&h.bursts>0)){this.start(this._choose(p),p);return;}
      var rail=this.zipCooldown<=0?this._rail(p,true):null;
      if(rail&&(h.bursts>0||(d>260&&rail.d<35))){this.mount=rail;h.mode='threadrun';h.t=0;this.metrics.railIntercepts++;return;}
      if(h.bursts>=PURSUIT.maxBursts){
        if(d>190&&this.lastMove!=='pounce'){this.start('pounce',p);return;}
        if(d<=178){this.start(this._choose(p),p);return;}
        h.bursts=0;
      }
      this._planHunt(p);return;
    }
    var speed=PURSUIT.speed[index]*(this.parts.forelegs.broken?.76:1)*(slow==null?1:slow);
    var before=point(this.x,this.y),envelope=.58+.42*Math.sin(Math.min(1,h.t/h.duration)*Math.PI);
    var reached=this._move(h.target,speed*envelope,dt,h.look);
    if(length(before,this)<speed*dt*.15)h.blocked+=dt;else h.blocked=0;
    if(reached||h.t>=h.duration||h.blocked>.18){
      if(h.blocked>.18)h.side*=-1;
      this._sense(PURSUIT.sense[index]);
    }
  };
  Encounter.prototype.shapes=function(active){
    var a=this.attack;if(!a||this.state==='rec'||this.state==='stagger')return [];
    var id=a.id,ox=a.origin.x,oy=a.origin.y,co=Math.cos(a.angle),si=Math.sin(a.angle),arr=[];
    function lane(side,reach,width){var x=ox-si*side+co*22,y=oy+co*side+si*22;return {type:'capsule',ax:x,ay:y,bx:x+co*reach,by:y+si*reach,r:width};}
    if(id==='needle')arr.push(lane(0,116,19));
    if(id==='cross'){
      if(!active||a.t<.28)arr.push(lane(-26,138,20));
      if(!active||a.t>=.38)arr.push(lane(26,138,20));
    }
    if(id==='pounce')arr.push({type:'circle',x:a.target.x,y:a.target.y,r:64});
    if(id==='zip')arr.push({type:'capsule',ax:ox,ay:oy,bx:a.target.x,by:a.target.y,r:29});
    if(id==='scissor')arr.push({type:'sector',x:ox,y:oy,r:144,angle:a.angle,half:1.05});
    if(id==='cone')arr.push({type:'sector',x:ox,y:oy,r:CONE.range,angle:a.angle,half:CONE.half});
    return arr;
  };
  function shapeHit(s,p){
    if(s.type==='circle')return length(s,p)<=s.r+(p.r||14);
    if(s.type==='capsule')return segmentDistance(p,point(s.ax,s.ay),point(s.bx,s.by))<=s.r+(p.r||14);
    var d=length(s,p);return d<=s.r+(p.r||14)&&Math.abs(diff(Math.atan2(p.y-s.y,p.x-s.x),s.angle))<=s.half+Math.atan2(p.r||14,Math.max(1,d));
  }
  Encounter.prototype._contact=function(p,key,shape){
    var a=this.attack;if(!a||a.hit[key]||!shapeHit(shape,p))return;
    a.hit[key]=true;this.contacts.push({damage:a.def.damage,x:this.x,y:this.y,parryable:a.def.parry,move:a.id,serial:a.serial,beat:key});
  };
  Encounter.prototype._active=function(dt,p){
    var a=this.attack,d=a.def,old=a.t;a.t+=dt;var u=clamp(a.t/d.active,0,1),shapes=this.shapes(true);
    if(a.id==='brood'){while(a.waves<BROOD.waves&&a.t+1e-8>=a.waves*BROOD.waveGap){this._spawnBrood(a.waves);a.waves++;}}
    if(a.id==='zip'||a.id==='pounce'||a.id==='reel'){
      var prev=point(this.x,this.y),t=u*u*(3-2*u),next=point(lerp(a.origin.x,a.target.x,t),lerp(a.origin.y,a.target.y,t));
      if(!blocked(prev,next,this.obstacles,this.r*.65)){this.x=next.x;this.y=next.y;}
      else {this.interrupt(1.15,'obstacle');return;}
      if(a.id==='zip')this._contact(p,'rail',{type:'capsule',ax:prev.x,ay:prev.y,bx:this.x,by:this.y,r:29});
      if(a.id==='pounce'&&a.t>=d.active*.94)this._contact(p,'landing',shapes[0]);
    }
    if(a.id==='storm')this._stormStep(p);
    if(a.id==='spit')while(a.shots<SPIT.count&&a.t+1e-8>=a.shots*SPIT.gap){this._spitFire(p);a.shots++;}
    if(a.id==='cone'&&a.t>=.06)this._contact(p,'spray',shapes[0]);
    if(a.id==='glue'&&!a.laid){a.laid=true;this._layGlue();}
    if(a.id==='pluck'&&a.t>=.1&&!a.rang){
      a.rang=true;this.event('pluck_ring',{x:this.x,y:this.y});
      var pr=PLUCK.width+(p.r||14),pw=this.webs.filter(function(w){return !w.dead;});
      for(var wi=0;wi<pw.length;wi++){if(segmentDistance(p,pw[wi].a,pw[wi].b)<=pr){this.contacts.push({damage:PLUCK.damage,x:this.x,y:this.y,parryable:false,move:'pluck',serial:a.serial,beat:'pluck'});break;}}
    }
    if(a.id==='needle'&&a.t>=.05)this._contact(p,'fang',shapes[0]);
    if(a.id==='scissor'&&a.t>=.06)this._contact(p,'sweep',shapes[0]);
    if(a.id==='cross'){
      if(a.t<.28&&a.t>=.06)this._contact(p,'left',shapes[0]);
      if(a.t>=.44)this._contact(p,'right',shapes[shapes.length-1]);
    }
    if(a.t>=d.active){
      if(a.id==='weave')for(var wn=0;wn<WEB.perWeave[this.phase-1];wn++)this._newWeb(p,wn);
      if(a.id==='zip')this.webs.forEach(function(w){w.loaded=false;});
      if(a.id==='pounce')this._feet(0,true);
      if(a.id==='reel')this.queue='needle';
      // Phase 3 has a readable, independently warned second move after a full recovery.
      if(a.id==='zip'&&this.phase===3&&length(this,p)<170)this.queue=this.parts.forelegs.broken?'needle':'cross';
      a.stage='recover';a.t=0;a.duration=d.recover*REST;this.setState('rec',d.recover*REST);
    }
  };
  // Silk Storm geometry: phase/len/base/n for drawing and for hit tests. Strands exist only while the move is active.
  Encounter.prototype.stormState=function(){
    var a=this.attack;if(!a||a.id!=='storm')return null;
    var S=STORM,n=S.rays[this.phase-1],ease=function(u){u=clamp(u,0,1);return u*u*(3-2*u);},ph='tele',len=0,t=0;
    if(this.state==='act'){t=a.t;
      if(t<S.release){ph='release';len=S.reach*ease(t/S.release);}
      else if(t<S.release+S.hold){ph='hold';len=S.reach;}
      else{ph='reel';len=S.reach*(1-ease((t-S.release-S.hold)/S.reel));}
    }else if(this.state==='rec'||this.state==='stagger')ph='rec';
    return {phase:ph,len:len,base:a.base,n:n,reach:S.reach,t:t,width:S.width,tele:this.state==='tele'?clamp(a.t/a.def.wind,0,1):0};
  };
  Encounter.prototype._onStormRay=function(p,len,n,base){
    var o=point(this.x,this.y),pr=(p.r||14)+STORM.width;
    for(var i=0;i<n;i++){var ang=base+i*Math.PI*2/n;if(segmentDistance(p,o,point(o.x+Math.cos(ang)*len,o.y+Math.sin(ang)*len))<=pr)return true;}
    return false;
  };
  Encounter.prototype._stormStep=function(p){
    var s=this.stormState(),a=this.attack;if(!s||s.phase==='tele'||s.phase==='rec')return;
    if(s.phase==='release'&&s.len>24&&!a.hit.rel&&this._onStormRay(p,s.len,s.n,s.base)){
      a.hit.rel=true;this.contacts.push({damage:STORM.damageRelease,x:this.x,y:this.y,parryable:true,move:'storm_rel',serial:a.serial,beat:'rel'});
    }
    if(s.phase==='reel'&&!a.reeled){
      a.reeled=true;this.event('storm_reel',{x:this.x,y:this.y});
      if(!a.hit.reel&&(this._onStormRay(p,STORM.reach,s.n,s.base)||length(this,p)<=STORM.crush+(p.r||14))){
        a.hit.reel=true;this.contacts.push({damage:STORM.damageReel,x:this.x,y:this.y,parryable:false,move:'storm_reel',serial:a.serial,beat:'reel'});
      }
    }
  };
  // Silk Spit: globs aimed at the Warden's feet (with a short lead); once the Warden is already webbed the rest of the volley rings him instead of hitting.
  Encounter.prototype._spitFire=function(p){
    var webbed=!!(p.fx&&p.fx.webbed>0),v=this.perception,tx=p.x+clamp(v.vx*.28,-46,46),ty=p.y+clamp(v.vy*.28,-46,46);
    if(webbed){var ang=this.random()*Math.PI*2,rr=82+this.random()*34;tx=p.x+Math.cos(ang)*rr;ty=p.y+Math.sin(ang)*rr;}
    var q=this.bound(point(tx,ty),24);
    this.spits.push({id:this.nextSpit++,x:q.x,y:q.y,r:SPIT.r,t:0,state:'warn',from:point(this.x,this.y),harmless:webbed});
    if(this.spits.length>14)this.spits=this.spits.slice(-14);
    this.event('spit_shot',{x:q.x,y:q.y});
  };
  Encounter.prototype._tickSpits=function(dt,p){
    for(var i=0;i<this.spits.length;i++){var s=this.spits[i];s.t+=dt;
      if(s.state==='warn'&&s.t>=SPIT.warn){
        s.state='pool';s.t=0;this.event('spit_land',{x:s.x,y:s.y});
        if(!s.harmless&&!(p.fx&&p.fx.webbed>0)&&length(s,p)<=s.r+(p.r||14))this.contacts.push({damage:SPIT.damage,x:s.x,y:s.y,parryable:false,move:'spit',serial:s.id,beat:'spit'});
      }else if(s.state==='pool'&&s.t>=SPIT.pool)s.dead=true;
    }
    if(this.spits.some(function(s){return s.dead;}))this.spits=this.spits.filter(function(s){return !s.dead;});
    var pl=this.mats.length>0;for(var j=0;j<this.mats.length;j++){var m=this.mats[j];m.t+=dt;
      if(m.t>=0&&p&&!p.dead){var on=length(m,p)<=m.r+(p.r||14)*.4;m.linger=on?m.linger+dt:Math.max(0,m.linger-dt*2);
        if(on&&m.linger>=GLUE.linger&&!(p.fx&&p.fx.webbed>0)){m.linger=-1.5;this.contacts.push({damage:0,x:m.x,y:m.y,parryable:false,move:'mat_web',serial:m.t,beat:'mat'});}}
      if(m.t>=m.life)m.dead=true;}
    if(pl&&this.mats.some(function(s){return s.dead;}))this.mats=this.mats.filter(function(s){return !s.dead;});
  };
  // Sustained melee on the spider (hits landed within CONE.meleeR) builds heat; see _pursue for the counter.
  Encounter.prototype._tickCast=function(dt){var c=this.broodCast;if(!c)return;c.t+=dt;while(c.waves<BROOD.waves&&c.t>=c.tele+c.waves*BROOD.waveGap){this._spawnBrood(c.waves);c.waves++;}if(c.t>=c.total)this.broodCast=null;};
  Encounter.prototype.webCap=function(){return WEB.cap[this.phase-1];};
  // Silk Drench: mats are sampled along every live strand (also used by the telegraph preview). m.t<0 = still spreading outward from the spider.
  Encounter.prototype.gluePoints=function(){
    var out=[],me=this;
    this.webs.forEach(function(w){if(w.dead)return;
      var dx=w.b.x-w.a.x,dy=w.b.y-w.a.y,len=Math.hypot(dx,dy),n=Math.max(2,Math.round(len/GLUE.step));
      for(var i=0;i<=n;i++){var q=point(w.a.x+dx*i/n,w.a.y+dy*i/n);if(!blocked(q,q,me.obstacles,GLUE.r*.5))out.push(q);}});
    return out.slice(0,GLUE.max);
  };
  Encounter.prototype._layGlue=function(){
    var pts=this.gluePoints(),me=this;
    pts.forEach(function(q){me.mats.push({x:q.x,y:q.y,r:GLUE.r,t:-length(me,q)/520,life:GLUE.life,linger:0});});
    if(this.mats.length>GLUE.max+8)this.mats=this.mats.slice(-(GLUE.max+8));
    this.event('glue_lay',{count:pts.length});
  };
  Encounter.prototype.noteMelee=function(dist){if(this.dead||!(dist<=CONE.meleeR))return;this.heat=Math.min(CONE.max,this.heat+1);};
  Encounter.prototype._feet=function(dt,reset){
    var dx=this.x-this.lastX,dy=this.y-this.lastY,moved=Math.hypot(dx,dy);
    this.walk+=moved*.055;this.lastX=this.x;this.lastY=this.y;
    if(dt>0){var alpha=1-Math.exp(-dt*18);this.moveSpeed=lerp(this.moveSpeed,moved/dt,alpha);this.velocity.x=dx/dt;this.velocity.y=dy/dt;}
    else if(reset){this.moveSpeed=0;this.velocity.x=this.velocity.y=0;}
    var xs=[70,35,-42,-83],ys=[61,88,91,63],hip=[21,11,1,-9];
    this.airborne=!!(this.attack&&this.attack.id==='pounce'&&this.state==='act');
    var targets=[],activeGroup=-1,errors=[0,0],duration=clamp(.15-this.moveSpeed*.00016,.085,.15);
    for(var i=0;i<8;i++){
      var side=i<4?-1:1,k=i%4,group=(k+(side>0?1:0))%2,foot=this.feet[i];
      var fold=this.airborne?1-.34*Math.sin(Math.min(1,this.attack.t/this.attack.def.active)*Math.PI):1;
      var target=this.local(xs[k]*fold,side*ys[k]*fold);targets.push(target);
      if(!foot||reset){this.feet[i]={x:target.x,y:target.y,from:point(target.x,target.y),to:point(target.x,target.y),phase:1,lift:0,side:side,index:k,hip:hip[k],group:group,duration:duration};continue;}
      if(this.airborne){foot.x=target.x;foot.y=target.y;foot.phase=1;foot.lift=0;continue;}
      if(foot.phase<1)activeGroup=foot.group;
      errors[group]=Math.max(errors[group],length(foot,target));
    }
    if(reset||this.airborne)return;
    var launch=-1;
    if(activeGroup<0){
      var chosen=this.gaitGroup;if(errors[chosen]<=12&&errors[1-chosen]>12)chosen=1-chosen;
      if(errors[chosen]>12){launch=chosen;this.gaitGroup=1-chosen;}
    }
    for(var j=0;j<8;j++){
      var f=this.feet[j],goal=targets[j];
      // Exactly one tetrapod group swings; the other four feet stay planted in world coordinates.
      if(launch===f.group&&f.phase>=1&&length(f,goal)>4){
        var leadX=clamp(this.velocity.x*.045,-14,14),leadY=clamp(this.velocity.y*.045,-14,14);
        f.phase=0;f.duration=duration;f.from=point(f.x,f.y);f.to=point(goal.x+leadX,goal.y+leadY);
      }
      if(f.phase<1){f.phase=Math.min(1,f.phase+(dt||0)/f.duration);var t=f.phase,t2=t*t*(3-2*t);f.x=lerp(f.from.x,f.to.x,t2);f.y=lerp(f.from.y,f.to.y,t2);f.lift=Math.sin(t*Math.PI)*(7+Math.min(5,this.moveSpeed*.017));}
      else f.lift=0;
    }
  };
  Encounter.prototype._tick=function(dt,p,slow){
    this.clock+=dt;this.stateT+=dt;this.exposed=Math.max(0,this.exposed-dt);this.webCooldown-=dt;this.zipCooldown-=dt;this.reelCooldown-=dt;this.stormCooldown-=dt;this.spitCooldown-=dt;this.coneCooldown-=dt;this.glueCooldown-=dt;this.pluckCooldown-=dt;this.heat=Math.max(0,this.heat-dt*CONE.decay);
    this.webs.forEach(function(w){w.flash=Math.max(0,w.flash-dt);if(w.dead)w.cutT+=dt;});
    if(this.hp<=0){this.defeat();this._feet(dt);return;}
    if(this.dead)return;
    this._tickBrood(dt,p);this._tickSpits(dt,p);this._tickCast(dt);
    this.pendingPhase=this.hp<=this.maxHp*.33?3:this.hp<=this.maxHp*.66?2:1;
    if(this.state==='stagger'||this.state==='roar'){
      if(this.stateT>=this.stateDur)this.setState('stalk',.35);this._feet(dt);return;
    }
    if(this.state==='tele'){
      this.attack.t+=dt;
      this.dir+=clamp(diff(this.attack.angle,this.dir),-dt*4.8,dt*4.8);
      if(this.attack.id==='zip'){var w=this.webs.find(function(w){return w.id===this.attack.web;},this);if(!w||w.dead){this.interrupt(2.25,'loaded_web');this._feet(dt);return;}}
      if(this.stateT>=this.stateDur){this.attack.stage='active';this.attack.t=0;this.attack.duration=this.attack.def.active;this.setState('act',this.attack.def.active);}
    }else if(this.state==='act')this._active(dt,p);
    else if(this.state==='rec'){
      if(this.stateT>=this.stateDur){var q=this.queue;this.queue='';this.attack=null;if(q)this.start(q,p);else this.setState('stalk',.32);}
    }else if(this.state==='idle'){
      if(this.stateT>=this.stateDur)this.setState('stalk',.25);
    }else{
      if(this.pendingPhase>this.phase){this.phase=this.pendingPhase;this.mount=null;this.setState('roar',1.1);this.event('phase',{phase:this.phase});this._feet(dt);return;}
      this._pursue(p,dt,slow);
    }
    this._feet(dt);
  };
  Encounter.prototype.step=function(dt,env){
    this.events=[];this.contacts=[];env=env||{};if(env.arena)this.arena=env.arena;if(env.obstacles)this.obstacles=env.obstacles;
    var p=env.player||point(this.arena.cx,this.arena.cy);dt=clamp(Number(dt)||0,0,.5);
    this._observe(p,dt);
    for(var left=dt;left>1e-8;){var h=Math.min(1/120,left);this._tick(h,p,env.slow);left-=h;}
    return this;
  };
  return {VERSION:'1.3.0',MOVES:MOVES,BROOD:BROOD,setRest:function(v){REST=v;},STORM:STORM,SPIT:SPIT,CONE:CONE,WEB:WEB,GLUE:GLUE,PLUCK:PLUCK,PURSUIT:PURSUIT,HUNT_LABELS:HUNT_LABELS,create:function(o){return new Encounter(o);},geometry:{closest:closest,segmentDistance:segmentDistance,intersection:intersection,sectorPoint:sectorPoint,circleRay:circleRay,blocked:blocked,shapeHit:shapeHit}};
});
