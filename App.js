import { useState, useEffect, useCallback, useRef } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";

// ═══════════════════════════════════════════════════════════
//  UTILITIES
// ═══════════════════════════════════════════════════════════
const now   = () => new Date().toLocaleString("ar-IQ",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});
const today = () => new Date().toISOString().slice(0,10);
function hashPw(pw){ let h=5381; for(let i=0;i<pw.length;i++) h=((h<<5)+h)^pw.charCodeAt(i); return (h>>>0).toString(16).padStart(8,"0"); }

// ═══════════════════════════════════════════════════════════
//  DUAL DATABASE  (admin_* | tech_*)
// ═══════════════════════════════════════════════════════════
const ADB = {
  g: k=>{try{return JSON.parse(localStorage.getItem("admin_"+k)||"null")}catch{return null}},
  s: (k,v)=>localStorage.setItem("admin_"+k,JSON.stringify(v)),
  seed(){
    if(ADB.g("seeded")) return;
    ADB.s("admin",{id:1,username:"sattar141",passwordHash:hashPw("Ak141@"),role:"admin",displayName:"Administrator",createdAt:now()});
    ADB.s("items",[{id:1,name:"فيشه ازرق",unit:"قطعة",threshold:5,category:"شبكة",image:null}]);
    ADB.s("receipts",[]);
    ADB.s("viewers",[]);
    ADB.s("auditLog",[]);
    ADB.s("nextId",{items:2,receipts:1,viewers:1});
    ADB.s("seeded",true);
  },
  nid(k){const ids=ADB.g("nextId")||{};const id=ids[k]||1;ADB.s("nextId",{...ids,[k]:id+1});return id;},
  loginAdmin:(u,p)=>{const a=ADB.g("admin");return(a&&a.username===u&&a.passwordHash===hashPw(p))?a:null;},
  loginViewer:(u,p)=>(ADB.g("viewers")||[]).find(v=>v.username===u&&v.passwordHash===hashPw(p)),
  audit(actor,action,detail){
    const log=ADB.g("auditLog")||[];
    log.unshift({id:Date.now(),actor,action,detail,at:now()});
    ADB.s("auditLog",log.slice(0,500));
  },
  items:{
    all:()=>ADB.g("items")||[],
    find:id=>(ADB.g("items")||[]).find(i=>i.id===Number(id)),
    add:item=>{const a=ADB.items.all();a.push(item);ADB.s("items",a);},
    update:item=>ADB.s("items",ADB.items.all().map(x=>x.id===item.id?item:x)),
    delete:id=>ADB.s("items",ADB.items.all().filter(i=>i.id!==Number(id))),
  },
  receipts:{
    all:()=>ADB.g("receipts")||[],
    add:r=>{const a=ADB.receipts.all();a.push(r);ADB.s("receipts",a);},
    byTech:tid=>(ADB.g("receipts")||[]).filter(r=>r.techId===Number(tid)),
    sumFor:(tid,iid)=>(ADB.g("receipts")||[]).filter(r=>r.techId===Number(tid)&&r.itemId===Number(iid)).reduce((s,r)=>s+r.quantity,0),
  },
  viewers:{
    all:()=>ADB.g("viewers")||[],
    add:v=>{const a=ADB.viewers.all();a.push(v);ADB.s("viewers",a);},
    delete:id=>ADB.s("viewers",(ADB.g("viewers")||[]).filter(v=>v.id!==Number(id))),
    exists:u=>!!(ADB.g("viewers")||[]).find(v=>v.username===u),
    changePw:(id,pw)=>ADB.s("viewers",(ADB.g("viewers")||[]).map(v=>v.id===Number(id)?{...v,passwordHash:hashPw(pw)}:v)),
  },
};

const TDB = {
  g:k=>{try{return JSON.parse(localStorage.getItem("tech_"+k)||"null")}catch{return null}},
  s:(k,v)=>localStorage.setItem("tech_"+k,JSON.stringify(v)),
  seed(){
    if(TDB.g("seeded")) return;
    TDB.s("technicians",[]);TDB.s("techUsers",[]);TDB.s("expenses",[]);
    TDB.s("nextId",{techs:1,users:1,expenses:1});TDB.s("seeded",true);
  },
  nid(k){const ids=TDB.g("nextId")||{};const id=ids[k]||1;TDB.s("nextId",{...ids,[k]:id+1});return id;},
  techs:{
    all:()=>TDB.g("technicians")||[],
    find:id=>(TDB.g("technicians")||[]).find(t=>t.id===Number(id)),
    add:t=>{const a=TDB.techs.all();a.push(t);TDB.s("technicians",a);},
    update:t=>TDB.s("technicians",TDB.techs.all().map(x=>x.id===t.id?t:x)),
    delete:id=>{TDB.s("technicians",TDB.techs.all().filter(t=>t.id!==Number(id)));TDB.s("techUsers",TDB.users.all().filter(u=>u.techId!==Number(id)));TDB.s("expenses",TDB.expenses.all().filter(e=>e.techId!==Number(id)));},
  },
  users:{
    all:()=>TDB.g("techUsers")||[],
    find:id=>(TDB.g("techUsers")||[]).find(u=>u.id===Number(id)),
    byTech:tid=>(TDB.g("techUsers")||[]).find(u=>u.techId===Number(tid)),
    exists:u=>!!(TDB.g("techUsers")||[]).find(x=>x.username===u),
    login:(u,p)=>(TDB.g("techUsers")||[]).find(x=>x.username===u&&x.passwordHash===hashPw(p)),
    add:u=>{const a=TDB.users.all();a.push(u);TDB.s("techUsers",a);},
    changePw:(id,pw)=>TDB.s("techUsers",TDB.users.all().map(u=>u.id===Number(id)?{...u,passwordHash:hashPw(pw)}:u)),
    delete:id=>TDB.s("techUsers",TDB.users.all().filter(u=>u.id!==Number(id))),
  },
  expenses:{
    all:()=>TDB.g("expenses")||[],
    byTech:tid=>(TDB.g("expenses")||[]).filter(e=>e.techId===Number(tid)),
    add:e=>{const a=TDB.expenses.all();a.push(e);TDB.s("expenses",a);},
    sumFor:(tid,iid)=>(TDB.g("expenses")||[]).filter(e=>e.techId===Number(tid)&&e.itemId===Number(iid)).reduce((s,e)=>s+e.quantity,0),
  },
  balance:(tid,iid)=>ADB.receipts.sumFor(tid,iid)-TDB.expenses.sumFor(tid,iid),
  fullBalances:tid=>ADB.items.all().map(item=>({...item,received:ADB.receipts.sumFor(tid,item.id),spent:TDB.expenses.sumFor(tid,item.id),balance:TDB.balance(tid,item.id)})).filter(b=>b.received>0||b.spent>0),
};

// ═══════════════════════════════════════════════════════════
//  DESIGN SYSTEM
// ═══════════════════════════════════════════════════════════
const C={
  bg:"#07090F",bg2:"#0D1220",bg3:"#121A2E",bg4:"#1A2440",bg5:"#1E2B45",
  blue:"#4F8EF7",blueD:"#2563EB",green:"#10D9A0",greenD:"#059669",
  red:"#F75D5D",amber:"#F5A623",purple:"#A78BFA",cyan:"#22D3EE",
  text:"#E8EFF8",muted:"#5A6A85",border:"#1E2D45",borderL:"#2A3D5A",
  chart:["#4F8EF7","#10D9A0","#F5A623","#A78BFA","#F75D5D","#22D3EE"],
};

const css=`
@import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
html,body{font-family:'Tajawal',sans-serif;background:${C.bg};color:${C.text};min-height:100vh;overflow-x:hidden}
input,select,textarea,button{font-family:'Tajawal',sans-serif}
::-webkit-scrollbar{width:3px;height:3px}::-webkit-scrollbar-thumb{background:${C.border};border-radius:2px}
@keyframes fadeUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
@keyframes slideUp{from{opacity:0;transform:translateY(60px)}to{opacity:1;transform:translateY(0)}}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.85)}}
@keyframes glow{0%,100%{box-shadow:0 0 8px ${C.blue}60}50%{box-shadow:0 0 20px ${C.blue}90}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes shimmer{0%{background-position:-200px 0}100%{background-position:200px 0}}
.page{animation:fadeUp .32s ease}
.modal-sheet{animation:slideUp .28s cubic-bezier(.32,1.1,.64,1)}
`;

// ── Primitives ────────────────────────────────────────────
const Dot=({c,pulse:p})=><span style={{display:"inline-block",width:8,height:8,borderRadius:"50%",background:c,boxShadow:`0 0 7px ${c}`,animation:p?"pulse 2.2s ease infinite":"none",flexShrink:0}}/>;

const Card=({children,style,onClick,glow})=>(
  <div onClick={onClick} style={{background:C.bg2,border:`1px solid ${glow?glow+"40":C.border}`,borderRadius:18,overflow:"hidden",boxShadow:glow?`0 0 24px ${glow}18`:"none",...style,cursor:onClick?"pointer":"default"}}>{children}</div>
);

const Btn=({children,onClick,color=C.blue,size="md",full,disabled,outline,icon,style:sx})=>{
  const sz={sm:{p:"7px 16px",fs:12,r:9},md:{p:"11px 20px",fs:14,r:11},lg:{p:"15px 28px",fs:16,r:13}}[size];
  return <button onClick={onClick} disabled={disabled} style={{background:disabled?C.bg4:outline?"transparent":color,color:disabled?C.muted:outline?color:"#fff",border:outline?`1.5px solid ${color}`:"none",borderRadius:sz.r,padding:sz.p,fontSize:sz.fs,fontWeight:700,cursor:disabled?"not-allowed":"pointer",width:full?"100%":"auto",transition:"all .18s",display:"flex",alignItems:"center",justifyContent:"center",gap:6,...sx}}>{icon&&<span>{icon}</span>}{children}</button>;
};

