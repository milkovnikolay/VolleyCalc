/* Однокомандный отчёт. Все показатели относятся к завершённым розыгрышам. */
(function (root) {
  "use strict";
  const pct = (x,n) => n ? Math.round(100*x/n)+"%" : "—";
  const signed = n => n>0 ? "+"+n : String(n);
  function line() {
    return {points:0,bp:0,loss:0,s:0,se:0,ace:0,r:0,re:0,pos:0,exc:0,a:0,ae:0,blocked:0,kill:0,block:0};
  }
  function record(t,e,bp) {
    const k=e.r==="#", err=e.r==="=";
    if(e.a==="S"){ t.s++; t.se+=err; t.ace+=k; }
    if(e.a==="R"){ t.r++; t.re+=err; t.pos+=k||e.r==="+"; t.exc+=k; }
    if(e.a==="A"||e.a==="C"){ t.a++; t.ae+=err; t.blocked+=e.r==="/"; t.kill+=k; }
    if(e.a==="B"&&k) t.block++;
    if(k&&["S","A","C","B"].includes(e.a)){ t.points++; if(bp)t.bp++; }
    if(root.VStats.winOf(e)==="N") t.loss++;
  }
  function collect(m) {
    const stats=root.VStats.compute(m), sets=stats.setRows.filter(s=>s.M+s.N);
    if(!sets.length) throw Error("Нет завершённых розыгрышей.");
    const roster=new Map(), total=line(), attacks=Array.from({length:4},line);
    function player(p) {
      if(p==null||p==="")return;
      const key=String(p);
      if(!roster.has(key))roster.set(key,{num:key,marks:new Map(),data:line()});
      return roster.get(key);
    }
    for(const x of m.roster||[]) {
      const row=player(x.num);
      if(row)row.name=(x.role==="L"?"L  ":"")+(x.name||"");
    }
    const bySet=new Map(sets.map(s=>[s.set,s]));
    for(const s of sets) {
      s.data=line();
      (m.lineups?.[s.set]||[]).forEach((num,i)=>player(num)?.marks.set(s.set,i+1));
    }
    function mark(p,s) {
      const row=player(p);
      if(row&&!row.marks.has(s))row.marks.set(s,"•");
      return row;
    }
    for(const r of stats.rallies) {
      const s=bySet.get(r.set);
      r.zones.forEach(p=>mark(p,r.set));
      let phase=3;
      for(const e of r.ev) {
        const row=mark(e.p,r.set);
        const act={...e,k:"act"};
        for(const t of [s.data,total,row?.data])if(t)record(t,act,r.srv==="M");
        if(e.a==="R")phase=["#","+"].includes(e.r)?0:1;
        if(e.a==="D")phase=2;
        if(["A","C"].includes(e.a)){record(attacks[phase],act,false);phase=3;}
      }
    }
    for(const e of m.events)if(e.k==="sub"&&bySet.has(e.s))mark(e.in,e.s);
    return {sets,stats,total,attacks,players:[...roster.values()].sort((x,y)=>x.num.localeCompare(y.num,"ru",{numeric:true}))};
  }
  function values(t){
    return [t.points,t.bp,signed(t.points-t.loss),t.s,t.se,t.ace,t.r,t.re,pct(t.pos,t.r),pct(t.exc,t.r),t.a,t.ae,t.blocked,t.kill,pct(t.kill,t.a),t.block];
  }
  async function build(m){
    const {sets,stats,total,attacks,players}=collect(m), meta=m.meta, pages=[];
    const sum=k=>sets.reduce((n,s)=>n+s[k],0);
    const us=meta.us||"Наша команда",them=meta.them||"Соперник";
    const groups=(arr,n)=>Array.from({length:Math.max(1,Math.ceil(arr.length/n))},(_,i)=>arr.slice(i*n,i*n+n));
    const chunks=groups(players,16),parts=groups(sets,5);
    for(const part of parts)for(const chunk of chunks){
      const cv=document.createElement("canvas");
      cv.width=1785;cv.height=2526;
      const c=cv.getContext("2d");c.scale(3,3);
      const ink="#152b3e", pale="#e1e9ee", light="#f2f6f8", accent="#006b70";
      function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
      function txt(t,x,y,w,h,size=8,bold=false,left=false,color=ink){
        c.font=(bold?"bold ":"")+size+"px Arial, sans-serif";c.fillStyle=color;
        c.textBaseline="middle";c.textAlign=left?"left":"center";
        c.fillText(String(t),left?x+3:x+w/2,y+h/2+.5,w-4);
      }
      function row(x,y,widths,list,h=14,bg="",bold=false,left=false,size=8){
        widths.forEach((w,i)=>{
          if(bg)rect(x,y,w,h,bg);
          txt(list[i]??"",x,y,w,h,size,bold,left&&i===0,bg===ink?"white":ink);
          x+=w;
        });
      }
      rect(0,0,595,842,"white");
      txt("VOLLEYCALC    /    ОТЧЁТ О МАТЧЕ",17,15,230,15,9,true,true,accent);
      txt(meta.tournament||"Волейбол",17,34,256,22,14,true,true);
      txt([meta.date?.split("-").reverse().join("."),meta.title].filter(Boolean).join("   ·   "),17,57,256,14,9,false,true);
      [us,them].forEach((name,i)=>{
        const y=18+i*26;
        rect(280,y,295,26,i?light:pale);
        txt(name,285,y,240,26,12,true,true);
        txt(sets.filter(s=>i?s.N>s.M:s.M>s.N).length,530,y,40,26,16,true,false,accent);
      });
      const sw=[40,65,58,58,58,65,70,70,71];
      row(20,82,sw,["Сет","Мин ≈","8","16","21","Счёт","Съём","Брейки","Тайм-ауты"],16,ink,true);
      part.forEach((s,i)=>{
        const splits=[8,16,21].map(n=>s.prog.find(p=>Math.max(p.M,p.N)===n));
        row(20,98+i*13,sw,[s.set,s.minutes>0?s.minutes.toFixed(1):"—",...splits.map(p=>p?p.M+"–"+p.N:"—"),s.M+"–"+s.N,s.Msideout+"/"+s.Mrecv,s.Mbreak+"/"+s.Mserve,s.toM+"–"+s.toN],13,i%2?light:"");
      });
      row(20,98+13*part.length,sw,["Всего",sum("minutes")?sum("minutes").toFixed(1):"—","","","",sum("M")+"–"+sum("N"),pct(sum("Msideout"),sum("Mrecv")),pct(sum("Mbreak"),sum("Mserve")),sum("toM")+"–"+sum("toN")],14,pale,true);
      const widths=[21,21,24,21,21,21,21,21,28,28,21,21,21,21,28,21];
      const start=575-widths.reduce((x,y)=>x+y);
      row(20,187,[start-20,66,63,98,112,21],[us,"Очки","Подача","Приём","Атака","Блк"],16,ink,true,true,9);
      const marks=part.map(()=>13),nameW=start-40-13*part.length;
      const heads=["Все","БП","Н–П","Все","Ош","Эйс","Все","Ош","Пзт%","Отл%","Все","Ош","Блк","Очк","Очк%","Очк"];
      row(20,203,[20,nameW,...marks,...widths],["№","Игрок  /  сет",...part.map(s=>s.set),...heads],14,pale,true,false,7.3);
      chunk.forEach((p,i)=>{
        const y=217+i*14;
        row(20,y,[20,nameW,...marks,...widths],[p.num,"",...part.map(s=>p.marks.get(s.set)||""),...values(p.data)],14,i%2?light:"");
        txt(p.name||"",40,y,nameW,14,8,false,true);
      });
      const ty=217+14*chunk.length;
      row(20,ty,[start-20,...widths],["Команда за матч",...values(total)],16,pale,true,true);
      part.forEach((s,i)=>row(20,ty+16+i*13,[start-20,...widths],["Сет "+s.set+"   ·   прочие очки "+(s.M-s.data.points),...values(s.data)],13,i%2?light:"",false,true));
      for(const dx of [0,66,129,227,339])rect(start+dx,203,.45,ty+16+part.length*13-203,"#9eb1bf");
      const base=Math.max(480,ty+16+part.length*13+14);
      const aw=[150,37,35,35,36,43],rw=[64,38,38,37,32];
      row(20,base,aw,["Атака и скидки","Все","Ош","Блк","Очк","Очк%"],17,ink,true,true);
      [...attacks,total].forEach((a,i)=>row(20,base+17+i*16,aw,[["Первая с приёма  # / +","Первая с прочего приёма","После защиты","Прочие атаки","Все атаки"][i],a.a,a.ae,a.blocked,a.kill,pct(a.kill,a.a)],16,i===4?pale:i%2?light:"",i===4,true));
      row(366,base,rw,[stats.rotMode==="setter"?"Зона связ.":"Расст.","Выиг.","Проиг.","Н–П","БП"],17,ink,true);
      for(let i=1;i<=6;i++){
        const r=stats.rotations.find(x=>x.key===(stats.rotMode==="setter"?"S":"R")+i);
        row(366,base+17+(i-1)*16,rw,[i,r?.won??"—",r?.lost??"—",r?signed(r.diff):"—",r?.srvWon??"—"],16,i%2?"":light);
      }
      const rate=(n,k)=>k?(n/k).toFixed(2).replace(".",","):"—";
      txt("Подач на брейк   "+rate(sum("Mserve"),sum("Mbreak"))+"         Приёмов на съём   "+rate(sum("Mrecv"),sum("Msideout")),20,base+99,336,16,8,true,true,accent);
      const notes=[
        "8 / 16 / 21 — счёт, когда одна из команд впервые достигла рубежа. Время оценено по меткам видео.",
        "Цифра в сете — стартовая зона, • — участие без указанной стартовой зоны, L — либеро. Прочерк — нет данных.",
        "Очки игрока — эйсы, результативные атаки, скидки и блоки. Прочие очки команды включают ошибки соперника.",
        "БП — очки на своей подаче. Н–П игрока — очки минус прямые проигрыши, включая попадания под блок.",
        "Пзт — позитивный и отличный приём (+ и #). Отл — только #. Блк в атаке — проигрыш на блоке соперника.",
        "Съём и брейки рассчитаны по розыгрышам. Расстановки учитываются при полной шестёрке"+(stats.rotMode==="setter"?" со связующим.":", от стартовой."),
        "Счёт и статистика даны по завершённым розыгрышам. Партии учитываются по текущему счёту в разметке."
      ];
      rect(20,base+128,555,.8,accent);
      notes.forEach((s,i)=>txt(s,17,base+135+i*14,560,14,8,false,true));
      rect(20,799,555,.6,pale);
      txt("VolleyCalc.ru    /    "+us+"   ·   "+them,17,802,475,18,8,true,true,accent);
      txt((pages.length+1)+" / "+chunks.length*parts.length,518,802,57,18,8,true);
      const blob=await new Promise(resolve=>cv.toBlob(resolve,"image/jpeg",.96));
      cv.width=0;
      if(!blob)throw Error("Недостаточно памяти для PDF.");
      pages.push(new Uint8Array(await blob.arrayBuffer()));
    }
    return root.VPdf.writePdf(pages,595,842,3);
  }
  // Печатная форма Match Report. Сведения о матче используются только для этой выгрузки.
  async function classic(m, info={}) {
    const {sets,stats,total,attacks,players}=collect(m),meta=m.meta,pages=[];
    const us=meta.us||"Наша команда",them=meta.them||"Соперник";
    const sum=k=>sets.reduce((n,s)=>n+s[k],0);
    const time=n=>n>0?Math.floor(Math.round(n)/60)+"."+String(Math.round(n)%60).padStart(2,"0"):"—";
    const ratio=(n,d)=>d?(n/d).toFixed(2).replace(".",","):"—";
    const chunks=(a,n)=>Array.from({length:Math.max(1,Math.ceil(a.length/n))},(_,i)=>a.slice(i*n,i*n+n));
    const teams=chunks(players,16),parts=chunks(sets,5);
    for(const part of parts)for(const team of teams){
      const cv=document.createElement("canvas");cv.width=1785;cv.height=2526;
      const c=cv.getContext("2d");c.scale(3,3);c.lineWidth=.65;
      c.fillStyle="white";c.fillRect(0,0,595,842);c.fillStyle="#101010";
      function box(x,y,w,h,shade=false){
        if(shade){c.fillStyle="#e5e5e5";c.fillRect(x,y,w,h);c.fillStyle="#101010";}
        c.strokeRect(x,y,w,h);
      }
      function text(x,y,w,t,size=8,bold=false,left=false){
        c.font=(bold?"bold ":"")+size+"px Arial, sans-serif";
        c.textBaseline="middle";c.textAlign=left?"left":"center";
        c.fillText(String(t??"—"),x+(left?3:w/2),y,w-4);
      }
      function row(x,y,widths,list,bold=false,size=8){
        widths.forEach((w,i)=>{text(x,y,w,list[i],size,bold);x+=w;});
      }
      text(17,21,558,meta.tournament||"Волейбол",14,true,true);
      text(17,39,267,"Отчёт о матче   /   Match Report",11,true,true);
      text(17,54,267,meta.title||"",9,false,true);
      box(292,32,283,32);
      [us,them].forEach((t,i)=>{
        text(295,41+15*i,247,t,11,true,true);
        text(542,41+15*i,32,sets.filter(s=>i?s.N>s.M:s.M>s.N).length,11,true);
      });
      box(20,69,265,68);
      [["Матч",info.number],["Дата",meta.date?.split("-").reverse().join(".")],["Время",info.time],["Город",info.city],["Зал",info.hall]].forEach(([k,v],i)=>{
        text(22,77+13*i,47,k,8,true,true);text(69,77+13*i,i<2?92:214,v||"—",8,false,true);
      });
      text(164,77,64,"Зрителей",8,true,true);text(228,77,55,info.crowd||"—");
      box(20,141,265,18);text(22,150,46,"Судьи",8,true,true);text(69,150,214,info.ref||"—",8,false,true);
      const widths=[25,43,52,52,52,59];
      box(292,69,283,90);box(292,69,283,14,true);
      row(292,76,[25,43,156,59],["Сет","Время","Счёт в сете   (8 / 16 / 21)","Счёт"],true);
      box(317,83,43,62);box(516,83,59,62);
      part.forEach((s,i)=>{
        const splits=[8,16,21].map(n=>s.prog.find(p=>Math.max(p.M,p.N)===n));
        row(292,90+12*i,widths,[s.set,time(s.minutes),...splits.map(p=>p?p.M+" - "+p.N:"—"),""]);
        text(516,90+12*i,59,s.M+" - "+s.N,9,true);
      });
      box(292,145,283,14);row(292,152,[25,43,156,59],["Σ",time(sum("minutes")),"Всего за матч",sum("M")+" - "+sum("N")],true);
      const cols=[20,19,23,20,19,20,21,20,28,30,20,19,20,20,28,20];
      const groups=[208,62,59,99,107,20];
      function header(y,title){
        box(20,y,555,25,true);
        text(21,y+12,135,title,10,true,true);
        row(228,y+6.5,groups.slice(1),["Очки","Подача","Приём","Атака","Блк"],true);
        row(228,y+18,cols,["Общ","БП","Н-П","Общ","Ош","Очк","Общ","Ош","Пзт%","(Отл%)","Общ","Ош","Блк","Очк","Очк%","Очк"],true,7);
      }
      function grid(y,h){
        let x=20;for(const w of groups){box(x,y,w,h);x+=w;}
      }
      function data(y,t,bold=false){
        const arr=values(t).map(v=>!bold&&(v===0||v==="0")?"·":v);
        if(t.r)arr[9]="("+arr[9]+")";
        row(228,y,cols,arr,bold,7.8);
      }
      header(168,us);text(156,174,70,"Сет",7,true);
      part.forEach((s,i)=>text(156+i*14,186,14,s.set,7,true));
      grid(193,208);
      team.forEach((p,i)=>{
        const y=200+13*i;
        text(21,y,20,p.num);text(41,y,113,p.name||"",8,false,true);
        part.forEach((s,j)=>{
          const mark=p.marks.get(s.set),x=158+j*14;
          if(mark==="•")box(x,y-2,10,4);
          else if(mark){box(x,y-5,10,10,true);text(x-1,y,12,mark,7,true);}
        });
        data(y,p.data);
      });
      box(20,401,555,15);text(22,409,202,"Суммарно за матч",8,true,true);data(409,total,true);
      header(425,"Статистика по сетам");grid(450,70);
      part.forEach((s,i)=>{
        const y=457+14*i;text(23,y,50,"Сет "+s.set,8,true,true);
        text(74,y,65,s.M+" - "+s.N,8,true);text(140,y,85,"Тайм-ауты  "+s.toM+" - "+s.toN,7);
        data(y,s.data);
      });
      box(20,529,555,96);box(20,529,555,16,true);
      const breakdown=[52,44,44,44,53,45,91,91,91];
      row(20,537,breakdown,["Наб. очки","Пдч","Атк","Блк","Прочие","Итого","Съём","Брейки","Баланс очков"],true);
      function points(y,name,s,t,bold){
        const fraction=(a,b)=>a+" / "+b+"   "+pct(a,b);
        row(20,y,breakdown,[name,t.ace,t.kill,t.block,s.M-t.points,s.M,fraction(s.Msideout,s.Mrecv),fraction(s.Mbreak,s.Mserve),signed(s.M-s.N)],bold);
      }
      part.forEach((s,i)=>points(552+i*13,"Сет "+s.set,s,s.data,false));
      const sums=Object.fromEntries(["M","N","Msideout","Mrecv","Mbreak","Mserve"].map(k=>[k,sum(k)]));
      box(20,610,555,15);points(618,"Матч",sums,total,true);
      text(17,637,278,"Гл. тренер   "+(info.coach||"—"),8,true,true);
      text(295,637,280,"Помощник   "+(info.assistant||"—"),8,true,true);
      box(20,649,555,15,true);text(20,657,555,us,10,true);
      box(20,664,78,101);box(20,664,78,18,true);
      row(20,673,[29,24,25],[stats.rotMode==="setter"?"Связ.":"Рст","Очк","Н-П"],true,7);
      for(let i=1;i<=6;i++){
        const r=stats.rotations.find(x=>x.key===(stats.rotMode==="setter"?"S":"R")+i);
        row(20,690+(6-i)*13,[29,24,25],[i,r?.won??"—",r?signed(r.diff):"—"],true);
      }
      box(98,664,112,101);
      [["Приём",sum("Mrecv"),"Съём",sum("Msideout")],["Подача",sum("Mserve"),"Брейк",sum("Mbreak")]].forEach(([name,n,label,k],i)=>{
        const y=674+i*50;
        text(101,y,106,name+"   "+n,8,true);
        text(101,y+14,106,label+"   "+k+"   "+pct(k,n),8,true);
        text(101,y+28,106,"На очко   "+ratio(n,k),8);
      });
      box(98,664,112,50);
      box(210,664,245,101);box(210,664,245,16,true);
      text(210,672,245,"АТАКА С ПРИЁМА И ПОСЛЕ ЗАЩИТЫ",8,true);
      const aw=[109,27,27,27,27,28];
      row(210,688,aw,["Первая атака","Общ","Ош","Блк","Очк","Очк%"],true,7);
      [...attacks,total].forEach((a,i)=>row(210,702+i*14,aw,[["С приёма  (+ #)","С прочего приёма","После защиты","Прочие атаки","Все атаки"][i],a.a,a.ae,a.blocked,a.kill,pct(a.kill,a.a)],i===4,7.5));
      box(455,664,120,101);
      ["БП    Брейк-пойнт","Н-П   Набрано − проиграно","Пзт   Позитивный (+ #)","Отл   Отличный (#)","Блк   Блок соперника","L       Либеро","         Стартовая зона","         Участие вне старта"].forEach((s,i)=>text(458,672+i*12,114,s,7.4,false,true));
      box(462,739,10,10,true);text(461,744,12,1,7,true);box(462,754,10,4);
      ["Время (ч.мин) — оценка по видео. Счёт по завершённым розыгрышам. Точка — ноль, прочерк — нет данных.",
       "Атака включает скидки. Прочие очки включают перебросы и ошибки соперника. Приём внизу — розыгрыши на приёме.",
       "Н-П игрока — очки минус прямые проигрыши. Слева внизу — "+(stats.rotMode==="setter"?"зоны связующего":"расстановки от стартовой")+" при полной шестёрке."].forEach((s,i)=>text(17,776+i*11,560,s,7.5,false,true));
      text(17,818,480,"VolleyCalc.ru    /    Match Report    •    Одна команда",8,true,true);
      text(520,818,55,(pages.length+1)+" / "+parts.length*teams.length,8,true);
      const blob=await new Promise(resolve=>cv.toBlob(resolve,"image/jpeg",.97));
      cv.width=0;
      if(!blob)throw Error("Недостаточно памяти для PDF.");
      pages.push(new Uint8Array(await blob.arrayBuffer()));
    }
    return root.VPdf.writePdf(pages,595,842,3);
  }
  function installClassic(btn,statBase,saveFile,msg){
    if(document.getElementById("dvReport"))return;
    const trigger=document.createElement("button");
    trigger.type="button";trigger.id="dvReport";trigger.textContent="Match Report · PDF";
    btn.after(trigger);
    trigger.onclick=()=>{
      const {base:m,merged}=statBase();
      if(merged||!m.events.length){msg.textContent="Выберите один размеченный матч.";return;}
      const dialog=document.createElement("dialog");
      dialog.style.cssText="max-width:min(420px,90vw);max-height:85dvh;overflow:auto;padding:18px";
      const form=document.createElement("form");
      form.style.cssText="display:grid;gap:8px";
      form.innerHTML='<strong>Match Report · весь матч</strong><small>Поля необязательны. Введённые сведения попадут только в этот PDF.</small>';
      const fields={};
      for(const [key,name] of Object.entries({number:"№ матча",time:"Время начала",city:"Город",hall:"Зал",crowd:"Зрителей",ref:"Судьи",coach:"Гл. тренер",assistant:"Помощник"})){
        const label=document.createElement("label");
        label.style.cssText="display:grid;grid-template-columns:110px 1fr;align-items:center";
        label.textContent=name;
        const input=document.createElement("input");input.maxLength=100;input.style.cssText="width:100%;min-width:0;box-sizing:border-box";
        fields[key]=input;label.append(input);form.append(label);
      }
      const ok=document.createElement("button"),cancel=document.createElement("button");
      ok.type="submit";ok.className="primary";ok.textContent="Скачать Match Report";
      cancel.type="button";cancel.textContent="Отмена";cancel.onclick=()=>dialog.close();
      form.append(ok,cancel);dialog.append(form);document.body.append(dialog);
      dialog.onclose=()=>dialog.remove();
      form.onsubmit=async e=>{
        e.preventDefault();
        const info=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));
        dialog.close();trigger.disabled=true;msg.textContent="Собираю Match Report…";
        try{
          const file=["Match_Report",m.meta.us,m.meta.them,m.meta.date].filter(Boolean).join("_").replace(/[\\/:*?"<>|\s]+/g,"_");
          await saveFile(file+".pdf",await classic(m,info),msg);
        }catch(err){msg.textContent="Отчёт не создан. "+err.message;}
        finally{trigger.disabled=false;}
      };
      dialog.showModal();
    };
  }


  function install(statBase,saveFile){
    const btn=document.getElementById("matchReport"),msg=document.getElementById("pdfMsg");
    if(!btn)return;
    btn.onclick=async()=>{
      const {base:m,merged}=statBase();
      if(merged){msg.textContent="Для отчёта выберите один матч.";return;}
      btn.disabled=true;msg.textContent="Собираю отчёт за весь матч…";
      try{
        const file=["Отчёт",m.meta.us,m.meta.them,m.meta.date].filter(Boolean).join("_").replace(/[\\/:*?"<>|\s]+/g,"_");
        await saveFile(file+".pdf",await build(m),msg);
      }catch(e){msg.textContent="Отчёт не создан. "+e.message;}
      finally{btn.disabled=false;}
    };
    btn.hidden=false;
    installClassic(btn,statBase,saveFile,msg);
  }
  root.VMatchReport={build,install,collect,classic};
})(window);

