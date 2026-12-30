function createSwitchTest(dialog,map){
  const $=id=>document.getElementById(id);
  const title=$("stepTitle"), tip=$("stepTip"), action=$("stepAction");
  const bar=$("tapProgress"), sense=$("sense"), result=$("comparison");
  let keys=[], stage="off", pair=[], index=0, down=false, timer, threshold;
  const name=k=>k.code.replace(/^Key(?=[A-Z]$)/,"");
  const current=()=>pair[index];
  function setup(layout){
    keys=layout.map((k,i)=>({x:k[0]+k[2]/2,y:k[1]+k[3]/2,code:keyTools.physical(k),cap:map.children[i]}))
      .filter(k=>!["Fn","Escape","Tab","AudioVolumeMute"].includes(k.code));
  }
  function mark(){
    for(const k of keys){
      k.cap.classList.toggle("targetKey",k===current());
      k.cap.classList.toggle("compareKey",pair.includes(k) && k!==current());
    }
  }
  function leave(){
    clearTimeout(timer); down=false; stage="off"; pair=[]; mark();
    map.classList.remove("pickSwitch");
    $("switchGuide").hidden=$("switchControls").hidden=true;
  }
  function open(){
    leave(); stage="pick"; index=0;
    for(const c of map.children) delete c.dataset.heat;
    $("switchGuide").hidden=$("switchControls").hidden=$("senseLabel").hidden=false;
    bar.hidden=action.hidden=$("stepReset").hidden=true;
    result.replaceChildren();
    map.classList.add("pickSwitch");
    title.textContent="1 / 3 · Choose a key";
    tip.textContent="Click a key or press it once. Higher thresholds flag wider gaps.";
    map.focus({preventScroll:true});
  }
  function pick(k){
    if(!k){tip.textContent="Choose a printable key on the layout.";return;}
    const distance=b=>Math.hypot(b.x-k.x,b.y-k.y);
    const nearby=keys.filter(b=>b!==k && b.code!==k.code);
    const side=nearby.filter(b=>b.y===k.y && distance(b)<=1.8);
    const regular=side.filter(b=>/^(Key[A-Z]|Digit[0-9])$/.test(b.code));
    const other=(regular.length?regular:side.length?side:nearby).sort((a,b)=>distance(a)-distance(b))[0];
    pair=[k,other];mark();
    tip.textContent=name(k)+" and "+name(other)+" · 30 single taps each.";
    action.hidden=false;action.textContent="Start with "+name(k);
  }
  map.addEventListener("click",e=>{
    if(stage==="pick") pick(keys.find(k=>k.cap===e.target));
  });
  function begin(){
    if(stage==="pick"){
      if(!pair.length)return;
      threshold=Number(sense.value);
      for(const k of pair) Object.assign(k,{taps:0,extra:0,triple:0,burst:0,min:Infinity});
    }
    if(stage==="next") index=1;
    stage="run";mark();map.classList.remove("pickSwitch");
    current().last=null;
    $("senseLabel").hidden=true;
    bar.hidden=$("stepReset").hidden=false;
    action.textContent="Pause"; map.focus({preventScroll:true}); progress();
  }
  function progress(){
    const k=current();
    title.textContent=(index+2)+" / 3 · Tap "+name(k)+" · "+k.taps+" of 30";
    bar.value=k.taps;
    tip.textContent=down?"Release "+name(k):"One tap per second · "+k.extra+" rapid repeats · Esc pauses";
  }
  function pause(){
    if(stage!=="run")return;
    if(current().taps===30)return finish();
    clearTimeout(timer);down=false;stage="pause";action.textContent="Resume";
    tip.textContent="Paused. Release all keys before resuming.";
  }
  function finish(){
    clearTimeout(timer);down=false;
    if(!index){
      stage="next";action.textContent="Compare with "+name(pair[1]);
      title.textContent=name(pair[0])+" complete";
      tip.textContent="Use the same pace on the neighboring key.";return;
    }
    stage="done";bar.hidden=true;
    const [a,b]=pair;
    title.textContent="Comparison · "+threshold+" ms";
    tip.textContent=!a.extra&&!b.extra?"No rapid repeats in this sample.":
      a.extra&&b.extra?"Both keys repeated. Retest more slowly over USB.":
      "Only "+name(a.extra?a:b)+" repeated. Retest over USB before checking its switch.";
    const table=document.createElement("table");
    for(const row of [["Key",...pair.map(name)],["Taps",30,30],["Rapid repeats",a.extra,b.extra],
      ["Triple bursts",a.triple,b.triple],["Shortest gap",...pair.map(k=>Math.round(k.min)+" ms")]]){
      const tr=table.insertRow();
      row.forEach(v=>tr.insertCell().textContent=v);
    }
    result.replaceChildren(table);
    action.textContent="Download comparison";
  }
  action.onclick=()=>{
    if(stage==="run")return pause();
    if(stage!=="done")return begin();
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([[$("healthModel").textContent,title.textContent,result.innerText,tip.textContent].join("\n")],{type:"text/plain;charset=utf-8"}));
    link.download="switch-health.txt";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };
  $("stepReset").onclick=open;
  function input(e){
    if(stage!=="run" && !(stage==="pick" && e.target===map))return;
    if(e.code==="Tab"){pause();return;}
    if(e.code==="Escape" && stage==="pick")return;
    e.preventDefault();
    if(e.code==="Escape"){pause();return;}
    if(e.repeat)return;
    if(stage==="pick"){
      if(e.type==="keydown")pick(keys.find(k=>k.code===e.code));
      return;
    }
    const k=current();
    if(e.code!==k.code){tip.textContent="Only "+name(k)+" counts.";return;}
    if(e.type==="keydown"){
      if(down)return;
      const gap=k.last==null?Infinity:e.timeStamp-k.last;
      if(k.taps===30 && gap>threshold){finish();return;}
      clearTimeout(timer); down=true; k.last=e.timeStamp;
      k.min=Math.min(k.min,gap);
      if(gap<=threshold){
        k.extra++;
        if(++k.burst===3)k.triple++;
      }else{k.burst=1;}
    }else{
      if(!down)return;
      down=false;
      if(k.burst===1)k.taps++;
      if(k.taps===30)timer=setTimeout(finish,threshold+10);
    }
    progress();
  }
  dialog.addEventListener("keydown",input);
  dialog.addEventListener("keyup",input);
  window.addEventListener("blur",pause);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
  return {setup,open,leave};
}
