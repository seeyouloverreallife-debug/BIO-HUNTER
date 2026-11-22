/* Short procedural chitin / silk cues. No downloaded audio or persistent nodes. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.LoomveilSFX=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
  function spec(e){
    var name=typeof e==='string'?e:e.type,count=typeof e==='string'?0:e.count||0;
    if(name==='brood_warn')return{kind:'warn',duration:.85,gain:.24};
    if(name==='brood_wave')return{kind:'wave',duration:.25,gain:.25};
    if(name==='brood_rustle')return{kind:'rustle',duration:.18,gain:.13*(.35+Math.min(80,count)/80*.65)};
    if(name==='brood_cleared')return{kind:'crack',duration:.13,gain:.18};
    if(name==='brood_interrupt'||name==='brood_scatter')return{kind:'scatter',duration:.36,gain:.18};
    return null;
  }
  function sample(kind,t,duration,seed){
    var x=Math.sin((Math.floor(t*22050)+seed*71)*12.9898)*43758.5453,n=(x-Math.floor(x))*2-1,q=t/duration;
    var env=Math.min(1,t/.008)*Math.pow(Math.max(0,1-q),1.4),click=Math.pow(Math.max(0,Math.sin(t*(kind==='rustle'?557:381)+seed)),17);
    if(kind==='warn')return env*(Math.sin(t*6.28318*57)*.23+Math.sin(t*6.28318*86)*.10+n*click*.55);
    if(kind==='wave')return env*(n*(.14+click*.7)+Math.sin(t*6.28318*(130-t*160))*.12);
    if(kind==='crack')return env*n*(.28+click*.7);
    if(kind==='scatter')return env*n*(.12+click*.6)*(.5+.5*Math.sin(t*33));
    return env*n*(.07+click*.75);
  }
  function play(ac,event,volume){
    var s=spec(event);volume=Number(volume);if(!ac||!s||!(volume>0)||ac.state==='closed')return false;
    try{
      var buffer=ac.createBuffer(1,Math.ceil(ac.sampleRate*s.duration),ac.sampleRate),data=buffer.getChannelData(0),seed=Math.round((event.time||0)*17)+(event.wave||0);
      for(var i=0;i<data.length;i++)data[i]=sample(s.kind,i/ac.sampleRate,s.duration,seed)*s.gain;
      var node=ac.createBufferSource(),gain=ac.createGain();node.buffer=buffer;gain.gain.value=Math.min(1,volume);
      node.connect(gain);gain.connect(ac.destination);node.onended=function(){node.disconnect();gain.disconnect();};node.start();return true;
    }catch(error){return false;}
  }
  return{VERSION:'1.3.0',play:play,spec:spec,sample:sample};
});