const Input=({label,value,onChange,type="text",placeholder,hint,rows})=>(
  <div style={{marginBottom:13}}>
    {label&&<div style={{color:C.muted,fontSize:11,marginBottom:4,letterSpacing:.4}}>{label}</div>}
    {rows?<textarea value={value} onChange={e=>onChange(e.target.value)} rows={rows} placeholder={placeholder} style={{width:"100%",background:C.bg3,border:`1px solid ${C.border}`,color:C.text,borderRadius:11,padding:"10px 14px",fontSize:14,outline:"none",resize:"none"}}/>
    :<input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} style={{width:"100%",background:C.bg3,border:`1px solid ${C.border}`,color:C.text,borderRadius:11,padding:"10px 14px",fontSize:14,outline:"none"}}/>}
    {hint&&<div style={{color:C.muted,fontSize:10,marginTop:3}}>{hint}</div>}
  </div>
);

const Sel=({label,value,onChange,options})=>(
  <div style={{marginBottom:13}}>
    {label&&<div style={{color:C.muted,fontSize:11,marginBottom:4}}>{label}</div>}
    <select value={value} onChange={e=>onChange(e.target.value)} style={{width:"100%",background:C.bg3,border:`1px solid ${C.border}`,color:C.text,borderRadius:11,padding:"10px 14px",fontSize:14,outline:"none",appearance:"none"}}>
      {options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

const QtyPicker=({value,onChange,max=9999})=>(
  <div style={{display:"flex",alignItems:"center",background:C.bg3,borderRadius:13,border:`1px solid ${C.border}`,overflow:"hidden",height:50}}>
    <button onClick={()=>onChange(Math.max(1,value-1))} style={{width:50,height:"100%",background:"transparent",border:"none",color:C.red,fontSize:26,fontWeight:700,cursor:"pointer"}}>−</button>
    <div style={{flex:1,textAlign:"center",fontFamily:"'JetBrains Mono',monospace",fontSize:22,fontWeight:600,color:C.text}}>{value}</div>
    <button onClick={()=>onChange(Math.min(max,value+1))} style={{width:50,height:"100%",background:"transparent",border:"none",color:C.green,fontSize:26,fontWeight:700,cursor:"pointer"}}>+</button>
  </div>
);

const Modal=({open,onClose,title,children,size="md"})=>{
  if(!open) return null;
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.8)",zIndex:1000,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} className="modal-sheet" style={{background:C.bg2,borderRadius:"22px 22px 0 0",width:"100%",maxWidth:520,maxHeight:"90vh",overflowY:"auto",padding:"24px 20px",border:`1px solid ${C.border}`,borderBottom:"none"}}>
        <div style={{width:40,height:4,background:C.border,borderRadius:2,margin:"0 auto 20px"}}/>
        {title&&<div style={{fontWeight:800,fontSize:17,marginBottom:18,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <span>{title}</span>
          <button onClick={onClose} style={{background:C.bg3,border:"none",color:C.muted,borderRadius:9,width:32,height:32,cursor:"pointer",fontSize:18}}>✕</button>
        </div>}
        {children}
      </div>
    </div>
  );
};

const Toast=({msg,type,visible})=>{
  if(!visible) return null;
  const c=type==="error"?C.red:type==="warn"?C.amber:C.green;
  return <div style={{position:"fixed",top:18,left:"50%",transform:"translateX(-50%)",background:C.bg3,border:`1px solid ${c}`,color:c,padding:"10px 22px",borderRadius:14,zIndex:3000,fontWeight:700,fontSize:13,boxShadow:`0 0 28px ${c}40`,animation:"fadeUp .3s ease",whiteSpace:"nowrap",maxWidth:"90vw",textAlign:"center"}}>{msg}</div>;
};

const Badge=({children,color=C.blue,small})=>(
  <span style={{background:`${color}22`,color,border:`1px solid ${color}40`,borderRadius:20,padding:small?"2px 8px":"4px 12px",fontSize:small?10:12,fontWeight:700,whiteSpace:"nowrap"}}>{children}</span>
);

const Divider=()=><div style={{height:1,background:C.border,margin:"14px 0"}}/>;

// ── Image Picker ─────────────────────────────────────────
const ImagePicker=({value,onChange,label="صورة"})=>{
  const ref=useRef();
  const pick=()=>ref.current.click();
  const handle=e=>{
    const f=e.target.files[0];
    if(!f) return;
    const reader=new FileReader();
    reader.onload=ev=>onChange(ev.target.result);
    reader.readAsDataURL(f);
  };
  return(
    <div style={{marginBottom:13}}>
      <div style={{color:C.muted,fontSize:11,marginBottom:6}}>{label}</div>
      <input ref={ref} type="file" accept="image/*" style={{display:"none"}} onChange={handle}/>
      <div onClick={pick} style={{border:`2px dashed ${value?C.green:C.border}`,borderRadius:13,padding:value?"8px":"24px",textAlign:"center",cursor:"pointer",transition:"border-color .2s",background:C.bg3}}>
        {value?<img src={value} style={{maxHeight:120,maxWidth:"100%",borderRadius:9,objectFit:"cover"}} alt=""/>
        :<div><div style={{fontSize:28,marginBottom:6}}>📷</div><div style={{color:C.muted,fontSize:12}}>انقر لرفع صورة</div></div>}
      </div>
      {value&&<button onClick={e=>{e.stopPropagation();onChange(null);}} style={{background:"transparent",border:"none",color:C.red,fontSize:11,cursor:"pointer",marginTop:4}}>✕ حذف الصورة</button>}
    </div>
  );
};

// ── GPS Component ─────────────────────────────────────────
const GPSButton=({onLocation})=>{
  const [loading,setLoading]=useState(false);
  const [loc,setLoc]=useState(null);
  const get=()=>{
    if(!navigator.geolocation){alert("المتصفح لا يدعم GPS");return;}
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos=>{
        const l={lat:pos.coords.latitude.toFixed(6),lng:pos.coords.longitude.toFixed(6),accuracy:Math.round(pos.coords.accuracy)};
        setLoc(l);onLocation(l);setLoading(false);
      },
      err=>{setLoading(false);alert("تعذر الحصول على الموقع: "+err.message);},
      {enableHighAccuracy:true,timeout:10000}
    );
  };
  return(
    <div style={{marginBottom:13}}>
      <div style={{color:C.muted,fontSize:11,marginBottom:6}}>موقع GPS</div>
      <div style={{display:"flex",gap:8,alignItems:"center"}}>
        <Btn onClick={get} disabled={loading} color={C.cyan} size="sm" icon="📍">
          {loading?"جارٍ التحديد...":"تحديد الموقع"}
        </Btn>
        {loc&&<a href={`https://maps.google.com/?q=${loc.lat},${loc.lng}`} target="_blank" rel="noreferrer" style={{color:C.cyan,fontSize:12,textDecoration:"none"}}>🗺 فتح الخريطة</a>}
      </div>
      {loc&&<div style={{background:C.bg3,border:`1px solid ${C.cyan}40`,borderRadius:9,padding:"8px 12px",marginTop:6,fontSize:11}}>
        <span style={{color:C.cyan}}>📍 {loc.lat}, {loc.lng}</span>
        <span style={{color:C.muted,marginRight:8}}>دقة: {loc.accuracy}م</span>
      </div>}
    </div>
  );
};

// ── Balance Row ───────────────────────────────────────────
const BalRow=({b})=>{
  const pct=b.received>0?(b.balance/b.received)*100:0;
  const col=b.balance<=0?C.red:b.balance<=b.threshold?C.amber:C.green;
  const item=ADB.items.find(b.id);
  return(
    <div style={{background:C.bg3,borderRadius:13,padding:"12px 14px",marginBottom:8}}>
      <div style={{display:"flex",gap:10,alignItems:"flex-start",marginBottom:8}}>
        {item?.image&&<img src={item.image} style={{width:40,height:40,borderRadius:8,objectFit:"cover",flexShrink:0}} alt=""/>}
        <div style={{flex:1}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <span style={{fontWeight:700,fontSize:14}}>{b.name}</span>
            <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,color:col}}>{b.balance} {b.unit}</span>
          </div>
          <div style={{display:"flex",gap:12,fontSize:11,color:C.muted,marginTop:3,flexWrap:"wrap"}}>
            <span style={{color:C.blue}}>📥 {b.received}</span>
            <span style={{color:C.amber}}>📤 {b.spent}</span>
            {b.balance>0&&b.balance<=b.threshold&&<Badge color={C.amber} small>⚠ قارب النفاذ</Badge>}
            {b.balance<=0&&<Badge color={C.red} small>✕ نفذ</Badge>}
          </div>
        </div>
      </div>
      <div style={{height:5,background:C.bg4,borderRadius:3,overflow:"hidden"}}>
        <div style={{height:"100%",width:`${Math.max(0,Math.min(100,pct))}%`,background:col,borderRadius:3,transition:"width .6s ease"}}/>
      </div>
    </div>
  );
};

