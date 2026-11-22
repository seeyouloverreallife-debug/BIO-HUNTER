/* Ash Kiln Yard: static Canvas scenery with two explicit clinker obstacles. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.KilnbackArena=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';var TAU=Math.PI*2;
 function oval(c,x,y,rx,ry,fill){c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
 function line(c,x,y,xx,yy,col,w){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();}
 function obstacles(a){var s=a.r/330;return[{x:a.cx-135*s,y:a.cy-85*s,r:24*s},{x:a.cx+145*s,y:a.cy+90*s,r:23*s}];}
 function paint(c,a,opts){opts=opts||{};c.save();if(opts.width&&opts.height){c.fillStyle='#15191e';c.fillRect(0,0,opts.width,opts.height);}c.translate(a.cx,a.cy);c.scale(a.r/330,a.r/330);
   var g=c.createRadialGradient(-40,-55,0,0,0,540);g.addColorStop(0,'#494b49');g.addColorStop(.6,'#292e33');g.addColorStop(1,'#15191e');c.fillStyle=g;c.fillRect(-700,-700,1400,1400);
   var seed=1489;function rnd(){seed=(seed*16807)%2147483647;return(seed-1)/2147483646;}
   for(var n=0;n<45;n++){var an=n*2.39996,rr=352+rnd()*115,x=Math.cos(an)*rr,y=Math.sin(an)*rr;oval(c,x,y,18+rnd()*30,12+rnd()*21,n%2?'#24272b':'#333334');}
   // Abandoned round kilns sit beyond the movement boundary.
   for(var f=0;f<3;f++){var an=-2.25+f*1.8,x=Math.cos(an)*389,y=Math.sin(an)*389;c.save();c.translate(x,y);c.rotate(an);oval(c,5,8,58,51,'rgba(0,0,0,.32)');oval(c,0,0,51,46,'#5d5147');oval(c,0,0,35,31,'#171d23');
     for(var b=0;b<18;b++){var ba=b*TAU/18,xx=Math.cos(ba)*42,yy=Math.sin(ba)*38;c.save();c.translate(xx,yy);c.rotate(ba);c.fillStyle=b%3?'#695447':'#7c6652';c.fillRect(-9,-7,18,14);c.strokeStyle='#332f2d';c.lineWidth=1;c.strokeRect(-9,-7,18,14);c.restore();}
     for(var e=0;e<6;e++)oval(c,-11+e*4,Math.sin(e*2.4)*10,2,1,'#785741');c.restore();}
   oval(c,0,10,338,330,'rgba(0,0,0,.35)');var floor=c.createRadialGradient(-50,-80,10,0,0,338);floor.addColorStop(0,'#555954');floor.addColorStop(.62,'#454c4b');floor.addColorStop(1,'#323b3f');c.fillStyle=floor;c.beginPath();c.arc(0,0,330,0,TAU);c.fill();
   c.save();c.beginPath();c.arc(0,0,326,0,TAU);c.clip();
   for(var row=-10;row<=10;row++)for(var col=-10;col<=10;col++){var bx=col*39+(row%2)*19,by=row*30;c.fillStyle=['#50524c','#4c504c','#484b48','#55554e'][Math.floor(rnd()*4)];c.fillRect(bx,by,37,28);c.strokeStyle='rgba(24,29,31,.24)';c.lineWidth=1;c.strokeRect(bx,by,37,28);}
   for(var t=0;t<90;t++){var an=rnd()*TAU,rr=Math.sqrt(rnd())*320,x=Math.cos(an)*rr,y=Math.sin(an)*rr;oval(c,x,y,8+rnd()*30,3+rnd()*10,'rgba(31,37,39,.12)');}
   for(var cr=0;cr<19;cr++){var an=cr*2.4,rr=50+rnd()*260,x=Math.cos(an)*rr,y=Math.sin(an)*rr;line(c,x,y,x+18+cr%7,y-9,'rgba(20,26,29,.25)',1);line(c,x+18+cr%7,y-9,x+26,y+6,'rgba(20,26,29,.25)',.8);}
   c.restore();
   // Border masonry follows the actual circular constraint.
   for(var edge=0;edge<70;edge++){var an=edge/70*TAU,x=Math.cos(an)*333,y=Math.sin(an)*333;c.save();c.translate(x,y);c.rotate(an);c.fillStyle=edge%3?'#767163':'#91836b';c.fillRect(-7,-13,14,26);c.strokeStyle='#323936';c.lineWidth=1.2;c.strokeRect(-7,-13,14,26);c.restore();}
   var obs=obstacles({cx:0,cy:0,r:330});obs.forEach(function(o,i){oval(c,o.x+5,o.y+8,o.r+5,o.r*.65,'rgba(0,0,0,.40)');var g=c.createRadialGradient(o.x-7,o.y-10,1,o.x,o.y,o.r);g.addColorStop(0,'#9b9b8a');g.addColorStop(.5,'#70776d');g.addColorStop(1,'#3f4a48');c.fillStyle=g;c.beginPath();for(var k=0;k<9;k++){var an=k*TAU/9,rad=o.r*(.94+(k%3)*.03);if(k)c.lineTo(o.x+Math.cos(an)*rad,o.y+Math.sin(an)*rad);else c.moveTo(o.x+Math.cos(an)*rad,o.y+Math.sin(an)*rad);}c.closePath();c.fill();c.strokeStyle='#c5b99e';c.lineWidth=1;c.stroke();line(c,o.x-o.r*.6,o.y-3,o.x+o.r*.25,o.y+o.r*.3,'#3d4948',2);line(c,o.x+o.r*.25,o.y+o.r*.3,o.x+o.r*.5,o.y-o.r*.5,'#3d4948',1.5);});
   c.restore();
 }
 function ambient(c,core,opts){if(core.dead||(opts&&opts.reduced))return;c.save();for(var i=0;i<8;i++){var an=i*2.4,rr=core.arena.r*.92,x=core.arena.cx+Math.cos(an)*rr,y=core.arena.cy+Math.sin(an)*rr-(core.clock*6+i*13)%25;oval(c,x,y,1,1,'rgba(187,154,102,.25)');}c.restore();}
 return{VERSION:'1.1.0',KEY:'ash_kiln_yard',NAME_TH:'ลานเตาเถ้าร้าง',paint:paint,ambient:ambient,obstacles:obstacles};
});
