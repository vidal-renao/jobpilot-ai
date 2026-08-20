"use client";

import { useEffect, useMemo, useState } from "react";
import { JOBS, type Job } from "@/lib/pharma/jobs";
import { Company, CompareSection, DetailsDrawer, Filter, JobCard, Score, matchTone, type Tracking } from "./pharma-ui-parts";

const TRACK_DEFAULT: Tracking = { status: "Not Applied", favorite: false, notes: "", applicationDate: "", followUpDate: "" };
const sectors = ["All", "IT / Digital", "Logistics", "Production / Manufacturing", "Technical Operations", "Quality / GMP", "Supply Chain"];

export function PharmaIntelligenceDashboard(){
  const [query,setQuery]=useState("");
  const [sector,setSector]=useState("All");
  const [minMatch,setMinMatch]=useState(0);
  const [company,setCompany]=useState("All");
  const [location,setLocation]=useState("All");
  const [workModel,setWorkModel]=useState("All");
  const [selected,setSelected]=useState<Job|null>(null);
  const [compare,setCompare]=useState<string[]>([]);
  const [tracking,setTracking]=useState<Record<string,Tracking>>({});
  const [page,setPage]=useState(1);
  const perPage=10;

  useEffect(()=>{ try { const v=localStorage.getItem("jobpilot-pharma-tracking-v1"); if(v) setTracking(JSON.parse(v)); } catch{} },[]);
  useEffect(()=>{ try { localStorage.setItem("jobpilot-pharma-tracking-v1",JSON.stringify(tracking)); } catch{} },[tracking]);

  const companies=useMemo(()=>["All",...Array.from(new Set(JOBS.map(j=>j.company))).sort()],[]);
  const locations=useMemo(()=>["All",...Array.from(new Set(JOBS.map(j=>j.location))).sort()],[]);
  const filtered=useMemo(()=>JOBS.filter(j=>{
    const hay=[j.position,j.company,j.location,j.sector,j.subsector,j.roleFamily,j.skills.join(" ")].join(" ").toLowerCase();
    return (!query || hay.includes(query.toLowerCase())) && (sector==="All"||j.sector===sector) && j.match>=minMatch && (company==="All"||j.company===company) && (location==="All"||j.location===location) && (workModel==="All"||j.workModel===workModel);
  }).sort((a,b)=>b.match-a.match),[query,sector,minMatch,company,location,workModel]);
  const totalPages=Math.max(1,Math.ceil(filtered.length/perPage));
  const pageRows=filtered.slice((page-1)*perPage,page*perPage);
  useEffect(()=>setPage(1),[query,sector,minMatch,company,location,workModel]);

  const avg=Math.round(JOBS.reduce((s,j)=>s+j.match,0)/JOBS.length);
  const kpis=[
    ["Total Active Jobs",JOBS.length], ["Excellent Matches",JOBS.filter(j=>j.match>=90).length], ["Strong Matches",JOBS.filter(j=>j.match>=80&&j.match<90).length],
    ["IT Jobs",JOBS.filter(j=>j.sector==="IT / Digital").length], ["Logistics Jobs",JOBS.filter(j=>j.sector==="Logistics").length], ["Production Jobs",JOBS.filter(j=>j.sector==="Production / Manufacturing").length],
    ["Technical Ops",JOBS.filter(j=>j.sector==="Technical Operations").length], ["Basel Region",JOBS.filter(j=>["BS","BL","AG"].includes(j.canton)).length], ["Hybrid",JOBS.filter(j=>j.workModel==="Hybrid").length],
    ["Remote",JOBS.filter(j=>j.workModel==="Remote").length], ["Average Match",avg+"%"], ["New Jobs",JOBS.filter(j=>j.lastVerified==="2026-08-20").length]
  ];
  const sectorStats=sectors.slice(1).map(s=>{ const x=JOBS.filter(j=>j.sector===s); return {name:s,count:x.length,avg:x.length?Math.round(x.reduce((a,j)=>a+j.match,0)/x.length):0,best:x[0],company:x.length?Object.entries(x.reduce((a,j)=>({...a,[j.company]:(a[j.company]||0)+1}),{} as Record<string,number>)).sort((a,b)=>b[1]-a[1])[0]?.[0]:"—"}; });
  const distribution=[["90–100",JOBS.filter(j=>j.match>=90).length],["80–89",JOBS.filter(j=>j.match>=80&&j.match<90).length],["70–79",JOBS.filter(j=>j.match>=70&&j.match<80).length],["60–69",JOBS.filter(j=>j.match>=60&&j.match<70).length],["<60",JOBS.filter(j=>j.match<60).length]] as const;
  const top10=[...JOBS].sort((a,b)=>b.match-a.match).slice(0,10);
  const compared=compare.map(id=>JOBS.find(j=>j.id===id)).filter(Boolean) as Job[];

  const patchTrack=(id:string,p:Partial<Tracking>)=>setTracking(t=>({...t,[id]:{...(t[id]||TRACK_DEFAULT),...p}}));
  const toggleCompare=(id:string)=>setCompare(c=>c.includes(id)?c.filter(x=>x!==id):(c.length<4?[...c,id]:c));

  return <div className="min-h-screen bg-[#05070b] text-[#f5f7fb]">
    <div className="mx-auto max-w-[1660px] px-3 pb-16 pt-3 sm:px-5 lg:px-7">
      <header className="sticky top-3 z-30 mb-4 flex items-center justify-between rounded-2xl border border-white/[.07] bg-[#090d14]/90 px-4 py-3 shadow-2xl shadow-black/30 backdrop-blur-xl">
        <div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#69d4ff] to-[#6575ff] font-black text-black">JP</div><div><div className="font-semibold tracking-[-.02em]">JobPilot <span className="text-[#69d4ff]">Intelligence</span></div><div className="text-[11px] text-[#758096]">Swiss Pharma Opportunity Radar</div></div></div>
        <div className="hidden items-center gap-2 sm:flex"><span className="rounded-full border border-emerald-400/20 bg-emerald-400/[.08] px-3 py-1.5 text-xs text-emerald-300">● 30 validated jobs</span><span className="rounded-full border border-white/[.07] px-3 py-1.5 text-xs text-[#98a3b6]">Verified 20 Aug 2026</span></div>
      </header>

      <section className="mb-4 overflow-hidden rounded-3xl border border-white/[.07] bg-[linear-gradient(145deg,#0c111a,#090d14)] p-5 shadow-2xl shadow-black/30 sm:p-7">
        <div className="grid gap-7 lg:grid-cols-[1.45fr_.55fr] lg:items-end"><div><div className="mb-3 inline-flex rounded-full border border-[#69d4ff]/20 bg-[#69d4ff]/[.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[.14em] text-[#8edfff]">Personal Job Intelligence Platform</div><h1 className="max-w-5xl text-4xl font-semibold tracking-[-.055em] sm:text-5xl lg:text-6xl">Know where to apply <span className="text-[#7788ff]">before</span> you apply.</h1><p className="mt-4 max-w-3xl text-sm leading-6 text-[#8995a7] sm:text-base">Validated Swiss pharma jobs ranked against your profile. Sector intelligence, gap analysis and decision support in one workspace.</p></div>
        <div className="rounded-2xl border border-white/[.08] bg-white/[.025] p-5"><div className="text-xs uppercase tracking-[.12em] text-[#728096]">Portfolio signal</div><div className="mt-2 flex items-end justify-between"><div className="text-5xl font-semibold tracking-[-.06em]">{avg}<span className="text-2xl text-[#69d4ff]">%</span></div><span className="mb-1 rounded-full bg-[#54e0a6]/10 px-2.5 py-1 text-xs text-[#70e9b7]">Actionable</span></div><div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full rounded-full bg-gradient-to-r from-[#69d4ff] to-[#6676ff]" style={{width:`${avg}%`}}/></div><p className="mt-3 text-xs leading-5 text-[#78869a]">The strongest immediate route is operational pharma; IT has lower volume but higher long-term leverage.</p></div></div>
      </section>

      <section className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">{kpis.map(([label,value])=><div key={label} className="rounded-2xl border border-white/[.065] bg-[#0a0f17] p-4"><div className="text-[10px] font-medium uppercase tracking-[.1em] text-[#68758a]">{label}</div><div className="mt-2 text-2xl font-semibold tracking-[-.04em]">{value}</div></div>)}</section>

      <section className="mb-4 rounded-2xl border border-white/[.07] bg-[#090e16] p-3 sm:p-4">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-6"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search position, skill, company…" className="xl:col-span-2 rounded-xl border border-white/[.08] bg-[#070b11] px-3 py-2.5 text-sm outline-none placeholder:text-[#536074] focus:border-[#69d4ff]/40"/><Filter value={sector} onChange={setSector} options={sectors}/><Filter value={company} onChange={setCompany} options={companies}/><Filter value={location} onChange={setLocation} options={locations}/><Filter value={workModel} onChange={setWorkModel} options={["All","On-site","Hybrid","Remote"]}/></div>
        <div className="mt-3 flex flex-wrap items-center gap-2"><span className="mr-1 text-xs text-[#657286]">Match</span>{[0,60,70,80,90].map(v=><button key={v} onClick={()=>setMinMatch(v)} className={`rounded-full border px-3 py-1.5 text-xs transition ${minMatch===v?"border-[#69d4ff]/40 bg-[#69d4ff]/10 text-[#9ce4ff]":"border-white/[.07] text-[#8794a6] hover:bg-white/[.04]"}`}>{v?`${v}+`:`All`}</button>)}<button onClick={()=>{setQuery("");setSector("All");setMinMatch(0);setCompany("All");setLocation("All");setWorkModel("All")}} className="ml-auto text-xs text-[#77869a] hover:text-white">Reset filters</button></div>
      </section>

      <section className="mb-4 grid gap-4 xl:grid-cols-[1.4fr_.6fr]">
        <div className="rounded-2xl border border-white/[.07] bg-[#090e16] p-4"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold tracking-[-.02em]">Sector intelligence</h2><p className="mt-1 text-xs text-[#68758a]">Where your current profile creates the strongest market signal.</p></div></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{sectorStats.map(s=><button onClick={()=>setSector(s.name)} key={s.name} className="group rounded-2xl border border-white/[.06] bg-white/[.018] p-4 text-left transition hover:border-[#6575ff]/30 hover:bg-white/[.03]"><div className="flex items-start justify-between gap-3"><span className="text-sm font-medium">{s.name}</span><span className="text-lg font-semibold" style={{color:matchTone(s.avg)}}>{s.avg||"—"}{s.avg?"%":""}</span></div><div className="mt-5 flex justify-between text-xs text-[#707e91]"><span>{s.count} jobs</span><span>{s.company}</span></div><div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[.05]"><div className="h-full bg-[#6575ff]" style={{width:`${s.avg}%`}}/></div></button>)}</div></div>
        <div className="rounded-2xl border border-white/[.07] bg-[#090e16] p-4"><h2 className="font-semibold tracking-[-.02em]">Match distribution</h2><div className="mt-5 space-y-4">{distribution.map(([label,count])=>{const pct=Math.round(count/JOBS.length*100);return <div key={label}><div className="mb-1.5 flex justify-between text-xs"><span className="text-[#8996a9]">{label}</span><span>{count} <span className="text-[#5f6b7e]">· {pct}%</span></span></div><div className="h-2 rounded-full bg-white/[.045]"><div className="h-full rounded-full bg-gradient-to-r from-[#5e7cff] to-[#69d4ff]" style={{width:`${Math.max(3,pct)}%`}}/></div></div>})}</div></div>
      </section>

      <section className="mb-4 rounded-2xl border border-white/[.07] bg-[#090e16] p-4"><div className="mb-4 flex items-end justify-between"><div><h2 className="font-semibold tracking-[-.02em]">Top 10 Opportunities</h2><p className="mt-1 text-xs text-[#68758a]">Highest-value applications based on weighted profile fit.</p></div><span className="text-xs text-[#6e7b8f]">Swipe →</span></div><div className="flex snap-x gap-3 overflow-x-auto pb-2">{top10.map(j=><div key={j.id} className="min-w-[270px] snap-start rounded-2xl border border-white/[.065] bg-[#080d14] p-4 sm:min-w-[310px]"><div className="flex items-start justify-between"><Company company={j.company}/><Score score={j.match}/></div><button onClick={()=>setSelected(j)} className="mt-4 block text-left text-base font-semibold leading-5 hover:text-[#9be4ff]">{j.position}</button><div className="mt-3 flex gap-2 text-[11px] text-[#6e7c90]"><span>{j.location}</span><span>·</span><span>{j.sector}</span></div><p className="mt-3 line-clamp-2 text-xs leading-5 text-[#8d99aa]">{j.why}</p><div className="mt-4 flex items-center justify-between"><span className="rounded-full bg-[#54e0a6]/[.08] px-2.5 py-1 text-[11px] text-[#66dfac]">{j.recommendation}</span><a href={j.url} target="_blank" rel="noreferrer" className="text-xs text-[#86dcff] hover:text-white">Apply ↗</a></div></div>)}</div></section>

      <section className="rounded-2xl border border-white/[.07] bg-[#090e16] p-3 sm:p-4"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold tracking-[-.02em]">Opportunity matrix</h2><p className="mt-1 text-xs text-[#68758a]">{filtered.length} roles after validation and current filters.</p></div>{compare.length>0&&<button onClick={()=>document.getElementById("compare")?.scrollIntoView()} className="rounded-xl border border-[#6575ff]/30 bg-[#6575ff]/10 px-3 py-2 text-xs text-[#aeb8ff]">Compare {compare.length}</button>}</div>
      <div className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[1180px] border-collapse text-left"><thead><tr className="border-b border-white/[.06] text-[10px] uppercase tracking-[.09em] text-[#59667a]"><th className="px-3 py-3">Compare</th><th className="px-3 py-3">Match</th><th className="px-3 py-3">Position</th><th className="px-3 py-3">Company</th><th className="px-3 py-3">Sector</th><th className="px-3 py-3">Location</th><th className="px-3 py-3">Contract</th><th className="px-3 py-3">Model</th><th className="px-3 py-3">Recommendation</th><th className="px-3 py-3">Apply</th></tr></thead><tbody>{pageRows.map(j=><tr key={j.id} className="border-b border-white/[.045] text-sm transition hover:bg-white/[.018]"><td className="px-3 py-4"><input type="checkbox" checked={compare.includes(j.id)} disabled={!compare.includes(j.id)&&compare.length>=4} onChange={()=>toggleCompare(j.id)} className="accent-[#6575ff]"/></td><td className="px-3 py-4"><Score score={j.match}/></td><td className="max-w-[320px] px-3 py-4"><button onClick={()=>setSelected(j)} className="font-medium leading-5 hover:text-[#8edfff]">{j.position}</button><div className="mt-1 text-[11px] text-[#657286]">{j.subsector} · {j.roleFamily}</div></td><td className="px-3 py-4"><Company company={j.company}/></td><td className="px-3 py-4 text-xs text-[#8b97a8]">{j.sector}</td><td className="px-3 py-4 text-xs">{j.location} <span className="text-[#59667a]">{j.canton}</span></td><td className="px-3 py-4 text-xs text-[#8b97a8]">{j.contract}</td><td className="px-3 py-4 text-xs text-[#8b97a8]">{j.workModel}</td><td className="px-3 py-4"><span className="rounded-full border border-white/[.07] px-2.5 py-1 text-[11px]">{j.recommendation}</span></td><td className="px-3 py-4"><a href={j.url} target="_blank" rel="noreferrer" className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-[#bfeeff]">Apply ↗</a></td></tr>)}</tbody></table></div>
      <div className="grid gap-2 lg:hidden">{pageRows.map(j=><JobCard key={j.id} job={j} onOpen={()=>setSelected(j)} compared={compare.includes(j.id)} onCompare={()=>toggleCompare(j.id)} compareDisabled={!compare.includes(j.id)&&compare.length>=4}/>)}</div>
      <div className="mt-4 flex items-center justify-between text-xs text-[#718095]"><span>Page {page} of {totalPages}</span><div className="flex gap-2"><button disabled={page===1} onClick={()=>setPage(p=>Math.max(1,p-1))} className="rounded-lg border border-white/[.07] px-3 py-2 disabled:opacity-30">Previous</button><button disabled={page===totalPages} onClick={()=>setPage(p=>Math.min(totalPages,p+1))} className="rounded-lg border border-white/[.07] px-3 py-2 disabled:opacity-30">Next</button></div></div></section>

      {compared.length>=2&&<CompareSection jobs={compared} onRemove={id=>toggleCompare(id)}/>} 
    </div>
    {selected&&<DetailsDrawer job={selected} tracking={tracking[selected.id]||TRACK_DEFAULT} onTrack={p=>patchTrack(selected.id,p)} onClose={()=>setSelected(null)}/>} 
  </div>
}
