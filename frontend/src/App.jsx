import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowDownToLine, ArrowUpRight, Bell, BookOpen, Building2,
  CalendarDays, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
  ClipboardCheck, Command, Database, Download, FileBarChart2, FileText,
  GraduationCap, LayoutDashboard, LogOut, Menu, Plus, RefreshCw, Search,
  ShieldCheck, SlidersHorizontal, Sparkles, Users, X, AlertCircle,
  CircleHelp, Eye, EyeOff, Clock3, Server, Network, HardDrive,
  ChartNoAxesCombined, MoreHorizontal, Pencil
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";
import api from "./api";

const navigation = [
  { section: "OVERVIEW", items: [
    { label: "Dashboard", key: "dashboard", icon: LayoutDashboard },
    { label: "Reports & analytics", key: "reports", icon: FileBarChart2 }
  ]},
  { section: "UNIVERSITY", items: [
    { label: "Students", key: "students", icon: GraduationCap },
    { label: "Faculty", key: "faculty", icon: Users },
    { label: "Departments", key: "departments", icon: Building2 },
    { label: "Courses", key: "courses", icon: BookOpen },
    { label: "Attendance", key: "attendance", icon: ClipboardCheck },
    { label: "Examinations", key: "exams", icon: CalendarDays },
    { label: "Results", key: "results", icon: FileText }
  ]},
  { section: "DATABASE", items: [
    { label: "DBA workspace", key: "dba", icon: Database }
  ]}
];

const fields = {
  students: [
    ["roll_no","Roll number"],["first_name","First name"],["last_name","Last name"],
    ["email","Email address"],["phone","Phone"],["gender","Gender"],
    ["admission_date","Admission date"],["department_id","Department ID"],["status","Status"]
  ],
  faculty: [
    ["employee_no","Employee number"],["first_name","First name"],["last_name","Last name"],
    ["email","Email address"],["phone","Phone"],["designation","Designation"],["department_id","Department ID"]
  ],
  departments: [["department_name","Department name"],["office_location","Office location"]],
  courses: [
    ["course_code","Course code"],["course_name","Course name"],["credit_hours","Credit hours"],
    ["department_id","Department ID"],["faculty_id","Faculty ID"]
  ],
  attendance: [
    ["student_id","Student ID"],["course_id","Course ID"],["attendance_date","Date"],
    ["attendance_status","Status (PRESENT / ABSENT / LATE)"]
  ],
  exams: [["course_id","Course ID"],["exam_title","Exam title"],["exam_date","Exam date"],["total_marks","Total marks"]],
  results: [["exam_id","Exam ID"],["student_id","Student ID"],["obtained_marks","Obtained marks"],["grade","Grade"]]
};

const pageTitles = {
  students:"Student directory", faculty:"Faculty directory", departments:"Departments",
  courses:"Course catalogue", attendance:"Attendance", exams:"Examinations", results:"Results"
};
const chartColors = ["#6d7cff","#35c7ae","#f5b85b","#f17c91","#61a8e8","#a78bfa"];

