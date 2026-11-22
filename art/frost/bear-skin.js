/* Runtime texture puppet. No per-frame image processing; 11 cached rigid texture parts.
 * Source art faces UP; runtime angle=0 faces RIGHT. Both use the same rig. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./bear-rig.js'));else root.BIOHunter.FrostBearSkin=factory(root.BIOHunter.FrostBearRig)})(typeof globalThis!=='undefined'?globalThis:this,function(API){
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
   if(b.phase===2&&b.hp>0){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle);ellipse(ctx,5*k,0,59*k,37*k,'rgba(74,201,245,.10)');ctx.restore()}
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
