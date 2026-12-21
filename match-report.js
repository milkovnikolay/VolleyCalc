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
  }
  root.VMatchReport={build,install,collect};
})(window);