function formatLabel(value) {
  return String(value ?? "").replaceAll("_"," ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}
function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (value instanceof Date) return value.toLocaleDateString();
  return String(value);
}
function downloadCsv(rows, filename) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const escape = value => '"' + String(value ?? "").replaceAll('"','""') + '"';
  const csv = [columns.map(escape).join(","), ...rows.map(row => columns.map(key => escape(row[key])).join(","))].join("\r\n");
  const blob = new Blob([csv], { type:"text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function IconButton({ children, label, onClick, className="" }) {
  return <button type="button" className={"icon-button " + className} aria-label={label} title={label} onClick={onClick}>{children}</button>;
}
function SectionHeading({ eyebrow, title, description, action }) {
  return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
function LoadingState({ label="Loading your data..." }) {
  return <div className="loading-state"><span className="loader" />{label}</div>;
}
function ErrorNotice({ children }) {
  return children ? <div className="notice error-notice"><AlertCircle size={16}/><span>{children}</span></div> : null;
}
function SuccessNotice({ children }) {
  return children ? <div className="notice success-notice"><CheckCircle2 size={16}/><span>{children}</span></div> : null;
}

function Login({ onLogin }) {
  const [username,setUsername] = useState("");
  const [password,setPassword] = useState("");
  const [showPassword,setShowPassword] = useState(false);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await api.post("/auth/login",{ username:username.trim(), password });
      localStorage.setItem("university_token",response.data.token);
      onLogin(response.data.user);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to sign in. Check your connection and credentials.");
    } finally { setBusy(false); }
  }
  return <main className="login-screen">
    <div className="login-orb orb-one"/><div className="login-orb orb-two"/>
    <div className="login-shell">
      <div className="login-brand">
        <div className="brand-symbol"><GraduationCap size={25}/></div>
        <div><strong>Uni<span>Core</span></strong><small>SMART UNIVERSITY SYSTEM</small></div>
      </div>
      <div className="login-copy"><div className="login-kicker"><Sparkles size={14}/> ONE CONNECTED CAMPUS</div>
        <h1>Everything academic.<br/><span>One intelligent space.</span></h1>
        <p>Manage university operations, understand your data, and keep every academic workflow moving.</p>
        <div className="login-points"><span><ShieldCheck size={16}/> Secure access</span><span><Activity size={16}/> Live database insights</span></div>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-card-top"><div className="login-icon"><ShieldCheck size={20}/></div><div><h2>Welcome back</h2><p>Sign in to your workspace</p></div></div>
        <label htmlFor="username">Username</label>
        <input id="username" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Enter your username" required/>
        <label htmlFor="password">Password</label>
        <div className="password-field"><input id="password" autoComplete="current-password" type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required/><button type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
        <ErrorNotice>{error}</ErrorNotice>
        <button className="button-primary login-submit" disabled={busy}>{busy?<><span className="button-spinner"/> Signing in...</>:<>Sign in to dashboard <ArrowUpRight size={17}/></>}</button>
        <div className="login-secure"><ShieldCheck size={14}/> Your session is verified securely</div>
      </form>
    </div>
    <div className="login-footer">UNICORE · UNIVERSITY DATABASE ADMINISTRATION <span>ORACLE-POWERED ACADEMIC WORKSPACE</span></div>
  </main>;
}

function App() {
  const [user,setUser] = useState(null);
  const [page,setPage] = useState("dashboard");
  const [checking,setChecking] = useState(()=>Boolean(localStorage.getItem("university_token")));
  const [sidebarOpen,setSidebarOpen] = useState(false);
  const [databaseStatus,setDatabaseStatus] = useState("checking");
  useEffect(()=>{
    let active=true;
    api.get("/health").then(()=>{if(active)setDatabaseStatus("connected");}).catch(()=>{if(active)setDatabaseStatus("disconnected");});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{
    const token=localStorage.getItem("university_token");
    if(!token){setChecking(false);return;}
    let active=true;
    api.get("/auth/me").then(response=>{if(active)setUser(response.data.user);})
      .catch(()=>{localStorage.removeItem("university_token");if(active)setUser(null);})
      .finally(()=>{if(active)setChecking(false);});
    return ()=>{active=false;};
  },[]);
  function logout(){localStorage.removeItem("university_token");setUser(null);setPage("dashboard");}
  function navigate(key){setPage(key);setSidebarOpen(false);}
  if(checking) return <div className="session-check"><div className="brand-symbol"><GraduationCap size={24}/></div><span className="loader"/> Verifying your secure session</div>;
  if(!user) return <Login onLogin={setUser}/>;
  const isAdmin=user.role==="ADMIN";
  const activeTitle=page==="dashboard"?"Dashboard":page==="dba"?"Database administration":page==="reports"?"Reports & analytics":pageTitles[page];
  return <div className="app-shell">
    <div className={"sidebar-backdrop "+(sidebarOpen?"visible":"")} onClick={()=>setSidebarOpen(false)}/>
    <aside className={"sidebar "+(sidebarOpen?"sidebar-open":"")}>
      <div className="sidebar-brand"><div className="brand-symbol"><GraduationCap size={23}/></div><div><strong>Uni<span>Core</span></strong><small>UNIVERSITY SYSTEM</small></div><button className="mobile-close" onClick={()=>setSidebarOpen(false)} aria-label="Close menu"><X size={19}/></button></div>
      <div className="workspace-switch"><div className="workspace-avatar">BU</div><div><b>Bahria University</b><small>Academic workspace</small></div><ChevronDown size={15}/></div>
      <nav className="side-navigation">
        {navigation.map(group=><div className="nav-group" key={group.section}><div className="nav-caption">{group.section}</div>{group.items.filter(item=>{
          if(item.key==="dba") return isAdmin;
          if(user.role==="STUDENT") return ["dashboard","students","courses","attendance","exams","results"].includes(item.key);
          if(user.role==="FACULTY") return ["dashboard","faculty","students","courses","attendance","exams","results"].includes(item.key);
          return true;
        }).map(item=>{
          const Icon=item.icon;return <button key={item.key} className={"nav-link "+(page===item.key?"selected":"")} onClick={()=>navigate(item.key)}><Icon size={18}/><span>{item.label}</span>{page===item.key&&<span className="nav-indicator"/>}</button>;
        })}</div>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><div><b>Need a hand?</b><small>Explore your workspace</small></div><ArrowUpRight size={15}/></div>
        <div className="sidebar-user"><div className="avatar">{String(user.username||"U").slice(0,1).toUpperCase()}</div><div className="sidebar-user-meta"><b>{user.username}</b><small>{user.role||"USER"}</small></div><IconButton label="Sign out" onClick={logout}><LogOut size={17}/></IconButton></div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><IconButton className="menu-trigger" label="Open navigation" onClick={()=>setSidebarOpen(true)}><Menu size={20}/></IconButton><div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14}/><b>{activeTitle}</b></div></div>
        <div className="topbar-actions"><div className={"system-indicator system-"+databaseStatus} role="status" aria-live="polite"><span/>{databaseStatus==="connected"?"Oracle connected":databaseStatus==="disconnected"?"Oracle unavailable":"Checking Oracle"}</div><div className="topbar-divider"/><div className="topbar-user"><div className="avatar small-avatar">{String(user.username||"U").slice(0,1).toUpperCase()}</div><div><b>{user.username}</b><small>{user.role}</small></div></div></div>
      </header>
      <div className="page-content" key={page}>
        {page==="dashboard"?<Dashboard onNavigate={navigate} databaseStatus={databaseStatus} isAdmin={isAdmin} user={user}/>:page==="reports"?<Reports/>:page==="dba"?<Dba user={user}/>:<ResourcePage key={page} resource={page} user={user}/>}
      </div>
      <footer className="app-footer"><span>UNICORE UNIVERSITY MANAGEMENT</span><span>Built for clarity · Powered by Oracle Database</span></footer>
    </main>
  </div>;
}

function PersonalHome({user}) {
  const [summary,setSummary]=useState(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let active=true;
    api.get("/me/summary").then(response=>{if(active)setSummary(response.data);})
      .catch(err=>{if(active)setError(err.response?.data?.message||"Personal summary could not be loaded.");})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[]);
  const profile=summary?.profile||{};
  const student=summary?.role==="STUDENT";
  const cards=student?[
    ["Attendance sessions",profile.ATTENDANCE_SESSIONS,ClipboardCheck],
    ["Present sessions",profile.PRESENT_SESSIONS,CheckCircle2],
    ["Graded examinations",profile.GRADED_EXAMS,FileText],
    ["Average percentage",profile.AVERAGE_PERCENTAGE==null?"—":profile.AVERAGE_PERCENTAGE+"%",ChartNoAxesCombined]
  ]:[
    ["Assigned courses",profile.ASSIGNED_COURSES,BookOpen],
    ["Attendance sessions",profile.ATTENDANCE_SESSIONS,ClipboardCheck]
  ];
  return <>
    <SectionHeading eyebrow={student?"STUDENT PORTAL":"FACULTY PORTAL"} title={student?"Your academic overview":"Your teaching overview"} description="This workspace shows only records linked to your account."/>
    <ErrorNotice>{error}</ErrorNotice>
    <section className="surface" style={{padding:24,marginBottom:20}}>
      <span className="eyebrow">SIGNED-IN PROFILE</span>
      <h2 style={{margin:"8px 0"}}>{[profile.FIRST_NAME,profile.LAST_NAME].filter(Boolean).join(" ")||user.username}</h2>
      <p>{student?profile.ROLL_NO:profile.EMPLOYEE_NO} · {profile.DEPARTMENT_NAME||"Department"}</p>
    </section>
    <div className="metric-grid">{cards.map(([label,value,Icon])=><article className="metric-card" key={label}><div className="metric-icon teal"><Icon size={20}/></div><div className="metric-label">{label}</div><div className="metric-value">{loading?"—":value??0}</div></article>)}</div>
    <div className="permission-note"><ShieldCheck size={16}/> Your API access is filtered to records associated with your linked {student?"student":"faculty"} account. Contact an administrator if the linked record is incorrect.</div>
  </>;
}

function Dashboard({onNavigate,databaseStatus,isAdmin,user}) {
  const [data,setData]=useState(null);
  const [enrollment,setEnrollment]=useState([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  async function load(){
    setLoading(true);setError("");
    try{
      const [summary,report]=await Promise.all([api.get("/dashboard"),api.get("/reports/enrollment")]);
      setData(summary.data);setEnrollment(report.data);
    }catch(err){setError(err.response?.data?.message||"Dashboard data could not be loaded.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{if(isAdmin)load();},[isAdmin]);
  if (!isAdmin) return <PersonalHome user={user}/>;
  const metrics=[
    {label:"Total students",value:data?.TOTAL_STUDENTS,icon:GraduationCap,tone:"violet",note:"Registered learners"},
    {label:"Faculty members",value:data?.TOTAL_FACULTY,icon:Users,tone:"teal",note:"Academic staff"},
    {label:"Departments",value:data?.TOTAL_DEPARTMENTS,icon:Building2,tone:"amber",note:"Academic units"},
    {label:"Courses",value:data?.TOTAL_COURSES,icon:BookOpen,tone:"rose",note:"Course catalogue"}
  ];
  return <>
    <SectionHeading eyebrow="UNIVERSITY OVERVIEW" title="Good to see you." description="Here’s what’s happening across your academic workspace today." action={<button className="button-secondary" onClick={load}><RefreshCw size={16}/> Refresh data</button>}/>
    <div className="welcome-banner"><div className="welcome-content"><div className="banner-tag"><Sparkles size={13}/> YOUR CAMPUS AT A GLANCE</div><h2>One campus. <span>Every insight.</span></h2><p>Stay on top of academic operations with a clear view of your university data.</p><button className="banner-action" onClick={()=>onNavigate("reports")}>Explore analytics <ArrowUpRight size={16}/></button></div><div className="banner-art"><div className="art-ring ring-a"/><div className="art-ring ring-b"/><div className="art-core"><GraduationCap size={48}/></div><div className="art-float float-a"><Users size={17}/><b>People</b></div><div className="art-float float-b"><ChartNoAxesCombined size={17}/><b>Insights</b></div></div></div>
    <ErrorNotice>{error}</ErrorNotice>
    <div className="metric-grid">{metrics.map(metric=>{const Icon=metric.icon;return <article className="metric-card" key={metric.label}><div className={"metric-icon "+metric.tone}><Icon size={20}/></div><div className="metric-label">{metric.label}</div><div className="metric-value">{loading?"—":(metric.value??0).toLocaleString()}</div><div className="metric-note">{metric.note}<span className="metric-dot"/></div></article>;})}</div>
    <div className="dashboard-grid">
      <section className="surface chart-panel"><div className="surface-heading"><div><span className="eyebrow">ACADEMIC SNAPSHOT</span><h3>Student enrollment</h3><p>Department-wise student distribution</p></div><span className="chart-chip"><Activity size={14}/> Live report</span></div>
        {loading?<LoadingState/>:enrollment.length?<div className="chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={enrollment} margin={{top:10,right:8,left:-18,bottom:0}}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf4"/><XAxis dataKey="DEPARTMENT_NAME" tick={{fill:"#8b93a6",fontSize:11}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:"#a0a7b5",fontSize:11}} axisLine={false} tickLine={false}/><Tooltip cursor={{fill:"#f3f5fb"}} contentStyle={{border:"1px solid #e9edf4",borderRadius:12,boxShadow:"0 12px 30px #17213a12"}}/><Bar dataKey="TOTAL_STUDENTS" name="Students" fill="#777af5" radius={[7,7,2,2]} maxBarSize={54}/></BarChart></ResponsiveContainer></div>:<div className="empty-chart">No enrollment data available yet.</div>}
      </section>
      <section className="surface quick-panel"><div className="surface-heading"><div><span className="eyebrow">QUICK ACCESS</span><h3>Workspace shortcuts</h3><p>Jump into a university module</p></div><Command size={18} className="muted-icon"/></div><div className="shortcut-list">
        {[["Students","students",GraduationCap,"Manage learner records"],["Faculty","faculty",Users,"View academic staff"],["Attendance","attendance",ClipboardCheck,"Track class attendance"],...(isAdmin?[["DBA workspace","dba",Database,"Review database status"]]:[])].map(([label,key,Icon,sub])=><button className="shortcut" key={key} onClick={()=>onNavigate(key)}><span className="shortcut-icon"><Icon size={18}/></span><span><b>{label}</b><small>{sub}</small></span><ArrowUpRight size={16}/></button>)}
      </div></section>
    </div>
    <section className="database-strip"><div className="database-strip-icon"><Database size={19}/></div><div><b>Database environment</b><p>Oracle 21c XE · XEPDB1 · Centralized local instance</p></div><span className={"status-pill "+(databaseStatus==="connected"?"":"status-offline")}><span/>{databaseStatus==="connected"?"Connected":databaseStatus==="disconnected"?"Unavailable":"Checking"}</span><button onClick={()=>onNavigate("dba")}>Open DBA workspace <ArrowUpRight size={15}/></button></section>
  </>;
}

function ResourcePage({resource,user}) {
  const [rows,setRows]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const [query,setQuery]=useState("");
  const [form,setForm]=useState({});
  const [saving,setSaving]=useState(false);
  const [showForm,setShowForm]=useState(false);
  const [referenceData,setReferenceData]=useState({});
  const isAdmin=user?.role==="ADMIN";
  const canManage = isAdmin || (user?.role==="FACULTY" && ["attendance","exams","results"].includes(resource));
  const [editingId,setEditingId]=useState(null);
  async function load(){
    setLoading(true);setError("");
    try{const response=await api.get("/"+resource);setRows(Array.isArray(response.data)?response.data:[]);}
    catch(err){setError(err.response?.data?.message||"Could not load records.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{
    setForm({});setQuery("");setMessage("");setShowForm(false);load();
    const foreignKeys=(fields[resource]||[]).map(([key])=>key).filter(key=>["department_id","faculty_id","student_id","course_id","exam_id"].includes(key));
    const endpoints={department_id:"departments",faculty_id:"faculty",student_id:"students",course_id:"courses",exam_id:"exams"};
    const uniqueEndpoints=[...new Set(foreignKeys.map(key=>endpoints[key]))];
    if(uniqueEndpoints.length){
      Promise.all(uniqueEndpoints.map(endpoint=>api.get("/"+endpoint)))
        .then(responses=>setReferenceData(Object.fromEntries(uniqueEndpoints.map((endpoint,index)=>[endpoint,Array.isArray(responses[index].data)?responses[index].data:[]]))))
        .catch(err=>setError(err.response?.data?.message||"Related record lists could not be loaded."));
    }
  },[resource]);
  const columns=useMemo(()=>rows.length?Object.keys(rows[0]):[],[rows]);
  const filtered=useMemo(()=>{
    const term=query.trim().toLowerCase();
    if(!term)return rows;
    return rows.filter(row=>columns.some(col=>String(row[col]??"").toLowerCase().includes(term)));
  },[rows,columns,query]);
  async function add(event){
    event.preventDefault();setSaving(true);setError("");setMessage("");
    try{const payload={...form};for(const key of ["department_id","faculty_id","student_id","course_id","exam_id"]){if(payload[key]!==undefined&&payload[key]!=="")payload[key]=Number(payload[key]);}if(editingId!==null){await api.put("/"+resource+"/"+editingId,payload);setMessage("Record updated successfully.");}else{await api.post("/"+resource,payload);setMessage("Record created successfully.");}setForm({});setEditingId(null);setShowForm(false);await load();}
    catch(err){setError(err.response?.data?.message||"Could not save this record.");}
    finally{setSaving(false);}
  }
  function edit(row){const id=columns[0];const next={};for(const [key] of (fields[resource]||[])){let value=row[key]??"";if(key.includes("date")&&value)value=String(value).slice(0,10);next[key]=value;}setForm(next);setEditingId(row[id]);setShowForm(true);setError("");setMessage("");}
  async function remove(id){
    if(!window.confirm("Delete this record permanently? This action cannot be undone."))return;
    setError("");setMessage("");
    try{await api.delete("/"+resource+"/"+id);setMessage("Record deleted successfully.");await load();}
    catch(err){setError(err.response?.data?.message||"Delete failed. Check record relationships and permissions.");}
  }
  const exportRows=()=>downloadCsv(filtered,resource+"-records.csv");
  return <>
    <SectionHeading eyebrow="UNIVERSITY MANAGEMENT" title={pageTitles[resource]} description={"View, search and manage "+resource+" records in your university database."} action={<div className="heading-actions"><button className="button-secondary" onClick={exportRows} disabled={!filtered.length}><Download size={16}/> Export CSV</button>{canManage&&<button className="button-primary" onClick={()=>{setForm({});setEditingId(null);setShowForm(v=>!v);}}><Plus size={17}/> Add record</button>}</div>}/>
    <ErrorNotice>{error}</ErrorNotice><SuccessNotice>{message}</SuccessNotice>
    <section className="surface records-surface">
      <div className="records-toolbar"><div><h3>{pageTitles[resource]}</h3><p>{loading?"Refreshing records":filtered.length+" of "+rows.length+" records"}</p></div><div className="toolbar-controls"><div className="search-box"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search records..." aria-label="Search records"/></div><button className="button-icon-text" onClick={load} disabled={loading}><RefreshCw size={15} className={loading?"spin":""}/> Refresh</button></div></div>
      {showForm&&canManage&&<form className="record-form" onSubmit={add}><div className="form-title"><div><span className="eyebrow">NEW ENTRY</span><h3>{editingId!==null?"Edit":"Add"} {resource.slice(0,-1)||"record"}</h3></div><IconButton label="Close form" onClick={()=>setShowForm(false)}><X size={18}/></IconButton></div><div className="form-grid">{(fields[resource]||[]).map(([key,label])=><label key={key}>{label}{["department_id","faculty_id","student_id","course_id","exam_id"].includes(key)?(()=>{const endpoint={department_id:"departments",faculty_id:"faculty",student_id:"students",course_id:"courses",exam_id:"exams"}[key];const idField={department_id:"DEPARTMENT_ID",faculty_id:"FACULTY_ID",student_id:"STUDENT_ID",course_id:"COURSE_ID",exam_id:"EXAM_ID"}[key];const list=referenceData[endpoint]||[];const labelFor=(item)=>{if(key==="department_id")return item.DEPARTMENT_NAME||"Department";if(key==="faculty_id")return [item.FIRST_NAME,item.LAST_NAME].filter(Boolean).join(" ")||item.EMPLOYEE_NO||"Faculty";if(key==="student_id")return [item.FIRST_NAME,item.LAST_NAME].filter(Boolean).join(" ")||item.ROLL_NO||"Student";if(key==="course_id")return item.COURSE_NAME||"Course";return item.EXAM_TITLE||"Examination";};const detailFor=(item)=>key==="department_id"?item.CAMPUS_LOCATION||item.OFFICE_LOCATION||"":key==="faculty_id"?item.EMPLOYEE_NO||"":key==="student_id"?item.ROLL_NO||"":key==="course_id"?item.COURSE_CODE||"":item.EXAM_DATE||"";return <select value={form[key]??""} onChange={e=>setForm({...form,[key]:e.target.value})} required={key!=="faculty_id"}><option value="">Select {formatLabel(key.replace("_id",""))}{key==="faculty_id"?" (optional)":""}</option>{list.map(item=><option key={item[idField]} value={item[idField]}>{labelFor(item)}{detailFor(item)?" — "+detailFor(item):""} (ID: {item[idField]})</option>)}</select>;})():key==="gender"?<select value={form[key]??""} onChange={e=>setForm({...form,[key]:e.target.value})}><option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option></select>:key==="status"||key==="attendance_status"?<select value={form[key]??""} onChange={e=>setForm({...form,[key]:e.target.value})}><option value="">Select status</option>{(key==="status"?["ACTIVE","INACTIVE"]:["PRESENT","ABSENT","LATE"]).map(v=><option key={v}>{v}</option>)}</select>:<input type={key.includes("date")?"date":key==="email"?"email":["department_id","faculty_id","student_id","course_id","exam_id","credit_hours","total_marks","obtained_marks"].includes(key)?"number":"text"} min={["department_id","faculty_id","student_id","course_id","exam_id","credit_hours","total_marks","obtained_marks"].includes(key)?"0":undefined} step={["credit_hours","total_marks","obtained_marks"].includes(key)?"any":undefined} value={form[key]??""} onChange={e=>setForm({...form,[key]:e.target.value})} required={!["phone","gender","status","office_location","designation","faculty_id","attendance_date","grade","credit_hours","total_marks"].includes(key)}/>}</label>)}</div><div className="form-actions"><span>{"Choose related records by their names and identifying details; the database IDs are selected automatically."}</span><button type="button" className="button-secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="button-primary" disabled={saving}>{saving?<><span className="button-spinner"/> Saving...</>:<><Plus size={16}/> {editingId!==null?"Update record":"Save record"}</>}</button></div></form>}
      {loading?<LoadingState label="Loading university records..."/>:filtered.length?<div className="table-scroll"><table className="data-table"><thead><tr>{columns.map(col=><th key={col}>{formatLabel(col)}</th>)}{canManage&&<th className="action-column">Action</th>}</tr></thead><tbody>{filtered.map((row,index)=><tr key={row[columns[0]]??index}>{columns.map(col=><td key={col}>{col.toLowerCase().includes("status")?<span className={"data-badge "+String(row[col]).toLowerCase()}>{displayValue(row[col])}</span>:displayValue(row[col])}</td>)}{canManage&&<td><div className="table-actions"><button className="table-edit" onClick={()=>edit(row)} title="Edit record"><Pencil size={15}/></button>{isAdmin&&<button className="table-delete" onClick={()=>remove(row[columns[0]])} title="Delete record"><X size={15}/></button>}</div></td>}</tr>)}</tbody></table></div>:<div className="empty-state"><div className="empty-icon"><Search size={22}/></div><b>{query?"No matching records":"No records yet"}</b><p>{query?"Try a different search term.":"Records will appear here once they are available."}</p>{query&&<button className="button-secondary" onClick={()=>setQuery("")}>Clear search</button>}</div>}
    </section>
    {!canManage&&<div className="permission-note"><ShieldCheck size={16}/> You have read-only access to this module. Contact an administrator for changes.</div>}{canManage&&!isAdmin&&<div className="permission-note"><ShieldCheck size={16}/> You can manage attendance, examinations and results only for courses assigned to your faculty account. Record deletion remains administrator-only.</div>}
  </>;
}

function Reports() {
  const [rows,setRows]=useState([]);
  const [academic,setAcademic]=useState({attendance:[],facultyWorkload:[],performance:[]});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  async function load(){
    setLoading(true);setError("");
    try{
      const [enrollment,details]=await Promise.all([
        api.get("/reports/enrollment"),
        api.get("/reports/academic")
      ]);
      setRows(enrollment.data||[]);
      setAcademic(details.data||{attendance:[],facultyWorkload:[],performance:[]});
    }catch(err){setError(err.response?.data?.message||"Academic reports could not be loaded.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{load();},[]);
  const total=rows.reduce((sum,row)=>sum+Number(row.TOTAL_STUDENTS||0),0);
  const chartData=rows.map(row=>({name:row.DEPARTMENT_NAME,students:Number(row.TOTAL_STUDENTS||0)}));
  const attendanceData=(academic.attendance||[]).map(row=>({name:row.COURSE_NAME,rate:Number(row.ATTENDANCE_RATE||0),present:Number(row.PRESENT_COUNT||0),absent:Number(row.ABSENT_COUNT||0)}));
  const workloadData=(academic.facultyWorkload||[]).map(row=>({name:[row.FIRST_NAME,row.LAST_NAME].filter(Boolean).join(" "),courses:Number(row.ASSIGNED_COURSES||0),credits:Number(row.TOTAL_CREDIT_HOURS||0)}));
  const performanceData=(academic.performance||[]).map(row=>({name:row.EXAM_TITLE,course:row.COURSE_NAME,average:Number(row.AVERAGE_PERCENTAGE||0),graded:Number(row.STUDENTS_GRADED||0)}));
  const chartStyle={border:"1px solid #e9edf4",borderRadius:12};
  return <>
    <SectionHeading eyebrow="REPORTING & ANALYTICS" title="Insights that move you forward." description="Academic summaries calculated directly by Oracle SQL." action={<button className="button-secondary" onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh reports</button>}/>
    <ErrorNotice>{error}</ErrorNotice>
    <div className="report-summary"><div className="report-summary-icon"><GraduationCap size={21}/></div><div><small>TOTAL STUDENTS ACROSS DEPARTMENTS</small><strong>{loading?"—":total.toLocaleString()}</strong></div><span className="report-summary-caption">Oracle view · Department enrollment</span></div>
    <div className="report-grid">
      <section className="surface report-chart"><div className="surface-heading"><div><span className="eyebrow">ENROLLMENT</span><h3>Enrollment by department</h3><p>Student count grouped by academic department</p></div><button className="button-icon-text" onClick={()=>downloadCsv(rows,"department-enrollment.csv")} disabled={!rows.length}><Download size={15}/> CSV</button></div>
        {loading?<LoadingState/>:chartData.length?<div className="report-chart-area"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="students" nameKey="name" cx="50%" cy="50%" innerRadius={62} outerRadius={104} paddingAngle={4}>{chartData.map((entry,index)=><Cell key={entry.name} fill={chartColors[index%chartColors.length]}/>)}</Pie><Tooltip contentStyle={chartStyle}/></PieChart></ResponsiveContainer><div className="chart-legend">{chartData.map((entry,index)=><div key={entry.name}><span style={{background:chartColors[index%chartColors.length]}}/><b>{entry.name}</b><strong>{entry.students}</strong></div>)}</div></div>:<div className="empty-chart">No enrollment data available.</div>}
      </section>
      <section className="surface report-chart"><div className="surface-heading"><div><span className="eyebrow">ATTENDANCE</span><h3>Course attendance rate</h3><p>Present attendance as a share of recorded sessions</p></div><button className="button-icon-text" onClick={()=>downloadCsv(academic.attendance||[],"course-attendance-summary.csv")} disabled={!attendanceData.length}><Download size={15}/> CSV</button></div>
        {loading?<LoadingState/>:attendanceData.length?<div className="report-chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={attendanceData} margin={{top:8,right:8,left:-18,bottom:8}}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf4"/><XAxis dataKey="name" tick={{fill:"#8b93a6",fontSize:10}} axisLine={false} tickLine={false}/><YAxis domain={[0,100]} tick={{fill:"#a0a7b5",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={chartStyle}/><Bar dataKey="rate" name="Attendance %" fill="#35bcae" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>:<div className="empty-chart">No attendance records available.</div>}
      </section>
      <section className="surface report-chart"><div className="surface-heading"><div><span className="eyebrow">FACULTY WORKLOAD</span><h3>Courses per faculty member</h3><p>Assigned courses from the course catalogue</p></div><button className="button-icon-text" onClick={()=>downloadCsv(academic.facultyWorkload||[],"faculty-workload.csv")} disabled={!workloadData.length}><Download size={15}/> CSV</button></div>
        {loading?<LoadingState/>:workloadData.length?<div className="report-chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={workloadData} margin={{top:8,right:8,left:-18,bottom:8}}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf4"/><XAxis dataKey="name" tick={{fill:"#8b93a6",fontSize:10}} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={{fill:"#a0a7b5",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={chartStyle}/><Bar dataKey="courses" name="Assigned courses" fill="#777af5" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>:<div className="empty-chart">No faculty workload data available.</div>}
      </section>
      <section className="surface report-chart"><div className="surface-heading"><div><span className="eyebrow">EXAM PERFORMANCE</span><h3>Average marks by examination</h3><p>Average percentage across submitted results</p></div><button className="button-icon-text" onClick={()=>downloadCsv(academic.performance||[],"exam-performance.csv")} disabled={!performanceData.length}><Download size={15}/> CSV</button></div>
        {loading?<LoadingState/>:performanceData.length?<div className="report-chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={performanceData} margin={{top:8,right:8,left:-18,bottom:8}}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e9edf4"/><XAxis dataKey="name" tick={{fill:"#8b93a6",fontSize:10}} axisLine={false} tickLine={false}/><YAxis domain={[0,100]} tick={{fill:"#a0a7b5",fontSize:10}} axisLine={false} tickLine={false}/><Tooltip contentStyle={chartStyle}/><Bar dataKey="average" name="Average marks %" fill="#e9ad55" radius={[6,6,0,0]}/></BarChart></ResponsiveContainer></div>:<div className="empty-chart">No examination results available.</div>}
      </section>
    </div>
  </>;
}

function parseStudentCsv(source) {
  const rows=[];let row=[];let cell="";let quoted=false;
  for(let i=0;i<source.length;i++){
    const char=source[i],next=source[i+1];
    if(char==='"'&&quoted&&next==='"'){cell+='"';i++;}
    else if(char==='"') quoted=!quoted;
    else if(char===","&&!quoted){row.push(cell);cell="";}
    else if((char==="\n"||char==="\r")&&!quoted){
      if(char==="\r"&&next==="\n")i++;
      row.push(cell);if(row.some(value=>value.trim()!==""))rows.push(row);
      row=[];cell="";
    } else cell+=char;
  }
  row.push(cell);if(row.some(value=>value.trim()!==""))rows.push(row);
  if(rows.length<2)throw new Error("CSV must contain a header and at least one student row.");
  const headers=rows[0].map(value=>value.trim().toLowerCase());
  const required=["roll_no","first_name","last_name","email","department_id"];
  const missing=required.filter(key=>!headers.includes(key));
  if(missing.length)throw new Error("Missing CSV columns: "+missing.join(", "));
  return rows.slice(1).map(values=>Object.fromEntries(headers.map((key,index)=>[key,(values[index]||"").trim()])));
}

function EtlImportPanel() {
  const [file,setFile]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  async function upload() {
    if(!file)return;
    setBusy(true);setMessage("");setError("");
    try {
      const rows=parseStudentCsv(await file.text());
      const response=await api.post("/dba/etl/import",{rows});
      setMessage(response.data.message+" Batch: "+response.data.batchId+" · Rows: "+response.data.rowsProcessed);
      setFile(null);
    } catch(err) {setError(err.response?.data?.message||err.message||"ETL import failed.");}
    finally {setBusy(false);}
  }
  return <section className="surface audit-panel">
    <div className="surface-heading"><div><span className="eyebrow">ETL DATA INGESTION</span><h3>Import student CSV batch</h3><p>Validate, stage and merge up to 500 student rows in one transaction.</p></div><FileBarChart2 size={18} className="muted-icon"/></div>
    <p className="permission-note">Required headers: roll_no, first_name, last_name, email, department_id. Optional: phone, gender, admission_date (YYYY-MM-DD), status.</p>
    <div className="toolbar-controls"><input type="file" accept=".csv,text/csv" onChange={event=>{setFile(event.target.files?.[0]||null);setError("");setMessage("");}}/><button className="button-primary" disabled={!file||busy} onClick={upload}>{busy?"Importing...":"Validate and import CSV"}</button></div>
    <ErrorNotice>{error}</ErrorNotice><SuccessNotice>{message}</SuccessNotice>
  </section>;
}

function Dba({user}) {
  const [data,setData]=useState(null);
  const [actionBusy,setActionBusy]=useState("");
  const [actionMessage,setActionMessage]=useState("");
  const [actionError,setActionError]=useState("");
  const isAdmin=user?.role==="ADMIN";
  async function runDbaAction(action,label){
    setActionBusy(action);setActionMessage("");setActionError("");
    try{const response=await api.post("/dba/actions/"+action);setActionMessage(response.data?.message||label+" completed successfully.");await load();}
    catch(err){setActionError(err.response?.data?.message||label+" failed. Check Oracle privileges and installed objects.");}
    finally{setActionBusy("");}
  }
  const [distribution,setDistribution]=useState(null);
  const [operations,setOperations]=useState(null);
  const [plans,setPlans]=useState([]);
  const [planBusy,setPlanBusy]=useState(false);
  const [planError,setPlanError]=useState("");
  async function analyzePlans(){
    setPlanBusy(true);setPlanError("");
    try{const response=await api.get("/dba/performance");setPlans(response.data.plans||[]);}
    catch(err){setPlanError(err.response?.data?.message||"Query plans could not be generated.");}
    finally{setPlanBusy(false);}
  }
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  async function load(){setLoading(true);setError("");try{const [r,d,o]=await Promise.all([api.get("/dba"),api.get("/dba/distribution"),api.get("/dba/operations")]);setData(r.data);setDistribution(d.data);setOperations(o.data);}catch(err){setError(err.response?.data?.message||"DBA information unavailable.");}finally{setLoading(false);}}
  useEffect(()=>{load();},[]);
  const stats=data?[["Tables",data.TABLE_COUNT,Database],["Indexes",data.INDEX_COUNT,SlidersHorizontal],["Audit records",data.AUDIT_COUNT,ShieldCheck],["Logical nodes",data.LOGICAL_NODES,Network]]:[];
  const concepts=[
    ["Distributed nodes & fragments","Logical campus allocation and horizontal/vertical views",distribution?.configured],
    ["Replication","Refreshable student replica table",data?.features?.replication],
    ["ETL pipeline","Validated staging and merge procedure",data?.features?.etl],
    ["Partitioning","Range-partitioned attendance demonstration",data?.features?.partitioning],
    ["Materialized views","Precomputed department enrollment",data?.features?.materializedView],
    ["Object database","Student profile object type and table",data?.features?.objectType],
    ["PL/SQL package","Reusable attendance and average operations",data?.features?.plsqlPackage],
    ["Database auditing","Student, faculty and academic activity triggers",data?.features?.auditTriggers]
  ];
  return <>
    <SectionHeading eyebrow="DATABASE ADMINISTRATION" title="Your database, in focus." description="Monitor Oracle metadata, audit activity and the current database architecture." action={<button className="button-secondary" onClick={load}><RefreshCw size={16}/> Refresh status</button>}/>
    <ErrorNotice>{error}</ErrorNotice><ErrorNotice>{actionError}</ErrorNotice><SuccessNotice>{actionMessage}</SuccessNotice>
    <div className="dba-status-banner"><div className="dba-status-icon"><Database size={22}/></div><div><span className="eyebrow">PRIMARY DATABASE</span><h3>{data?.DATABASE||"Oracle 21c XE / XEPDB1"}</h3><p>Centralized local database instance</p></div><span className="status-pill"><span/>{loading?"Checking":"Connected"}</span></div>
    <div className="metric-grid dba-metrics">{stats.map(([label,value,Icon])=><article className="metric-card compact-metric" key={label}><div className="metric-icon teal"><Icon size={19}/></div><div className="metric-label">{label}</div><div className="metric-value">{loading?"—":value??0}</div></article>)}</div>
    <div className="dba-grid"><section className="surface architecture-panel"><div className="surface-heading"><div><span className="eyebrow">CURRENT TOPOLOGY</span><h3>Database architecture</h3><p>Verified deployment topology, not a simulated cluster</p></div><span className="chart-chip">Current state</span></div><div className="topology"><div className="topology-client"><div className="topology-node-icon"><Users size={20}/></div><b>Web application</b><small>React + Express API</small></div><div className="topology-link"><span/><small>API connection</small></div><div className="topology-database"><div className="topology-node-icon"><Database size={23}/></div><b>Oracle Database XE</b><small>XEPDB1 · Local instance</small><span className="node-status"><i/> Active connection</span></div></div><div className="architecture-note"><AlertCircle size={16}/><span>Campus allocation and student fragmentation are configured as logical views inside this single Oracle instance. The campus nodes are not separate physical database servers.</span></div></section>
      <section className="surface concepts-panel"><div className="surface-heading"><div><span className="eyebrow">PROPOSAL TRACKER</span><h3>DBA implementation areas</h3><p>Areas to implement and verify</p></div></div><div className="concept-list">{concepts.map(([name,detail,installed])=><div className="concept-row" key={name}><span className={installed?"concept-done":"concept-pending"}>{installed?<CheckCircle2 size={14}/>:<Clock3 size={14}/>}</span><div><b>{name}</b><small>{detail}</small></div><span className={installed?"planned-label implemented-label":"planned-label"}>{installed?"Installed":"To implement"}</span></div>)}</div></section></div>
    <section className="surface distribution-panel"><div className="surface-heading"><div><span className="eyebrow">DISTRIBUTED DATABASE DEMONSTRATION</span><h3>Logical campus nodes</h3><p>Department allocation and student fragments within the current Oracle instance</p></div>{isAdmin?<button className="button-secondary" disabled={Boolean(actionBusy)||!distribution?.configured} onClick={()=>runDbaAction("replica-refresh","Replica refresh")}><RefreshCw size={15} className={actionBusy==="replica-refresh"?"spin":""}/>{actionBusy==="replica-refresh"?"Refreshing...":"Refresh replica"}</button>:<span className="chart-chip">Single-instance simulation</span>}</div>
      {!distribution?.configured?<div className="architecture-note"><AlertCircle size={16}/><span>{distribution?.message||"Run the logical distribution SQL script to enable this view."}</span></div>:<>
        <div className="distribution-node-grid">{distribution.nodes.map(node=><article className="distribution-node" key={node.NODE_CODE}><div className="distribution-node-top"><span className="node-status"><i/>{node.NODE_STATUS}</span><span className="chart-chip">{node.NODE_CODE}</span></div><b>{node.NODE_NAME}</b><small>{node.REGION_NAME} · {node.STUDENT_RECORDS} student records</small></article>)}</div>
        <div className="distribution-meta"><div><small>IDENTITY FRAGMENT</small><b>{distribution.vertical?.IDENTITY_RECORDS??0} rows</b></div><div><small>CONTACT FRAGMENT</small><b>{distribution.vertical?.CONTACT_RECORDS??0} rows</b></div><div><small>REPLICA ROWS</small><b>{distribution.replica?.REPLICA_RECORDS??0}</b></div><div><small>LAST REPLICA REFRESH</small><b>{displayValue(distribution.replica?.LAST_SYNCED_AT)}</b></div></div>
      </>}
      <div className="architecture-note"><AlertCircle size={16}/><span>These are logical campus locations, views and a manually refreshed replica inside one Oracle database. They demonstrate fragmentation/allocation/replication concepts but are not separate physical database servers.</span></div>
    </section>
    <section className="operations-grid">
      <article className="surface operation-panel"><div className="surface-heading"><div><span className="eyebrow">BACKUP & RECOVERY</span><h3>Data Pump activity</h3><p>Active schema export/import jobs visible to this database user</p></div><HardDrive size={18} className="muted-icon"/></div>
        {loading?<LoadingState/>:operations?.dataPumpJobs?.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>Job</th><th>Operation</th><th>State</th></tr></thead><tbody>{operations.dataPumpJobs.map(job=><tr key={job.JOB_NAME}><td>{job.JOB_NAME}</td><td>{job.OPERATION}</td><td><span className="data-badge">{job.STATE}</span></td></tr>)}</tbody></table></div>:<div className="empty-state small-empty"><b>No active Data Pump jobs</b><p>Run database/backup_restore.ps1 on the Oracle host. Data Pump prompts for the SYSTEM password and stores dumps in the server-side DATA_PUMP_DIR.</p></div>}
      </article>
      <article className="surface operation-panel"><div className="surface-heading"><div><span className="eyebrow">MATERIALIZED VIEWS</span><h3>Refresh freshness</h3><p>Oracle refresh metadata for available materialized views</p></div>{isAdmin?<button className="button-icon-text" disabled={Boolean(actionBusy)||!data?.features?.materializedView} onClick={()=>runDbaAction("mview-refresh","Materialized view refresh")}><RefreshCw size={15} className={actionBusy==="mview-refresh"?"spin":""}/>Refresh</button>:<RefreshCw size={18} className="muted-icon"/>}</div>
        {loading?<LoadingState/>:operations?.materializedViews?.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>View</th><th>Mode</th><th>Last refresh</th><th>Staleness</th></tr></thead><tbody>{operations.materializedViews.map(view=><tr key={view.MVIEW_NAME}><td>{view.MVIEW_NAME}</td><td>{view.REFRESH_MODE}</td><td>{displayValue(view.LAST_REFRESH_DATE)}</td><td>{view.STALENESS}</td></tr>)}</tbody></table></div>:<div className="empty-state small-empty"><b>No materialized views found</b><p>Install the advanced Oracle feature script to add the enrollment materialized view.</p></div>}
      </article>
      <article className="surface operation-panel"><div className="surface-heading"><div><span className="eyebrow">INDEX MONITORING</span><h3>Index status</h3><p>Current schema index validity and statistics</p></div><SlidersHorizontal size={18} className="muted-icon"/></div>
        {loading?<LoadingState/>:operations?.indexes?.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>Index</th><th>Table</th><th>Status</th></tr></thead><tbody>{operations.indexes.map(index=><tr key={index.INDEX_NAME}><td>{index.INDEX_NAME}</td><td>{index.TABLE_NAME}</td><td><span className="data-badge">{index.STATUS}</span></td></tr>)}</tbody></table></div>:<div className="empty-state small-empty"><b>No index metadata available</b><p>Index details will appear when Oracle returns schema metadata.</p></div>}
      </article>
    </section>
    <section className="surface audit-panel">
      <div className="surface-heading"><div><span className="eyebrow">QUERY PERFORMANCE</span><h3>Estimated execution plans</h3><p>Oracle optimizer plans for three fixed academic reporting queries.</p></div><button className="button-secondary" disabled={planBusy} onClick={analyzePlans}><Activity size={15} className={planBusy?"spin":""}/>{planBusy?"Analyzing...":"Analyze query plans"}</button></div>
      <ErrorNotice>{planError}</ErrorNotice>
      {plans.length?<div className="operations-grid">{plans.map(plan=><article className="surface operation-panel" key={plan.id}><h4>{plan.label}</h4><div className="table-scroll"><pre style={{whiteSpace:"pre-wrap",fontSize:12,lineHeight:1.55,margin:0}}>{(plan.lines||[]).join("\n")}</pre></div></article>)}</div>:<div className="empty-state small-empty"><b>No execution plans loaded</b><p>Install PLAN_TABLE with database/12_query_plan_setup.sql, then run the analysis.</p></div>}
      <p className="permission-note">EXPLAIN PLAN reports estimated optimizer operations, cost and bytes; it does not measure actual runtime. Runtime monitoring still requires additional Oracle performance privileges.</p>
    </section>
    <EtlImportPanel/>
    <section className="surface audit-panel">
      <div className="surface-heading">
        <div>
          <span className="eyebrow">SECURITY & ACCOUNTABILITY</span>
          <h3>Recent audit activity</h3>
          <p>Latest records captured by the Oracle audit table</p>
        </div>
        <span className="chart-chip"><ShieldCheck size={14}/> Audit trail</span>
      </div>
      {loading ? <LoadingState/> : data?.audit?.length ? (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr><th>Audit ID</th><th>Table</th><th>Action</th><th>Record ID</th><th>Performed by</th><th>Date</th><th>Details</th></tr>
            </thead>
            <tbody>
              {data.audit.map((item, index) => (
                <tr key={item.AUDIT_ID ?? index}>
                  <td>{item.AUDIT_ID}</td>
                  <td>{item.TABLE_NAME}</td>
                  <td><span className="data-badge">{item.ACTION_NAME}</span></td>
                  <td>{item.RECORD_KEY}</td>
                  <td>{item.ACTION_BY}</td>
                  <td>{displayValue(item.ACTION_DATE)}</td>
                  <td>{item.DETAILS || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state small-empty">
          <div className="empty-icon"><ShieldCheck size={20}/></div>
          <b>No audit activity found</b>
          <p>New audit events will appear here when recorded.</p>
        </div>
      )}
    </section>
  </>;
}

export default App;
