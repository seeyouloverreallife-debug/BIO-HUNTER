/* Loomveil original Canvas rig. Eight planted feet, three segments per leg. Facing +X. */
(function(root){'use strict';
  var TAU=Math.PI*2, PI=Math.PI,texture=null,legTexture=null,ART={};
  if(typeof Image!=='undefined'){
    texture=new Image();
    texture.src='art/loomveil/loomveil-body.webp';
    legTexture=new Image();legTexture.src='art/loomveil/loomveil-leg.webp';
    /* BIO_HUNTER_LOOMVEIL_ART_V1: web strands/anchor + spiderling sheet (512x320, 64x64 cells) — not loaded yet = the code-drawn versions below */
    ['web_strand_silver','web_strand_gold','web_anchor','spiderling_sheet'].forEach(function(k){var im=new Image();im.src='art/loomveil/'+k+'.webp';ART[k]=im;});
  }
  function artOk(k){var im=ART[k];return !!(im&&im.complete&&im.naturalWidth>0);}
  function lerp(a,b,t){return a+(b-a)*t;}
  function ellipse(c,x,y,rx,ry,fill,stroke){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
  function line(c,a,b,col,w){c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.stroke();}
  function gradient(c,x1,y1,x2,y2,a,b){var g=c.createLinearGradient(x1,y1,x2,y2);g.addColorStop(0,a);g.addColorStop(1,b);return g;}
  function tapered(c,a,b,w1,w2,light,dark){
    var d=Math.hypot(b.x-a.x,b.y-a.y)||1,nx=-(b.y-a.y)/d,ny=(b.x-a.x)/d;
    if(legTexture&&(legTexture.complete||legTexture.width>0)&&(legTexture.naturalWidth||legTexture.width)>0){
      c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
      c.drawImage(legTexture,32,120,2125,470,-3,-w1*1.18,d+7,w1*2.36);c.restore();return;
    }
    c.beginPath();c.moveTo(a.x+nx*w1,a.y+ny*w1);c.quadraticCurveTo(lerp(a.x,b.x,.52)+nx*w1,lerp(a.y,b.y,.52)+ny*w1,b.x+nx*w2,b.y+ny*w2);
    c.lineTo(b.x-nx*w2,b.y-ny*w2);c.quadraticCurveTo(lerp(a.x,b.x,.46)-nx*w1,lerp(a.y,b.y,.46)-ny*w1,a.x-nx*w1,a.y-ny*w1);c.closePath();
    c.fillStyle=gradient(c,a.x+nx*w1,a.y+ny*w1,b.x-nx*w1,b.y-ny*w1,light,dark);c.fill();c.strokeStyle='#17152a';c.lineWidth=1;c.stroke();
    line(c,{x:a.x-nx*w1*.45,y:a.y-ny*w1*.45},{x:b.x-nx*w2*.3,y:b.y-ny*w2*.3},'rgba(235,227,219,.25)',.8);
  }
  function pose(core){
    var a=core.attack,t=a?a.t:0,wind=core.state==='tele',act=core.state==='act',hop=0,tilt=0,stretch=0;
    var hunt=core.hunt||{},sensing=core.state==='stalk'&&hunt.mode==='sense';
    var skitter=core.state==='stalk'&&/^(flank|cutoff|skitter|threadrun)$/.test(hunt.mode);
    if(skitter){hop=Math.sin(core.walk*2.2)*Math.min(1.8,core.moveSpeed*.007);tilt=Math.sin(core.walk*1.1)*.025;}
    if(sensing)stretch=Math.sin(core.clock*9)*.6;
    if(a&&a.id==='pounce'&&act)hop=Math.sin(Math.min(1,t/a.def.active)*PI)*38;
    if(a&&a.id==='pounce'&&wind)hop=-4*Math.sin(Math.min(1,t/a.def.wind)*PI/2);
    if(core.broodCast){tilt=Math.sin(core.clock*37)*.026;stretch=Math.sin(core.clock*23)*1.7;hop=-2;}
    if(core.state==='stagger'){hop=-3;tilt=Math.sin(core.stateT*13)*.07;}
    if(a&&wind)stretch=-Math.sin(Math.min(1,t/a.def.wind)*PI/2)*3;
    return{hop:hop,tilt:tilt,stretch:stretch,wind:wind,act:act,sensing:sensing,skitter:skitter};
  }
  function drawLeg(c,core,f,p){
    var side=f.side,k=f.index,hip=core.local(f.hip,side*14),foot={x:f.x,y:f.y-f.lift},raised=0;
    var a=core.attack,injured=core.parts.forelegs.broken&&k===0;
    if(p.sensing&&k===0&&!injured){
      var feel=Math.sin(Math.min(1,core.hunt.t/Math.max(.01,core.hunt.duration))*PI),probe=core.local(76,side*(53+feel*5));
      foot.x=lerp(foot.x,probe.x,.55);foot.y=lerp(foot.y,probe.y,.55)-feel*10;raised=feel*7;
    }
    if(a&&a.id==='pounce'&&p.wind){var crouch=Math.min(1,a.t/a.def.wind),fold=core.local((k===0?57:k===1?27:k===2?-33:-67),side*(k===1||k===2?65:49));foot.x=lerp(foot.x,fold.x,crouch*.65);foot.y=lerp(foot.y,fold.y,crouch*.65);}
    if(a&&k===0&&(p.wind||p.act)){
      var t=p.wind?Math.min(1,a.t/a.def.wind):Math.min(1,a.t/a.def.active);
      if(/^(needle|cross|scissor)$/.test(a.id)){
        var ext=p.wind?-12:Math.sin(t*PI)*65;
        if(a.id==='cross'){var beat=side<0?0:.42;ext=p.act?Math.sin(Math.max(0,Math.min(1,(a.t-beat)/.28))*PI)*86:-16;}
        var q=core.local(76+ext,side*(a.id==='scissor'?lerp(95,24,t):45));foot.x=q.x;foot.y=q.y-(p.wind?16*t:0);raised=p.wind?10*t:0;
      }
    }
    if(core.dead){var fold=core.local(25-k*18,side*(31+k*2));foot.x=fold.x;foot.y=fold.y;}
    if(injured){var hurt=core.local(39,side*36);foot.x=lerp(foot.x,hurt.x,.65);foot.y=lerp(foot.y,hurt.y,.65);}
    var dx=foot.x-hip.x,dy=foot.y-hip.y;
    var nx=-Math.sin(core.dir),ny=Math.cos(core.dir),bend=side*(25+(k===1?10:0));
    var knee={x:hip.x+dx*.50+nx*bend,y:hip.y+dy*.50+ny*bend-10-p.hop*.3-raised};
    var ankle={x:hip.x+dx*.82+nx*side*8,y:hip.y+dy*.82+ny*side*8-6};
    if(p.hop){hip.y-=p.hop;foot.y-=p.hop*.7;}
    line(c,{x:hip.x+3,y:hip.y+7},{x:knee.x+3,y:knee.y+8},'rgba(0,0,0,.16)',11);
    tapered(c,hip,knee,7.8,5.3,injured?'#80718f':'#ddd8ca','#39314d');
    tapered(c,knee,ankle,5.6,2.8,injured?'#6b5a76':'#aaa0b2','#211d35');
    tapered(c,ankle,foot,3.5,.8,'#625075','#171426');
    if(!legTexture||!(legTexture.naturalWidth||legTexture.width))ellipse(c,knee.x,knee.y,5.1,4.3,'#b7a8b1');
    // Small irregular silk hairs soften each segment and avoid mechanical ball joints.
    for(var hair=0;hair<19;hair++){
      var ht=.08+hair/22,hx=lerp(hip.x,knee.x,ht),hy=lerp(hip.y,knee.y,ht);
      var hl=(5.2+Math.sin(hair*8.91+k)*2.0)*(hair%2?1:-1);
      line(c,{x:hx,y:hy},{x:hx+nx*hl,y:hy+ny*hl-1},hair%4===0?'#f0e9cc':'rgba(196,183,191,.60)',.65);
    }
    // Cream silk cuffs and fine hairs are attached to the femur, never floating sprites.
    var cuff={x:lerp(hip.x,knee.x,.50),y:lerp(hip.y,knee.y,.50)};
    for(var j=0;j<7;j++){
      var tt=.38+j*.028,x=lerp(hip.x,knee.x,tt),y=lerp(hip.y,knee.y,tt),off=side*(7+Math.sin(j*3)*1.7);
      line(c,{x:x,y:y},{x:x+nx*off,y:y+ny*off-2},j%2?'#c6c3b2':'#f3edda',1.6);
    }
    ellipse(c,foot.x,foot.y+1,2.3,1.7,'#dfd5b9');
  }
  function body(c,core,p){
    c.save();c.translate(core.x,core.y-p.hop);c.rotate(core.dir+p.tilt);if(core.dead)c.scale(1,.68);
    var breathe=1+Math.sin(core.clock*2.8)*.018;c.scale(breathe,1/breathe);
    if(texture&&(texture.complete||texture.width>0)&&(texture.naturalWidth||texture.width)>0){
      c.drawImage(texture,-91+p.stretch,-37,145,74);
      if(core.parts.spinnerets.broken){c.fillStyle='rgba(61,30,55,.7)';c.beginPath();c.ellipse(-82,0,10,12,0,0,TAU);c.fill();for(var t=0;t<4;t++)line(c,{x:-84,y:-7+t*5},{x:-98-t%2*4,y:-11+t*7},'#bdacc1',1);}
      if(core.exposed>0){c.strokeStyle='#baf5df';c.lineWidth=2;c.beginPath();c.ellipse(-38,0,26,22,0,0,TAU);c.stroke();c.fillStyle='rgba(134,233,207,.18)';c.fill();}
      if(core.phase>=2){for(var q=0;q<(core.phase===3?5:3);q++)ellipse(c,-48+q*11,-24-(q%2)*2,2.2,3.2,'#a67bc4');}
      if(core.hitFlash>0){c.globalAlpha=Math.min(.35,core.hitFlash*3);ellipse(c,-14,0,44,25,'#fff7df');}
      c.restore();return;
    }
    // Pear-shaped abdomen: independent sac, leaf-silk panels and a continuous midrib.
    c.save();c.translate(-29+p.stretch,0);c.rotate(Math.sin(core.walk*.7)*.028);
    var g=c.createRadialGradient(-14,-17,1,-5,0,48);g.addColorStop(0,'#6b5b91');g.addColorStop(.43,'#3b315e');g.addColorStop(1,'#18142e');
    c.beginPath();c.moveTo(27,0);c.bezierCurveTo(20,-27,-9,-44,-32,-28);c.bezierCurveTo(-51,-17,-51,16,-33,29);c.bezierCurveTo(-8,44,20,27,27,0);c.closePath();c.fillStyle=g;c.fill();c.strokeStyle='#d4cfad';c.lineWidth=2.4;c.stroke();
    // Four ivory seams on each side suggest folded leaves, all readable at gameplay scale.
    for(var s=-1;s<=1;s+=2){
      for(var j=0;j<4;j++){
        var x=-35+j*14;c.beginPath();c.moveTo(x+8,0);c.bezierCurveTo(x-5,s*5,x+8,s*24,x-5,s*(26-Math.abs(j-1.5)*3));
        c.strokeStyle=j%2?'#c9c5aa':'#efe5c3';c.lineWidth=j===1?2.3:1.3;c.stroke();
        c.beginPath();c.moveTo(x-2,s*15);c.quadraticCurveTo(x-13,s*15,x-14,s*23);c.strokeStyle='rgba(216,210,179,.42)';c.lineWidth=.75;c.stroke();
      }
    }
    c.beginPath();c.moveTo(-44,0);c.bezierCurveTo(-20,-3,5,3,25,0);c.strokeStyle='#ddd0a1';c.lineWidth=1.4;c.stroke();
    ellipse(c,-18,-23,13,4,'rgba(216,217,246,.12)');c.restore();
    // Spinnerets remain visible; broken sacs have torn silk instead of disappearing.
    for(var k=-1;k<=1;k+=2){
      ellipse(c,-70,k*9,12,6,core.parts.spinnerets.broken?'#5b4057':'#b7b8a4','#d8cfb6');
      if(core.parts.spinnerets.broken)line(c,{x:-78,y:k*7},{x:-89,y:k*15},'#a7949d',1.3);
    }
    // Low cephalothorax, joint sockets and a distinct forward-facing eye cluster.
    ellipse(c,9,0,29,23,gradient(c,-2,-25,24,22,'#b2a0b0','#30263f'),'#c6b7aa');
    for(var side=-1;side<=1;side+=2){
      for(var i=0;i<4;i++)ellipse(c,-9+i*10,side*18,5.5,5,'#8f8299','#cbbfaa');
      c.beginPath();c.moveTo(-5,side*2);c.quadraticCurveTo(6,side*14,23,side*17);c.strokeStyle='#e3d7be';c.lineWidth=3;c.stroke();
      c.beginPath();c.moveTo(1,side*3);c.quadraticCurveTo(14,side*10,31,side*9);c.strokeStyle='#6f5b81';c.lineWidth=4;c.stroke();
    }
    ellipse(c,28,0,14,17,'#2b2235','#aa9a9c');
    for(var eye=0;eye<6;eye++){
      var y=(eye-2.5)*4.5,x=34-Math.abs(eye-2.5)*2.8;
      ellipse(c,x,y,eye===2||eye===3?3.6:2.5,eye===2||eye===3?3.9:2.5,'#f4bf57','#623e2b');
      ellipse(c,x+.7,y-1,1,1.2,'#fff2c3');
    }
    for(var fang=-1;fang<=1;fang+=2){
      c.beginPath();c.moveTo(36,fang*10);c.bezierCurveTo(54,fang*22,55,fang*7,48,fang*3);c.bezierCurveTo(47,fang*12,42,fang*14,36,fang*10);c.fillStyle='#e8d8b4';c.fill();c.strokeStyle='#77606e';c.lineWidth=1;c.stroke();
      ellipse(c,28,fang*23,10,5,'#c7bfaf','#6b6177');
    }
    if(core.exposed>0){ellipse(c,-21,0,16,9,'rgba(134,233,207,.20)','#a2f4da');c.strokeStyle='#c4ffe9';c.lineWidth=1.2;c.beginPath();c.moveTo(-36,0);c.lineTo(-26,-6);c.lineTo(-18,4);c.lineTo(-6,-3);c.stroke();}
    if(core.phase>=2){for(var q=0;q<(core.phase===3?5:3);q++)ellipse(c,-48+q*11,-24-(q%2)*2,2.2,3.2,'#a67bc4');}
    if(core.hitFlash>0){c.globalAlpha=Math.min(.65,core.hitFlash*5);ellipse(c,-14,0,45,25,'#fff7df');}
    c.restore();
  }
  function draw(c,core,opts){
    opts=opts||{};var p=pose(core);c.save();
    c.globalAlpha=opts.alpha==null?1:opts.alpha;
    ellipse(c,core.x-11,core.y+8,68-p.hop*.35,34-p.hop*.12,'rgba(8,7,14,.3)');
    for(var i=3;i>=0;i--)drawLeg(c,core,core.feet[i],p);
    for(var j=7;j>=4;j--)drawLeg(c,core,core.feet[j],p);
    body(c,core,p);
    if(core.broodCast){
      c.save();c.translate(core.x,core.y-p.hop);c.rotate(core.dir+p.tilt);
      var open=Math.min(1,core.broodCast.t/core.broodCast.tele),pulse=Math.sin(core.clock*21);
      // Silhouettes stir under translucent silk before the sac seam opens.
      ellipse(c,-43,0,27+open*2,19,'rgba(17,15,30,.65)');
      for(var egg=0;egg<13;egg++){var an=egg*2.39996+Math.sin(core.clock*8+egg)*.11,rr=5+(egg%4)*4;
        ellipse(c,-43+Math.cos(an)*rr,Math.sin(an)*rr*.74,2.8,2.1,'#aaa6b5');
        line(c,{x:-43+Math.cos(an)*rr-4,y:Math.sin(an)*rr*.74-2},{x:-43+Math.cos(an)*rr+3,y:Math.sin(an)*rr*.74+2},'#211a2e',.8);
      }
      ellipse(c,-43,0,26,18,'rgba(190,184,195,.14)','#a99aad');
      ellipse(c,-43,0,3+open*8,2+open*5,'#12121b');
      for(var seam=0;seam<6;seam++){var xx=-62+seam*7;c.beginPath();c.moveTo(xx,-14);c.quadraticCurveTo(xx+6,pulse,xx,14);c.strokeStyle='rgba(222,213,203,.42)';c.lineWidth=.8;c.stroke();}
      c.restore();
    }
    if(opts.debug){
      core.partHurtboxes().forEach(function(b){c.strokeStyle=b.id==='hind'?'#8ef6cf':'#bba8e5';c.lineWidth=1;c.setLineDash([3,3]);ellipse(c,b.x,b.y,b.r,b.r,null,c.strokeStyle);c.setLineDash([]);});
      for(var f=0;f<8;f++)ellipse(c,core.feet[f].x,core.feet[f].y,3,3,'#80ffaf');
    }
    c.restore();
  }
  function path(c,s){
    if(s.type==='circle'){c.beginPath();c.arc(s.x,s.y,s.r,0,TAU);}
    else if(s.type==='sector'){c.beginPath();c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,s.angle-s.half,s.angle+s.half);c.closePath();}
    else{var a=Math.atan2(s.by-s.ay,s.bx-s.ax),nx=Math.cos(a+PI/2)*s.r,ny=Math.sin(a+PI/2)*s.r;c.beginPath();c.moveTo(s.ax+nx,s.ay+ny);c.lineTo(s.bx+nx,s.by+ny);c.arc(s.bx,s.by,s.r,a+PI/2,a+3*PI/2,true);c.lineTo(s.ax-nx,s.ay-ny);c.arc(s.ax,s.ay,s.r,a-PI/2,a+PI/2,true);c.closePath();}
  }
  /* เส้นใย: เส้นไหมหลายเส้นพันกันเป็นเกลียว · หย่อนเล็กน้อยและสั่นตามแรงตึง · เม็ดน้ำค้าง · ปลายสมอเป็นพู่ใยแผ่ออก
     ทุกอย่างเป็นภาพ — ตำแหน่งหลักยังเป็นเส้นตรง a→b เท่าเดิม (ออฟเซ็ตสูงสุด ~3 px) ไม่เปลี่ยนพื้นที่ตัด/ชน */
  function drawWeb(c,core,w,opts){
    var fx=opts&&opts.reduced?0:1,t=core.clock,co=w.loaded?'#ffd580':w.hp<=2?'#d6bfe8':'#c9dcee',hi=w.loaded?'#fff6d4':'#f2f8ff',
      an=Math.atan2(w.b.y-w.a.y,w.b.x-w.a.x),nx=-Math.sin(an),ny=Math.cos(an),len=Math.hypot(w.b.x-w.a.x,w.b.y-w.a.y)||1,
      vib=(w.loaded?Math.sin(t*34+w.id*1.7)*1.5:Math.sin(t*2.2+w.id)*.6)+(w.flash>0?Math.sin(t*70)*w.flash*6:0),
      sag=w.loaded?0:1.8,thick=.62+.38*Math.max(0,Math.min(1,w.hp/5));
    function at(u,off){var o=off+(sag+vib)*Math.sin(PI*u);return{x:lerp(w.a.x,w.b.x,u)+nx*o,y:lerp(w.a.y,w.b.y,u)+ny*o};}
    function strand(off,width,col,alpha,steps){c.globalAlpha=alpha;c.beginPath();for(var i=0;i<=steps;i++){var p=at(i/steps,off);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}c.strokeStyle=col;c.lineWidth=width;c.stroke();c.globalAlpha=1;}
    // soft ground shadow + glow
    c.save();c.translate(3,5);strand(0,4.6*thick,'#04060e',.34,10);c.restore();
    if(fx)strand(0,w.loaded?15+Math.sin(t*9)*2.5:9,w.loaded?'#ffcf70':'#9fc2e6',w.loaded?.20:.10,8);
    strand(0,5.4*thick+1,'#080b19',.84,12);
    var k,img=artOk(w.loaded?'web_strand_gold':'web_strand_silver'),anc=artOk('web_anchor');
    if(img){ /* painted strand tiled along the cord (256x32 tile, ends repeat seamlessly); thinner as it is cut */
      var tim=ART[w.loaded?'web_strand_gold':'web_strand_silver'],hh=32*thick;c.save();c.translate(w.a.x,w.a.y);c.rotate(an);
      for(var tx=0;tx<len;tx+=252){var seg=Math.min(256,len-tx+4);c.drawImage(tim,0,0,seg,32,tx,-hh/2,seg,hh);}c.restore();
    }
    // twisted fibres (3 strands crossing as they run along the cord)
    if(!img)for(k=0;k<3;k++){var ph=k*2.094;c.globalAlpha=k?.8:1;c.beginPath();for(var s=0;s<=Math.ceil(len/6);s++){var u=s/Math.ceil(len/6),p=at(u,Math.sin(u*len*.22+ph)*1.15*thick);if(s)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}
      c.strokeStyle=k===0?co:k===1?hi:'rgba(150,176,208,.9)';c.lineWidth=k===0?2*thick+.6:1;c.stroke();}
    c.globalAlpha=1;
    // dew beads
    if(fx&&!img)for(k=0;k<5;k++){var du=(k+.55)/5.1,dp=at(du,0),sw=1.7+((w.id*3+k*5)%3)*.35;ellipse(c,dp.x+.6,dp.y+1.6,sw+.5,sw*.6,'rgba(0,0,0,.25)');ellipse(c,dp.x,dp.y,sw,sw,w.loaded?'rgba(255,230,160,.9)':'rgba(214,236,255,.85)');ellipse(c,dp.x-sw*.3,dp.y-sw*.35,sw*.35,sw*.35,'rgba(255,255,255,.95)');}
    // spokes: fine barbs across the cord
    if(!img)for(k=1;k<=6;k++){var bp=at(k/7,0),bl=(k%2?3.2:2.2);line(c,{x:bp.x-nx*bl,y:bp.y-ny*bl},{x:bp.x+nx*bl,y:bp.y+ny*bl},co,.9);}
    // load sparks run along the golden strand
    if(w.loaded&&fx)for(k=0;k<6;k++){var su=((t*.55+k/6)%1),sp=at(su,0);c.globalAlpha=.9*Math.sin(su*PI);ellipse(c,sp.x,sp.y,2.1,2.1,'#fff1b8');c.globalAlpha=1;}
    // frayed: loose fibres stand out where it is nearly cut
    if(w.hp<=2)for(k=0;k<5;k++){var fu=.12+((w.id*13+k*37)%80)/100,fp=at(fu,0),side=k%2?1:-1,fl=5+(k%3)*2.5;line(c,fp,{x:fp.x+nx*side*fl+Math.cos(an)*fl*.6,y:fp.y+ny*side*fl+Math.sin(an)*fl*.6},'rgba(222,208,238,.85)',.8);}
    // anchors: silk bundle wrapped around the knot with a fan of strands spreading away
    for(var j=0;j<2;j++){var q=j?w.b:w.a,dir=j?an:an+PI,dx=Math.cos(dir),dy=Math.sin(dir);
      ellipse(c,q.x+1,q.y+4,11,5.5,'rgba(0,0,0,.35)');
      if(anc){c.save();c.translate(q.x,q.y);c.rotate(dir+PI);c.drawImage(ART.web_anchor,-48*.62,-48*.62,96*.62,96*.62);c.restore();continue;}
      for(k=-3;k<=3;k++){var ex=q.x+dx*(15+(3-Math.abs(k))*2.5)-dy*k*5.2,ey=q.y+dy*(15+(3-Math.abs(k))*2.5)+dx*k*5.2;c.globalAlpha=.55;line(c,q,{x:ex,y:ey},co,.9);c.globalAlpha=1;}
      ellipse(c,q.x,q.y,8,6.2,'#2a3048',co);
      for(k=0;k<3;k++){c.beginPath();c.ellipse(q.x,q.y,7-k*1.6,5.2-k*1.2,an,-.9,2.2);c.strokeStyle=k===1?hi:co;c.lineWidth=.9;c.stroke();}
      ellipse(c,q.x-1.6,q.y-1.6,1.5,1.2,'rgba(255,255,255,.7)');
    }
  }
  function world(c,core,opts){
    opts=opts||{};c.save();c.lineCap='round';
    swarm(c,core,opts);
    if(core.state==='stalk'&&core.hunt&&core.hunt.mode==='sense'){
      var pulse=Math.min(1,core.hunt.t/Math.max(.01,core.hunt.duration)),sense=core.local(69,0);
      c.globalAlpha=(1-pulse)*.38;c.strokeStyle='#d4ba80';c.lineWidth=1.1;
      c.beginPath();c.arc(sense.x,sense.y,9+pulse*20,core.dir-.85,core.dir+.85);c.stroke();c.globalAlpha=1;
    }
    if(opts.debug&&core.hunt&&core.hunt.target&&core.state==='stalk'){
      c.setLineDash([4,6]);line(c,core,core.hunt.target,'#a7e5cc',1);c.setLineDash([]);ellipse(c,core.hunt.target.x,core.hunt.target.y,6,6,null,'#a7e5cc');
    }
    core.webs.forEach(function(w){
      if(w.dead){if(w.cutT<.55){c.globalAlpha=(.55-w.cutT)/.55;var mx=(w.a.x+w.b.x)/2,my=(w.a.y+w.b.y)/2;line(c,w.a,{x:lerp(mx,w.a.x,w.cutT),y:lerp(my,w.a.y,w.cutT)+w.cutT*20},'#b9d0df',1.5);line(c,w.b,{x:lerp(mx,w.b.x,w.cutT),y:lerp(my,w.b.y,w.cutT)+w.cutT*20},'#b9d0df',1.5);c.globalAlpha=1;}return;}
      if(core.dead)return;
      drawWeb(c,core,w,opts);
      var mid={x:(w.a.x+w.b.x)/2,y:(w.a.y+w.b.y)/2};
      if(w.loaded||opts.labels){var label=opts.english?(w.loaded?'CUT THE GOLD STRAND':w.hp<=2?'FRAYED · NEARLY CUT':'5 LIGHT / 3 HEAVY'):(w.loaded?'CUT · ตัดใยตอนนี้':(w.hp<=2?'ใยร้าว · ใกล้ขาด':'ใย · 5 เบา / 3 หนัก'));c.font='bold 11px sans-serif';c.textAlign='center';var lw=c.measureText(label).width;c.fillStyle='rgba(12,15,29,.86)';c.fillRect(mid.x-lw/2-6,mid.y-22,lw+12,18);c.fillStyle=w.loaded?'#ffe7a0':'#b4c8da';c.fillText(label,mid.x,mid.y-9);}
    });
    var a=core.attack;
    if(core.broodCast){
      var sac=core.local(-44,0),progress=Math.min(1,core.broodCast.t/core.broodCast.tele);
      c.strokeStyle='#ddb0bd';c.lineWidth=1.5;c.beginPath();c.arc(sac.x,sac.y,40,-PI/2,-PI/2+TAU*progress);c.stroke();
      c.font='bold 11px sans-serif';c.textAlign='center';var message=opts.english?'BROODWAKE / STRIKE THE SAC':'ฝูงกำลังฟัก · ตีถุงท้องเพื่อขัด';
      var mw=c.measureText(message).width;c.fillStyle='rgba(14,12,25,.88)';c.fillRect(core.x-mw/2-6,core.y-125,mw+12,19);c.fillStyle='#ebc2cf';c.fillText(message,core.x,core.y-112);
    }
    if(a&&(core.state==='tele'||core.state==='act')){
      var active=core.state==='act',progress=Math.min(1,a.t/(active?a.def.active:a.def.wind)),shapes=core.shapes(active);
      // Full attack area visible from the start. Visuals use the collision geometry.
      c.fillStyle=active?'rgba(237,79,105,.20)':'rgba(245,185,98,.12)';c.strokeStyle=active?'#ff6a87':'#e5c185';c.lineWidth=active?2.6:1.7;
      shapes.forEach(function(s){path(c,s);c.fill();c.stroke();});
      if(!active&&a.id==='pounce'){c.beginPath();c.arc(a.target.x,a.target.y,64,0,TAU*progress);c.strokeStyle='#ffdeac';c.lineWidth=4;c.stroke();}
      if(!active&&a.id==='zip'){var dx=a.target.x-a.origin.x,dy=a.target.y-a.origin.y;for(var k=1;k<=4;k++){var t=k/5,x=a.origin.x+dx*t,y=a.origin.y+dy*t,an=Math.atan2(dy,dx);line(c,{x:x-Math.cos(an-.6)*8,y:y-Math.sin(an-.6)*8},{x:x,y:y},'#ffe1a4',2);line(c,{x:x-Math.cos(an+.6)*8,y:y-Math.sin(an+.6)*8},{x:x,y:y},'#ffe1a4',2);}}
      if(a.id==='weave'){var q=core.local(-80,0);ellipse(c,q.x,q.y,20+progress*12,12,'rgba(182,212,235,.13)','#c7d5e3');}
    }
    c.restore();
  }
  /* Spiderlings: dark abdomen with a pale hourglass mark, hairy two-joint legs on an alternating gait, glowing eyes.
     Venom green on fangs/eyes while winding up or biting (the bite now poisons). Cheap enough for 80 units: one path for all legs. */
  var TONES=[['#1d1728','#cdb9d9','#2f2339'],['#171c2c','#b9cde0','#252d44'],['#241b24','#dcceb4','#392a38']];
  function swarm(c,core,opts){
    var brood=core.brood||[],rich=!(opts&&opts.reduced);
    for(var i=0;i<brood.length;i++){
      var b=brood[i],dead=b.state==='dead',hatch=b.state==='hatch',bite=b.state==='wind'||b.state==='bite',tone=TONES[(b.id||i)%3],spin=((b.id||i)*7)%5*.12;
      c.save();c.translate(b.x,b.y);c.rotate(b.angle);
      c.globalAlpha=dead?Math.max(0,1-b.t/.3):b.state==='flee'?Math.max(0,1-b.t/.65):Math.min(1,b.age/.10);
      if(hatch){var hs=.55+Math.min(1,b.t/.42)*.45;c.scale(hs,hs);
        if(rich)for(var e=0;e<4;e++){var ea=e*1.57+.4,er=3+b.t*30;ellipse(c,Math.cos(ea)*er,Math.sin(ea)*er,2.6,1.5,'rgba(230,226,236,'+Math.max(0,.8-b.t*1.6)+')');}}
      if(artOk('spiderling_sheet')){ /* painted sheet: walk 0-7 · wind-up 8-9 · bite 16-17 · hatch 24-27 · dead 32-34 (64x64 cells, centre (32,32), faces +X) */
        var fi=dead?32+Math.min(2,Math.floor(b.t/.1)):hatch?24+Math.min(3,Math.floor(b.t/.42*4)):b.state==='bite'?16+(b.t>.07?1:0):b.state==='wind'?8+(Math.floor(b.t*9)%2):Math.floor(Math.abs(b.walk)*1.3)%8;
        if(hatch)c.scale(1/(.65+Math.min(1,b.t/.42)*.35),1/(.65+Math.min(1,b.t/.42)*.35));
        ellipse(c,1,3,8,4.6,'rgba(0,0,0,.30)');
        c.drawImage(ART.spiderling_sheet,(fi%8)*64,Math.floor(fi/8)*64,64,64,-17,-17,34,34);
        if(bite){if(rich){c.globalAlpha*=.5;ellipse(c,6,0,5,5,'rgba(143,224,138,.38)');c.globalAlpha=Math.min(1,b.age/.10);}
          c.strokeStyle='#8fe08a';c.lineWidth=1.1;c.beginPath();c.arc(0,0,11,-PI/2,-PI/2+TAU*(b.state==='bite'?1:Math.min(1,b.t/.38)));c.stroke();}
        if(opts&&opts.debug){c.strokeStyle='#8fe6c4';c.lineWidth=.6;ellipse(c,0,0,b.r,b.r,null,'#8fe6c4');}
        c.restore();continue;
      }      ellipse(c,1,3.4,7.2,4.2,'rgba(0,0,0,.32)');
      // legs: dark underlay first so they read on the pale web, then bright silk-grey on top
      var legs=[],side,k;
      for(side=-1;side<=1;side+=2)for(k=0;k<4;k++){
        var ph=b.walk*1.0+k*PI*.5+(side>0?PI:0),lift=dead?0:Math.max(0,Math.sin(ph)),fold=dead?.4:1,
          hx=3.2-k*2.2,reach=(k<2?1:-1)*(3.4+(k===0?1.6:0)),sw=dead?-2.5:Math.cos(ph)*1.7;
        legs.push([hx,side*1.4,hx+reach*.9+sw,side*(5.2*fold)-side*lift*1.2,hx+reach*1.7-sw,side*(8.6*fold)]);
      }
      c.lineJoin='round';c.beginPath();legs.forEach(function(l){c.moveTo(l[0],l[1]);c.lineTo(l[2],l[3]);c.lineTo(l[4],l[5]);});
      c.strokeStyle='rgba(8,6,14,.7)';c.lineWidth=1.9;c.stroke();
      c.strokeStyle=dead?'#8f8795':'#d3c9d2';c.lineWidth=.95;c.stroke();
      // body
      ellipse(c,-2.7,0,4.6,3.7,tone[0],'#8d7f95');
      ellipse(c,-3.4,-1,2.2,1.2,'rgba(255,255,255,.14)');
      if(rich){ellipse(c,-2.6,0,1.1,2.1,tone[1]);ellipse(c,-2.6,0,.55,.5,tone[0]);line(c,{x:-6.2,y:-1.2},{x:-4.8,y:0},tone[1],.6);line(c,{x:-6.2,y:1.2},{x:-4.8,y:0},tone[1],.6);}
      ellipse(c,2.1,0,2.9,2.5,tone[2],'#7a6c85');
      var eye=bite?'#a9f58c':'#e9b27f',es=bite?1.05:.8;
      ellipse(c,3.4,-.95,es,es,eye);ellipse(c,3.4,.95,es,es,eye);
      if(rich){ellipse(c,4.1,0,.55,.55,eye);if(bite){c.globalAlpha*=.5;ellipse(c,3.4,0,3.4,3.4,'rgba(143,224,138,.35)');c.globalAlpha=Math.min(1,b.age/.10);}}
      // fangs
      line(c,{x:4.4,y:-.7},{x:6.1,y:-.4},bite?'#b6ff9a':'#cdbfcb',.8);line(c,{x:4.4,y:.7},{x:6.1,y:.4},bite?'#b6ff9a':'#cdbfcb',.8);
      if(bite){c.strokeStyle='#8fe08a';c.lineWidth=1.1;c.beginPath();c.arc(0,0,11,-PI/2,-PI/2+TAU*(b.state==='bite'?1:Math.min(1,b.t/.38)));c.stroke();}
      if(opts&&opts.debug){c.strokeStyle='#8fe6c4';c.lineWidth=.6;ellipse(c,0,0,b.r,b.r,null,'#8fe6c4');}
      c.restore();
    }
  }
  root.LoomveilArt={VERSION:'1.3.0',draw:draw,world:world,swarm:swarm,pose:pose,setBodyImage:function(image){texture=image;},setLegImage:function(image){legTexture=image;}};
})(typeof globalThis!=='undefined'?globalThis:this);
