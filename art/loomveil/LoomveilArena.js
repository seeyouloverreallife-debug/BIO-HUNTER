/* Loomveil's silk basin. Canvas-native scenery, shared by the game and lab.
 * The floor and perimeter are scenery: only Core.webs are cuttable routes.
 * All solid-looking trunks/cocoons sit beyond the circular combat boundary.
 */
(function(root,factory){
  var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.LoomveilArena=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
  var PI=Math.PI,TAU=PI*2;
  function point(a,r){return{x:Math.cos(a)*r,y:Math.sin(a)*r};}
  function line(c,a,b,col,w){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
  function oval(c,x,y,rx,ry,col,rot){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,TAU);c.fill();}
  function radial(c,x,y,r,colors){var g=c.createRadialGradient(x-r*.16,y-r*.25,0,x,y,r);colors.forEach(function(k){g.addColorStop(k[0],k[1]);});return g;}
  function anchors(){var out=[];for(var i=0;i<10;i++){var a=-PI/2+i*TAU/10+.045*Math.sin(i*4.8);out.push({a:a,x:Math.cos(a)*368,y:Math.sin(a)*368});}return out;}
  // A scalloped web panel, dense at the rim and faint toward the walkable floor.
  function veil(c,a,b,depth){
    var mid={x:(a.x+b.x)*.5,y:(a.y+b.y)*.5},d=Math.hypot(mid.x,mid.y),sink={x:mid.x*(1-depth/d),y:mid.y*(1-depth/d)};
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.quadraticCurveTo(sink.x,sink.y,a.x,a.y);
    c.fillStyle='rgba(172,181,200,.075)';c.fill();
    for(var j=1;j<11;j++){
      var t=j/11,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
      line(c,p,{x:sink.x+(p.x-mid.x)*.15,y:sink.y+(p.y-mid.y)*.15},'rgba(188,198,216,.17)',.7);
    }
    for(var k=0;k<8;k++){
      var q=k/8,aa={x:a.x+(sink.x-a.x)*q,y:a.y+(sink.y-a.y)*q},bb={x:b.x+(sink.x-b.x)*q,y:b.y+(sink.y-b.y)*q};
      c.beginPath();c.moveTo(aa.x,aa.y);c.quadraticCurveTo(mid.x+(sink.x-mid.x)*Math.min(1,q+.24),mid.y+(sink.y-mid.y)*Math.min(1,q+.24),bb.x,bb.y);
      c.strokeStyle='rgba(181,194,213,'+(.24-q*.13)+')';c.lineWidth=k%3===0?1.2:.65;c.stroke();
    }
  }
  function timber(c,a,index){
    c.save();c.translate(a.x,a.y);c.rotate(a.a);
    oval(c,4,12,42,30,'rgba(0,0,0,.36)');
    var g=c.createLinearGradient(-10,-22,15,25);g.addColorStop(0,'#48434b');g.addColorStop(.45,'#2e2c36');g.addColorStop(1,'#171922');
    c.fillStyle=g;c.beginPath();c.moveTo(-23,-18);c.lineTo(72,-26);c.lineTo(93,-8);c.lineTo(75,5);c.lineTo(104,22);c.lineTo(-24,22);c.closePath();c.fill();
    for(var k=0;k<5;k++){c.beginPath();c.moveTo(-19,-15+k*8);c.bezierCurveTo(6,-11+k*7,43,-24+k*11,78,-16+k*8);c.strokeStyle=k%2?'#514752':'#22222d';c.lineWidth=1.2;c.stroke();}
    // The tree/loom fragments are held together by several pale silk bindings.
    for(var s=0;s<15;s++){c.beginPath();c.moveTo(-20+s*2.2,-19+Math.sin(s)*3);c.quadraticCurveTo(-30+s*2.5,2,-18+s*2.1,24);c.strokeStyle='rgba(194,195,205,'+(s%3===0?.44:.22)+')';c.lineWidth=s%3===0?1.5:.7;c.stroke();}
    for(var b=0;b<3;b++){c.beginPath();c.moveTo(31+b*14,0);c.lineTo(61+b*12,-37-b*6);c.lineTo(68+b*12,-39-b*6);c.lineTo(40+b*14,8);c.fillStyle='#22232d';c.fill();}
    c.restore();
  }
  function cocoon(c,x,y,size,tilt){
    c.save();c.translate(x,y);c.rotate(tilt);
    oval(c,4,8,size*.72,size*.43,'rgba(0,0,0,.37)');
    c.fillStyle=radial(c,0,0,size*1.3,[[0,'#a3a3ae'],[.38,'#717580'],[.8,'#3e4354'],[1,'#232735']]);
    c.beginPath();c.ellipse(0,0,size*.70,size,0,0,TAU);c.fill();
    for(var j=0;j<20;j++){var y0=-size+j*size*.103,rx=Math.sqrt(Math.max(0,1-y0*y0/(size*size)))*size*.7;
      c.beginPath();c.moveTo(-rx,y0);c.quadraticCurveTo(0,y0+size*.22,rx,y0+Math.sin(j)*2);c.strokeStyle='rgba(222,220,218,'+(j%4===0?.33:.15)+')';c.lineWidth=j%4===0?1.15:.6;c.stroke();
    }
    for(var k=0;k<7;k++){c.beginPath();c.moveTo(-size*.32+k*size*.11,-size*.82);c.bezierCurveTo(-size*.8+k*size*.2,0,size*.62-k*size*.12,size*.5,-size*.22+k*size*.075,size*.96);c.strokeStyle='rgba(212,212,216,.14)';c.lineWidth=.65;c.stroke();}
    c.restore();
  }
  function paint(c,arena,opts){
    opts=opts||{};var radius=arena.r,scale=radius/330,aa=anchors();c.save();
    if(opts.width&&opts.height){c.fillStyle='#10141f';c.fillRect(0,0,opts.width,opts.height);}
    c.translate(arena.cx,arena.cy);c.scale(scale,scale);c.lineCap='round';c.setLineDash([]);
    c.fillStyle=radial(c,0,-20,520,[[0,'#42444f'],[.61,'#272c3d'],[1,'#10141f']]);c.fillRect(-700,-650,1400,1300);
    // Layered root silhouettes and small fern leaves beyond the nest.
    for(var n=0;n<31;n++){
      var a=n*2.39996,r=391+(n%5)*19,q=point(a,r);c.save();c.translate(q.x,q.y);c.rotate(a);
      oval(c,0,0,47+(n%4)*7,18,'#1b2330');
      for(var l=0;l<5;l++){oval(c,6+l*9,-12-l*2,14,4,n%2?'#293441':'#29313c',-.7);oval(c,6+l*9,12+l*2,14,4,'#202d38',.7);}c.restore();
    }
    aa.forEach(function(a,i){timber(c,a,i);});
    // Suspended sheet, with a shadowed lip giving the whole nest a shallow bowl.
    oval(c,0,15,352,347,'rgba(0,0,0,.43)');
    c.fillStyle=radial(c,-12,-15,348,[[0,'#545761'],[.45,'#464b58'],[.86,'#353c4d'],[1,'#252d3e']]);
    c.beginPath();c.arc(0,0,343,0,TAU);c.fill();
    aa.forEach(function(a,i){veil(c,a,aa[(i+1)%aa.length],76+(i%3)*12);});
    // A complete radial web floor, offset from the arena centre for organic form.
    c.save();c.beginPath();c.arc(0,0,329,0,TAU);c.clip();
    var hub={x:-23,y:-29},count=36,ends=[];
    for(var s=0;s<count;s++){
      var angle=s*TAU/count+.014*Math.sin(s*3.1),end=point(angle,346);ends.push(end);
      c.beginPath();c.moveTo(hub.x,hub.y);c.quadraticCurveTo((hub.x+end.x)*.5+Math.sin(s)*5,(hub.y+end.y)*.5+Math.cos(s)*5,end.x,end.y);
      c.strokeStyle=s%3===0?'rgba(200,207,217,.18)':'rgba(182,196,213,.10)';c.lineWidth=s%3===0?1.4:.65;c.stroke();
    }
    for(var ring=1;ring<24;ring++){
      var t=ring/24;c.beginPath();
      for(var j=0;j<=count;j++){
        var e=ends[j%count],ep=ends[(j+count-1)%count],v={x:hub.x+(e.x-hub.x)*t,y:hub.y+(e.y-hub.y)*t};
        if(j===0)c.moveTo(v.x,v.y);else{
          var prev={x:hub.x+(ep.x-hub.x)*t,y:hub.y+(ep.y-hub.y)*t},sag=.014+(ring%3)*.002;
          c.quadraticCurveTo((prev.x+v.x)*(.5-sag),(prev.y+v.y)*(.5-sag),v.x,v.y);
        }
      }
      c.strokeStyle='rgba(206,209,221,'+(.065+t*.075)+')';c.lineWidth=ring%4===0?1.2:.65;c.stroke();
    }
    // Fine irregular fibres: no bright points that might resemble cuttable knots.
    for(var f=0;f<290;f++){
      var an=f*2.39996,rr=Math.sqrt(((f*71)%293)/293)*321,p=point(an,rr),len=7+(f%11);
      c.beginPath();c.moveTo(p.x,p.y);c.quadraticCurveTo(p.x+len*.45,p.y-2,p.x+len,p.y+Math.sin(f*5.7)*3);
      c.strokeStyle='rgba(206,215,222,'+(.024+(f%4)*.009)+')';c.lineWidth=.55;c.stroke();
    }
    c.restore();
    // Braided perimeter exactly follows the movement boundary (r = 330 here).
    for(var braid=0;braid<6;braid++){
      c.beginPath();for(var u=0;u<=240;u++){var ang=u/240*TAU,rrr=330+Math.sin(ang*20+braid*TAU/6)*2.6+braid*.42,pb=point(ang,rrr);if(u)c.lineTo(pb.x,pb.y);else c.moveTo(pb.x,pb.y);}
      c.strokeStyle=braid%2?'rgba(174,183,202,.31)':'rgba(110,127,153,.48)';c.lineWidth=1.3;c.stroke();
    }
    // Nest stores occupy the outside only, away from the player's dodge corridor.
    [1,3,6,8].forEach(function(i){var a=aa[i],base=point(a.a,391);for(var k=0;k<3;k++){var q=point(a.a+(k-1)*.067,391+(k%2)*15);cocoon(c,q.x,q.y,13+k*3,a.a+PI/2+(k-1)*.3);}});
    // Loose tethers outside the playable ring connect the basin to every support.
    aa.forEach(function(a,i){for(var j=0;j<7;j++){var q=point(a.a+(j-3)*.021,333);c.beginPath();c.moveTo(q.x,q.y);c.quadraticCurveTo((q.x+a.x)*.5+3,(q.y+a.y)*.5+7,a.x,a.y);c.strokeStyle='rgba(198,208,220,'+(j%3===0?.4:.18)+')';c.lineWidth=j%3===0?1.3:.6;c.stroke();}});
    c.restore();
  }
  function ambient(c,core,opts){
    opts=opts||{};if(core.dead||opts.reduced)return;var a=core.arena,time=core.clock||0,s=a.r/330;
    c.save();c.translate(a.cx,a.cy);c.scale(s,s);c.lineWidth=.8;
    // Very small drifting dust at the rim, bounded independently of fight length.
    for(var i=0;i<10;i++){var angle=i*2.4+Math.sin(time*.13+i)*.025,r=302+(i%3)*5,x=Math.cos(angle)*r,y=Math.sin(angle)*r+Math.sin(time*.4+i)*3;
      oval(c,x,y,.7,.7,'rgba(184,198,224,'+(.16+.1*Math.sin(time*.5+i))+')');}
    c.restore();
  }
  return{VERSION:'1.3.0',KEY:'loomveil_nest',NAME_TH:'รังม่านไหมคราม',paint:paint,ambient:ambient};
});
