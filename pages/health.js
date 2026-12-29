(() => {
  const $ = id => document.getElementById(id);
  const dialog = $("health"), map = $("healthMap"), start = $("healthStart");
  const stats = new Map(), caps = new Map();
  let active = false;
  function render() {
    let presses=0, pairs=0, holds=0;
    const rows=[];
    for(const [code,s] of stats) {
      presses+=s.n; pairs+=s.pairs; holds+=s.holds;
      if(s.pairs || s.holds) rows.push([code,s]);
    }
    $("presses").textContent=presses;
    $("pairs").textContent=pairs;
    $("holds").textContent=holds;
    $("healthResults").replaceChildren(...rows.map(([code,s])=>{
      const row=document.createElement("div");
      const key=document.createElement("b");
      key.textContent=code;
      const info=[s.n+" presses"];
      if(s.pairs) info.push(s.pairs+" rapid · fastest "+Math.round(s.min)+" ms");
      if(s.holds) info.push(s.holds+" held ≥ 5 s");
      row.append(key,info.join(" / "));
      return row;
    }));
    const tips=[];
    if(pairs) tips.push("Unexpected repeats within 50 ms? Retest over USB. If only one key repeats, check for debris. On a hot-swap board, try a known good switch with power off.");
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
    active=false;
    start.textContent=stats.size?"Resume test":"Start test";
    $("healthState").textContent=reason;
    for(const [code,s] of stats){
      clearTimeout(s.timer);
      s.down=s.last=null;
      paint(code,s);
    }
  }
  function reset(){
    stop(); stats.clear(); start.textContent="Start test"; render();
    $("healthState").textContent="Ready";
    for(const [code,c] of caps){
      delete c.dataset.heat;
      c.title=code;
    }
  }
  function longHold(code,s){
    if(s.down==null || s.flagged) return;
    s.flagged=true; s.holds++;
    paint(code,s); render();
  }
  function handle(e){
    if(!active) return;
    if(e.code==="Escape"){ e.preventDefault(); stop(); start.focus(); return; }
    if(!e.code || e.code==="Unidentified" || e.isComposing) return;
    e.preventDefault();
    const code=e.code, t=e.timeStamp;
    let s=stats.get(code);
    if(e.type==="keyup"){
      if(s?.down==null) return;
      clearTimeout(s.timer);
      if(t-s.down>=5000) longHold(code,s);
      s.down=null;
    } else {
      if(e.repeat || s?.down!=null) return;
      if(!s){
        s={n:0,pairs:0,holds:0,min:Infinity};
        stats.set(code,s);
      }
      const gap=t-s.last;
      if(s.last!=null && gap>=0 && gap<=50){
        s.pairs++; s.min=Math.min(s.min,gap);
      }
      s.n++; s.down=s.last=t; s.flagged=false;
      s.timer=setTimeout(()=>longHold(code,s),5000);
      render();
    }
    paint(code,s);
    $("healthState").textContent=code+" · "+s.n+" · Esc to stop";
  }
  $("connectedHealth").onclick=$("healthButton").onclick=()=>{
    keyTools.stop();
    const pid=Number($("layoutPreview").value);
    $("healthModel").textContent=$("previewName").textContent+" · USB or Bluetooth · Use one keyboard at a time";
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
    reset(); dialog.showModal(); start.focus();
  };
  start.onclick=()=>{
    if(active) return stop();
    active=true;
    start.textContent="Stop test";
    $("healthState").textContent="Listening · Esc to stop";
    map.focus({preventScroll:true});
  };
  $("healthReset").onclick=reset;
  $("healthClose").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{if(dialog.open) return; reset();caps.clear();map.replaceChildren();});
  dialog.addEventListener("keydown",handle);
  dialog.addEventListener("keyup",handle);
  window.addEventListener("blur",()=>{if(active) stop("Paused · Window lost focus");});
  document.addEventListener("visibilitychange",()=>{if(document.hidden && active) stop("Paused · Tab hidden");});
})();