// ── Ops Row ───────────────────────────────────────────────
const OpsRow=({op})=>{
  const isR=op.type==="تسليم";
  const c=isR?C.green:C.amber;
  const [imgOpen,setImgOpen]=useState(false);
  return(
    <div style={{background:C.bg3,borderRadius:13,padding:"13px 14px",marginBottom:9}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <Dot c={c}/>
          <Badge color={c} small>{op.type}</Badge>
          <span style={{fontWeight:700,fontSize:13}}>{op.techName}</span>
        </div>
        <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,color:c,fontSize:14}}>{op.quantity} {op.unit}</span>
      </div>
      <div style={{color:C.text,fontSize:13,marginBottom:3}}>{op.itemName}</div>
      {op.subscriberName&&<div style={{color:C.cyan,fontSize:12}}>👤 {op.subscriberName} {op.subscriberUser&&`(@${op.subscriberUser})`}</div>}
      {op.location&&<a href={`https://maps.google.com/?q=${op.location.lat},${op.location.lng}`} target="_blank" rel="noreferrer" style={{color:C.cyan,fontSize:12,display:"block",textDecoration:"none"}}>📍 {op.location.lat}, {op.location.lng}</a>}
      {op.notes&&<div style={{color:C.muted,fontSize:11}}>📝 {op.notes}</div>}
      {op.workImage&&(
        <>
          <button onClick={()=>setImgOpen(true)} style={{background:`${C.blue}20`,border:`1px solid ${C.blue}40`,color:C.blue,borderRadius:8,padding:"3px 10px",fontSize:11,cursor:"pointer",marginTop:4}}>🖼 صورة العمل</button>
          {imgOpen&&<div onClick={()=>setImgOpen(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.9)",zIndex:2000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
            <img src={op.workImage} style={{maxWidth:"100%",maxHeight:"85vh",borderRadius:14,objectFit:"contain"}} alt=""/>
          </div>}
        </>
      )}
      <div style={{color:C.muted,fontSize:10,marginTop:5}}>🕐 {op.createdAt}</div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════
//  LOGIN
// ═══════════════════════════════════════════════════════════
function LoginScreen({onLogin}){
  const [role,setRole]=useState("admin");
  const [u,setU]=useState(""); const [p,setP]=useState("");
  const [err,setErr]=useState(""); const [loading,setLoading]=useState(false);

  const login=()=>{
    if(!u.trim()||!p.trim()){setErr("أدخل اسم المستخدم وكلمة المرور");return;}
    setLoading(true);setErr("");
    setTimeout(()=>{
      setLoading(false);
      if(role==="admin"){
        const a=ADB.loginAdmin(u.trim(),p.trim());
        if(!a){setErr("❌ بيانات الإداري غير صحيحة");return;}
        onLogin({...a,role:"admin",displayName:"Administrator"});
      } else if(role==="viewer"){
        const v=ADB.loginViewer(u.trim(),p.trim());
        if(!v){setErr("❌ بيانات الدخول غير صحيحة");return;}
        onLogin({...v,role:"viewer"});
      } else {
        const tu=TDB.users.login(u.trim(),p.trim());
        if(!tu){setErr("❌ اسم المستخدم أو كلمة المرور غير صحيحة");return;}
        const tech=TDB.techs.find(tu.techId);
        onLogin({...tu,role:"tech",techName:tech?.name||u.trim()});
      }
    },380);
  };

  const roles=[["admin","🛡","Admin",C.blue],["tech","🔧","Technician",C.green],["viewer","👁","Viewer",C.purple]];

  return(
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <div style={{width:"100%",maxWidth:380}}>
        {/* Brand */}
        <div style={{textAlign:"center",marginBottom:36}}>
          <div style={{width:70,height:70,borderRadius:"50%",background:`linear-gradient(135deg,${C.blueD},${C.blue})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:30,margin:"0 auto 14px",boxShadow:`0 0 30px ${C.blue}40`}}>🛰</div>
          <div style={{fontWeight:800,fontSize:24,letterSpacing:-.5}}>Space Link</div>
          <div style={{color:C.muted,fontSize:13,marginTop:4}}>نظام إدارة مكتب الإنترنت</div>
        </div>
        {/* Role tabs */}
        <div style={{display:"flex",gap:4,marginBottom:20,background:C.bg2,borderRadius:14,padding:4,border:`1px solid ${C.border}`}}>
          {roles.map(([v,ic,l,c])=>(
            <button key={v} onClick={()=>{setRole(v);setErr("");setU("");setP("");}} style={{flex:1,padding:"10px 4px",borderRadius:11,border:"none",cursor:"pointer",background:role===v?`${c}20`:"transparent",color:role===v?c:C.muted,fontWeight:role===v?700:400,fontSize:12,transition:"all .2s",display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
              <span style={{fontSize:18}}>{ic}</span><span>{l}</span>
            </button>
          ))}
        </div>
        <Card style={{padding:24}}>
          <Input label="اسم المستخدم" value={u} onChange={v=>{setU(v);setErr("");}} placeholder={role==="admin"?"sattar141":"username"}/>
          <Input label="كلمة المرور" type="password" value={p} onChange={v=>{setP(v);setErr("");}} placeholder="••••••"/>
          {err&&<div style={{color:C.red,fontSize:12,marginBottom:10,padding:"8px 12px",background:`${C.red}15`,borderRadius:8}}>{err}</div>}
          <Btn onClick={login} color={roles.find(r=>r[0]===role)?.[3]||C.blue} full size="lg" disabled={loading}>
            {loading?"جارٍ التحقق...":"دخول ←"}
          </Btn>
        </Card>
        <div style={{textAlign:"center",color:C.muted,fontSize:11,marginTop:14}}>
          {role==="tech"||role==="viewer"?"الحساب يُنشئه الإداري فقط":""}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — DASHBOARD
// ═══════════════════════════════════════════════════════════
function AdminDash(){
  const techs=TDB.techs.all(),items=ADB.items.all();
  const receipts=ADB.receipts.all(),expenses=TDB.expenses.all();

  // Low stock
  const allBals=techs.flatMap(t=>TDB.fullBalances(t.id));
  const low=[...new Map(allBals.filter(b=>b.balance>=0&&b.balance<=b.threshold).map(x=>[x.id,x])).values()];

  // Top items by usage
  const usageMap={};
  expenses.forEach(e=>{const it=ADB.items.find(e.itemId);if(!it)return;usageMap[e.itemId]=(usageMap[e.itemId]||{name:it.name,unit:it.unit,total:0});usageMap[e.itemId].total+=e.quantity;});
  const topItems=Object.values(usageMap).sort((a,b)=>b.total-a.total).slice(0,6);

  // Daily chart (last 7 days)
  const days7=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return d.toISOString().slice(0,10);});
  const dailyData=days7.map(d=>({
    day:d.slice(5),
    تسليم:receipts.filter(r=>r.createdAt.includes(d.replace(/-/g,"/"))||r.createdAt.startsWith(d)).length,
    صرفية:expenses.filter(e=>e.createdAt.includes(d.replace(/-/g,"/"))||e.createdAt.startsWith(d)).length,
  }));

  // Pie: balance distribution
  const pieData=topItems.slice(0,5).map((it,i)=>({name:it.name,value:it.total,fill:C.chart[i]}));

  // Totals
  const totalReceived=receipts.reduce((s,r)=>s+r.quantity,0);
  const totalSpent=expenses.reduce((s,e)=>s+e.quantity,0);

  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{marginBottom:18}}>
        <div style={{color:C.muted,fontSize:12}}>لوحة التحكم</div>
        <div style={{fontWeight:800,fontSize:22}}>مرحباً، Administrator 👋</div>
      </div>

      {/* Alert banner */}
      {low.length>0&&(
        <div style={{background:`linear-gradient(135deg,${C.amber}18,${C.red}10)`,border:`1px solid ${C.amber}50`,borderRadius:14,padding:"12px 14px",marginBottom:16}}>
          <div style={{color:C.amber,fontWeight:700,fontSize:13,marginBottom:6}}>⚠ {low.length} مادة قاربت على النفاذ</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
            {low.map((a,i)=><Badge key={i} color={C.amber} small>{a.name}: {a.balance} {a.unit}</Badge>)}
          </div>
        </div>
      )}

      {/* Stat cards */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16}}>
        {[["👷","الفنيين",techs.length,C.blue],["⚙️","المعدات",items.length,C.purple],
          ["📦","إجمالي مستلم",totalReceived,C.green],["🔧","إجمالي مصروف",totalSpent,C.amber]].map(([ic,l,v,c])=>(
          <Card key={l} style={{padding:"14px 16px"}} glow={c}>
            <div style={{fontSize:22,marginBottom:4}}>{ic}</div>
            <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:24,fontWeight:700,color:c,lineHeight:1}}>{v}</div>
            <div style={{color:C.muted,fontSize:11,marginTop:3}}>{l}</div>
          </Card>
        ))}
      </div>

      {/* Bar chart */}
      <Card style={{padding:"16px 12px",marginBottom:14}}>
        <div style={{fontWeight:700,fontSize:13,marginBottom:12,color:C.muted}}>📈 العمليات — آخر 7 أيام</div>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={dailyData} barCategoryGap="30%">
            <XAxis dataKey="day" tick={{fill:C.muted,fontSize:10}} axisLine={false} tickLine={false}/>
            <YAxis tick={{fill:C.muted,fontSize:10}} axisLine={false} tickLine={false}/>
            <Tooltip contentStyle={{background:C.bg3,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12}}/>
            <Bar dataKey="تسليم" fill={C.green} radius={[4,4,0,0]}/>
            <Bar dataKey="صرفية" fill={C.amber} radius={[4,4,0,0]}/>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Pie chart + top items */}
      {topItems.length>0&&(
        <Card style={{padding:"16px 12px",marginBottom:14}}>
          <div style={{fontWeight:700,fontSize:13,marginBottom:10,color:C.muted}}>🥇 أكثر المواد استخداماً</div>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <PieChart width={130} height={130}>
              <Pie data={pieData} cx={60} cy={60} innerRadius={35} outerRadius={58} paddingAngle={3} dataKey="value">
                {pieData.map((e,i)=><Cell key={i} fill={e.fill}/>)}
              </Pie>
            </PieChart>
            <div style={{flex:1}}>
              {topItems.slice(0,5).map((it,i)=>(
                <div key={i} style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <div style={{width:8,height:8,borderRadius:"50%",background:C.chart[i],flexShrink:0}}/>
                    <span style={{fontSize:12,color:C.text}}>{it.name}</span>
                  </div>
                  <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:12,color:C.chart[i],fontWeight:600}}>{it.total}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Tech summary */}
      <Card style={{padding:"16px 14px"}}>
        <div style={{fontWeight:700,fontSize:13,marginBottom:10,color:C.muted}}>👷 ملخص الفنيين</div>
        {techs.length===0?<div style={{color:C.muted,fontSize:13,textAlign:"center",padding:16}}>لا يوجد فنيين</div>
        :techs.map(tech=>{
          const bals=TDB.fullBalances(tech.id);
          const bal=bals.reduce((s,b)=>s+b.balance,0);
          const lowCount=bals.filter(b=>b.balance>=0&&b.balance<=b.threshold).length;
          return(
            <div key={tech.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:`1px solid ${C.border}`}}>
              <div>
                <div style={{fontWeight:700}}>{tech.name}</div>
                <div style={{color:C.muted,fontSize:11}}>{bals.length} نوع مادة</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontFamily:"'JetBrains Mono',monospace",color:bal>0?C.green:C.red,fontWeight:700}}>{bal} قطعة</div>
                {lowCount>0&&<Badge color={C.amber} small>⚠ {lowCount}</Badge>}
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — TECHS
// ═══════════════════════════════════════════════════════════
function AdminTechs({user,toast}){
  const [techs,setTechs]=useState(TDB.techs.all());
  const [modal,setModal]=useState(null);
  const [form,setForm]=useState({name:"",phone:"",username:"",password:""});
  const rf=()=>setTechs(TDB.techs.all());

  const add=()=>{
    if(!form.name.trim()||!form.username.trim()||!form.password.trim()){toast("أكمل الحقول *","error");return;}
    if(TDB.users.exists(form.username.trim())){toast("اسم المستخدم موجود","error");return;}
    const tid=TDB.nid("techs"),uid=TDB.nid("users");
    TDB.techs.add({id:tid,name:form.name.trim(),phone:form.phone.trim(),createdAt:now()});
    TDB.users.add({id:uid,username:form.username.trim(),passwordHash:hashPw(form.password.trim()),techId:tid,createdAt:now()});
    ADB.audit(user.displayName||"admin","إضافة فني",form.name.trim());
    rf();setModal(null);setForm({name:"",phone:"",username:"",password:""});
    toast("✅ تم إضافة الفني");
  };

  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{fontWeight:800,fontSize:18}}>👷 الفنيين</div>
        <Btn onClick={()=>setModal("add")} color={C.green} size="sm" icon="+">إضافة فني</Btn>
      </div>
      {techs.length===0?<div style={{color:C.muted,textAlign:"center",padding:50,background:C.bg2,borderRadius:16}}>لا يوجد فنيين بعد</div>
      :techs.map(tech=>{
        const tu=TDB.users.byTech(tech.id);
        const bals=TDB.fullBalances(tech.id);
        const lowC=bals.filter(b=>b.balance>=0&&b.balance<=b.threshold).length;
        return(
          <Card key={tech.id} style={{marginBottom:10,padding:"14px 16px"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div>
                <div style={{fontWeight:700,fontSize:16}}>{tech.name}</div>
                {tech.phone&&<div style={{color:C.muted,fontSize:12}}>📞 {tech.phone}</div>}
                <div style={{display:"flex",gap:6,marginTop:5,flexWrap:"wrap"}}>
                  <Badge color={C.blue} small>👤 {tu?.username||"—"}</Badge>
                  <Badge color={C.purple} small>{bals.length} مادة</Badge>
                  {lowC>0&&<Badge color={C.amber} small>⚠ {lowC}</Badge>}
                </div>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:5}}>
                <Btn size="sm" color={C.blue} onClick={()=>setModal({type:"bal",tech})}>رصيد</Btn>
                <Btn size="sm" color={C.purple} onClick={()=>setModal({type:"pw",tech,tu})}>🔑</Btn>
                <Btn size="sm" color={C.red} onClick={()=>{if(confirm(`حذف ${tech.name}؟`)){TDB.techs.delete(tech.id);ADB.audit(user.displayName||"admin","حذف فني",tech.name);rf();toast("تم الحذف");}}}>🗑</Btn>
              </div>
            </div>
          </Card>
        );
      })}

      <Modal open={modal==="add"} onClose={()=>setModal(null)} title="➕ إضافة فني جديد">
        <div style={{background:`${C.green}12`,border:`1px solid ${C.green}30`,borderRadius:10,padding:"9px 14px",marginBottom:14,fontSize:12,color:C.green}}>ℹ سيُحفظ الحساب في قاعدة بيانات الفنيين</div>
        <Input label="اسم الفني *" value={form.name} onChange={v=>setForm({...form,name:v})} placeholder="محمد علي"/>
        <Input label="رقم الهاتف" value={form.phone} onChange={v=>setForm({...form,phone:v})} placeholder="07701234567"/>
        <Divider/>
        <Input label="اسم المستخدم *" value={form.username} onChange={v=>setForm({...form,username:v})} placeholder="tech1"/>
        <Input label="كلمة المرور *" type="password" value={form.password} onChange={v=>setForm({...form,password:v})} placeholder="••••••"/>
        <Btn onClick={add} color={C.green} full style={{marginTop:8}}>حفظ وإنشاء الحساب ✓</Btn>
      </Modal>

      <Modal open={modal?.type==="bal"} onClose={()=>setModal(null)} title={`📊 رصيد — ${modal?.tech?.name}`}>
        {modal?.tech&&(()=>{const b=TDB.fullBalances(modal.tech.id);return b.length===0?<div style={{color:C.muted,textAlign:"center",padding:24}}>لا توجد مواد مسلّمة</div>:b.map((x,i)=><BalRow key={i} b={x}/>);})()}
      </Modal>

      <Modal open={modal?.type==="pw"} onClose={()=>setModal(null)} title={`🔑 كلمة مرور — ${modal?.tech?.name}`}>
        {modal?.tu&&<ResetPw tu={modal.tu} onDone={()=>{setModal(null);ADB.audit(user.displayName||"admin","تغيير كلمة مرور فني",modal.tech?.name||"");toast("✅ تم التغيير");}}/>}
      </Modal>
    </div>
  );
}

function ResetPw({tu,onDone}){
  const [pw,setPw]=useState("");
  return(<>
    <div style={{color:C.muted,fontSize:12,marginBottom:12}}>المستخدم: <strong style={{color:C.text}}>{tu.username}</strong></div>
    <Input label="كلمة المرور الجديدة *" type="password" value={pw} onChange={setPw} placeholder="••••••"/>
    <Btn onClick={()=>{if(pw.length<4){alert("قصيرة جداً");return;}TDB.users.changePw(tu.id,pw);onDone();}} color={C.purple} full style={{marginTop:8}}>حفظ ✓</Btn>
  </>);
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — ITEMS (مع صور + تعديل + حذف)
// ═══════════════════════════════════════════════════════════
function AdminItems({user,toast}){
  const [items,setItems]=useState(ADB.items.all());
  const [modal,setModal]=useState(null);
  const [editing,setEditing]=useState(null);
  const [form,setForm]=useState({name:"",unit:"قطعة",category:"شبكة",threshold:"3",image:null});
  const [search,setSearch]=useState("");
  const rf=()=>setItems(ADB.items.all());

  const cats=["شبكة","أجهزة","كابلات","ملحقات","أخرى"];

  const save=()=>{
    if(!form.name.trim()){toast("أدخل اسم المعدة","error");return;}
    const it={name:form.name.trim(),unit:form.unit.trim()||"قطعة",category:form.category,threshold:parseInt(form.threshold)||3,image:form.image};
    if(editing){
      ADB.items.update({...editing,...it});
      ADB.audit(user.displayName||"admin","تعديل معدة",form.name);
      toast("✅ تم التحديث");
    } else {
      if(ADB.items.all().find(i=>i.name===it.name)){toast("المعدة موجودة","error");return;}
      ADB.items.add({id:ADB.nid("items"),...it});
      ADB.audit(user.displayName||"admin","إضافة معدة",form.name);
      toast("✅ تمت الإضافة");
    }
    rf();setModal(null);setEditing(null);setForm({name:"",unit:"قطعة",category:"شبكة",threshold:"3",image:null});
  };

  const openEdit=it=>{setEditing(it);setForm({name:it.name,unit:it.unit,category:it.category||"شبكة",threshold:String(it.threshold),image:it.image||null});setModal("form");};

  const filtered=items.filter(it=>it.name.includes(search)||it.category?.includes(search));

  const catColors={"شبكة":C.blue,"أجهزة":C.purple,"كابلات":C.cyan,"ملحقات":C.amber,"أخرى":C.muted};

  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <div style={{fontWeight:800,fontSize:18}}>⚙️ المعدات</div>
        <Btn onClick={()=>{setEditing(null);setForm({name:"",unit:"قطعة",category:"شبكة",threshold:"3",image:null});setModal("form");}} color={C.green} size="sm" icon="+">إضافة</Btn>
      </div>

      <Input value={search} onChange={setSearch} placeholder="🔍 بحث في المعدات..."/>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:9}}>
        {filtered.map(it=>(
          <Card key={it.id} style={{padding:0,overflow:"hidden"}}>
            {it.image?<img src={it.image} style={{width:"100%",height:90,objectFit:"cover"}} alt=""/>
            :<div style={{height:90,background:C.bg3,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28}}>📦</div>}
            <div style={{padding:"10px 12px"}}>
              <div style={{fontWeight:700,fontSize:13,marginBottom:3}}>{it.name}</div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                <Badge color={catColors[it.category]||C.muted} small>{it.category||"—"}</Badge>
                <span style={{color:C.muted,fontSize:11}}>{it.unit}</span>
              </div>
              <div style={{color:C.muted,fontSize:11,marginBottom:8}}>تنبيه: {it.threshold}</div>
              <div style={{display:"flex",gap:5}}>
                <Btn size="sm" color={C.blue} onClick={()=>openEdit(it)} style={{flex:1,fontSize:11,padding:"5px 8px"}}>تعديل</Btn>
                <Btn size="sm" color={C.red} onClick={()=>{if(confirm(`حذف ${it.name}؟`)){ADB.items.delete(it.id);ADB.audit(user.displayName||"admin","حذف معدة",it.name);rf();toast("تم الحذف");}}} style={{padding:"5px 10px",fontSize:11}}>🗑</Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={modal==="form"} onClose={()=>setModal(null)} title={editing?"تعديل المعدة":"إضافة معدة جديدة"}>
        <Input label="اسم المعدة *" value={form.name} onChange={v=>setForm({...form,name:v})} placeholder="فيش RJ45"/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Input label="الوحدة" value={form.unit} onChange={v=>setForm({...form,unit:v})} placeholder="قطعة"/>
          <Input label="حد التنبيه" type="number" value={form.threshold} onChange={v=>setForm({...form,threshold:v})} placeholder="3"/>
        </div>
        <Sel label="الصنف" value={form.category} onChange={v=>setForm({...form,category:v})} options={cats.map(c=>({value:c,label:c}))}/>
        <ImagePicker label="صورة المعدة (اختياري)" value={form.image} onChange={v=>setForm({...form,image:v})}/>
        <Btn onClick={save} color={C.green} full style={{marginTop:8}}>{editing?"حفظ التعديل ✓":"إضافة ✓"}</Btn>
      </Modal>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — RECEIPT
// ═══════════════════════════════════════════════════════════
function AdminReceipt({user,toast}){
  const techs=TDB.techs.all(),items=ADB.items.all();
  const [tid,setTid]=useState("");const [iid,setIid]=useState("");
  const [qty,setQty]=useState(1);const [notes,setNotes]=useState("");
  const [ok,setOk]=useState("");
  const [hist,setHist]=useState(ADB.receipts.all());

  const submit=()=>{
    if(!tid||!iid){toast("اختر الفني والمادة","error");return;}
    const tech=TDB.techs.find(tid),item=ADB.items.find(iid);
    const r={id:ADB.nid("receipts"),techId:Number(tid),itemId:Number(iid),quantity:qty,notes,adminId:user.id,createdAt:now()};
    ADB.receipts.add(r);
    ADB.audit(user.displayName||"admin","تسليم مادة",`${qty} ${item.unit} → ${tech.name}`);
    setHist(ADB.receipts.all());
    setOk(`✅ تم تسليم ${qty} ${item.unit} للفني ${tech.name} — ${r.createdAt}`);
    setQty(1);setNotes("");toast("✅ تم تسجيل التسليم");
  };

  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14}}>📦 تسليم معدات</div>
      <Card style={{padding:16,marginBottom:14}}>
        <Sel label="الفني" value={tid} onChange={setTid} options={[{value:"",label:"اختر الفني..."}, ...techs.map(t=>({value:t.id,label:t.name}))]}/>
        <Sel label="المادة" value={iid} onChange={setIid} options={[{value:"",label:"اختر المادة..."}, ...items.map(i=>({value:i.id,label:`${i.name} (${i.unit})`}))]}/>
        {tid&&iid&&<div style={{color:C.blue,fontSize:12,marginBottom:10}}>الرصيد الحالي: {TDB.balance(Number(tid),Number(iid))} {ADB.items.find(iid)?.unit}</div>}
        <div style={{marginBottom:14}}><div style={{color:C.muted,fontSize:11,marginBottom:6}}>الكمية</div><QtyPicker value={qty} onChange={setQty}/></div>
        <Input label="ملاحظة" value={notes} onChange={setNotes} placeholder="اختياري..."/>
        {ok&&<div style={{background:`${C.green}15`,border:`1px solid ${C.green}40`,borderRadius:10,padding:"9px 14px",color:C.green,fontSize:12,marginBottom:10}}>{ok}</div>}
        <Btn onClick={submit} color={C.green} full size="lg">✅ تسجيل التسليم</Btn>
      </Card>

      <div style={{fontWeight:700,fontSize:13,color:C.muted,marginBottom:10}}>سجل التسليمات ({hist.length})</div>
      {[...hist].reverse().map((r,i)=>{
        const tech=TDB.techs.find(r.techId),item=ADB.items.find(r.itemId);
        return(<div key={i} style={{background:C.bg3,borderRadius:12,padding:"11px 14px",marginBottom:8}}>
          <div style={{display:"flex",justifyContent:"space-between"}}>
            <div><span style={{color:C.green,fontWeight:700}}>👷 {tech?.name||"—"}</span><span style={{color:C.muted,fontSize:12}}> — {item?.name||"—"}</span></div>
            <span style={{fontFamily:"'JetBrains Mono',monospace",color:C.green,fontWeight:700}}>{r.quantity} {item?.unit}</span>
          </div>
          {r.notes&&<div style={{color:C.muted,fontSize:11,marginTop:2}}>📝 {r.notes}</div>}
          <div style={{color:C.muted,fontSize:10,marginTop:4}}>🕐 {r.createdAt}</div>
        </div>);
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — HISTORY
// ═══════════════════════════════════════════════════════════
function AdminHistory(){
  const [filter,setFilter]=useState("all");
  const all=[
    ...ADB.receipts.all().map(r=>({...r,type:"تسليم",techName:(TDB.techs.find(r.techId)||{}).name||"—",itemName:(ADB.items.find(r.itemId)||{}).name||"—",unit:(ADB.items.find(r.itemId)||{}).unit||""})),
    ...TDB.expenses.all().map(e=>({...e,type:"صرفية",techName:(TDB.techs.find(e.techId)||{}).name||"—",itemName:(ADB.items.find(e.itemId)||{}).name||"—",unit:(ADB.items.find(e.itemId)||{}).unit||""})),
  ].sort((a,b)=>b.createdAt>a.createdAt?1:-1);
  const list=filter==="all"?all:filter==="r"?all.filter(o=>o.type==="تسليم"):all.filter(o=>o.type==="صرفية");
  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:12}}>📋 سجل العمليات</div>
      <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
        {[["all","الكل"],["r","تسليمات"],["e","صرفيات"]].map(([v,l])=>(
          <button key={v} onClick={()=>setFilter(v)} style={{padding:"6px 18px",borderRadius:20,border:"none",fontSize:12,cursor:"pointer",background:filter===v?C.blue:C.bg3,color:filter===v?"#fff":C.muted,fontWeight:filter===v?700:400}}>
            {l} {filter===v&&`(${list.length})`}
          </button>
        ))}
      </div>
      {list.length===0?<div style={{color:C.muted,textAlign:"center",padding:50}}>لا توجد عمليات</div>
      :list.map((op,i)=><OpsRow key={i} op={op}/>)}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — REPORTS
// ═══════════════════════════════════════════════════════════
function AdminReports({toast}){
  const [tab,setTab]=useState("overview");
  const techs=TDB.techs.all();
  const expenses=TDB.expenses.all(),receipts=ADB.receipts.all();

  const techStats=techs.map(t=>{
    const b=TDB.fullBalances(t.id);
    return{id:t.id,name:t.name,received:b.reduce((s,x)=>s+x.received,0),spent:b.reduce((s,x)=>s+x.spent,0),items:b.length,low:b.filter(x=>x.balance>=0&&x.balance<=x.threshold).length};
  });

  const usageMap={};
  expenses.forEach(e=>{const it=ADB.items.find(e.itemId);if(!it)return;usageMap[e.itemId]=(usageMap[e.itemId]||{name:it.name,unit:it.unit,total:0});usageMap[e.itemId].total+=e.quantity;});
  const topItems=Object.values(usageMap).sort((a,b)=>b.total-a.total);

  const days14=[...Array(14)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-13+i);return d.toISOString().slice(0,10);});
  const lineData=days14.map(d=>({day:d.slice(5),قيمة:expenses.filter(e=>e.createdAt.startsWith(d)||e.createdAt.includes(d.replace(/-/g,"/"))).reduce((s,e)=>s+e.quantity,0)}));

  const exportTxt=()=>{
    let t=`تقرير مخزون مكتب الإنترنت\n${today()}\n${"═".repeat(38)}\n\n`;
    t+=`الفنيين:\n`;techStats.forEach(x=>{t+=`${x.name}: استلم ${x.received} | صرف ${x.spent} | ${x.items} مادة\n`;});
    t+=`\nأكثر المواد:\n`;topItems.slice(0,10).forEach((x,i)=>{t+=`${i+1}. ${x.name}: ${x.total} ${x.unit}\n`;});
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"text/plain"}));a.download=`report_${today()}.txt`;a.click();
    toast("✅ تم تصدير التقرير");
  };

  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
        <div style={{fontWeight:800,fontSize:18}}>📊 التقارير</div>
        <Btn onClick={exportTxt} color={C.purple} size="sm" icon="⬇">تصدير</Btn>
      </div>

      <div style={{display:"flex",gap:4,background:C.bg2,borderRadius:13,padding:4,marginBottom:16,border:`1px solid ${C.border}`}}>
        {[["overview","نظرة عامة"],["techs","الفنيين"],["items","المواد"],["trend","الاتجاه"]].map(([v,l])=>(
          <button key={v} onClick={()=>setTab(v)} style={{flex:1,padding:"9px 2px",borderRadius:10,border:"none",cursor:"pointer",background:tab===v?C.bg4:"transparent",color:tab===v?C.text:C.muted,fontWeight:tab===v?700:400,fontSize:12}}>
            {l}
          </button>
        ))}
      </div>

      {tab==="overview"&&(
        <div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
            {[["📦","إجمالي تسليمات",receipts.length,C.green],["🔧","إجمالي صرفيات",expenses.length,C.amber],
              ["👷","الفنيين",techs.length,C.blue],["⚙️","المعدات",ADB.items.all().length,C.purple]].map(([ic,l,v,c])=>(
              <Card key={l} style={{padding:"14px 16px"}} glow={c}>
                <div style={{fontSize:20}}>{ic}</div>
                <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:26,color:c,fontWeight:700}}>{v}</div>
                <div style={{color:C.muted,fontSize:11}}>{l}</div>
              </Card>
            ))}
          </div>
          <Card style={{padding:"16px 12px"}}>
            <div style={{fontWeight:700,fontSize:12,color:C.muted,marginBottom:10}}>الكميات المصروفة — آخر 14 يوم</div>
            <ResponsiveContainer width="100%" height={140}>
              <LineChart data={lineData}>
                <XAxis dataKey="day" tick={{fill:C.muted,fontSize:9}} axisLine={false} tickLine={false}/>
                <YAxis tick={{fill:C.muted,fontSize:9}} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{background:C.bg3,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12}}/>
                <Line type="monotone" dataKey="قيمة" stroke={C.amber} strokeWidth={2.5} dot={false}/>
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </div>
      )}

      {tab==="techs"&&(
        techStats.length===0?<div style={{color:C.muted,textAlign:"center",padding:50}}>لا يوجد فنيين</div>
        :techStats.map((t,i)=>(
          <Card key={i} style={{padding:"14px 16px",marginBottom:10}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
              <div style={{fontWeight:700,fontSize:15}}>👷 {t.name}</div>
              {t.low>0&&<Badge color={C.amber} small>⚠ {t.low}</Badge>}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
              {[["استلم",t.received,C.blue],["صرف",t.spent,C.amber],["أنواع",t.items,C.purple]].map(([l,v,c])=>(
                <div key={l} style={{background:C.bg3,borderRadius:10,padding:"9px",textAlign:"center"}}>
                  <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:20,color:c,fontWeight:700}}>{v}</div>
                  <div style={{color:C.muted,fontSize:10}}>{l}</div>
                </div>
              ))}
            </div>
          </Card>
        ))
      )}

      {tab==="items"&&(
        <>
          <Card style={{padding:"16px 12px",marginBottom:14}}>
            <div style={{fontWeight:700,fontSize:12,color:C.muted,marginBottom:10}}>أكثر المواد استخداماً</div>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={topItems.slice(0,6).map(x=>({name:x.name.slice(0,8),total:x.total}))} layout="vertical">
                <XAxis type="number" tick={{fill:C.muted,fontSize:9}} axisLine={false} tickLine={false}/>
                <YAxis type="category" dataKey="name" tick={{fill:C.muted,fontSize:9}} width={60} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{background:C.bg3,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12}}/>
                <Bar dataKey="total" radius={[0,4,4,0]}>
                  {topItems.slice(0,6).map((_,i)=><Cell key={i} fill={C.chart[i]}/>)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          {topItems.map((it,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:12,background:C.bg3,borderRadius:12,padding:"11px 14px",marginBottom:7}}>
              <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:18,fontWeight:700,color:C.chart[i]||C.muted,width:30,textAlign:"center"}}>#{i+1}</div>
              <div style={{flex:1}}><div style={{fontWeight:600}}>{it.name}</div></div>
              <div style={{fontFamily:"'JetBrains Mono',monospace",color:C.amber,fontWeight:700,fontSize:16}}>{it.total} {it.unit}</div>
            </div>
          ))}
        </>
      )}

      {tab==="trend"&&(
        <Card style={{padding:"16px 12px"}}>
          <div style={{fontWeight:700,fontSize:12,color:C.muted,marginBottom:12}}>اتجاه الاستهلاك اليومي</div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={lineData}>
              <XAxis dataKey="day" tick={{fill:C.muted,fontSize:9}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:C.muted,fontSize:9}} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{background:C.bg3,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12}}/>
              <Line type="monotone" dataKey="قيمة" stroke={C.blue} strokeWidth={3} dot={{fill:C.blue,r:3}} activeDot={{r:6}}/>
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — AUDIT LOG
// ═══════════════════════════════════════════════════════════
function AdminAudit(){
  const log=ADB.g("auditLog")||[];
  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14}}>🔍 سجل التدقيق</div>
      <div style={{color:C.muted,fontSize:12,marginBottom:14}}>كل عملية إضافة / تعديل / حذف مع اسم من قام بها والوقت</div>
      {log.length===0?<div style={{color:C.muted,textAlign:"center",padding:50}}>لا توجد سجلات بعد</div>
      :log.map((entry,i)=>(
        <div key={i} style={{background:C.bg3,borderRadius:12,padding:"11px 14px",marginBottom:7,borderLeft:`3px solid ${C.blue}`}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <Badge color={C.blue} small>{entry.action}</Badge>
              <span style={{fontWeight:600,fontSize:13}}>{entry.detail}</span>
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:C.muted}}>
            <span>👤 {entry.actor}</span>
            <span>🕐 {entry.at}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ADMIN — VIEWERS
// ═══════════════════════════════════════════════════════════
function AdminViewers({user,toast}){
  const [viewers,setViewers]=useState(ADB.viewers.all());
  const [modal,setModal]=useState(false);
  const [form,setForm]=useState({username:"",password:"",displayName:""});
  const rf=()=>setViewers(ADB.viewers.all());

  const add=()=>{
    if(!form.username.trim()||!form.password.trim()){toast("أكمل الحقول","error");return;}
    if(ADB.viewers.exists(form.username.trim())){toast("اسم المستخدم موجود","error");return;}
    ADB.viewers.add({id:ADB.nid("viewers"),username:form.username.trim(),passwordHash:hashPw(form.password.trim()),displayName:form.displayName.trim()||form.username.trim(),role:"viewer",createdAt:now()});
    ADB.audit(user.displayName||"admin","إضافة viewer",form.username);
    rf();setModal(false);setForm({username:"",password:"",displayName:""});
    toast("✅ تم إنشاء حساب المشاهد");
  };

  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
        <div style={{fontWeight:800,fontSize:18}}>👁 المشاهدين</div>
        <Btn onClick={()=>setModal(true)} color={C.purple} size="sm" icon="+">إضافة</Btn>
      </div>
      <div style={{background:`${C.purple}15`,border:`1px solid ${C.purple}40`,borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:12,color:C.purple}}>
        👁 صلاحية المشاهد: عرض فقط بدون أي تعديل أو إضافة
      </div>
      {viewers.length===0?<div style={{color:C.muted,textAlign:"center",padding:50,background:C.bg2,borderRadius:16}}>لا يوجد مشاهدين</div>
      :viewers.map(v=>(
        <Card key={v.id} style={{padding:"12px 16px",marginBottom:9}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              <div style={{fontWeight:700}}>{v.displayName||v.username}</div>
              <div style={{color:C.muted,fontSize:12}}>@{v.username}</div>
              <div style={{color:C.muted,fontSize:11}}>{v.createdAt}</div>
            </div>
            <div style={{display:"flex",gap:6}}>
              <Badge color={C.purple} small>👁 viewer</Badge>
              <Btn size="sm" color={C.red} onClick={()=>{if(confirm(`حذف ${v.username}؟`)){ADB.viewers.delete(v.id);ADB.audit(user.displayName||"admin","حذف viewer",v.username);rf();toast("تم الحذف");}}}>🗑</Btn>
            </div>
          </div>
        </Card>
      ))}
      <Modal open={modal} onClose={()=>setModal(false)} title="👁 إضافة مشاهد">
        <Input label="الاسم (اختياري)" value={form.displayName} onChange={v=>setForm({...form,displayName:v})} placeholder="مدير المبيعات"/>
        <Input label="اسم المستخدم *" value={form.username} onChange={v=>setForm({...form,username:v})} placeholder="viewer1"/>
        <Input label="كلمة المرور *" type="password" value={form.password} onChange={v=>setForm({...form,password:v})} placeholder="••••••"/>
        <div style={{background:`${C.purple}12`,border:`1px solid ${C.purple}30`,borderRadius:9,padding:"8px 12px",marginBottom:12,fontSize:11,color:C.purple}}>
          هذا الحساب يرى جميع البيانات لكن لا يستطيع التعديل
        </div>
        <Btn onClick={add} color={C.purple} full style={{marginTop:4}}>إنشاء الحساب ✓</Btn>
      </Modal>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  TECH SCREENS
// ═══════════════════════════════════════════════════════════
function TechDash({user}){
  const [bals,setBals]=useState([]);
  useEffect(()=>{setBals(TDB.fullBalances(user.techId));},[user.techId]);
  const low=bals.filter(b=>b.balance>=0&&b.balance<=b.threshold);
  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{color:C.muted,fontSize:12}}>مرحباً</div>
      <div style={{fontWeight:800,fontSize:20,marginBottom:14}}>{user.techName} 👷</div>
      {low.length>0&&<div style={{background:`${C.amber}15`,border:`1px solid ${C.amber}40`,borderRadius:13,padding:"12px 14px",marginBottom:14}}>
        <div style={{color:C.amber,fontWeight:700,marginBottom:6}}>⚠ {low.length} مادة قاربت النفاذ</div>
        {low.map((a,i)=><div key={i} style={{color:C.muted,fontSize:12}}>• {a.name}: {a.balance} {a.unit}</div>)}
      </div>}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
        <Card style={{padding:"14px 16px"}} glow={C.blue}><div style={{fontSize:22}}>📦</div><div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:24,color:C.blue,fontWeight:700}}>{bals.length}</div><div style={{color:C.muted,fontSize:11}}>أنواع المواد</div></Card>
        <Card style={{padding:"14px 16px"}} glow={C.green}><div style={{fontSize:22}}>🔢</div><div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:24,color:C.green,fontWeight:700}}>{bals.reduce((s,b)=>s+b.balance,0)}</div><div style={{color:C.muted,fontSize:11}}>إجمالي الرصيد</div></Card>
      </div>
      <div style={{fontWeight:700,fontSize:13,color:C.muted,marginBottom:10}}>رصيد موادي</div>
      {bals.length===0?<Card style={{padding:40,textAlign:"center"}}><div style={{color:C.muted}}>لا توجد مواد مسلّمة لك بعد</div></Card>
      :bals.map((b,i)=><BalRow key={i} b={b}/>)}
    </div>
  );
}

function TechExpense({user,toast}){
  const [bals,setBals]=useState([]);
  const [selIdx,setSelIdx]=useState(0);
  const [qty,setQty]=useState(1);
  const [location,setLocation]=useState(null);
  const [notes,setNotes]=useState("");
  const [subName,setSubName]=useState("");
  const [subUser,setSubUser]=useState("");
  const [workImg,setWorkImg]=useState(null);
  const [ok,setOk]=useState("");

  const load=useCallback(()=>{setBals(TDB.fullBalances(user.techId).filter(b=>b.balance>0));setSelIdx(0);setQty(1);},[user.techId]);
  useEffect(()=>{load();},[load]);
  const sel=bals[selIdx];

  const submit=()=>{
    if(!sel){toast("لا توجد مواد في رصيدك","error");return;}
    if(qty>sel.balance){toast(`رصيد غير كافٍ. المتبقي: ${sel.balance} ${sel.unit}`,"error");return;}
    const e={id:TDB.nid("expenses"),techId:user.techId,itemId:sel.id,quantity:qty,location,notes,subscriberName:subName,subscriberUser:subUser,workImage:workImg,createdAt:now()};
    TDB.expenses.add(e);
    ADB.audit(user.techName||"tech","صرفية",`${qty} ${sel.unit} من ${sel.name}`);
    const nb=sel.balance-qty;
    setOk(`✅ تم صرف ${qty} ${sel.unit} — المتبقي: ${nb} — ${e.createdAt}`);
    toast("✅ تم تسجيل الصرفية");
    setQty(1);setLocation(null);setNotes("");setSubName("");setSubUser("");setWorkImg(null);load();
  };

  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14}}>🔧 تسجيل صرفية</div>
      {bals.length===0?<Card style={{padding:50,textAlign:"center"}}><div style={{color:C.muted}}>لا توجد مواد في رصيدك</div></Card>
      :<Card style={{padding:16,marginBottom:14}}>
        <div style={{color:C.muted,fontSize:11,marginBottom:8}}>اختر المادة</div>
        <div style={{display:"flex",flexDirection:"column",gap:7,marginBottom:16}}>
          {bals.map((b,i)=>(
            <div key={i} onClick={()=>{setSelIdx(i);setQty(1);}} style={{background:i===selIdx?`${C.blue}22`:C.bg3,border:`1px solid ${i===selIdx?C.blue:C.border}`,borderRadius:11,padding:"11px 14px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",transition:"all .15s"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                {ADB.items.find(b.id)?.image&&<img src={ADB.items.find(b.id).image} style={{width:36,height:36,borderRadius:7,objectFit:"cover"}} alt=""/>}
                <span style={{fontWeight:i===selIdx?700:400}}>{b.name}</span>
              </div>
              <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,color:b.balance<=b.threshold?C.amber:C.green}}>{b.balance} {b.unit}</span>
            </div>
          ))}
        </div>
        {sel&&<>
          <div style={{marginBottom:14}}><div style={{color:C.muted,fontSize:11,marginBottom:6}}>الكمية (متاح: {sel.balance} {sel.unit})</div><QtyPicker value={qty} onChange={setQty} max={sel.balance}/></div>
          <Divider/>
          <div style={{fontWeight:700,fontSize:13,color:C.muted,marginBottom:10}}>بيانات المشترك</div>
          <Input label="اسم المشترك *" value={subName} onChange={setSubName} placeholder="اسم العميل"/>
          <Input label="يوزر المشترك" value={subUser} onChange={setSubUser} placeholder="@username"/>
          <Divider/>
          <GPSButton onLocation={setLocation}/>
          <Input label="ملاحظة" value={notes} onChange={setNotes} placeholder="وصف العمل..."/>
          <ImagePicker label="صورة العمل (اختياري)" value={workImg} onChange={setWorkImg}/>
        </>}
        {ok&&<div style={{background:`${C.green}15`,border:`1px solid ${C.green}40`,borderRadius:10,padding:"9px 14px",color:C.green,fontSize:12,marginBottom:12}}>{ok}</div>}
        <Btn onClick={submit} color={C.amber} full size="lg" style={{letterSpacing:.3}}>✅  Submit — تسجيل الصرفية</Btn>
      </Card>}
    </div>
  );
}

function TechHistory({user}){
  const [tab,setTab]=useState("exp");
  const exp=TDB.expenses.byTech(user.techId).reverse().map(e=>({...e,type:"صرفية",techName:user.techName,itemName:(ADB.items.find(e.itemId)||{}).name||"—",unit:(ADB.items.find(e.itemId)||{}).unit||""}));
  const rec=ADB.receipts.byTech(user.techId).reverse().map(r=>({...r,type:"تسليم",techName:user.techName,itemName:(ADB.items.find(r.itemId)||{}).name||"—",unit:(ADB.items.find(r.itemId)||{}).unit||""}));
  const list=tab==="exp"?exp:rec;
  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:12}}>📋 سجلي</div>
      <div style={{display:"flex",gap:4,background:C.bg2,borderRadius:13,padding:4,marginBottom:14,border:`1px solid ${C.border}`}}>
        {[["exp",`صرفياتي (${exp.length})`],["rec",`ما استلمت (${rec.length})`]].map(([v,l])=>(
          <button key={v} onClick={()=>setTab(v)} style={{flex:1,padding:"9px 0",borderRadius:10,border:"none",cursor:"pointer",background:tab===v?C.bg4:"transparent",color:tab===v?C.text:C.muted,fontWeight:tab===v?700:400,fontSize:13}}>
            {l}
          </button>
        ))}
      </div>
      {list.length===0?<div style={{color:C.muted,textAlign:"center",padding:50}}>لا توجد سجلات</div>
      :list.map((op,i)=><OpsRow key={i} op={op}/>)}
    </div>
  );
}

function TechProfile({user,onLogout,toast}){
  const [pwM,setPwM]=useState(false);const [pw,setPw]=useState("");const [pw2,setPw2]=useState("");
  const bals=TDB.fullBalances(user.techId);
  const tech=TDB.techs.find(user.techId);
  const changePw=()=>{if(pw!==pw2){toast("غير متطابقتان","error");return;}if(pw.length<4){toast("قصيرة جداً","error");return;}TDB.users.changePw(user.id,pw);setPwM(false);setPw("");setPw2("");toast("✅ تم التغيير");};
  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14}}>👤 ملفي</div>
      <Card style={{padding:20,marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:14}}>
          <div style={{width:54,height:54,borderRadius:"50%",background:`linear-gradient(135deg,${C.greenD},${C.green})`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26}}>👷</div>
          <div><div style={{fontWeight:800,fontSize:17}}>{user.techName}</div><div style={{color:C.muted,fontSize:12}}>@{user.username}</div>{tech?.phone&&<div style={{color:C.muted,fontSize:12}}>📞 {tech.phone}</div>}</div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
          <div style={{background:C.bg3,borderRadius:10,padding:"10px 12px"}}><div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:20,color:C.blue,fontWeight:700}}>{bals.length}</div><div style={{color:C.muted,fontSize:11}}>أنواع المواد</div></div>
          <div style={{background:C.bg3,borderRadius:10,padding:"10px 12px"}}><div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:20,color:C.green,fontWeight:700}}>{TDB.expenses.byTech(user.techId).length}</div><div style={{color:C.muted,fontSize:11}}>صرفيات</div></div>
        </div>
      </Card>
      <Card style={{padding:14,marginBottom:12}}>
        <div style={{color:C.muted,fontSize:11,fontWeight:700,marginBottom:8}}>صلاحياتي</div>
        {[["✅",C.green,"عرض رصيدي"],["✅",C.green,"تسجيل صرفية مع GPS وصورة"],["✅",C.green,"عرض سجلي"],["🚫",C.red,"تعديل المعدات"],["🚫",C.red,"تسليم مواد"]].map(([ic,c,t],i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:8,fontSize:12,color:c,marginBottom:4}}><span>{ic}</span><span>{t}</span></div>
        ))}
      </Card>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        <Btn onClick={()=>setPwM(true)} color={C.purple} full icon="🔑">تغيير كلمة المرور</Btn>
        <Btn onClick={onLogout} color={C.red} full outline icon="⬅">تسجيل خروج</Btn>
      </div>
      <Modal open={pwM} onClose={()=>setPwM(false)} title="🔑 تغيير كلمة المرور">
        <Input label="الجديدة *" type="password" value={pw} onChange={setPw} placeholder="••••••"/>
        <Input label="تأكيد *" type="password" value={pw2} onChange={setPw2} placeholder="••••••"/>
        <Btn onClick={changePw} color={C.purple} full style={{marginTop:8}}>حفظ ✓</Btn>
      </Modal>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  VIEWER SCREENS
// ═══════════════════════════════════════════════════════════
function ViewerApp({user,onLogout}){
  const [page,setPage]=useState("dash");
  const tabs=[{id:"dash",icon:"🏠",label:"نظرة عامة"},{id:"hist",icon:"📋",label:"السجل"},{id:"items",icon:"⚙️",label:"المعدات"}];
  const color=C.purple;

  const renderPage=()=>{
    if(page==="dash") return <ViewerDash/>;
    if(page==="hist") return <AdminHistory/>;
    if(page==="items") return <ViewerItems/>;
  };

  return(
    <>
      <div style={{position:"sticky",top:0,zIndex:50,background:C.bg2,borderBottom:`1px solid ${C.border}`,padding:"11px 16px",maxWidth:500,margin:"0 auto",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}><Dot c={color} pulse/><span style={{fontWeight:700,fontSize:14}}>🛰 Space Link</span></div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          <Badge color={color} small>👁 Viewer</Badge>
          <button onClick={onLogout} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:12}}>خروج</button>
        </div>
      </div>
      <div style={{maxWidth:500,margin:"0 auto",paddingBottom:80}}>{renderPage()}</div>
      <div style={{position:"fixed",bottom:0,left:0,right:0,maxWidth:500,margin:"0 auto",background:C.bg2,borderTop:`1px solid ${C.border}`,display:"flex",zIndex:100,paddingBottom:"env(safe-area-inset-bottom,0)"}}>
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setPage(t.id)} style={{flex:1,padding:"10px 4px 8px",background:"transparent",border:"none",display:"flex",flexDirection:"column",alignItems:"center",gap:2,cursor:"pointer"}}>
            <span style={{fontSize:20}}>{t.icon}</span>
            <span style={{fontSize:10,color:page===t.id?color:C.muted,fontWeight:page===t.id?700:400}}>{t.label}</span>
            {page===t.id&&<div style={{width:16,height:2,borderRadius:1,background:color}}/>}
          </button>
        ))}
      </div>
    </>
  );
}

function ViewerDash(){
  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14}}>📊 نظرة عامة — Viewer</div>
      <div style={{background:`${C.purple}15`,border:`1px solid ${C.purple}40`,borderRadius:12,padding:"10px 14px",marginBottom:14,fontSize:12,color:C.purple}}>
        👁 وضع المشاهدة فقط — لا يمكنك التعديل أو الإضافة
      </div>
      <AdminDash/>
    </div>
  );
}

function ViewerItems(){
  const items=ADB.items.all();
  return(
    <div className="page" style={{padding:"18px 14px"}}>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14}}>⚙️ قائمة المعدات</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:9}}>
        {items.map(it=>(
          <Card key={it.id} style={{padding:0,overflow:"hidden"}}>
            {it.image?<img src={it.image} style={{width:"100%",height:80,objectFit:"cover"}} alt=""/>
            :<div style={{height:80,background:C.bg3,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24}}>📦</div>}
            <div style={{padding:"9px 11px"}}>
              <div style={{fontWeight:700,fontSize:13}}>{it.name}</div>
              <div style={{color:C.muted,fontSize:11}}>{it.unit} · {it.category}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
//  ROOT
// ═══════════════════════════════════════════════════════════
export default function App(){
  const [user,setUser]=useState(null);
  const [page,setPage]=useState("dash");
  const [toast,setToast]=useState({msg:"",visible:false,type:"success"});

  useEffect(()=>{ ADB.seed(); TDB.seed(); },[]);

  const showToast=useCallback((msg,type="success")=>{
    setToast({msg,visible:true,type});
    setTimeout(()=>setToast(t=>({...t,visible:false})),2800);
  },[]);

  const adminTabs=[
    {id:"dash",    icon:"🏠",label:"Dashboard"},
    {id:"techs",   icon:"👷",label:"الفنيين"},
    {id:"items",   icon:"⚙️",label:"المعدات"},
    {id:"receipt", icon:"📦",label:"تسليم"},
    {id:"history", icon:"📋",label:"السجل"},
    {id:"reports", icon:"📊",label:"تقارير"},
    {id:"audit",   icon:"🔍",label:"تدقيق"},
    {id:"viewers", icon:"👁",label:"Viewers"},
  ];
  const techTabs=[
    {id:"dash",    icon:"🏠",label:"رصيدي"},
    {id:"expense", icon:"🔧",label:"صرفية"},
    {id:"history", icon:"📋",label:"سجلي"},
    {id:"profile", icon:"👤",label:"ملفي"},
  ];

  if(!user) return(<><style>{css}</style><LoginScreen onLogin={u=>{setUser(u);setPage("dash");}}/></>);

  if(user.role==="viewer") return(<><style>{css}</style><Toast {...toast}/><ViewerApp user={user} onLogout={()=>{setUser(null);setPage("dash");}}/></>);

  const isAdmin=user.role==="admin";
  const tabs=isAdmin?adminTabs:techTabs;
  const color=isAdmin?C.blue:C.green;

  const renderPage=()=>{
    if(isAdmin) switch(page){
      case "dash":    return <AdminDash/>;
      case "techs":   return <AdminTechs    user={user} toast={showToast}/>;
      case "items":   return <AdminItems    user={user} toast={showToast}/>;
      case "receipt": return <AdminReceipt  user={user} toast={showToast}/>;
      case "history": return <AdminHistory/>;
      case "reports": return <AdminReports  toast={showToast}/>;
      case "audit":   return <AdminAudit/>;
      case "viewers": return <AdminViewers  user={user} toast={showToast}/>;
      default:        return <AdminDash/>;
    }
    switch(page){
      case "dash":    return <TechDash    user={user}/>;
      case "expense": return <TechExpense user={user} toast={showToast}/>;
      case "history": return <TechHistory user={user}/>;
      case "profile": return <TechProfile user={user} onLogout={()=>{setUser(null);setPage("dash");}} toast={showToast}/>;
      default:        return <TechDash    user={user}/>;
    }
  };

  // Admin bottom nav (scrollable)
  const adminBottomNav=(
    <div style={{position:"fixed",bottom:0,left:0,right:0,maxWidth:500,margin:"0 auto",background:C.bg2,borderTop:`1px solid ${C.border}`,zIndex:100,paddingBottom:"env(safe-area-inset-bottom,0)"}}>
      <div style={{display:"flex",overflowX:"auto",scrollbarWidth:"none",WebkitOverflowScrolling:"touch"}}>
        {adminTabs.map(t=>(
          <button key={t.id} onClick={()=>setPage(t.id)} style={{flexShrink:0,flex:"1 0 auto",minWidth:64,padding:"10px 6px 8px",background:"transparent",border:"none",display:"flex",flexDirection:"column",alignItems:"center",gap:2,cursor:"pointer",borderTop:`2px solid ${page===t.id?color:"transparent"}`,transition:"border-color .2s"}}>
            <span style={{fontSize:19}}>{t.icon}</span>
            <span style={{fontSize:9,color:page===t.id?color:C.muted,fontWeight:page===t.id?700:400,whiteSpace:"nowrap"}}>{t.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return(
    <>
      <style>{css}</style>
      <Toast {...toast}/>
      {/* Header — no tabs inside */}
      <div style={{position:"sticky",top:0,zIndex:50,background:C.bg2,borderBottom:`1px solid ${C.border}`,maxWidth:500,margin:"0 auto"}}>
        <div style={{padding:"10px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}><Dot c={color} pulse/><span style={{fontWeight:700,fontSize:14}}>🛰 Space Link</span></div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            <Badge color={color} small>{isAdmin?"🛡 Administrator":"🔧 "+user.techName}</Badge>
            <button onClick={()=>{setUser(null);setPage("dash");}} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:12}}>خروج</button>
          </div>
        </div>
      </div>
      {/* Content — always padded for bottom nav */}
      <div style={{maxWidth:500,margin:"0 auto",paddingBottom:90}}>
        {renderPage()}
      </div>
      {/* Bottom nav — both admin and tech */}
      {isAdmin ? adminBottomNav : (
        <div style={{position:"fixed",bottom:0,left:0,right:0,maxWidth:500,margin:"0 auto",background:C.bg2,borderTop:`1px solid ${C.border}`,display:"flex",zIndex:100,paddingBottom:"env(safe-area-inset-bottom,0)"}}>
          {techTabs.map(t=>(
            <button key={t.id} onClick={()=>setPage(t.id)} style={{flex:1,padding:"10px 4px 8px",background:"transparent",border:"none",display:"flex",flexDirection:"column",alignItems:"center",gap:2,cursor:"pointer"}}>
              <span style={{fontSize:20}}>{t.icon}</span>
              <span style={{fontSize:10,color:page===t.id?color:C.muted,fontWeight:page===t.id?700:400}}>{t.label}</span>
              {page===t.id&&<div style={{width:16,height:2,borderRadius:1,background:color}}/>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
