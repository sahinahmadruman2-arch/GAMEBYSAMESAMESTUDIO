const $ = (selector) => document.querySelector(selector);
const canvas = $("#world");
const ctx = canvas.getContext("2d");
const state = {
  running:false, paused:false, completed:false, lastTime:0, elapsed:0,
  player:{x:510,y:390,r:12,speed:190,dx:0,dy:0},
  keys:new Set(), joystick:{x:0,y:0,active:false}, activeTask:null,
  completedTasks:new Set(), nearby:null, signalTimer:18, toastTimer:0,
  mapOpen:false, lastSignal:0
};
const rooms = [
  {id:"hub",name:"CENTRAL HUB",x:360,y:275,w:300,h:230,color:"#1c3039"},
  {id:"research",name:"RESEARCH WING",x:690,y:85,w:280,h:205,color:"#1a2d36"},
  {id:"power",name:"POWER STATION",x:80,y:80,w:230,h:220,color:"#263039"},
  {id:"medical",name:"MEDICAL WING",x:80,y:470,w:230,h:190,color:"#1b3036"},
  {id:"security",name:"SECURITY SECTOR",x:690,y:485,w:280,h:175,color:"#202d39"},
  {id:"comms",name:"COMMUNICATIONS",x:1020,y:275,w:230,h:230,color:"#1b303a"}
];
const corridors = [
  {x:285,y:160,w:180,h:75},{x:275,y:530,w:180,h:65},
  {x:570,y:340,w:175,h:80},{x:850,y:250,w:90,h:130},
  {x:850,y:470,w:90,h:90},{x:1010,y:350,w:90,h:70},
  {x:455,y:250,w:110,h:75},{x:455,y:460,w:110,h:75}
];
const terminals = [
  {id:"power",x:175,y:170,label:"POWER ROUTING",room:"POWER STATION",kind:"power"},
  {id:"comms",x:1130,y:385,label:"SIGNAL CALIBRATION",room:"COMMUNICATIONS",kind:"sequence"},
  {id:"records",x:830,y:565,label:"VERIFY RECORDS",room:"SECURITY SECTOR",kind:"records"}
];
const obstacles = [
  {x:420,y:335,w:70,h:35},{x:530,y:335,w:70,h:35},{x:445,y:415,w:125,h:22},
  {x:740,y:145,w:55,h:48},{x:850,y:145,w:55,h:48},{x:145,y:115,w:50,h:35},
  {x:145,y:525,w:70,h:45},{x:770,y:540,w:48,h:35},{x:915,y:540,w:48,h:35},
  {x:1080,y:320,w:60,h:35}
];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function resizeCanvas(){
  const rect=canvas.getBoundingClientRect();
  const dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(rect.width*dpr); canvas.height=Math.round(rect.height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  drawWorld();
}
function roundedRect(c,x,y,w,h,r,fill,stroke){
  c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}
}
function drawWorld(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  ctx.clearRect(0,0,w,h);
  const scale=Math.min(w/1320,h/760);
  const ox=(w-1320*scale)/2,oy=(h-760*scale)/2;
  ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
  ctx.fillStyle="#0a141b";ctx.fillRect(0,0,1320,760);
  ctx.strokeStyle="rgba(116,158,166,.08)";ctx.lineWidth=1;
  for(let x=0;x<1320;x+=32){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,760);ctx.stroke()}
  for(let y=0;y<760;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1320,y);ctx.stroke()}
  corridors.forEach(c=>{roundedRect(ctx,c.x,c.y,c.w,c.h,7,"#172630","#2b424c")});
  rooms.forEach(r=>{
    roundedRect(ctx,r.x,r.y,r.w,r.h,8,r.color,"#49616b");
    ctx.fillStyle="rgba(158,188,191,.08)";ctx.fillRect(r.x+12,r.y+12,r.w-24,1);
    ctx.fillStyle="#718b93";ctx.font="11px monospace";ctx.letterSpacing="2px";ctx.fillText(r.name,r.x+18,r.y+30);
    ctx.fillStyle="rgba(110,145,154,.12)";ctx.fillRect(r.x+15,r.y+43,r.w-30,1);
  });
  // Room fixtures and consoles
  [[115,215],[235,215],[740,220],[885,220],[740,610],[920,610],[1070,450],[1190,450],[420,450],[580,290]].forEach(([x,y],i)=>{
    roundedRect(ctx,x,y,42,24,3,"#263b45","#4d6871");
    ctx.fillStyle=i%3===0?"#b58d5a":"#73b7b1";ctx.fillRect(x+7,y+7,7,3);ctx.fillRect(x+18,y+7,14,3);
  });
  obstacles.forEach(o=>{roundedRect(ctx,o.x,o.y,o.w,o.h,4,"#30404a","#60747c");ctx.fillStyle="#536b73";ctx.fillRect(o.x+7,o.y+7,o.w-14,2)});
  terminals.forEach(t=>{
    const done=state.completedTasks.has(t.id);
    ctx.save();ctx.shadowBlur=done?12:18;ctx.shadowColor=done?"#80d6d0":"#d4a365";
    roundedRect(ctx,t.x-15,t.y-15,30,30,5,done?"#1b4a45":"#3b3328",done?"#80d6d0":"#d4a365");ctx.restore();
    ctx.fillStyle=done?"#baffef":"#f0c887";ctx.font="bold 17px monospace";ctx.textAlign="center";ctx.fillText(done?"✓":"⌁",t.x,t.y+6);
    ctx.textAlign="left";ctx.fillStyle="#a9bdc1";ctx.font="9px monospace";ctx.fillText(done?"RESTORED":t.label,t.x-36,t.y+31);
  });
  // Player shadow and suit
  const p=state.player;
  ctx.save();ctx.shadowBlur=18;ctx.shadowColor="rgba(105,207,196,.42)";
  ctx.fillStyle="rgba(0,0,0,.45)";ctx.beginPath();ctx.ellipse(p.x+2,p.y+12,13,6,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#78b9b2";ctx.beginPath();ctx.roundRect(p.x-10,p.y-12,20,26,7);ctx.fill();
  ctx.fillStyle="#b5e1d9";ctx.beginPath();ctx.roundRect(p.x-7,p.y-8,14,8,4);ctx.fill();
  ctx.fillStyle="#243d46";ctx.fillRect(p.x-7,p.y+8,5,6);ctx.fillRect(p.x+3,p.y+8,5,6);
  ctx.restore();
  ctx.strokeStyle="rgba(128,214,208,.22)";ctx.beginPath();ctx.arc(p.x,p.y,22,0,Math.PI*2);ctx.stroke();
  ctx.restore();
}
function worldPoint(clientX,clientY){
  const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,scale=Math.min(w/1320,h/760);
  return {x:(clientX-rect.left-(w-1320*scale)/2)/scale,y:(clientY-rect.top-(h-760*scale)/2)/scale};
}
function blocked(x,y){
  const r=state.player.r;
  if(x<22||y<22||x>1298||y>738)return true;
  return obstacles.some(o=>x+r>o.x&&x-r<o.x+o.w&&y+r>o.y&&y-r<o.y+o.h);
}
function update(dt){
  if(!state.running||state.paused||state.activeTask||state.completed)return;
  state.elapsed+=dt;
  const p=state.player;let dx=0,dy=0;
  if(state.keys.has("w")||state.keys.has("arrowup"))dy--;
  if(state.keys.has("s")||state.keys.has("arrowdown"))dy++;
  if(state.keys.has("a")||state.keys.has("arrowleft"))dx--;
  if(state.keys.has("d")||state.keys.has("arrowright"))dx++;
  dx+=state.joystick.x;dy+=state.joystick.y;
  const mag=Math.hypot(dx,dy);if(mag>1){dx/=mag;dy/=mag}
  const nx=p.x+dx*p.speed*dt,ny=p.y+dy*p.speed*dt;
  if(!blocked(nx,p.y))p.x=nx;if(!blocked(p.x,ny))p.y=ny;
  state.nearby=terminals.find(t=>!state.completedTasks.has(t.id)&&distance(p,t)<58)||null;
  $("#interact-hint").classList.toggle("hidden",!state.nearby);
  $("#zone-name").textContent=rooms.find(r=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)?.name||"FACILITY CORRIDOR";
  state.signalTimer-=dt;
  if(state.signalTimer<=0){triggerSignal();state.signalTimer=24+Math.random()*20}
  if(state.toastTimer>0){state.toastTimer-=dt;if(state.toastTimer<=0)$("#toast").classList.add("hidden")}
  $("#clock").textContent=clockText();
}
function clockText(){
  const total=2*3600+17*60+43+Math.floor(state.elapsed);
  return [Math.floor(total/3600)%24,Math.floor(total/60)%60,total%60].map(n=>String(n).padStart(2,"0")).join(":");
}
function showToast(message){
  const el=$("#toast");el.textContent=message;el.classList.remove("hidden");state.toastTimer=2.6;
}
function addLog(message){
  const p=document.createElement("p"),time=document.createElement("time"),span=document.createElement("span");
  time.textContent=clockText().slice(0,5);span.textContent=message;p.append(time,span);$("#signal-log").prepend(p);
  $("#log-count").textContent=String($("#signal-log").children.length).padStart(2,"0");
}
function triggerSignal(){
  if(!state.running||state.paused||state.completed)return;
  const messages=[
    "A door access record changed after the event.",
    "Carrier detected beneath the medical wing.",
    "Security timestamp does not match facility time.",
    "A maintenance report arrived with missing metadata.",
    "Unknown signal repeated your last system request."
  ];
  const message=messages[Math.floor(Math.random()*messages.length)];
  addLog(message);
  const flash=$("#signal-flash");flash.classList.remove("hidden");
  setTimeout(()=>flash.classList.add("hidden"),2200);
  showToast("SIGNAL INTERFERENCE DETECTED");
}
function openTask(task){
  state.activeTask=task;$("#task-modal").classList.remove("hidden");
  $("#task-title").textContent=task.kind==="power"?"POWER ROUTING":task.kind==="sequence"?"SIGNAL CALIBRATION":"RECORD VERIFICATION";
  $("#task-description").textContent=task.kind==="power"?"Connect the three power nodes. Select each node once in the correct order.":task.kind==="sequence"?"Repeat the transmission sequence to align the receiver.": "One facility record is inconsistent. Select the verified report.";
  $("#task-status").textContent="AWAITING INPUT";const content=$("#task-content");content.replaceChildren();
  if(task.kind==="power")buildPowerPuzzle(content);
  if(task.kind==="sequence")buildSequencePuzzle(content);
  if(task.kind==="records")buildRecordsPuzzle(content);
}
function finishTask(){
  const task=state.activeTask;if(!task)return;
  state.completedTasks.add(task.id);state.activeTask=null;$("#task-modal").classList.add("hidden");
  const row=$('[data-objective="'+task.id+'"]');if(row)row.classList.add("done");
  $("#objective-count").textContent=state.completedTasks.size+"/3";
  const percent=32+Math.round(state.completedTasks.size*22.6);
  $("#power-percent").textContent=percent+"%";$("#power-fill").style.width=percent+"%";
  const nodes=document.querySelectorAll(".network-node");
  if(state.completedTasks.has("comms")){nodes[1].classList.add("active");nodes[1].querySelector("b").textContent="ON";nodes[1].querySelector(".node-dot").className="node-dot"}
  if(state.completedTasks.has("records")){nodes[2].classList.add("active");nodes[2].querySelector("b").textContent="ON";nodes[2].querySelector(".node-dot").className="node-dot"}
  if(state.completedTasks.has("power")){nodes[0].classList.add("active");nodes[0].querySelector("b").textContent="OK"}
  addLog(task.label+" — restoration verified.");
  showToast("SYSTEM RESTORED: "+task.room);
  if(state.completedTasks.size===3){state.completed=true;setTimeout(()=>$("#complete-modal").classList.remove("hidden"),900)}
  drawWorld();
}
function buildPowerPuzzle(root){
  const grid=document.createElement("div");grid.className="puzzle-grid";let order=[];
  ["A","B","C","D","E","F"].forEach((letter,index)=>{
    const b=document.createElement("button");b.className="puzzle-cell";b.textContent=letter;
    b.addEventListener("click",()=>{
      if(b.classList.contains("selected"))return;
      b.classList.add("selected");order.push(letter);
      if(order.length===3){
        if(order.join("")==="BDF"){grid.querySelectorAll("button").forEach(x=>x.disabled=true);$("#task-status").textContent="ROUTING ACCEPTED";setTimeout(finishTask,550)}
        else{$("#task-status").textContent="ROUTE INVALID — TRY AGAIN";order=[];grid.querySelectorAll("button").forEach(x=>x.classList.remove("selected"))}
      }
    });grid.append(b);
  });root.append(grid);
}
function buildSequencePuzzle(root){
  const target=["2","4","1"];let step=0;
  const info=document.createElement("div");info.className="task-status";info.textContent="TRANSMISSION: 2 — 4 — 1";root.append(info);
  const row=document.createElement("div");row.className="sequence-row";
  ["1","2","3","4"].forEach(n=>{
    const b=document.createElement("button");b.className="sequence-button";b.textContent=n;
    b.addEventListener("click",()=>{
      if(n===target[step]){step++;$("#task-status").textContent="MATCH "+step+"/3";if(step===3){row.querySelectorAll("button").forEach(x=>x.disabled=true);setTimeout(finishTask,550)}}
      else{step=0;$("#task-status").textContent="SIGNAL LOST — RESTART SEQUENCE"}
    });row.append(b);
  });root.append(row);
}
function buildRecordsPuzzle(root){
  const options=document.createElement("div");options.className="record-options";
  [["REPORT A / 02:17:42 / VERIFIED","a"],["REPORT B / 02:19:06 / SIGNED BEFORE EVENT","b"],["REPORT C / TIMESTAMP MISSING","c"]].forEach(([label,id])=>{
    const b=document.createElement("button");b.textContent=label;
    b.addEventListener("click",()=>{
      if(id==="a"){options.querySelectorAll("button").forEach(x=>x.disabled=true);$("#task-status").textContent="RECORD VERIFIED";setTimeout(finishTask,550)}
      else{$("#task-status").textContent="INCONSISTENCY FOUND — CHECK AGAIN"}
    });options.append(b);
  });root.append(options);
}
function interact(){
  if(state.activeTask){return}
  if(state.nearby){openTask(state.nearby);return}
  showToast("NO INTERACTIVE TERMINAL IN RANGE");
}
function startGame(){
  $("#menu-screen").classList.add("hidden");$("#game-screen").classList.remove("hidden");
  state.running=true;state.paused=false;state.completed=false;state.elapsed=0;state.completedTasks.clear();
  state.player.x=510;state.player.y=390;state.signalTimer=14;state.keys.clear();state.nearby=null;
  $("#objective-count").textContent="0/3";$("#signal-log").innerHTML="<p><time>02:17</time><span>Unknown carrier detected in lower sector.</span></p>";$("#log-count").textContent="01";
  document.querySelectorAll(".objective-row").forEach(r=>r.classList.remove("done"));
  document.querySelectorAll(".network-node").forEach((n,i)=>{n.classList.remove("active");n.querySelector("b").textContent=i===0?"WARN":"OFF";n.querySelector(".node-dot").className="node-dot "+(i===0||i===3?"warning":"offline")});
  $("#power-percent").textContent="32%";$("#power-fill").style.width="32%";
  $("#complete-modal").classList.add("hidden");$("#pause-modal").classList.add("hidden");$("#task-modal").classList.add("hidden");
  resizeCanvas();showToast("RESTORE THE THREE CRITICAL SYSTEMS");
}
function pauseGame(){if(!state.running||state.completed||state.activeTask)return;state.paused=true;$("#pause-modal").classList.remove("hidden")}
function resumeGame(){state.paused=false;$("#pause-modal").classList.add("hidden")}
function frame(time){
  const dt=Math.min((time-state.lastTime)/1000||0,.04);state.lastTime=time;
  update(dt);drawWorld();requestAnimationFrame(frame);
}
$("#play-button").addEventListener("click",startGame);
$("#how-button").addEventListener("click",()=>alert("Move with WASD or the arrow keys. On a phone, use the left joystick. Walk up to glowing terminals and press E or INTERACT. Complete Power Routing, Signal Calibration and Record Verification. Signal reports can be uncertain — investigate carefully."));
$("#pause-button").addEventListener("click",pauseGame);
$("#resume-button").addEventListener("click",resumeGame);
$("#exit-button").addEventListener("click",()=>{state.running=false;state.paused=false;$("#pause-modal").classList.add("hidden");$("#game-screen").classList.add("hidden");$("#menu-screen").classList.remove("hidden")});
$("#task-close").addEventListener("click",()=>{state.activeTask=null;$("#task-modal").classList.add("hidden")});
$("#action-button").addEventListener("click",interact);
$("#replay-button").addEventListener("click",startGame);
$("#menu-button").addEventListener("click",()=>{state.running=false;$("#complete-modal").classList.add("hidden");$("#game-screen").classList.add("hidden");$("#menu-screen").classList.remove("hidden")});
$("#map-button").addEventListener("click",()=>{state.mapOpen=!state.mapOpen;$("#map-card").classList.toggle("hidden",!state.mapOpen)});
window.addEventListener("keydown",e=>{
  const key=e.key.toLowerCase();
  if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key))e.preventDefault();
  state.keys.add(key);
  if(key==="e"&&!e.repeat)interact();
  if(key==="m"&&!e.repeat){state.mapOpen=!state.mapOpen;$("#map-card").classList.toggle("hidden",!state.mapOpen)}
  if(key==="escape"){if(!$("#task-modal").classList.contains("hidden")){$("#task-close").click()}else if(!$("#pause-modal").classList.contains("hidden"))resumeGame();else pauseGame()}
});
window.addEventListener("keyup",e=>state.keys.delete(e.key.toLowerCase()));
window.addEventListener("blur",()=>state.keys.clear());
const joystick=$("#joystick"),knob=$("#joystick-knob");
function setJoystick(e){
  const rect=joystick.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  const max=rect.width*.29,dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),ratio=len>max?max/len:1;
  const x=dx*ratio,y=dy*ratio;knob.style.transform="translate("+x+"px,"+y+"px)";
  state.joystick.x=x/max;state.joystick.y=y/max;
}
joystick.addEventListener("pointerdown",e=>{state.joystick.active=true;joystick.setPointerCapture(e.pointerId);setJoystick(e)});
joystick.addEventListener("pointermove",e=>{if(state.joystick.active)setJoystick(e)});
function releaseJoystick(){state.joystick.active=false;state.joystick.x=0;state.joystick.y=0;knob.style.transform="translate(0,0)"}
joystick.addEventListener("pointerup",releaseJoystick);joystick.addEventListener("pointercancel",releaseJoystick);
window.addEventListener("resize",resizeCanvas);
resizeCanvas();requestAnimationFrame(frame);
