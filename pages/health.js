(() => {
  const $ = id => document.getElementById(id);
  const dialog = $("health"), map = $("healthMap"), start = $("healthStart");
  const guided = createSwitchTest(dialog,map);
  const stats = new Map(), caps = new Map();
  let active = false;
  const mode=$("wakeMode"), prompt=$("wakePrompt");
  let events=[], trials=0, interrupted=0, lastInput, interval, started, baseline, latest, online=false;
  const stamp=()=>new Date().toISOString();
  function log(text){
    events.unshift(stamp()+" · "+text);
    events.length=Math.min(100,events.length);
    $("eventCount").textContent=events.length;
    $("eventsLog").replaceChildren(...events.map(text=>{
      const li=document.createElement("li"); li.textContent=text; return li;
    }));
  }
  function radio(){
    const out=$("radioDelta");
    if(!baseline || !latest){out.textContent="No diagnostic reading yet.";return;}
    const diff=latest.counts.map((v,i)=>v-baseline.counts[i]);
    const labels=["Sleep","Wake attempts","Radio resets","Sync losses"];
    out.textContent=latest.version+" · "+baseline.time+" → "+latest.time+"\n"+
      (latest.version!==baseline.version || diff.some(n=>n<0) ?
        "Counters changed or reset. Reset the test to take a new baseline." :
        labels.map((label,i)=>label+" "+baseline.counts[i]+" → "+latest.counts[i]+" (+"+diff[i]+")").join(" · ")+
        "\nSession totals only. Compare with the log, not individual keystrokes.")+
      (online?"":" · Last USB reading");
  }
  window.healthRadio={
    read(version,counts){
      latest={version,counts,time:stamp()}; online=true;
      if(dialog.open){baseline??=latest;radio();}
    },
    disconnect(){online=false;if(dialog.open)radio();}
  };
  $("syncHealth").onclick=async()=>{
    stop("Paused for USB");
    const btn=$("syncHealth");btn.disabled=true;
    const before=latest;
    try{
      if(!navigator.hid) throw Error("Use desktop Chrome or Edge for USB.");
      if(device) await refresh(); else await connect();
      if(before===latest) throw Error("No new D1–D3 reading. Check wired mode and try again.");
    }catch(error){$("radioDelta").textContent=error.message;}
    finally{btn.disabled=false;}
  };
  function tick(){
    prompt.hidden=!+mode.value;
    if(prompt.hidden) return;
    if(!active){
      prompt.textContent=trials ? trials+" first presses checked. See session log for release times." :
        "Use Bluetooth. Start, leave this window focused and wait. When prompted, tap A once. Idle time does not prove sleep.";
      return;
    }
    const held=[...stats].find(([,s])=>s.down!=null);
    const remaining=Math.ceil((lastInput+mode.value*1000-performance.now())/1000);
    prompt.textContent=held ? held[0]+" · Waiting for release · "+held[1].auto+" repeats" :
      remaining>0 ? "Hands off · "+Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0")+" until the next tap · "+trials+" checked" :
      "Tap A once now. If nothing registers, tap again and note any missed press.";
  }
  mode.onchange=()=>{tick();};
  $("healthExport").onclick=()=>{
    const report=["NuPhy Companion · Keyboard Health",$("healthModel").textContent,
      "Mode "+mode.selectedOptions[0].textContent,"Started "+(started||"—"),"Report "+stamp(),
      ...["presses","pairs","holds","repeats"].map(id=>id+" "+$(id).textContent),
      "First presses after idle "+trials+" · interrupted presses "+interrupted,
      $("healthTip").textContent,"","Key | presses | rapid pairs | long holds | auto-repeats | latest 100 durations (ms) per key",
      ...[...stats].map(([key,s])=>[key,s.n,s.pairs,s.holds,s.total,s.times.join(", ")].join(" | ")),
      "","Latest flags and wake checks (newest first)",...events,"",$("radioDelta").textContent,
      "Browser events only. Sleep, hardware faults and physical wake latency cannot be inferred."];
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([report.join("\n")],{type:"text/plain;charset=utf-8"}));
    a.download="keyboard-health.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  function render() {
    let presses=0, pairs=0, holds=0;
    const rows=[];
    for(const [code,s] of stats) {
      presses+=s.n; pairs+=s.pairs; holds+=s.holds;
      rows.push([code,s]);
    }
    $("repeats").textContent=[...stats.values()].reduce((n,s)=>n+s.total,0);
    $("healthTip").hidden=!pairs && !holds && !interrupted;
    $("presses").textContent=presses;
    $("pairs").textContent=pairs;
    $("holds").textContent=holds;
    rows.sort((a,b)=>Number(b[1].down!=null)-Number(a[1].down!=null)||b[1].n-a[1].n);
    $("healthResults").replaceChildren(...rows.map(([code,s])=>{
      const row=document.createElement("div");
      const key=document.createElement("b");
      key.textContent=code;
      const info=[s.n+" presses",s.down!=null?"down":s.cancelled?"interrupted":s.times.at(-1)+" ms",s.total+" repeats"];
      if(s.pairs) info.push(s.pairs+" rapid · fastest "+Math.round(s.min)+" ms");
      if(s.holds) info.push(s.holds+" held ≥ 5 s");
      row.append(key,info.join(" / "));
      return row;
    }));
    const tips=[];
    if(pairs) tips.push("Unexpected repeats within 50 ms? Retest over USB. If only one key repeats, check for debris. On a hot-swap board, try a known good switch with power off.");
    if(interrupted) tips.push("Some presses were interrupted. Keep the window focused and release before stopping.");
    if(holds) tips.push("Held intentionally? Ignore it. Otherwise check the key returns freely. If it happens after sleep, compare Bluetooth with USB.");
    $("healthTip").textContent=tips.join(" ") || (presses ?
      "No rapid pairs or long holds observed so far. Try the same key after a pause." :
      "Tap one key 20 times at a steady pace. Try a nearby key for comparison.");
  }
  function paint(code,s) {
    const cap=caps.get(code);
    if(!cap) return;
    cap.classList.toggle("pressed",s.down!=null);
    cap.dataset.heat=s.pairs || s.holds ? "check" : s.n>=15 ? "high" : s.n>=5 ? "mid" : "low";
    cap.title=code+" · "+s.n+" presses";
  }
  function stop(reason="Stopped"){
    active=false; clearInterval(interval); mode.disabled=false;
    start.textContent=stats.size?"Resume test":"Start test";
    $("healthState").textContent=reason;
    for(const [code,s] of stats){
      clearTimeout(s.timer);
      if(s.down!=null){
        interrupted++; s.cancelled=true;
        log(code+" · "+(s.wake?"wake ":"")+"release not observed · "+reason);
      }
      s.down=s.last=null;
      paint(code,s);
    }
    render(); tick();
  }
  function reset(){
    stop(); stats.clear(); start.textContent="Start test"; render();
    trials=interrupted=0; events=[]; started=null;
    $("eventsLog").replaceChildren(); $("eventCount").textContent="0";
    baseline=online?latest:null; radio(); tick(); render();
    $("healthState").textContent="Ready";
    for(const [code,c] of caps){
      delete c.dataset.heat;
      c.title=code;
    }
  }
  function longHold(code,s){
    if(s.down==null || s.flagged) return;
    s.flagged=true; s.holds++; log(code+" · held ≥ 5 s · "+s.auto+" repeats");
    paint(code,s); render();
  }
  function handle(e){
    if(!active) return;
    if(e.code==="Tab"){stop("Paused · Keyboard navigation");return;}
    if(e.code==="Escape"){ e.preventDefault(); stop(); start.focus(); return; }
    if(!e.code || e.code==="Unidentified" || e.isComposing) return;
    e.preventDefault();
    const code=e.code, t=e.timeStamp;
    let s=stats.get(code);
    if(e.type==="keyup"){
      if(s?.down==null) return;
      clearTimeout(s.timer);
      if(t-s.down>=5000) longHold(code,s);
      const ms=Math.max(0,Math.round(t-s.down));
      s.times.push(ms); if(s.times.length>100) s.times.shift();
      if(s.wake || s.flagged || s.auto) log(code+" · "+(s.wake?"wake ":"")+"released in "+ms+" ms · "+s.auto+" repeats");
      s.down=null; lastInput=performance.now(); render(); tick();
    } else {
      if(e.repeat){
        if(s?.down!=null){s.auto++;s.total++;render();tick();}
        return;
      }
      if(s?.down!=null) return;
      if(!s){
        s={n:0,pairs:0,holds:0,min:Infinity,total:0,times:[]};
        stats.set(code,s);
      }
      const idle=performance.now()-lastInput;
      s.wake=+mode.value>0 && idle>=mode.value*1000 && ![...stats.values()].some(v=>v.down!=null);
      if(s.wake){trials++;log(code+" · first press after "+(idle/1000).toFixed(1)+" s idle");}
      s.auto=0; s.cancelled=false;
      const gap=t-s.last;
      if(s.last!=null && gap>=0 && gap<=50){
        log(code+" · rapid pair · "+Math.round(gap)+" ms"); s.pairs++; s.min=Math.min(s.min,gap);
      }
      s.n++; s.down=s.last=t; s.flagged=false;
      s.timer=setTimeout(()=>longHold(code,s),5000);
      render();
    }
    paint(code,s);
    tick();
    $("healthState").textContent=code+" · "+(s.down==null?s.times.at(-1)+" ms":"down")+" · Esc to stop";
  }
  $("connectedHealth").onclick=$("healthButton").onclick=()=>{
    keyTools.stop();
    const pid=Number($("layoutPreview").value);
    $("healthModel").textContent=$("previewName").textContent+" · USB or Bluetooth";
    map.style.aspectRatio=$("board").style.aspectRatio;
    map.replaceChildren();
    caps.clear();
    layouts[pid].forEach((key,i)=>{
      const cap=document.createElement("i");
      cap.style.cssText=$("board").children[i].style.cssText;
      cap.style.fontSize="";
      const code=keyTools.physical(key);
      cap.textContent=key[4]==="Backsp"?"⌫":key[4];
      cap.title=code;
      caps.set(code,cap);
      map.append(cap);
    });
    guided.setup(layouts[pid]);
    mode.value="0"; reset(); dialog.showModal(); menu();
  };
  function menu(){
    if(active) stop();
    guided.leave();
    $("testChoices").hidden=false;
    map.hidden=$("allTests").hidden=$("regularTest").hidden=true;
    $("switchChoice").focus();
  }
  $("allTests").onclick=menu;
  for(const name of ["free","wake","switch"]) $(name+"Choice").onclick=()=>{
    $("testChoices").hidden=true;
    map.hidden=$("allTests").hidden=false;
    if(name==="switch") return guided.open();
    if(Boolean(+mode.value)!==(name==="wake")){
      mode.value=name==="wake"?"420":"0";reset();
    }
    for(const [code,s] of stats) paint(code,s);
    $("regularTest").hidden=false;
    mode.options[0].hidden=true;
    mode.parentElement.hidden=name!=="wake";
    $("moreHealth").open=false;
    tick();start.focus();
  };
  start.onclick=()=>{
    if(active) return stop();
    active=true; started??=stamp(); mode.disabled=true; lastInput=performance.now();
    tick(); interval=setInterval(tick,250);
    start.textContent="Stop test";
    $("healthState").textContent="Listening · Esc to stop";
    map.focus({preventScroll:true});
  };
  $("healthReset").onclick=reset;
  $("healthClose").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{if(dialog.open) return; guided.leave(); reset();caps.clear();map.replaceChildren();});
  dialog.addEventListener("keydown",handle);
  dialog.addEventListener("keyup",handle);
  window.addEventListener("blur",()=>{if(active) stop("Paused · Window lost focus");});
  document.addEventListener("visibilitychange",()=>{if(document.hidden && active) stop("Paused · Tab hidden");});
})();
