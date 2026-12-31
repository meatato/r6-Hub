
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import JSZip from 'jszip';
import {OPERATORS,MAPS,MAPS_ALL,CHALLENGE_POOL,RANKS,OP_EXTRA,WEAPONS,ATTACHMENTS,GUIDES,QUIZ,NEWS_FALLBACK} from './data'
// Live stats config: leave empty until a stats.cc publishable key (scc_pub_...) is approved for this origin.
const STATSCC_PUBLISHABLE_KEY = ''; // e.g. 'scc_pub_...' — publishable keys are origin-locked & read-only, safe in browser
const STATSCC_BASE = 'https://api.stats.cc/siege';
// Recently viewed tracker (shared)
const pushRecent=(kind:string,label:string)=>{const r:{kind:string;label:string;when:string}[]=load('sh_recent',[]); const next=[{kind,label,when:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})},...r.filter(x=>!(x.kind===kind&&x.label===label))].slice(0,8); save('sh_recent',next)}
import './style.css'
document.title='SIEGE HUB | Rainbow Six Siege Companion'

function load(k:string,d:any){try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d}catch{return d}}
function save(k:string,v:any){localStorage.setItem(k,JSON.stringify(v))}
const rand=<T,>(a:T[])=>a[Math.floor(Math.random()*a.length)]
// In-app toast (replaces blocking alert popups)
let toastFn:((msg:string)=>void)|null=null
const toast=(msg:string)=>{ if(toastFn) toastFn(msg); else console.log(msg) }

type Profile={name:string;rank:string;kd:string;winrate:string;matches:number;theme:string}
const DEF_PROFILE:Profile={name:'Player',rank:'Unranked',kd:'0.00',winrate:'0.0',matches:0,theme:'Tactical Orange'}

function useCountUp(target:number,dec=0,dur=1100){
 const [v,setV]=useState(0)
 useEffect(()=>{let raf=0;const t0=Date.now();const tick=()=>{const p=Math.min(1,(Date.now()-t0)/dur);setV(+(target*(1-Math.pow(1-p,3))).toFixed(dec));if(p<1)raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(raf)},[target])
 return v
}
type MatchRec={id:string;map:string;result:'Victory'|'Defeat'|'Draw';score:string;kills:number;deaths:number;date:string;operator:string}
const DEFAULT_MATCHES:MatchRec[]=[
{id:'m1',map:'Clubhouse',result:'Victory',score:'7-3',kills:8,deaths:4,date:'Today',operator:'Ash'},
{id:'m2',map:'Consulate',result:'Defeat',score:'4-7',kills:6,deaths:7,date:'Yesterday',operator:'Jäger'},
{id:'m3',map:'Kafe',result:'Victory',score:'7-5',kills:11,deaths:5,date:'2 days ago',operator:'Thermite'},
{id:'m4',map:'Bank',result:'Victory',score:'7-2',kills:7,deaths:3,date:'3 days ago',operator:'IQ'},
{id:'m5',map:'Oregon',result:'Draw',score:'6-6',kills:9,deaths:6,date:'4 days ago',operator:'Bandit'},
{id:'m6',map:'Outback',result:'Defeat',score:'3-7',kills:4,deaths:8,date:'5 days ago',operator:'Valkyrie'},
]
function Dashboard({profile,setProfile}:{profile:Profile;setProfile:(p:Profile)=>void}){
 const linked:any = load('sh_linked',null)
 const isLive = !!linked?.live
 const hasLiveStats = isLive && !!(linked.rank || linked.soloRank || (linked.kd||0)>0 || (linked.matches||0)>0 || (linked.totalGames||0)>0)
 const dispKd = hasLiveStats && linked.kd!==undefined && linked.kd!==null ? String(linked.kd) : profile.kd
 const dispWr = hasLiveStats && linked.winrate!==undefined && linked.winrate!==null ? String(linked.winrate) : profile.winrate
 const dispRank = hasLiveStats && linked.rank && linked.rank!=='—' ? String(linked.rank) : profile.rank
 const dispMatches = hasLiveStats && linked.matches!==undefined && linked.matches!==null ? Number(linked.matches) : profile.matches
 const flexRank = hasLiveStats ? (linked.rank||'—') : dispRank
 const flexPeak = hasLiveStats ? (linked.peak||'—') : '—'
 const flexRP = hasLiveStats ? linked.rp : undefined
 const soloRankD = hasLiveStats ? (linked.soloRank||'—') : '—'
 const soloPeakD = hasLiveStats ? (linked.soloPeak||'—') : '—'
 const soloRPD = hasLiveStats ? linked.soloRP : undefined
 const hasSolo = !!(hasLiveStats && linked.soloRank && linked.soloRank!=='—')
 const totalGamesD = hasLiveStats ? (linked.totalGames!==undefined&&linked.totalGames!==null?linked.totalGames:(linked.matches??profile.matches)) : profile.matches
 const favOpD:any = hasLiveStats ? { name: linked.favOp||'—', rounds: linked.favRounds, top: Array.isArray(linked.topOps)?linked.topOps:[] } : null
 const nav=(p:string)=>window.dispatchEvent(new CustomEvent('sh-nav',{detail:p}))
 const [pts,setPts]=useState<number[]>(()=>load('sh_perf',[42,55,48,62,58,70,66,74,69,81,77,85,82,90]))
 const [sel,setSel]=useState<number|null>(null)
 const [matches,setMatches]=useState<MatchRec[]>(()=>load('sh_matches',DEFAULT_MATCHES))
 const [favs] = useState<string[]>(()=>load('sh_favs',[]))
 const [showForm,setShowForm]=useState(false)
 const [form,setForm]=useState({map:'Clubhouse',result:'Victory' as MatchRec['result'],score:'7-3',kills:8,deaths:5,operator:'Ash',date:'Today'})
 const [editId,setEditId]=useState<string|null>(null)
 useEffect(()=>save('sh_matches',matches),[matches]); useEffect(()=>save('sh_perf',pts),[pts])
 const kdAnim=useCountUp(parseFloat(dispKd)||0,2); const wrAnim=useCountUp(parseFloat(dispWr)||0,1); const mAnim=useCountUp(dispMatches,0)
 const wins=matches.filter(m=>m.result==='Victory').length, losses=matches.filter(m=>m.result==='Defeat').length, draws=matches.filter(m=>m.result==='Draw').length
 const totalK=matches.reduce((a,m)=>a+m.kills,0), totalD=matches.reduce((a,m)=>a+m.deaths,0)
 const recentKD=totalD?(totalK/totalD).toFixed(2):'0.00'
 const best=pts.length?Math.max(...pts):0
 const opCount:Record<string,number>={}; matches.forEach(m=>opCount[m.operator]=(opCount[m.operator]||0)+1)
 const mostPlayed=Object.entries(opCount).sort((a,b)=>b[1]-a[1]).slice(0,3)
 const favOps=OPERATORS.filter(o=>favs.includes(o.id)).slice(0,6)
 const rankHist=['Silver','Gold','Platinum','Emerald','Diamond']
 const submit=()=>{
   if(editId){setMatches(matches.map(m=>m.id===editId?{...m,...form}:m)); setEditId(null)}
   else setMatches([{id:'m'+Date.now(),...form},...matches])
   setShowForm(false)
 }
 const startEdit=(m:MatchRec)=>{setForm({map:m.map,result:m.result,score:m.score,kills:m.kills,deaths:m.deaths,operator:m.operator,date:m.date});setEditId(m.id);setShowForm(true)}
 const addSession=()=>{const v=Math.min(100,Math.max(5,Math.round((pts[pts.length-1]||50)+(Math.random()*16-7)))); setPts([...pts.slice(-13),v])}
 return <>
  {(()=>{const fo=OPERATORS.find(o=>o.name==='Ash')!; const fm=MAPS[0]; const recent:any[]=load('sh_recent',[]);
   return <><section className="grid g2 mb16">
   <div className="card hero"><div className="label">⭐ Featured Operator</div><h3 style={{fontSize:28,margin:'4px 0'}}>{fo.name}</h3><p className="small"><b style={{color:'#fff'}}>{fo.ability}</b> — {fo.desc}</p><p className="small">Primary {fo.weapon} · {(OP_EXTRA[fo.id]||{}).secondary||''}</p></div>
   <div className="card hero"><div className="label">🗺 Featured Map</div><h3 style={{fontSize:28,margin:'4px 0'}}>{fm.name}</h3><p className="small">{fm.attack}</p><p className="small">Sites: {fm.sites.join(' · ')}</p></div>
   </section>
   {recent.length>0&&<div className="card mb16"><div className="label">Recently viewed</div><div className="row mt8">{recent.map((r:any,i:number)=><span key={i} className="badge">{r.kind==='operator'?'🎯':r.kind==='map'?'🗺':r.kind==='weapon'?'🔫':'👁'} {r.label} <span className="small">· {r.when}</span></span>)}</div></div>}
   </>})()}
  <div className="row" style={{marginBottom:14}}>{[['Operators','operators'],['Loadout Lab','loadout'],['Aim Trainer','aim'],['Challenges','challenges'],['Training','training'],['Maps','maps']].map(([l,p]:any)=><button key={p} className="btn sec" style={{padding:'9px 14px'}} onClick={()=>{const ev=new CustomEvent('sh-nav',{detail:p});window.dispatchEvent(ev)}}>⚡ {l}</button>)}</div>
  {!hasLiveStats && <div className="card" style={{marginBottom:16,borderColor:'#facc1588'}}><div className="row" style={{justifyContent:'space-between'}}><div><b style={{color:'#facc15'}}>No live account linked on this device yet</b><div className="small">The numbers below are your <b style={{color:'#fff'}}>manually typed</b> profile values (Settings) — they only change to real Ubisoft/stats.cc data after a successful Player Lookup <b style={{color:'#fff'}}>in this browser</b> with a working scc_pub_ key. Searching without a valid key, or on another device/browser, won't link here.</div></div><button className="btn" onClick={()=>window.dispatchEvent(new CustomEvent('sh-nav',{detail:'player'}))}>Link my account</button></div></div>}
  {hasLiveStats && <div className="card hero" style={{marginBottom:16}}>
    <div className="row" style={{justifyContent:'space-between',alignItems:'flex-start'}}>
      <div><div className="label">🔗 Live account · stats.cc (Ubisoft data)</div><h3 style={{fontSize:28,margin:'2px 0'}}>{linked.username}</h3><div className="small">{(linked.platform||'').toUpperCase()} · Level {linked.level??'—'}{linked.season?' · '+linked.season:''} · Linked {linked.at||''}</div></div>
      <div className="row"><button className="btn" onClick={()=>nav('player')}>↻ Refresh stats</button><button className="btn sec" onClick={()=>nav('player')}>Manage link</button></div>
    </div>
    <div className="grid g2 mt16">
      <div className="card pad12"><div className="label">Flex — Ranked</div><b style={{fontSize:24}}>{flexRank}</b><div className="small">Peak {flexPeak}{flexRP!==undefined&&flexRP!==null?' · '+flexRP+' RP':''}</div></div>
      <div className="card pad12"><div className="label">Solo/Duo — Ranked</div><b style={{fontSize:24}}>{hasSolo?soloRankD:'—'}</b><div className="small">{hasSolo?('Peak '+soloPeakD+(soloRPD!==undefined&&soloRPD!==null?' · '+soloRPD+' RP':'')):'No Solo/Duo record this season'}</div></div>
    </div>
  </div>}
  <section className="grid g4">
   <div className="card"><div className="label">Flex Rank</div><div className="big" style={{fontSize:26}}>{flexRank}</div><div className="small">{hasLiveStats?('Peak '+flexPeak+(flexRP!==undefined&&flexRP!==null?' · '+flexRP+' RP':'')+' · Live '+(linked.username||'')):('Manual: '+dispRank+' — link for live')}</div></div>
   <div className="card"><div className="label">Solo/Duo Rank</div><div className="big" style={{fontSize:26}}>{hasLiveStats?(hasSolo?soloRankD:'—'):'—'}</div><div className="small">{hasLiveStats?(hasSolo?('Peak '+soloPeakD+(soloRPD!==undefined&&soloRPD!==null?' · '+soloRPD+' RP':'')):'No Solo/Duo record this season'):'Link your account to see Solo/Duo'}</div></div>
   <div className="card"><div className="label">K/D · Win Rate (Flex)</div><div className="big">{hasLiveStats?dispKd:kdAnim.toFixed(2)} <span style={{fontSize:16,color:'#cfd6df'}}>/ {hasLiveStats?dispWr:wrAnim.toFixed(1)}%</span></div><div className="small">{hasLiveStats?'Live ranked · stats.cc season totals':'Manual profile values — link for live'}</div></div>
   <div className="card"><div className="label">Total Games (season)</div><div className="big">{hasLiveStats?totalGamesD:Math.round(mAnim)}</div><div className="small">{hasLiveStats?('All modes · Flex '+(dispMatches)+' played'+(favOpD?.name&&favOpD.name!=='—'?' · ★ '+favOpD.name:'')):'Manual profile value'}</div></div>
  </section>
  {hasLiveStats && <section className="grid g2 mt16">
    <div className="card hero"><div className="label">★ Favourite operator — overall</div><h3 style={{fontSize:26,margin:'4px 0'}}>{favOpD?.name||'—'}</h3><p className="small">{favOpD?.rounds!==undefined&&favOpD?.rounds!==null?favOpD.rounds+' rounds this season · most-played across every playlist':'Season operator stats appear after ranked matches are recorded'}</p>{favOpD?.name&&favOpD.name!=='—'&&<button className="btn sec" style={{marginTop:8}} onClick={()=>nav('operators')}>View operator →</button>}</div>
    <div className="card"><div className="label">Top operators this season</div>{favOpD?.top?.length?<div className="mt8">{favOpD.top.slice(0,5).map((o:any,i:number)=><div key={o.slug||i} className="row" style={{justifyContent:'space-between',padding:'5px 0',borderBottom:'1px solid #ffffff12'}}><span><b style={{color:i===0?'#ffb347':'#fff'}}>{i===0?'★ ':''}{o.name}</b> <span className="small">· {o.rounds} rounds{o.wins!==null&&o.wins!==undefined?' · '+o.wins+'W':''}{o.losses!==null&&o.losses!==undefined?'–'+o.losses+'L':''}{o.kd!==null&&o.kd!==undefined?' · K/D '+o.kd:''}</span></span></div>)}</div>:<p className="small mt8">No per-operator stats returned yet — press <b style={{color:'#fff'}}>↻ Refresh stats</b> after playing ranked.</p>}</div>
  </section>}

  <section className="grid g2 mt16">
   <div className="card"><div className="row spread"><h3>Performance — Last 14 sessions</h3><span className="pill">SAMPLE DATA</span></div>
    <p className="small">Rating points per session. Click a bar for detail, or record a new session.</p>
    <div className="bars">{pts.map((v,i)=><div key={i} className={'bar'+(sel===i?' active':'')} title={'Session '+(i+1)+': '+v+' pts'} style={{height:v+'%'}} onClick={()=>setSel(sel===i?null:i)}/>)}</div>
    <div className="row mt10">
     <span className="small">Peak: <b style={{color:'#fff'}}>{best} pts</b></span>
     <span className="small">Trend: <b style={{color:'#4ade80'}}>{pts.length>1?(pts[pts.length-1]-pts[0]>=0?'+':'')+(pts[pts.length-1]-pts[0])+' pts this fortnight':''}</b></span>
     {sel!==null&&<span className="badge">Session {sel+1}: {pts[sel]} pts — {sel===pts.length-1?'Latest session':sel>0?(pts[sel]>=pts[sel-1]?'Improved on previous':'Down on previous'):'First session'}</span>}
     <button className="btn sec" onClick={addSession}>＋ Record Session</button>
    </div>
    <h3 style={{marginTop:16}}>Win / Loss Breakdown</h3>
    <div className="row"><span className="badge" style={{background:'#14532d66',borderColor:'#22c55e88'}}>Victories: {wins}</span><span className="badge" style={{background:'#7f1d1d66',borderColor:'#ef444488'}}>Defeats: {losses}</span><span className="badge" style={{background:'#713f1266',borderColor:'#facc1588'}}>Draws: {draws}</span><span className="small">Your records (above): K/D {recentKD} from {totalK} kills / {totalD} deaths</span></div>
    <h3 style={{marginTop:16}}>Rank Progression</h3>
    <div className="row">{rankHist.map((r,i)=><span key={r} className="badge" style={r===dispRank?{background:'#ff7a1a',color:'#fff'}:i<rankHist.indexOf(dispRank)?{background:'#14532d66'}:{}}>{r}{r===dispRank?' ●':''}</span>)}</div>
    <p className="small">● = {hasLiveStats?'live Flex rank ('+flexRank+')':'current manual rank'}. {hasSolo?'Solo/Duo: '+soloRankD+' · ':''}See Season Progress below.</p>
   </div>

   <div className="card"><div className="row spread"><h3>Match History</h3><button className="btn" onClick={()=>{setShowForm(!showForm);setEditId(null)}}>{showForm?'Close':'＋ Add Match'}</button></div>
    {showForm&&<div style={{border:'1px solid #ff7a1a55',borderRadius:12,padding:12,marginTop:10}}>
     <div className="grid g2">
      <label className="small">Map<select className="inp" value={form.map} onChange={e=>setForm({...form,map:e.target.value})}>{MAPS.map(m=><option key={m.name}>{m.name}</option>)}<option>Kafe</option></select></label>
      <label className="small">Result<select className="inp" value={form.result} onChange={e=>setForm({...form,result:e.target.value as MatchRec['result']})}><option>Victory</option><option>Defeat</option><option>Draw</option></select></label>
      <label className="small">Score<input className="inp" value={form.score} onChange={e=>setForm({...form,score:e.target.value})}/></label>
      <label className="small">Operator<select className="inp" value={form.operator} onChange={e=>setForm({...form,operator:e.target.value})}>{OPERATORS.map(o=><option key={o.id}>{o.name}</option>)}</select></label>
      <label className="small">Kills<input className="inp" type="number" value={form.kills} onChange={e=>setForm({...form,kills:+e.target.value})}/></label>
      <label className="small">Deaths<input className="inp" type="number" value={form.deaths} onChange={e=>setForm({...form,deaths:+e.target.value})}/></label>
      <label className="small">When<input className="inp" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label>
     </div>
     <div className="row mt10"><button className="btn" onClick={submit}>{editId?'Save Changes':'Add Match'}</button>{editId&&<button className="btn sec" onClick={()=>{setEditId(null);setShowForm(false)}}>Cancel edit</button>}</div>
    </div>}
    {matches.map(m=>(
    <div className="match" key={m.id}><div><b>{m.map}</b> <span className="small">· {m.operator}</span><div className="small">{m.date} · Score {m.score} · K/D {m.kills}/{m.deaths} ({m.deaths?(m.kills/m.deaths).toFixed(2):'—'})</div>
     <div className="row" style={{marginTop:4}}><button className="btn sec btnsm" onClick={()=>startEdit(m)}>Edit</button><button className="btn sec btnsm" onClick={()=>setMatches(matches.filter(x=>x.id!==m.id))}>Delete</button></div></div>
     <span className={m.result==='Victory'?'win':m.result==='Defeat'?'loss':'draw'}>{m.result}</span></div>))}
    {!matches.length&&<p className="small">No matches yet — add your first one above.</p>}
    <p className="small mt10">Your own records are saved locally. Sample defaults come from demo data.</p>
   </div>
  </section>

  <section className="grid g2 mt16">
   <div className="card"><h3>⭐ Favourite Operators</h3>
    {favOps.length?favOps.map(o=><div key={o.id} className="match"><div><b>{o.name}</b><div className="small">{o.ability} · {o.side}</div></div><span className="badge">{o.role}</span></div>):<p className="small">No favourites yet — star operators in the Operator Picker and they will appear here.</p>}
   </div>
   <div className="card"><h3>🏅 Most Played (from your records)</h3>
    {mostPlayed.length?mostPlayed.map(([op,n],i)=><div key={op} className="match"><div><b>#{i+1} {op}</b><div className="small">Played in {n} recorded match{n>1?'es':''}</div></div><span className="badge">{Math.round(n/Math.max(1,matches.length)*100)}% of games</span></div>):<p className="small">Add matches to see your most-played operators.</p>}
    <h3 style={{marginTop:14}}>🏆 Personal Bests</h3>
    <div className="grid g3">
     <div className="card pad12"><div className="label">Most kills</div><b style={{fontSize:22}}>{matches.length?Math.max(...matches.map(m=>m.kills)):'—'}</b></div>
     <div className="card pad12"><div className="label">Best K/D</div><b style={{fontSize:22}}>{matches.length?Math.max(...matches.map(m=>m.deaths?m.kills/m.deaths:m.kills)).toFixed(2):'—'}</b></div>
     <div className="card pad12"><div className="label">Peak session</div><b style={{fontSize:22}}>{best||'—'} pts</b></div>
    </div>
   </div>
  </section>

  <div className="card mt16"><h3>Season Progress</h3>
   {hasLiveStats ? <>
     <div className="grid g2"><div className="card pad12"><div className="label">Flex</div><b style={{fontSize:20}}>{flexRank}</b><div className="small">Peak {flexPeak}{flexRP!==undefined&&flexRP!==null?' · '+flexRP+' RP':''} · {linked.season||''}</div></div><div className="card pad12"><div className="label">Solo/Duo</div><b style={{fontSize:20}}>{hasSolo?soloRankD:'—'}</b><div className="small">{hasSolo?('Peak '+soloPeakD+(soloRPD!==undefined&&soloRPD!==null?' · '+soloRPD+' RP':'')):'No Solo/Duo record this season'}</div></div></div>
     <p className="small mt12">Live from {linked.username} (stats.cc). Refresh anytime in <b style={{color:'#fff'}}>Player Lookup → ↻ Fetch latest</b>. Manual rank picker is hidden while linked so live values can't be overwritten by accident — unlink in Player Lookup to edit manually.</p>
     <div className="row mt12"><button className="btn" onClick={()=>nav('player')}>↻ Refresh live stats</button><button className="btn sec" onClick={()=>nav('player')}>Manage link</button></div>
   </> : <>
     <p className="small">{dispRank} IV → {dispRank} I · 82% to next tier</p>
     <div style={{height:12,background:'#26262a',borderRadius:6,marginTop:10}}><div style={{width:'82%',height:'100%',background:'linear-gradient(90deg,#ff7a1a,#ffb347)',borderRadius:6}}/></div>
     <div className="row mt12">{RANKS.map(r=><button key={r} className={profile.rank===r?'btn':'btn sec'} onClick={()=>setProfile({...profile,rank:r})}>{r}</button>)}</div>
     <p className="small">Manual profile — tap a rank to update instantly (saved locally), or link your account in Player Lookup for real Flex/Solo ranks.</p>
   </>}
  </div>
 </>
}


function OpDetail({op,onClose,isFav,toggleFav}:{op:any;onClose:()=>void;isFav:boolean;toggleFav:()=>void}){
 const ex=OP_EXTRA[op.id]||{secondary:'—',gadgets:'—'}
 return <div className="modal" onClick={onClose}><div className="modalbox" onClick={e=>e.stopPropagation()}>
  <div className="row spread"><span className="pill">{op.side} · {op.country}</span><button className="btn sec" onClick={onClose}>✕ Close</button></div>
  <h2 style={{fontSize:34,margin:'12px 0 2px'}}>{op.name}</h2><div className="small">Real name: {op.real} · Role: {op.role} · Difficulty: {op.difficulty}</div>
  <p style={{lineHeight:1.7}}><b>{op.ability}</b><br/><span className="small">{op.desc}</span></p>
  <div className="grid g2">
   <div className="card pad12"><div className="label">Primary weapons</div><b>{op.weapon}</b></div>
   <div className="card pad12"><div className="label">Secondary weapons</div><b>{ex.secondary}</b></div>
   <div className="card pad12"><div className="label">Gadgets</div><b>{ex.gadgets}</b></div>
   <div className="card pad12"><div className="label">Ratings</div>
    <div className="row" style={{justifyContent:'space-between',marginTop:6}}><span className="small">Speed</span><span className="pips">{[1,2,3].map(i=><span key={i} className={i<=op.speed?'pip on':'pip'}/>)}</span><b>{op.speed}/3</b></div>
    <div className="row" style={{justifyContent:'space-between',marginTop:6}}><span className="small">Armor</span><span className="pips">{[1,2,3].map(i=><span key={i} className={i<=op.armor?'pip on':'pip'}/>)}</span><b>{op.armor}/3</b></div></div>
  </div>
  <button className="btn mt14" onClick={toggleFav}>{isFav?'★ Favourited — tap to remove':'☆ Add to favourites'}</button>
 </div></div>
}
function Operators(){
 const [side,setSide]=useState<'All'|'Attacker'|'Defender'>('All'); const [q,setQ]=useState(''); const [role,setRole]=useState('All');
 const [favs,setFavs]=useState<string[]>(()=>load('sh_favs',[])); const [onlyFav,setOnlyFav]=useState(false);
 const [pickA,setPickA]=useState<any>(null); const [pickD,setPickD]=useState<any>(null);
 const [selOp,setSelOp]=useState<any>(null); const [diff,setDiff]=useState('All'); const [cmp,setCmp]=useState<string[]>([])
 useEffect(()=>save('sh_favs',favs),[favs])
 const roles=['All',...Array.from(new Set(OPERATORS.map(o=>o.role)))]
 const list=OPERATORS.filter(o=>(side==='All'||o.side===side)&&(role==='All'||o.role===role)&&(diff==='All'||o.difficulty===diff)&&(!onlyFav||favs.includes(o.id))&&(o.name+o.ability+o.country).toLowerCase().includes(q.toLowerCase()))
 const toggle=(id:string)=>setFavs(favs.includes(id)?favs.filter(x=>x!==id):[...favs,id])
 const avatars:Record<string,string> = {Attacker:'⚔',Defender:'🛡'}
 return <>
  <div className="card mb16"><h3>Operator Picker 🎲</h3><p className="small">Stuck on who to play? Let fate decide — perfect for warm-ups and challenges.</p>
   <div className="row mt10">
    <button className="btn" onClick={()=>setPickA(rand(OPERATORS.filter(o=>o.side==='Attacker')))}>🎲 Random Attacker</button>
    <button className="btn sec" onClick={()=>setPickD(rand(OPERATORS.filter(o=>o.side==='Defender')))}>🎲 Random Defender</button>
   </div>
   {(pickA||pickD)&&<div className="grid g2 mt14">
    {pickA&&<div className="card" style={{borderColor:'#ff7a1a'}}><div className="label">Attacker pick</div><h3 style={{fontSize:26}}>{pickA.name}</h3><p className="small"><b style={{color:'#fff'}}>{pickA.ability}</b> — {pickA.desc}</p></div>}
    {pickD&&<div className="card" style={{borderColor:'#3b82f6'}}><div className="label">Defender pick</div><h3 style={{fontSize:26}}>{pickD.name}</h3><p className="small"><b style={{color:'#fff'}}>{pickD.ability}</b> — {pickD.desc}</p></div>}
   </div>}
  </div>
  <div className="row"><input className="inp" style={{flex:2}} placeholder="Search operator, ability, country…" value={q} onChange={e=>setQ(e.target.value)}/>
   <select className="inp" style={{flex:1}} value={role} onChange={e=>setRole(e.target.value)}>{roles.map(r=><option key={r}>{r}</option>)}</select>
   <select className="inp" style={{flex:1}} value={diff} onChange={e=>setDiff(e.target.value)}>{['All','Easy','Medium','Hard'].map(d=><option key={d}>{d==='All'?'All difficulties':d}</option>)}</select>
   <label className="small"><input type="checkbox" checked={onlyFav} onChange={e=>setOnlyFav(e.target.checked)}/> Favourites only ({favs.length})</label></div>
  <div className="tabs">{(['All','Attacker','Defender'] as const).map(s=><button key={s} className={side===s?'tab active':'tab'} onClick={()=>setSide(s)}>{s==='All'?'All Operators':s+'s'}</button>)}</div>
  {cmp.length===2&&<div className="card" style={{marginBottom:14,borderColor:'#ff7a1a'}}><div className="row spread"><h3>⚖ Operator Comparison</h3><button className="btn sec" onClick={()=>setCmp([])}>Clear</button></div>
   {(()=>{const [a,b]=cmp.map(id=>OPERATORS.find(o=>o.id===id)!); const row=(l:string,va:any,vb:any)=><div className="match"><span className="small" style={{width:130}}>{l}</span><b style={{flex:1,textAlign:'center'}}>{va}</b><b style={{flex:1,textAlign:'center'}}>{vb}</b></div>;
   return <div><div className="row"><span className="small" style={{width:130}}>Operator</span><b style={{flex:1,textAlign:'center',fontSize:20}}>{a.name}</b><b style={{flex:1,textAlign:'center',fontSize:20}}>{b.name}</b></div>
   {row('Side',a.side+' · '+a.country,b.side+' · '+b.country)}{row('Ability',a.ability,b.ability)}{row('Primary',a.weapon,b.weapon)}{row('Secondary',(OP_EXTRA[a.id]||{}).secondary||'—',(OP_EXTRA[b.id]||{}).secondary||'—')}{row('Gadgets',(OP_EXTRA[a.id]||{}).gadgets||'—',(OP_EXTRA[b.id]||{}).gadgets||'—')}{row('Speed',a.speed+'/3',b.speed+'/3')}{row('Armor',a.armor+'/3',b.armor+'/3')}{row('Difficulty',a.difficulty,b.difficulty)}
   <p className="small">Verdict: {a.speed+b.armor>b.speed+b.armor?a.name+' has the stronger stat profile.':b.speed+b.armor>a.speed+a.armor?b.name+' has the stronger stat profile.':'Dead even on stats — pick by playstyle and team need.'}</p></div>})()}
  </div>}
  {cmp.length===1&&<p className="small">Comparing {OPERATORS.find(o=>o.id===cmp[0])?.name} — pick one more operator with “Compare”.</p>}
  <div className="opgrid">{list.map(o=>(
   <article className="card op" key={o.id}><div className="ophead"><button className={favs.includes(o.id)?'fav on':'fav'} aria-label="Favourite" onClick={()=>toggle(o.id)}>★</button>
    <div className="avatar">{avatars[o.side]}</div><div className="label" style={{color:o.side==='Attacker'?'#ff8a94':'#93c5fd'}}>{o.side} · {o.country}</div><h3 style={{fontSize:24,margin:'4px 0'}}>{o.name}</h3><div className="small">Real name: {o.real} · {o.role} · {o.difficulty}</div></div>
    <div style={{padding:16}}><b>{o.ability}</b><p className="small">{o.desc}</p><p className="small">Primary: {o.weapon}</p>
    <div className="row spread"><span className="small">Speed</span><span className="pips">{[1,2,3].map(i=><span key={i} className={i<=o.speed?'pip on':'pip'}/>)}</span></div>
    <div className="row" style={{justifyContent:'space-between',marginTop:6}}><span className="small">Armor</span><span className="pips">{[1,2,3].map(i=><span key={i} className={i<=o.armor?'pip on':'pip'}/>)}</span></div>
    <div className="row mt12"><button className="btn" style={{padding:'8px 12px'}} onClick={()=>{setSelOp(o);pushRecent('operator',o.name+' — '+o.ability)}}>Full Profile</button><button className={cmp.includes(o.id)?'btn':'btn sec'} style={{padding:'8px 12px'}} onClick={()=>setCmp(cmp.includes(o.id)?cmp.filter(x=>x!==o.id):cmp.length>=2?[cmp[1],o.id]:[...cmp,o.id])}>{cmp.includes(o.id)?'✓ Comparing':'⚖ Compare'}</button></div></div></article>))}
  </div>
  {selOp&&<OpDetail op={selOp} onClose={()=>setSelOp(null)} isFav={favs.includes(selOp.id)} toggleFav={()=>toggle(selOp.id)}/>}
  {!list.length&&<p className="small">No operators match. <button className="btn sec" onClick={()=>{setQ('');setSide('All');setRole('All');setOnlyFav(false)}}>Clear filters</button></p>}
 </>
}

function MapVisual({m,curSite,onSite}:{m:any;curSite:string;onSite:(s:string)=>void}){
 const sites:string[] = m?.sites||[];
 const isNone = sites.length===0 || sites.some((s:string)=>/Unavailable|None —|verify/i.test(s));
 // deterministic pseudo-layout per map so each visual is distinct but stable
 const seed = (m?.name||'').split('').reduce((a:number,c:string)=>a+c.charCodeAt(0),0);
 const spots = sites.map((s:string,i:number)=>{
   const x = 14 + ((seed*(i+3)*37)%62);
   const y = 16 + ((seed*(i+5)*29)%58);
   return {name:s,x,y};
 });
 return <div>
  <div className="layoutmap" style={{height:240,cursor:'default'}}>
   <div style={{position:'absolute',left:'4%',top:'6%'}} className="small">⬆ NORTH · {m?.name} — schematic (not official plan)</div>
   <div style={{position:'absolute',right:'4%',top:'6%'}} className="small">{isNone?'No standard bomb sites':sites.length+' bomb site(s)'}</div>
   {/* corridor hints */}
   <div style={{position:'absolute',left:'6%',top:'48%',width:'88%',height:10,background:'#ffffff10',borderRadius:6}}/>
   <div style={{position:'absolute',left:'48%',top:'10%',width:10,height:'80%',background:'#ffffff10',borderRadius:6}}/>
   {isNone ? <div style={{position:'absolute',inset:0,display:'grid',placeItems:'center',textAlign:'center'}}><div><div style={{fontSize:28}}>🗺</div><p className="small">No standard bomb sites on this map<br/>(see profile note — not invented)</p></div></div>
   : spots.map((p:any,i:number)=>{
     const active = p.name===curSite;
     return <button key={p.name} onClick={()=>onSite(p.name)} title={p.name} style={{position:'absolute',left:p.x+'%',top:p.y+'%',transform:'translate(-50%,-50%)',zIndex:2,background:active?'#ff7a1a':'#1c1c1f',color:'#fff',border:'2px solid '+(active?'#ffb347':'#ff7a1a88'),borderRadius:12,padding:'6px 9px',fontWeight:800,fontSize:12,maxWidth:'34%'}}>
      💣 {p.name}
     </button>})}
   <div style={{position:'absolute',left:'4%',bottom:'6%'}} className="small">{(m?.callouts||[]).slice(0,4).join(' · ')}</div>
  </div>
  <p className="small" style={{marginTop:6}}>Tap a 💣 site to select it in the tactical board below. Schematic positions are illustrative — verify exact rooms in-game. Official blueprints: Ubisoft map pages (Downloads → Blueprints).</p>
 </div>
}
function Maps(){
 const ALL:any[]=(MAPS_ALL||[]) as any[];
 const [cat,setCat]=useState<string>('All');
 const clearFilters=()=>{setQ('');setCat('All');setModeF('All modes');setOnlyFav(false)};
 const [modeF,setModeF]=useState<string>('All modes');
 const [q,setQ]=useState('');
 const [sortAZ,setSortAZ]=useState(true);
 const [onlyFav,setOnlyFav]=useState(false);
 const [favs,setFavs]=useState<string[]>(()=>load('sh_mapfavs',[]));
 useEffect(()=>save('sh_mapfavs',favs),[favs]);
 const [selId,setSelId]=useState<string>(()=>{ const st=load('sh_selmap',''); return (ALL.find((m:any)=>m.id===st)||ALL[0])?.id||'' });
 useEffect(()=>{ if(selId) save('sh_selmap',selId) },[selId]);
 const [site,setSite]=useState('');
 const [sideTab,setSideTab]=useState<'Attack'|'Defence'>('Attack');
 const [floor,setFloor]=useState(0);
 const [zoom,setZoom]=useState(1);
 const [bpImg,setBpImg]=useState<string>('');
 const [bpParts,setBpParts]=useState<{name:string;url:string}[]>([]);
 const [bpBusy,setBpBusy]=useState(false);
 const [bpErr,setBpErr]=useState('');
 const loadOfficialBlueprint=async()=>{
   const url=bpUrlFor(m); if(!url){ setBpErr('No official blueprint ZIP is published for '+m.name+'.'); return }
   setBpBusy(true); setBpErr('');
   try{
     const res=await fetch(url); if(!res.ok) throw new Error('HTTP '+res.status);
     const buf=await res.arrayBuffer();
     const zip=await JSZip.loadAsync(buf);
     const imgs=Object.values(zip.files).filter((f:any)=>!f.dir && /\.(png|jpe?g|webp)$/i.test(f.name));
     imgs.sort((a:any,b:any)=>a.name.localeCompare(b.name));
     const parts:any[]=[];
     for(const f of imgs as any[]){ const blob=await f.async('blob'); const fn=f.name.split('/').pop()||''; const numM=fn.match(/-(\d+)\.[a-z]+$/i); parts.push({name:fn, url:URL.createObjectURL(blob), sheet: numM?Number(numM[1]):null}) }
     if(!parts.length) throw new Error('no images in zip');
     setBpParts(parts); const first=parts.find((p:any)=>p.sheet===floor+1)||parts[0]; setBpImg(first.url); setBpName(first.name);
     toast('Official '+m.name+' blueprint loaded ✓ '+parts.length+' floor image(s)');
   }catch(e:any){ setBpErr('Could not load the official blueprint just now ('+(e?.message||'network')+'). Use Load-my-image below, or the Ubisoft link above.'); }
   finally{ setBpBusy(false) }
 };
 const [bpName,setBpName]=useState<string>('');
 const onBpFile=(e:any)=>{ const f=e.target.files?.[0]; if(!f) return; if(!/^image\//.test(f.type)){ toast('Please choose an image file (PNG/JPG/WebP)'); return } const rd=new FileReader(); rd.onload=()=>{ setBpImg(String(rd.result||'')); setBpName(f.name); toast('Blueprint loaded on this device ✓') }; rd.readAsDataURL(f) };
 const [note,setNote]=useState(''); const [saved,setSaved]=useState<any[]>(()=>load('sh_strats',[]));
 const [title,setTitle]=useState('');
 const [markers,setMarkers]=useState<any[]>(()=>load('sh_markers',[]));
 const [dragId,setDragId]=useState<string|null>(null);
 const [comp,setComp]=useState<string[]>(()=>load('sh_mapcomp',[]));
 useEffect(()=>save('sh_strats',saved),[saved]); useEffect(()=>save('sh_markers',markers),[markers]); useEffect(()=>save('sh_mapcomp',comp),[comp]);
 const m:any = ALL.find((x:any)=>x.id===selId) || ALL[0];
 const curSite = (m?.sites||[]).includes(site) ? site : (m?.sites?.[0]||'—');
 const toggleFav=(id:string)=>setFavs(favs.includes(id)?favs.filter(x=>x!==id):[...favs,id]);
 const openMap=(mm:any)=>{ setSelId(mm.id); setSite(mm.sites?.[0]||''); setFloor(0); setZoom(1); setBpImg(''); setBpName(''); setBpParts([]); setBpErr(''); pushRecent('map', mm.name) };
 const modesList = ['All modes','Ranked','Unranked','Quick Match','Team Deathmatch'];
 let filtered = ALL.slice();
 if(cat==='Competitive') filtered=filtered.filter((x:any)=>x.cat==='Competitive');
 else if(cat==='Other') filtered=filtered.filter((x:any)=>x.cat==='Other');
 else if(cat==='Legacy') filtered=filtered.filter((x:any)=>x.cat==='Legacy');
 else if(cat==='Favourites') filtered=filtered.filter((x:any)=>favs.includes(x.id));
 if(modeF!=='All modes') filtered=filtered.filter((x:any)=>(x.modes||[]).includes(modeF));
 if(onlyFav) filtered=filtered.filter((x:any)=>favs.includes(x.id));
 if(q.trim()){ const t=q.trim().toLowerCase(); filtered=filtered.filter((x:any)=>(x.name+' '+x.location+' '+(x.sites||[]).join(' ')+' '+(x.callouts||[]).join(' ')).toLowerCase().includes(t)) }
 if(cat==='All'&&!q.trim()&&modeF==='All modes'&&!onlyFav){ const order:any={Competitive:0,Other:1,Legacy:2}; filtered.sort((a:any,b:any)=> (order[a.cat]-order[b.cat]) || a.name.localeCompare(b.name)); } else { filtered.sort((a:any,b:any)=> sortAZ ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)); }
 const mapMarkers=markers.filter((x:any)=>x.map===m?.name&&x.site===curSite);
 const addMarker=(e:any)=>{
   const el=e.currentTarget; const r=el.getBoundingClientRect(); const x=Math.round((e.clientX-r.left)/r.width*100), y=Math.round((e.clientY-r.top)/r.height*100)
   setMarkers([...markers,{id:'k'+Date.now(),map:m.name,site:curSite,x,y,side:sideTab,label:sideTab==='Attack'?'⚔':'🛡'}])
 }
 const onMove=(e:any)=>{
   if(!dragId) return
   const box=e.currentTarget; const r=box.getBoundingClientRect()
   const x=Math.min(97,Math.max(3,Math.round((e.clientX-r.left)/r.width*100))), y=Math.min(95,Math.max(5,Math.round((e.clientY-r.top)/r.height*100)))
   setMarkers(markers.map((mk:any)=>mk.id===dragId?{...mk,x,y}:mk))
 }
 const add=()=>{if(!note.trim())return toast('Write a strategy note first'); setSaved([{title:title||m.name+' — '+curSite,map:m.name,site:curSite,side:sideTab,note,when:new Date().toLocaleDateString(),markers:markers.filter((x:any)=>x.map===m.name&&x.site===curSite).length},...saved]); setNote('')}
 const toggleComp=(name:string)=>setComp(comp.includes(name)?comp.filter((x:string)=>x!==name):comp.length>=5?comp:[...comp,name]);
 const siteIdx=Math.max(0,(m?.sites||[]).indexOf(curSite));
 const floorsArr:string[] = m?.floors||['Ground'];
 const floorName = floorsArr[Math.min(floor,floorsArr.length-1)]||'Ground';
 const ubiSlug=(mm:any)=>{
   const map:any={kafe:'kafe-dostoyevsky',hereford:'hereford-base','presidential-plane':'presidential-plane','close-quarter':'close-quarter',district:'district','stadium-alpha':'stadium-alpha','stadium-bravo':'stadium-bravo','emerald-plains':'emerald-plains','nighthaven-labs':'nighthaven-labs','calypso-casino':'calypso-casino'};
   return map[mm?.id] || mm?.id || ''
 };
 const ubiUrl=(mm:any)=>{ const s=ubiSlug(mm); return s?('https://www.ubisoft.com/en-us/game/rainbow-six/siege/game-info/maps/'+s):'https://www.ubisoft.com/en-us/game/rainbow-six/siege/game-info/maps' };
 const BP_BASE='https://ubistatic-a.ubisoft.com/0106/gamesites/rainbow6/blueprints/';
 const bpFile:any={bank:'r6-maps-bank-blueprints.zip',border:'r6-maps-border-blueprints.zip','calypso-casino':'r6-maps-calypso-casino-blueprints.zip',chalet:'r6-maps-chalet-blueprints.zip','close-quarter':'r6-maps-closequarter-blueprints_june22.zip',clubhouse:'r6-maps-clubhouse-blueprints.zip',coastline:'r6-maps-coastline-blueprints.zip',consulate:'r6-maps-consulate-blueprints_may23.zip','emerald-plains':'r6-maps-emeraldplains-blueprints.zip',favela:'r6-maps-favela-blueprints.zip',fortress:'r6-maps-fortress-blueprints.zip',hereford:'r6-maps-hereford-blueprints.zip',house:'r6-maps-house-blueprints.zip',kafe:'r6-maps-kafe-blueprints.zip',kanal:'r6-maps-kanal-blueprints.zip',lair:'r6-maps-lair-blueprints.zip','nighthaven-labs':'r6-maps-nighthavenlabs-blueprints.zip',oregon:'r6-maps-oregon-blueprints.zip',outback:'r6-maps-outback-blueprints.zip','presidential-plane':'r6-maps-plane-blueprints.zip',skyscraper:'r6-maps-skyscraper-blueprints.zip','stadium-alpha':'r6-maps-stadiumalpha-blueprints.zip','stadium-bravo':'r6-maps-stadiumbravo-blueprints.zip','theme-park':'r6-maps-themepark-blueprints.zip',tower:'r6-maps-tower-blueprints.zip',villa:'r6-maps-villa-blueprints.zip',yacht:'r6-maps-yacht-blueprints.zip'};
 const bpUrlFor=(mm:any)=>{ const f=bpFile[mm?.id]; return f?BP_BASE+f:null };
 const catBadge=(c:string)=> c==='Competitive'?'#14532d':c==='Legacy'?'#7f1d1d':'#713f12';
 if(!m) return <div className="card empty"><b>No maps loaded</b><p className="small">Map data failed to load on this device — reload the page.</p></div>;
 return <>
  <div className="card hero">
   <h3 style={{fontSize:28,margin:'2px 0'}}>🗺 Map Hub — complete database</h3>
   <p className="small">{ALL.length} maps · {ALL.filter((x:any)=>x.cat==='Competitive').length} competitive (ranked pool) · {ALL.filter((x:any)=>x.cat==='Other').length} other playable · {ALL.filter((x:any)=>x.cat==='Legacy').length} legacy/removed. Click any card for its full profile, floor schematic and tactical board.</p>
   <div className="row mt12"><button className="btn" onClick={()=>setCat('Competitive')}>🏆 Competitive ({ALL.filter((x:any)=>x.cat==='Competitive').length})</button><button className="btn" onClick={()=>setCat('Other')}>🎮 Other Playable ({ALL.filter((x:any)=>x.cat==='Other').length})</button><button className="btn sec" onClick={()=>setCat('Legacy')}>🕰 Legacy ({ALL.filter((x:any)=>x.cat==='Legacy').length})</button><button className="btn sec" onClick={()=>{setCat('All');setModeF('All modes');setQ('');setOnlyFav(false)}}>Show all {ALL.length} maps</button></div>
   <p className="small" style={{marginTop:8}}>Default view lists <b style={{color:'#fff'}}>all {ALL.length} maps</b>: Competitive first, then Other Playable, then Legacy — scroll down past the competitive cards. If you only see ~15, a filter is on: press <b style={{color:'#fff'}}>Show all maps</b>.</p>
   <div className="grid g3 mt16">
    <label className="small">Search maps<input className="inp" placeholder="Search name, site or callout… e.g. Oregon, Tower" value={q} onChange={e=>setQ(e.target.value)}/></label>
    <label className="small">Game mode<select className="inp" value={modeF} onChange={e=>setModeF(e.target.value)}>{modesList.map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="small">Sort<select className="inp" value={sortAZ?'az':'za'} onChange={e=>setSortAZ(e.target.value==='az')}><option value="az">Name A → Z</option><option value="za">Name Z → A</option></select></label>
   </div>
   <div className="tabs">
    {[['All','All Maps'],['Competitive','Competitive Maps'],['Other','Other Playable Maps'],['Legacy','Legacy / Removed Maps'],['Favourites','★ Favourites']].map(([k,l]:any)=><button key={k} className={cat===k?'tab active':'tab'} onClick={()=>setCat(k)}>{l} ({k==='All'?ALL.length:k==='Favourites'?favs.length:ALL.filter((x:any)=>x.cat===k).length})</button>)}
    <button className={onlyFav?'tab active':'tab'} onClick={()=>setOnlyFav(!onlyFav)}>★ Favourites only</button>
   </div>
   <p className="small">{filtered.length} map(s) shown{favs.length?' · '+favs.length+' favourited':''}</p>
  </div>

  {filtered.length===0 && <div className="card empty mt16"><div style={{fontSize:36}}>🗺</div><b>No maps match your filters</b><p className="small">Try clearing the search or choosing a different category/mode.</p><button className="btn mt10" onClick={()=>{setQ('');setCat('All');setModeF('All modes');setOnlyFav(false)}}>Clear filters</button></div>}

  {ALL.filter((x:any)=>x.cat==='Competitive').length>0 && cat==='All' && !q.trim() && modeF==='All modes' && !onlyFav && <p className="small mt16" style={{color:'#ffb347'}}>Showing all {ALL.length} maps grouped below: Competitive first, then Other Playable, then Legacy. Scroll down past the competitive cards to see the rest, or use the buttons at the top of this page.</p>}
  <div className="grid g2 mt16">
   {filtered.map((x:any,idx:number)=>{ const prev=(filtered[idx-1] as any); const showHead = (cat==='All'&&!q.trim()&&modeF==='All modes'&&!onlyFav) && (!prev || prev.cat!==x.cat); return (<>{showHead&&<div style={{gridColumn:'1 / -1',marginTop:idx>0?18:0}}><h3 style={{fontSize:22,margin:'2px 0'}}>{x.cat==='Competitive'?'🏆 Competitive maps':x.cat==='Other'?'🎮 Other playable maps':'🕰 Legacy / removed maps'} <span className="small">({ALL.filter((y:any)=>y.cat===x.cat).length})</span></h3></div>}<div key={x.id} className="card" style={{borderColor:selId===x.id?'#ff7a1a':'',cursor:'pointer'}} onClick={()=>openMap(x)}>
     <div className="row" style={{justifyContent:'space-between',alignItems:'flex-start'}}><div><h3 style={{fontSize:24,margin:0}}>{x.name}</h3><div className="small">{x.location} · {x.released}</div></div><button className="btn sec" style={{padding:'6px 10px'}} onClick={e=>{e.stopPropagation();toggleFav(x.id)}} title="Favourite map">{favs.includes(x.id)?'★ Faved':'☆ Fav'}</button></div>
     <div className="row mt8"><span className="badge" style={{background:catBadge(x.cat)+'66'}}>{x.cat==='Competitive'?'Competitive / Ranked pool':x.cat==='Legacy'?'Legacy / Removed':'Other Playable'}</span>{(x.modes||[]).slice(0,3).map((md:string)=><span key={md} className="badge">{md}</span>)}</div>
     <p className="small" style={{marginTop:8}}>{x.desc}</p><div className="row mt8"><span className="badge">💣 {(x.sites||[]).length} bomb site(s)</span><span className="small">{(x.sites||[])[0]||'No standard sites'}</span><a href={ubiUrl(x)} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} className="badge" title="Official Ubisoft page">🌐 Ubisoft ↗</a><span className="badge">🏢 {(x.floors||[]).length} floors</span></div>
     <div className="small" style={{marginTop:6}}><b style={{color:'#fff'}}>Sites:</b> {(x.sites||[]).join(' · ')}</div>
     <div className="small"><b style={{color:'#fff'}}>Floors:</b> {(x.floors||[]).join(' · ')}</div>
     <button className="btn mt10" onClick={e=>{e.stopPropagation();openMap(x)}}>{selId===x.id?'▼ Profile open below':'Open profile →'}</button>
    </div></>); })}
  </div>

  <div className="card mt16" id="map-profile">
   <div className="row" style={{justifyContent:'space-between',alignItems:'flex-start'}}>
    <div><div className="label">{m.cat==='Competitive'?'Competitive Map':m.cat==='Legacy'?'Legacy / Removed Map':'Other Playable Map'} · {m.location}</div><h3 style={{fontSize:32,margin:'2px 0'}}>{m.name}</h3><div className="small">Released: {m.released}</div></div>
    <button className="btn sec" onClick={()=>toggleFav(m.id)}>{favs.includes(m.id)?'★ Favourited':'☆ Favourite this map'}</button>
   </div>
   <p style={{lineHeight:1.7,marginTop:10}}>{m.desc}</p>
   <div className="row mt8">{(m.modes||[]).map((md:string)=><span key={md} className="badge">{md}</span>)}<span className="pill">{(m.floors||[]).length} floor(s)</span></div>
   <div style={{marginTop:12}}><MapVisual m={m} curSite={curSite} onSite={setSite}/><div className="row mt8">
     <a className="btn" href={ubiUrl(m)} target="_blank" rel="noreferrer">🌐 Official Ubisoft page — {m.name} ↗</a>
     <a className="btn sec" href={ubiUrl(m)} target="_blank" rel="noreferrer">⬇ Get blueprints (.zip) on Ubisoft ↗</a>
   </div>
   <p className="small" style={{marginTop:6}}>Direct link to <b style={{color:'#fff'}}>{m.name}</b> on ubisoft.com — on that page use <b style={{color:'#fff'}}>Blueprints → download blueprints (.zip)</b> for the official floor plan. {m.cat==='Legacy'?'Note: legacy/removed maps may have limited or no current blueprint — that is Ubisoft’s page, not a SIEGE HUB error.':''} (Opens ubisoft.com in a new tab; SIEGE HUB doesn't host their files, and schematic pin positions above remain illustrative.)</p></div>
   {m.note&&<p className="small" style={{marginTop:8,color:'#facc15'}}>⚠ {m.note}</p>}

   <h3 style={{marginTop:18}}>Bomb sites &amp; callouts</h3>
   <div className="tabs">{(m.sites||[]).map((s:string)=><button key={s} className={curSite===s?'tab active':'tab'} onClick={()=>setSite(s)}>{s}</button>)}</div>
   <div className="row">{(m.callouts||[]).map((c:string)=><span key={c} className="badge">{c}</span>)}</div>
   <p className="small mt8">Selected site: <b style={{color:'#fff'}}>{curSite}</b></p>

   <h3 style={{marginTop:18}}>Interactive floor schematic — {floorName}</h3>
   <p className="small">Schematic overview (not an official floor plan — room shapes are illustrative). Switch floors, zoom, and click the board to drop your own Attack/Defence markers for the selected site.</p>
   <div className="row mt8" style={{flexWrap:'wrap'}}>
     <button className="btn" disabled={bpBusy} onClick={loadOfficialBlueprint}>{bpBusy?'Loading blueprint…':'⚡ Load official blueprint (1 tap)'}</button>
     <a className="btn sec" href={ubiUrl(m)} target="_blank" rel="noreferrer">🌐 Ubisoft page ↗</a>
     <label className="btn sec" style={{cursor:'pointer',display:'inline-flex',alignItems:'center'}}>📂 Load my image for {m.name}<input type="file" accept="image/*" style={{display:'none'}} onChange={onBpFile}/></label>
     {bpImg&&<><span className="badge">✓ {bpName}</span><button className="btn sec btnsm" onClick={()=>{setBpImg('');setBpName('')}}>Remove blueprint</button></>}
     <span className="small"><b style={{color:'#fff'}}>⚡ 1-tap</b> fetches Ubisoft's official ZIP in your browser and loads it here — no download/unzip needed. Or load your own image. Both stay on your device (memory only).</span>
   </div>
   {bpErr&&<p className="small" style={{marginTop:6,color:'#f87171'}}>⚠ {bpErr}</p>}
   {bpParts.length>0&&<div className="row mt8" style={{flexWrap:'wrap'}}><span className="small">Blueprint sheets ({bpParts.length}):</span>{bpParts.map((p:any,i:number)=>{ const fl = p.sheet? floorsArr[p.sheet-1] : null; return <button key={i} className={bpImg===p.url?'btn btnsm':'btn sec btnsm'} onClick={()=>{setBpImg(p.url);setBpName(p.name); if(p.sheet && floorsArr[p.sheet-1]) setFloor(p.sheet-1)}} title={fl?('Show '+fl):p.name}>{fl?('Sheet '+p.sheet+' · '+fl):('Sheet '+(i+1))}</button>})}</div>}
   <div className="tabs">{floorsArr.map((f:string,i:number)=><button key={f} className={floor===i?'tab active':'tab'} onClick={()=>{setFloor(i);setZoom(1); const p=(bpParts as any[]).find((x:any)=>x.sheet===i+1); if(p){setBpImg(p.url);setBpName(p.name)} }}>{f}{bpParts.length?((bpParts as any[]).some((x:any)=>x.sheet===i+1)?' · Sheet '+(i+1):'') : ''}</button>)}
    <button className="btn sec" onClick={()=>setZoom(Math.max(0.6,+(zoom-0.2).toFixed(1)))}>− Zoom</button><span className="small">{Math.round(zoom*100)}%</span><button className="btn sec" onClick={()=>setZoom(Math.min(2.5,+(zoom+0.2).toFixed(1)))}>+ Zoom</button></div>
   <div className="tabs"><button className={sideTab==='Attack'?'tab active':'tab'} onClick={()=>setSideTab('Attack')}>⚔ Attack</button><button className={sideTab==='Defence'?'tab active':'tab'} onClick={()=>setSideTab('Defence')}>🛡 Defence</button></div>
   <div style={{overflow:'auto',borderRadius:16}}>
   <div className="layoutmap" style={{transform:'scale('+zoom+')',transformOrigin:'top left',minWidth:'100%'}} onClick={addMarker} onMouseMove={onMove} onMouseUp={()=>setDragId(null)} onMouseLeave={()=>setDragId(null)}
     onTouchMove={(e:any)=>{if(dragId){const t=e.touches[0]; onMove({clientX:t.clientX,clientY:t.clientY,currentTarget:e.currentTarget})}}} onTouchEnd={()=>setDragId(null)}>
    {bpImg&&<img src={bpImg} alt={'Official blueprint loaded by you for '+m.name} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain',opacity:0.92,pointerEvents:'none'}}/>}
    <div className="sitezone" style={{left:(12+siteIdx*24)+'%',top:'26%',width:'24%',height:'44%'}}><span className="small" style={{position:'absolute',top:6,left:8,color:'#ffb9c0'}}>{curSite}</span></div>
    <div style={{position:'absolute',left:'4%',top:'8%'}} className="small">⬆ NORTH · {floorName}{bpImg?' · '+(bpName||'blueprint'):''}</div>
    <div style={{position:'absolute',left:'4%',bottom:'8%'}} className="small">Callouts: {(m.callouts||[]).slice(0,3).join(' · ')}</div>
    {mapMarkers.map((mk:any)=>(
     <div key={mk.id} className="marker" style={{left:mk.x+'%',top:mk.y+'%',background:mk.side==='Attack'?'#ff7a1a':'#2563eb'}}
       onMouseDown={e=>{e.stopPropagation();setDragId(mk.id)}}
       onClick={e=>{e.stopPropagation(); if(!dragId) setMarkers(markers.filter((x:any)=>x.id!==mk.id))}}
       title={mk.side+' marker'}>{mk.label}</div>))}
   </div></div>
   <div className="row mt8"><span className="small">{mapMarkers.length} marker(s) on {curSite}</span>
    <button className="btn sec btnmd" onClick={()=>setMarkers(markers.filter((x:any)=>!(x.map===m.name&&x.site===curSite)))}>Clear site markers</button></div>

   <div className="grid g2 mt16">
    <div className="card"><h3>⚔ Attacker strategy</h3><p style={{lineHeight:1.7}}>{m.attack}</p></div>
    <div className="card"><h3>🛡 Defender strategy</h3><p style={{lineHeight:1.7}}>{m.defence}</p></div>
   </div>
   <div className="grid g2 mt10">
    <div className="card"><div className="label">Recommended attackers</div>{(m.opsA||[]).map((o:string)=><div key={o} className="match"><span>{o}</span><span className="row"><span className="badge">{OPERATORS.find((x:any)=>x.name===o)?.ability||''}</span><button className={'btn '+(comp.includes(o)?'':'sec')} style={{padding:'6px 10px'}} onClick={()=>toggleComp(o)}>{comp.includes(o)?'✓ In comp':'+ Comp'}</button></span></div>)}</div>
    <div className="card"><div className="label">Recommended defenders</div>{(m.opsD||[]).map((o:string)=><div key={o} className="match"><span>{o}</span><span className="row"><span className="badge">{OPERATORS.find((x:any)=>x.name===o)?.ability||''}</span><button className={'btn '+(comp.includes(o)?'':'sec')} style={{padding:'6px 10px'}} onClick={()=>toggleComp(o)}>{comp.includes(o)?'✓ In comp':'+ Comp'}</button></span></div>)}</div>
   </div>
   <div className="card" style={{marginTop:12,borderColor:'#ff7a1a66'}}><h3>🏗 Team Composition ({comp.length}/5) — {sideTab}</h3>
    {comp.length?comp.map((o:string,i:number)=><div key={o} className="match"><span><b>#{i+1} {o}</b> <span className="small">· {OPERATORS.find((x:any)=>x.name===o)?.side} · {(OP_EXTRA[OPERATORS.find((x:any)=>x.name===o)?.id||'']||{}).gadgets||''}</span></span><button className="btn sec btnsm" onClick={()=>toggleComp(o)}>Remove</button></div>):<p className="small">Add recommended operators above to build a 5-operator comp for this site.</p>}
    {comp.length===5&&<p className="small" style={{color:'#4ade80'}}>✓ Full 5-operator composition ready — now save the strategy below.</p>}
   </div>
   <div className="grid g2 mt10">
    <div className="card"><div className="label">🌱 Beginner tips</div><p className="small" style={{lineHeight:1.7}}>{m.tipsB}</p></div>
    <div className="card"><div className="label">🚀 Advanced tips</div><p className="small" style={{lineHeight:1.7}}>{m.tipsA}</p></div>
   </div>
   <h3 style={{marginTop:18}}>Save your own strategy</h3>
   <input className="inp" placeholder="Strategy title (optional)" value={title} onChange={e=>setTitle(e.target.value)}/>
   <textarea className="inp" rows={3} placeholder="Your callouts, utility usage, plant spots…" value={note} onChange={e=>setNote(e.target.value)}/>
   <button className="btn mt10" onClick={add}>💾 Save Strategy</button>
  </div>
  <div className="grid g2 mt16">{saved.map((s:any,i:number)=>(
   <div className="card" key={i}><div className="label">{s.map} · {s.site} · {s.side}{s.markers?(' · '+s.markers+' markers'):''}</div><h3>{s.title}</h3><p className="small">{s.note}</p><div className="row"><span className="small">{s.when}</span><button className="btn sec" onClick={()=>setSaved(saved.filter((_:any,j:number)=>j!==i))}>Delete</button></div></div>))}
  </div>{!saved.length&&<div className="card empty"><div style={{fontSize:36}}>🗺</div><b>No saved strategies yet</b><p className="small">Pick a map and site above, drop markers on the board, then write your first strategy — it saves in this browser instantly.</p></div>}
 </>
}


function Squad(){
 const empty=()=>({name:'',rank:'Gold',role:'Entry Fragger',operator:''})
 const [team,setTeam]=useState<any[]>(()=>load('sh_squad',[empty(),empty(),empty(),empty(),empty()]))
 const [squads,setSquads]=useState<any[]>(()=>load('sh_squads',[])); const [sname,setSname]=useState('Alpha Squad'); const [editIdx,setEditIdx]=useState<number|null>(null)
 useEffect(()=>{save('sh_squad',team);save('sh_squads',squads)},[team,squads])
 const setP=(i:number,k:string,v:string)=>setTeam(team.map((p,j)=>j===i?{...p,[k]:v}:p))
 const saveSquad=()=>{
   if(team.some(p=>!p.name.trim()))return toast('Fill all 5 player names first')
   if(editIdx!==null&&squads[editIdx]){setSquads(squads.map((s,i)=>i===editIdx?{name:sname,players:team,when:s.when}:s)); setEditIdx(null); toast('Squad updated ✓')}
   else setSquads([{name:sname,players:team,when:new Date().toLocaleDateString()},...squads])
 }
 const REQUIRED=['Entry Fragger','Hard Breacher','Support','Flex','Intel']
 const rolesPresent=team.map(p=>p.role)
 const missing=REQUIRED.filter(r=>!rolesPresent.includes(r))
 const dupRoles=REQUIRED.filter(r=>rolesPresent.filter(x=>x===r).length>1)
 const sugg=(role:string)=>{
   const pool=OPERATORS.filter(o=>role==='Hard Breacher'?o.role==='Hard Breach':role==='Intel'?/Intel/.test(o.role):role==='Entry Fragger'?/Entry/.test(o.role):role==='Support'?/Support/.test(o.role):true)
   return pool.slice(0,3).map(o=>o.name).join(', ')||'Any (Flex)'
 }
 return <>
  <div className="card"><h3>Create your 5-stack</h3><input className="inp" value={sname} onChange={e=>setSname(e.target.value)} aria-label="Squad name"/>
   <div style={{marginTop:14}}>{team.map((p,i)=>(
    <div className="grid squadgrid" style={{gridTemplateColumns:'1.2fr .8fr 1fr 1fr',marginBottom:10}} key={i}>
     <input className="inp" placeholder={'Player '+(i+1)+' name'} value={p.name} onChange={e=>setP(i,'name',e.target.value)}/>
     <select className="inp" value={p.rank} onChange={e=>setP(i,'rank',e.target.value)}>{RANKS.map(r=><option key={r}>{r}</option>)}</select>
     <select className="inp" value={p.role} onChange={e=>setP(i,'role',e.target.value)}>{['Entry Fragger','Hard Breacher','Support','Flex','Intel','IGL','Anchor','Roamer'].map(r=><option key={r}>{r}</option>)}</select>
     <select className="inp" value={p.operator||''} onChange={e=>setP(i,'operator',e.target.value)}><option value="">Operator (optional)</option>{OPERATORS.map(o=><option key={o.id} value={o.name}>{o.name} ({o.side})</option>)}</select>
    </div>))}
   </div>
   <div className="row"><button className="btn" onClick={saveSquad}>{editIdx!==null?'💾 Update Squad':'💾 Save Squad'}</button>{editIdx!==null&&<button className="btn sec" onClick={()=>setEditIdx(null)}>Cancel edit</button>}<button className="btn sec" onClick={()=>{setTeam([empty(),empty(),empty(),empty(),empty()]);setEditIdx(null)}}>Clear</button></div>
   <p className="small mt8">Average rank: {RANKS[Math.round(team.reduce((a,p)=>a+RANKS.indexOf(p.rank),0)/5)]} · {team.filter(p=>p.name.trim()).length}/5 players named</p>
  </div>

  <div className="card" style={{marginTop:16,borderColor:missing.length?'#facc1588':'#22c55e88'}}><h3>📊 Composition Analysis</h3>
   {REQUIRED.map(r=>{const has=rolesPresent.includes(r); return <div key={r} className="match"><span><b>{r}</b> <span className="small">— suggested: {sugg(r)}</span></span><span className={has?'win':'loss'}>{has?'✓ Covered':'✕ Missing'}</span></div>})}
   {missing.length?<p className="small" style={{color:'#facc15'}}>⚠ Missing roles: {missing.join(', ')} — reassign a Flex/IGL slot to cover them.</p>:<p className="small" style={{color:'#4ade80'}}>✓ Textbook composition — entry, breach, support, flex and intel all covered.</p>}
   {dupRoles.length>0&&<p className="small">Heads-up: {dupRoles.join(', ')} assigned more than once.</p>}
   <p className="small">Operators chosen: {team.filter(p=>p.operator).map(p=>p.operator).join(', ')||'none yet — pick one per player above.'}</p>
  </div>

  <div className="grid g2 mt16">{squads.map((s,i)=>(
   <div className="card" key={i}><div className="label">{s.when}</div><h3>{s.name}</h3>{s.players.map((p:any,j:number)=><div key={j} className="match"><span><b>{p.name}</b></span><span className="small">{p.rank} · {p.role}{p.operator?' · '+p.operator:''}</span></div>)}
   <div className="row mt8"><button className="btn sec" onClick={()=>{setTeam(s.players);setSname(s.name);setEditIdx(i)}}>Edit</button><button className="btn sec" onClick={()=>setSquads(squads.filter((_,j)=>j!==i))}>Delete</button></div></div>))}
  </div>{!squads.length&&<div className="card empty"><div style={{fontSize:36}}>👥</div><b>No saved squads yet</b><p className="small">Name five players above, set ranks and roles, then hit Save Squad — the composition check will tell you if a role is missing.</p></div>}
 </>
}


function LoadoutLab(){
 const [opName,setOpName]=useState('Ash')
 const op=OPERATORS.find(o=>o.name===opName)!
 const opWeapons=WEAPONS.filter(w=>w.op.toLowerCase().includes(opName.toLowerCase())||op.weapon.toLowerCase().includes(w.name.toLowerCase()))
 const [selW,setSelW]=useState('')
 const [atts,setAtts]=useState<string[]>([])
 const [saved,setSaved]=useState<any[]>(()=>load('sh_loadouts',[]))
 const [cmpW,setCmpW]=useState<string[]>([])
 useEffect(()=>save('sh_loadouts',saved),[saved])
 const weapon=WEAPONS.find(w=>w.name===(selW||opWeapons[0]?.name))||opWeapons[0]
 const toggleAtt=(a:string)=>setAtts(atts.includes(a)?atts.filter(x=>x!==a):atts.length>=4?atts:[...atts,a])
 const saveLoadout=()=>{if(!weapon)return; setSaved([{op:opName,weapon:weapon.name,atts,when:new Date().toLocaleDateString()},...saved])}
 const toggleCmp=(n:string)=>setCmpW(cmpW.includes(n)?cmpW.filter(x=>x!==n):cmpW.length>=2?[cmpW[1],n]:[...cmpW,n])
 return <>
  <div className="card"><h3>🔫 Loadout Lab</h3><p className="small">Pick an operator, choose their weapon, stack up to 4 attachments, compare weapons, and save your setups. Weapon stats are community-documented game values.</p>
   <div className="grid g2 mt10">
    <label className="small">Operator<select className="inp" value={opName} onChange={e=>{setOpName(e.target.value);setSelW('');setAtts([])}}>{OPERATORS.map(o=><option key={o.id}>{o.name}</option>)}</select></label>
    <label className="small">Primary weapon<select className="inp" value={weapon?.name||''} onChange={e=>setSelW(e.target.value)} disabled={!opWeapons.length}>{opWeapons.map(w=><option key={w.name}>{w.name}</option>)}</select></label>
   </div>
   {weapon?<div style={{marginTop:12}}>
    <div className="grid g4">
     <div className="card pad12"><div className="label">Damage</div><b style={{fontSize:24}}>{weapon.dmg}</b></div>
     <div className="card pad12"><div className="label">Fire rate</div><b style={{fontSize:24}}>{weapon.rpm?weapon.rpm+' RPM':'Pump'}</b></div>
     <div className="card pad12"><div className="label">Magazine</div><b style={{fontSize:24}}>{weapon.mag}</b></div>
     <div className="card pad12"><div className="label">Best range</div><b style={{fontSize:24}}>{weapon.range}</b></div>
    </div>
    <p className="small mt8">{weapon.type} · Fits: {weapon.op} · Operator ability: <b style={{color:'#fff'}}>{op.ability}</b> · Secondary: {(OP_EXTRA[op.id]||{}).secondary||'—'}</p>
    <div className="label mt10">Attachments (up to 4) — tap to toggle</div>
    <div className="row mt8">{ATTACHMENTS.map(a=><button key={a} className={atts.includes(a)?'btn':'btn sec'} style={{padding:'7px 12px'}} onClick={()=>toggleAtt(a)}>{atts.includes(a)?'✓ ':''}{a}</button>)}</div>
    <div className="row mt12"><button className="btn" onClick={saveLoadout}>💾 Save Loadout</button><span className="small">Build: <b style={{color:'#fff'}}>{opName} · {weapon.name} · {atts.join(', ')||'no attachments'}</b></span></div>
   </div>:<p className="small mt10">No weapons catalogued for {opName} yet in this build — pick another operator (catalogue covers the most-used primaries).</p>}
  </div>

  <div className="card mt16"><h3>⚖ Weapon Comparison</h3><p className="small">Tap “Compare” on any weapon below to line up two guns side by side.</p>
   {cmpW.length===2&&(()=>{const [a,b]=cmpW.map(n=>WEAPONS.find(w=>w.name===n)!); const row=(l:string,va:any,vb:any)=><div className="match"><span className="small" style={{width:120}}>{l}</span><b style={{flex:1,textAlign:'center'}}>{va}</b><b style={{flex:1,textAlign:'center'}}>{vb}</b></div>; return <div className="mt10"><div className="row"><span style={{width:120}} className="small">Weapon</span><b style={{flex:1,textAlign:'center'}}>{a.name}</b><b style={{flex:1,textAlign:'center'}}>{b.name}</b></div>{row('Type',a.type,b.type)}{row('Damage',a.dmg,b.dmg)}{row('Fire rate',a.rpm?a.rpm+' RPM':'Pump',b.rpm?b.rpm+' RPM':'Pump')}{row('Magazine',a.mag,b.mag)}{row('Best range',a.range,b.range)}<p className="small">Verdict: higher damage wins — {a.dmg>b.dmg?a.name:a.dmg<b.dmg?b.name:'dead even on damage; pick by role and feel'}.</p></div>})()}
   <div className="mt10">{WEAPONS.map(w=>(
    <div key={w.name} className="match"><div><b>{w.name}</b> <span className="small">· {w.type} · {w.dmg} dmg · {w.rpm?w.rpm+' RPM':'Pump'} · {w.mag} mag</span><div className="small">Used by: {w.op}</div></div>
    <button className={cmpW.includes(w.name)?'btn':'btn sec'} style={{padding:'7px 12px'}} onClick={()=>toggleCmp(w.name)}>{cmpW.includes(w.name)?'✓ Comparing':'Compare'}</button></div>))}
   </div>
  </div>

  <div className="grid g2 mt16">{saved.map((l,i)=>(
   <div className="card" key={i}><div className="label">{l.when} · {l.op}</div><h3>{l.weapon}</h3><p className="small">{l.atts.length?l.atts.join(' · '):'No attachments'}</p>
   <div className="row"><button className="btn sec" onClick={()=>{pushRecent('loadout',l.op+' '+l.weapon);toast('Loadout applied in lab: '+l.weapon+' with '+(l.atts.join(', ')||'no attachments'))}}>Apply</button>
   <button className="btn sec" onClick={()=>setSaved(saved.filter((_,j)=>j!==i))}>Delete</button></div></div>))}
  </div>{!saved.length&&<div className="card empty"><div style={{fontSize:36}}>🔫</div><b>No saved loadouts yet</b><p className="small">Choose an operator and weapon above, tap up to four attachments, then Save Loadout to keep the build here.</p></div>}
 </>
}

function Aim(){
 const [mode,setMode]=useState<'reaction'|'flick'|'tracking'>('reaction')
 const [best,setBest]=useState<any>(()=>load('sh_aimbest',{reaction:999,flick:0,tracking:0}))
 const [hist,setHist]=useState<any[]>(()=>load('sh_aimhist',[]))
 useEffect(()=>save('sh_aimhist',hist),[hist])
 const logHist=(mode:string,result:string)=>setHist([{mode,result,when:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+' · '+new Date().toLocaleDateString()},...hist].slice(0,20))
 useEffect(()=>save('sh_aimbest',best),[best])
 // Reaction
 const [rState,setRState]=useState<'wait'|'ready'|'go'|'done'>('wait'); const [rTime,setRTime]=useState(0); const t0=useRef(0); const timer=useRef<any>(null)
 const startR=()=>{setRState('ready'); timer.current=setTimeout(()=>{setRState('go');t0.current=Date.now()},1200+Math.random()*2500)}
 const clickR=()=>{if(rState==='ready'){clearTimeout(timer.current);setRState('wait');toast('Too soon! Wait for green/red flash.')} else if(rState==='go'){const ms=Date.now()-t0.current;setRTime(ms);setRState('done'); logHist('Reaction',ms+' ms'); if(ms<best.reaction)setBest({...best,reaction:ms})}}
 // Flick / tracking target game
 const [pos,setPos]=useState({x:50,y:50}); const [hits,setHits]=useState(0); const [tries,setTries]=useState(0); const [running,setRunning]=useState(false); const [targetSize,setTargetSize]=useState(34)
 const move=()=>setPos({x:8+Math.random()*84,y:12+Math.random()*76})
 const hit=()=>{setHits(hits+1);setTries(tries+1);move()}
 const miss=()=>setTries(tries+1)
 useEffect(()=>{if(mode!=='tracking'||!running)return; const id=setInterval(move,900); return ()=>clearInterval(id)},[mode,running])
 const startGame=()=>{setHits(0);setTries(0);setRunning(true);move()}
 const endGame=()=>{
   const acc=tries?Math.round(hits/tries*100):0
   if(mode==='flick'&&hits>best.flick)setBest({...best,flick:hits})
   if(mode==='tracking'&&acc>best.tracking)setBest({...best,tracking:acc})
   setRunning(false); logHist(mode==='flick'?'Flicking':'Tracking',hits+' hits · '+acc+'% acc'); toast((mode==='flick'?'Flicking':'Tracking')+' complete: '+hits+' hits / '+tries+' attempts = '+acc+'% accuracy')
 }
 return <>
  <div className="tabs">{([['reaction','⚡ Reaction Time'],['flick','🎯 Flicking'],['tracking','👁 Tracking']] as const).map(([k,l])=>(
   <button key={k} className={mode===k?'tab active':'tab'} onClick={()=>{setMode(k);setRunning(false);setRState('wait')}}>{l}</button>))}
  </div>
  <section className="grid g3 mb16">
   <div className="card"><div className="label">Best reaction</div><div className="big">{best.reaction===999?'—':best.reaction+'ms'}</div></div>
   <div className="card"><div className="label">Best flick hits</div><div className="big">{best.flick||'—'}</div></div>
   <div className="card"><div className="label">Best tracking acc.</div><div className="big">{best.tracking?best.tracking+'%':'—'}</div></div>
  </section>
  {mode==='reaction'?(
   <div>{rState==='wait'&&<div className="react" style={{background:'#1c1c1f'}} onClick={startR}>Click to start<br/><span className="small">Wait for the flash…</span></div>}
   {rState==='ready'&&<div className="react" style={{background:'#7f1d1d'}} onClick={clickR}>Wait for it…</div>}
   {rState==='go'&&<div className="react" style={{background:'#14532d'}} onClick={clickR}>CLICK NOW!</div>}
   {rState==='done'&&<div className="react" style={{background:'#1c1c1f'}} onClick={()=>setRState('wait')}>{rTime} ms<br/><span className="small">Click to go again {rTime<best.reaction?'· New personal best! 🏆':''}</span></div>}
   <p className="small mt10">Average human reaction is ~250ms. Sub-200ms is elite.</p></div>
  ):(
   <div><div className="row" style={{marginBottom:10}}>
     {!running?<button className="btn" onClick={startGame}>▶ Start {mode==='flick'?'Flicking':'Tracking'} (30s practice)</button>:<button className="btn" onClick={endGame}>⏹ End &amp; Save Score</button>}
     <span className="pill">Hits: {hits} · Attempts: {tries} · Acc: {tries?Math.round(hits/tries*100):0}%</span>
     <label className="small">Target size <select className="inp" style={{width:90,display:'inline-block'}} value={targetSize} onChange={e=>setTargetSize(+e.target.value)}><option value={22}>Small</option><option value={34}>Medium</option><option value={52}>Large</option></select></label></div>
    <div className="targetbox" onClick={miss}><div className="cross"/>{running&&<button className="dot" style={{left:pos.x+'%',top:pos.y+'%',width:targetSize,height:targetSize}} onClick={(e)=>{e.stopPropagation();hit()}} aria-label="Target"/>}
     {!running&&<div style={{position:'absolute',inset:0,display:'grid',placeItems:'center'}}><span className="small">Press Start to begin</span></div>}</div>
    <p className="small mt8">{mode==='flick'?'Click each target as fast as you can — the target teleports after every hit.':'The target moves on its own — track it and click to stay on target.'}</p></div>
  )}
   <div className="card mt16"><div className="row spread"><h3>📈 Training History</h3><button className="btn sec" onClick={()=>setHist([])}>Clear history</button></div>
    {hist.length?hist.map((h:any,i:number)=><div key={i} className="match"><span><b>{h.mode}</b> <span className="small">· {h.result}</span></span><span className="small">{h.when}</span></div>):<p className="small">No sessions yet — finish a reaction test or a flick/tracking round and it will be logged here.</p>}
   </div>
 </>
}

function Training(){
 const [quiz,setQuiz]=useState<any>(()=>load('sh_quiz',{idx:0,score:0,done:false,answers:[]}))
 const [picked,setPicked]=useState<number|null>(null)
 useEffect(()=>save('sh_quiz',quiz),[quiz])
 const q=QUIZ[quiz.idx]
 const answer=(i:number)=>{
   if(picked!==null)return; setPicked(i)
   const ok=i===q.correct
   setQuiz({...quiz,score:quiz.score+(ok?1:0),answers:[...quiz.answers,ok]})
 }
 const next=()=>{setPicked(null); if(quiz.idx+1>=QUIZ.length)setQuiz({...quiz,done:true}); else setQuiz({...quiz,idx:quiz.idx+1})}
 const resetQuiz=()=>{setQuiz({idx:0,score:0,done:false,answers:[]});setPicked(null)}
 return <>
  <div className="grid g2">
   <div className="card"><h3>🎓 Guides & Tutorials</h3>{GUIDES.map((g,i)=>(
    <details key={i} style={{borderBottom:'1px solid #2c2c30',padding:'10px 0'}}><summary style={{cursor:'pointer',fontWeight:800}}>{g.title} <span className="badge">{g.level}</span> <span className="small">· {g.mins} min read</span></summary><p className="small" style={{lineHeight:1.7,marginTop:8}}>{g.text}</p></details>))}
   <p className="small mt8">Aim Trainer drills live in the Aim Trainer tab — put the guides into reps there.</p>
  </div>
   <div className="card"><h3>🧠 Siege Knowledge Quiz</h3>
    {!quiz.done&&q?<>
     <p className="small">Question {quiz.idx+1} of {QUIZ.length} · Score {quiz.score}</p>
     <b style={{fontSize:17}}>{q.q}</b>
     <div style={{marginTop:12}}>{q.a.map((opt:string,i:number)=>(
      <button key={i} className="btn sec" style={{display:'block',width:'100%',textAlign:'left',marginBottom:8,background:picked!==null?(i===q.correct?'#14532d':i===picked?'#7f1d1d':''):(picked===i?'#7f1d1d':'')}} onClick={()=>answer(i)}>{opt}</button>))}
     </div>
     {picked!==null&&<div><p className="small" style={{color:picked===q.correct?'#4ade80':'#f87171'}}>{picked===q.correct?'✓ Correct!':'✕ Not quite — correct answer highlighted green.'} {q.why}</p><button className="btn" onClick={next}>{quiz.idx+1>=QUIZ.length?'See results':'Next question'}</button></div>}
    </>:<div style={{textAlign:'center',padding:'16px 0'}}>
     <div style={{fontSize:52}}>{quiz.score>=5?'🏆':quiz.score>=3?'🎖':'📚'}</div>
     <h3>Quiz complete — {quiz.score}/{QUIZ.length}</h3>
     <p className="small">{quiz.answers.map((a:boolean,i:number)=>(a?'✓':'✕')+' Q'+(i+1)).join('  ')}</p>
     <button className="btn" onClick={resetQuiz}>↻ Retake quiz</button>
    </div>}
   </div>
  </div>
 </>
}


function PlayerLookup({profile,setProfile}:{profile:Profile;setProfile:(p:Profile)=>void}){
 const [platform,setPlatform]=useState('pc'); const [uname,setUname]=useState(profile.name||'')
 const [busy,setBusy]=useState(false); const [refreshing,setRefreshing]=useState(false)
 const [result,setResult]=useState<any>(null); const [summary,setSummary]=useState<any>(null); const [opsList,setOpsList]=useState<any[]>([]); const [err,setErr]=useState('')
 const [rankMap,setRankMap]=useState<any>(()=>load('sh_rankmap',null))
 const [linked,setLinked]=useState<any>(()=>load('sh_linked',null))
 useEffect(()=>save('sh_linked',linked),[linked])
 const [myKey,setMyKey]=useState<string>(()=>load('sh_statscc_key',''))
 useEffect(()=>save('sh_statscc_key',myKey),[myKey])
 const ACTIVE_KEY = STATSCC_PUBLISHABLE_KEY || myKey
 const headers = ()=>({ 'x-api-key': ACTIVE_KEY })
 const num = (v:any)=>{ const n=Number(v); return isFinite(n)?n:null }
 const fetchConfig = async()=>{
   if(rankMap) return rankMap
   try{ const r=await fetch(STATSCC_BASE+'/v2/config',{headers:headers()}); if(r.ok){ const c=await r.json(); setRankMap(c); save('sh_rankmap',c); return c } }catch{}
   return null
 }
 const rankDisplay = (slug:any,cache:any)=>{
   if(!slug || typeof slug!=='string') return '—'
   const ranks = cache?.ranks || cache?.rank || {}
   let ent:any = null
   if(Array.isArray(ranks)) ent = ranks.find((x:any)=>(x.slug||x.id||x.key)===slug)
   else ent = ranks[slug]
   const disp = ent?.display || ent?.name || ent?.title
   if(disp) return String(disp)
   if(/unranked/i.test(slug)) return 'Unranked'
   const core = slug.replace(/^v\d+-/,'')
   return core.split('-').filter(Boolean).map(p=>p==='i'?'I':p==='ii'?'II':p==='iii'?'III':p==='iv'?'IV':p==='v'?'V':p.charAt(0).toUpperCase()+p.slice(1)).join(' ')
 }
 const resolveStats = (data:any, sum:any, cache:any)=>{
   const rankedAll = data?.ranked_season_records || data?.rankedSeasonRecords || {}
   const seasonKeys = Object.keys(rankedAll||{})
   const currentSeason = cache?.constants?.current_season || cache?.current_season || null
   let season:string|null = null
   if(data?.max_rank_season && rankedAll[data.max_rank_season]) season = data.max_rank_season
   if(!season && currentSeason && rankedAll[currentSeason]) season = currentSeason
   if(!season && seasonKeys.length) season = seasonKeys.slice().sort()[seasonKeys.length-1]
   // Prefer current season's ranked record for current rank even if max_rank_season is older
   let curSeason = (currentSeason && rankedAll[currentSeason]) ? currentSeason : season
   const curRec:any = curSeason ? rankedAll[curSeason] : null
   const seasonModesAll = data?.season_mode_records || data?.seasonModeRecords || {}
   const modesFor = (s:string|null)=> s && seasonModesAll[s] ? seasonModesAll[s] : {}
   let rec:any = modesFor(curSeason)
   let modeKey = Object.keys(rec).find(k=>/ranked/i.test(k) && !/solo/i.test(k)) || Object.keys(rec)[0] || ''
   if(!rec[modeKey] && season){ const alt=modesFor(season); const ak=Object.keys(alt).find(k=>/ranked/i.test(k)&&!/solo/i.test(k))||Object.keys(alt)[0]; if(ak){rec=alt; modeKey=ak} }
   const modeRec:any = rec?.[modeKey] || rec?.ranked || {}
   const kills = num(modeRec.kills ?? sum?.kills)
   const deaths = num(modeRec.deaths ?? sum?.deaths)
   const wins = num(modeRec.wins ?? sum?.wins)
   const losses = num(modeRec.losses ?? sum?.losses)
   const matchesN = num(modeRec.matches ?? modeRec.games ?? sum?.matches ?? (wins!==null&&losses!==null?wins+losses:null))
   let kd = num(modeRec.kd)
   if(kd===null && kills!==null && deaths!==null && deaths>0) kd = kills/deaths
   if(kd===null && kills!==null && deaths===0) kd = kills
   // Ignore a zeroed 24h summary when season record has none (kd 0 from 0/0 checks)
   if((kills===0||kills===null) && (deaths===0||deaths===null) && (matchesN===0||matchesN===null)) kd = num(modeRec.kd)
   let winRate: number|null = null
   if(wins!==null && losses!==null && (wins+losses)>0) winRate = wins/(wins+losses)*100
   else { const w=num(modeRec.wr ?? modeRec.win_rate ?? modeRec.winRate); if(w!==null) winRate = w<=1 ? w*100 : w }
   const soloAll = data?.ranked_solo_season_records || data?.rankedSoloSeasonRecords || {}
   let soloSeason = (currentSeason && soloAll[currentSeason]) ? currentSeason : (season && soloAll[season] ? season : null)
   if(!soloSeason){ const sk=Object.keys(soloAll||{}); if(sk.length) soloSeason=sk.slice().sort()[sk.length-1] }
   const soloRec:any = soloSeason ? soloAll[soloSeason] : null
   const soloRankSlug = soloRec?.rank || null
   // Total games this season = sum of matches across every mode record for the season (fallback flex+solo wins/losses)
   let totalGames:number|null = null
   { const allModes = seasonModesAll[curSeason] || seasonModesAll[season] || {}
     let tot=0, seen=false
     Object.values(allModes).forEach((m:any)=>{ const mm=num(m?.matches ?? m?.games ?? (num(m?.wins)!==null&&num(m?.losses)!==null?num(m.wins)+num(m.losses):null)); if(mm!==null){seen=true; tot+=mm} })
     if(seen) totalGames=tot }
   const rankSlug = curRec?.rank || (season? rankedAll[season]?.rank : null)
   const peakSlug = curRec?.max_rank || data?.peak_rank || data?.max_rank
   return { season: curSeason, curRec, modeRec, modeKey, kills, deaths, wins, losses, matchesN, kd, winRate,
     rankName: rankDisplay(rankSlug,cache), rankSlug: rankSlug||null,
     peakName: rankDisplay(peakSlug,cache), rankPoints: curRec?.rank_points ?? null,
     abandons: num(modeRec.abandons ?? sum?.abandons), draws: num(modeRec.draws ?? sum?.draws),
     soloRankName: rankDisplay(soloRankSlug,cache), soloRankSlug, soloPeakName: rankDisplay(soloRec?.max_rank,cache), soloRP: soloRec?.rank_points ?? null, soloSeason,
     totalGames }
 }
 const opDisplayName = (slug:any,cache:any)=>{
   if(!slug||typeof slug!=='string') return '—'
   const ops = cache?.operators || {}
   const ent = Array.isArray(ops)? ops.find((x:any)=>(x.slug||x.id||x.key)===slug) : ops[slug]
   const disp = ent?.display || ent?.name || ent?.title
   if(disp) return String(disp)
   const local:any = (OPERATORS||[]).find((o:any)=>o.id===slug)
   if(local?.name) return local.name
   return slug.split('-').map((p:string)=>p.charAt(0).toUpperCase()+p.slice(1)).join(' ')
 }
 const fetchOps = async(pid:string, season:string|null)=>{
   if(!pid) return []
   try{
     const q = season ? ('?season='+encodeURIComponent(season)) : ''
     const r=await fetch(STATSCC_BASE+'/v2/profiles/'+pid+'/operators'+q,{headers:headers()})
     if(r.ok){ const j=await r.json(); return Array.isArray(j)? j : (j?.operators||j?.data||[]) }
   }catch{}
   return []
 }
 const topOpsFrom = (list:any[], cache:any)=>{
   if(!Array.isArray(list)||!list.length) return []
   const score=(o:any)=> num(o.rounds_played) ?? ((num(o.wins)??0)+(num(o.losses)??0))
   return list.slice().sort((a,b)=>score(b)-score(a)).slice(0,5).map(o=>{
     const k=num(o.kills), d=num(o.deaths)
     return { slug:o.operator, name:opDisplayName(o.operator,cache), rounds:num(o.rounds_played)??((num(o.wins)??0)+(num(o.losses)??0)), wins:num(o.wins), losses:num(o.losses), kills:k, deaths:d, kd:(k!==null&&d!==null&&d>0)?Number((k/d).toFixed(2)):null }
   })
 }
 const fetchSummaryWide = async(pid:string)=>{
   if(!pid) return null
   try{ const r=await fetch(STATSCC_BASE+'/v2/profiles/'+pid+'/summary?playlist=ranked&start_date=2020-01-01T00:00:00Z',{headers:headers()}); if(r.ok) return await r.json() }catch{}
   return null
 }
 const doLink = (data:any, sum:any, cache:any)=>{
   const st = resolveStats(data,sum,cache)
   const has = st.rankSlug || (st.kd||0)>0 || (st.matchesN||0)>0 || st.rankPoints!==null
   setLinked({username: data?.username||uname, platform, at: new Date().toLocaleString(), live: !!has,
     rank: st.rankSlug? st.rankName : undefined, kd: st.kd!==null?Number(st.kd.toFixed(2)):undefined,
     winrate: st.winRate!==null?Number(st.winRate.toFixed(1)):undefined,
     matches: st.matchesN!==null?st.matchesN:undefined, level: data?.level??undefined,
     peak: st.peakName!=='—'?st.peakName:undefined, season: st.season||undefined, rp: st.rankPoints??undefined, soloRank: st.soloRankSlug?st.soloRankName:undefined, soloPeak: st.soloRankSlug?st.soloPeakName:undefined, soloRP: st.soloRP??undefined, totalGames: st.totalGames??undefined})
   return st
 }
 const lookup = async()=>{
   setErr(''); setResult(null); setSummary(null); setOpsList([]);
   if(!ACTIVE_KEY){ setErr('not_configured'); return }
   if(!uname.trim()){ setErr('Enter a username first.'); return }
   setBusy(true)
   try{
     const cache = await fetchConfig()
     const res = await fetch(STATSCC_BASE + '/v2/profiles/' + platform + '/' + encodeURIComponent(uname.trim()), { headers: headers() })
     const data = await res.json().catch(()=>null)
     if(res.status===404){ setErr('No player found for "'+uname+'" on '+platform+'. Check the spelling/platform, or wait a few seconds and retry (new profiles are indexed in the background).') }
     else if(res.ok){
       setResult(data); pushRecent('player', (data?.username||uname)+' ('+platform+')')
       const pid = data?.id || data?.user_id || data?.profile_id
       let s:any=null
       if(pid){ s = await fetchSummaryWide(pid); if(s) setSummary(s) }
       const st = doLink(data,s,cache)
       const ol = await fetchOps(pid, st.season)
       if(ol.length){ setOpsList(ol); const tops=topOpsFrom(ol,cache); if(tops.length){ const fav=tops[0]; setLinked((prev:any)=>prev?{...prev, favOp:fav.name, favOpSlug:fav.slug, favRounds:fav.rounds, topOps:tops}:prev) } }
       if(!st.rankSlug && st.kd===null){ setErr('Profile found (Level '+(data?.level??'—')+'), but this season has no ranked record yet — rank/K-D will show "—" until ranked matches are recorded. Try Fetch latest after playing ranked.') }
     }
     else if(res.status===429){ setErr('Rate limited — wait a few seconds and try again.') }
     else if(res.status===403){ setErr('The stats service refused this lookup (403). Common causes: the key is not approved for this site origin, or the player is not on the application test-profile list. No stats were invented.') }
     else { setErr('Stats service returned '+res.status+'. Try again shortly.') }
   }catch(e){ setErr('Network error — check your connection and retry.') }
   finally{ setBusy(false) }
 }
 const refreshLatest = async()=>{
   if(!result) return
   setRefreshing(true)
   try{
     const cache = await fetchConfig()
     const res = await fetch(STATSCC_BASE + '/v2/profiles/' + platform + '/' + encodeURIComponent(uname.trim()), { headers: headers() })
     if(res.ok){ const data=await res.json(); setResult(data); toast('Latest stats fetched ✓')
       const pid = data?.id || data?.user_id || result.id || result.user_id
       let s:any=null; if(pid){ s = await fetchSummaryWide(pid); if(s) setSummary(s) }
       const st2 = doLink(data,s,cache)
       const ol = await fetchOps(pid, st2.season)
       if(ol.length){ setOpsList(ol); const tops=topOpsFrom(ol,cache); if(tops.length){ const fav=tops[0]; setLinked((prev:any)=>prev?{...prev, favOp:fav.name, favOpSlug:fav.slug, favRounds:fav.rounds, topOps:tops}:prev) } }
     } else toast('Refresh failed ('+res.status+') — showing last fetched data')
   }catch{ toast('Refresh failed — check connection') }
   finally{ setRefreshing(false) }
 }
 const st = result ? resolveStats(result, summary, rankMap) : null
 const kills = st?.kills ?? null, deaths = st?.deaths ?? null, wins = st?.wins ?? null, losses = st?.losses ?? null
 const matchesN = st?.matchesN ?? null, kd = st?.kd ?? null, winRate = st?.winRate ?? null
 const rankName = st?.rankName || '—', peakName = st?.peakName || '—'
 const tops = result ? topOpsFrom(opsList, rankMap) : []
 const applyToProfile = ()=>{
   if(!result) return
   setProfile({...profile,
     name: result.username||uname,
     rank: st?.rankSlug?String(rankName):profile.rank,
     kd: kd!==null?kd.toFixed(2):profile.kd,
     winrate: winRate!==null?winRate.toFixed(1):profile.winrate,
     matches: matchesN!==null?matchesN:profile.matches})
   doLink(result, summary, rankMap)
   toast('Profile updated from live lookup ✓')
 }
 const fetchedAt = result ? new Date().toLocaleTimeString() : ''
 return <div className="grid g2">
  <div className="card hero">
   <h3>🔎 Look up a real player — full stats</h3>
   <p className="small">Enter any Ubisoft username + platform. SIEGE HUB fetches that player's <b style={{color:'#fff'}}>full profile</b> (level, current &amp; peak rank, ranked K/D, win rate, matches, streak) from stats.cc, which sources Ubisoft. No password is ever asked for. Press <b style={{color:'#fff'}}>Fetch latest</b> any time for fresh numbers.</p>
   {!STATSCC_PUBLISHABLE_KEY && <div style={{border:'1px solid #facc1588',background:'#713f1222',borderRadius:12,padding:12,marginTop:10}}>
     <b>🔑 Connect your free stats.cc key (2 minutes, entirely optional)</b>
     <p className="small" style={{marginTop:6}}>Paste a free <b style={{color:'#fff'}}>stats.cc publishable key</b> (<span style={{color:'#fff'}}>scc_pub_…</span>) approved for this site — it saves <b style={{color:'#fff'}}>only in this browser</b>, is origin-locked &amp; read-only. No key yet? Sign up at <b style={{color:'#fff'}}>developers.stats.cc</b>, create “SIEGE HUB”, add your test profile, apply for production, then create a Publishable key for this Netlify address and paste it here. Until then nothing is fetched and nothing is invented.</p>
     <label className="small" style={{display:'block',marginTop:8}}>Your publishable key<input className="inp" type="password" autoComplete="off" placeholder="scc_pub_…" value={myKey} onChange={e=>setMyKey(e.target.value.trim())}/></label>
     {myKey && <p className="small" style={{marginTop:6,color:'#4ade80'}}>✓ Key saved on this device — now press <b>Search player</b>. {myKey.startsWith('scc_pub_')?'Looks like a publishable key.':'Note: keys should start with scc_pub_ — secret scc_sk_ keys must not go in a browser.'}</p>}
     <button className="btn sec" style={{marginTop:8}} onClick={()=>{setMyKey(''); toast('Saved key cleared from this browser')}}>Clear saved key</button>
   </div>}
   <label className="small" style={{display:'block',marginTop:12}}>Platform
     <select className="inp" value={platform} onChange={e=>setPlatform(e.target.value)}>
       <option value="pc">PC (Ubisoft / Steam)</option><option value="xbox">Xbox</option><option value="playstation">PlayStation</option>
     </select></label>
   <label className="small" style={{display:'block',marginTop:10}}>Username<input className="inp" value={uname} onChange={e=>setUname(e.target.value)} placeholder="e.g. meatato" onKeyDown={e=>{if(e.key==='Enter')lookup()}}/></label>
   <div className="row" style={{marginTop:12}}>
     <button className="btn" disabled={busy} onClick={lookup}>{busy?'Searching…':'Search player'}</button>
     {result && <button className="btn sec" disabled={refreshing} onClick={refreshLatest}>{refreshing?'Refreshing…':'↻ Fetch latest from Ubisoft'}</button>}
   </div>
   {err==='not_configured' && !ACTIVE_KEY && <p className="small" style={{marginTop:10,color:'#facc15'}}>⚠ No key on this device yet — paste your free scc_pub_ key above first. Nothing was fetched and no stats were invented.</p>}
   {err && err!=='not_configured' && <p className="small" style={{marginTop:10,color:'#f87171'}}>{err}</p>}
   {linked && <div className="row" style={{marginTop:10}}><span className="small">✓ Linked account: <b style={{color:'#fff'}}>{linked.username}</b> ({linked.platform}) · {linked.at}{linked.live?' · LIVE':''}</span><button className="btn sec" style={{padding:'5px 10px'}} onClick={()=>{setLinked(null); toast('Account unlinked — back to manual profile')}}>Unlink</button></div>}
  </div>
  <div className="card">
   <h3>Full player stats</h3>
   {!result && <p className="small">No live result yet. {ACTIVE_KEY?'Search any username — their full profile (rank, peak, K/D, win rate, matches, streak) loads here.':'Paste your free key on the left, then search any player to load their full stats here.'}</p>}
   {result && <div>
     <div className="row" style={{justifyContent:'space-between'}}><div><h3 style={{fontSize:26,margin:0}}>{result.username||uname}</h3><div className="small">{platform.toUpperCase()} · Level {result.level ?? '—'} · Headshot % {result.hs!==undefined&&result.hs!==null?Number(result.hs).toFixed(1)+'%':'—'}{result.is_cheating_banned?' · ⚠ banned per source':result.is_cheating_flagged?' · ⚠ flagged per source':''}</div></div><span className="pill">LIVE · stats.cc</span></div>
     <div className="grid g3" style={{marginTop:12}}>
       <div className="card pad12"><div className="label">Flex rank (Ranked)</div><b style={{fontSize:20}}>{st?.rankSlug?rankName:'—'}</b><div className="small">Peak: {peakName}{st?.rankPoints!==null&&st?.rankPoints!==undefined?' · '+st.rankPoints+' RP':''}{st?.season?' · '+st.season:''}</div></div>
       <div className="card pad12"><div className="label">Solo/Duo rank</div><b style={{fontSize:20}}>{st?.soloRankSlug?st.soloRankName:'—'}</b><div className="small">{st?.soloRankSlug?('Peak: '+(st.soloPeakName||'—')+(st.soloRP!==null&&st.soloRP!==undefined?' · '+st.soloRP+' RP':'')):'No Solo/Duo ranked record this season'}</div></div>
       <div className="card pad12"><div className="label">Ranked K/D</div><b style={{fontSize:24}}>{kd!==null?kd.toFixed(2):'—'}</b><div className="small">{kills!==null?kills+' kills':'kills —'} / {deaths!==null?deaths+' deaths':'deaths —'}</div></div>
       <div className="card pad12"><div className="label">Win rate</div><b style={{fontSize:24}}>{winRate!==null?winRate.toFixed(1)+'%':'—'}</b><div className="small">{wins!==null?wins+'W':'—W'} · {losses!==null?losses+'L':'—L'}</div></div>
       <div className="card pad12"><div className="label">Flex matches</div><b style={{fontSize:22}}>{matchesN!==null?matchesN:'—'}</b></div>
       <div className="card pad12"><div className="label">Total games (all modes, season)</div><b style={{fontSize:22}}>{st?.totalGames!==null&&st?.totalGames!==undefined?st.totalGames:'—'}</b><div className="small">Ranked flex + solo + other modes this season</div></div>
       <div className="card pad12"><div className="label">Win streak</div><b style={{fontSize:22}}>{summary?.streak!==undefined&&summary?.streak!==null?summary.streak:'—'}</b><div className="small">Current run (ranked window)</div></div>
       <div className="card pad12"><div className="label">RP change (window)</div><b style={{fontSize:22}}>{summary?.rank_points_delta!==undefined&&summary?.rank_points_delta!==null?((summary.rank_points_delta>0?'+':'')+summary.rank_points_delta):'—'}</b></div>
       <div className="card pad12"><div className="label">Abandons</div><b>{st?.abandons!==undefined&&st?.abandons!==null?st.abandons:'—'}</b></div>
       <div className="card pad12"><div className="label">Draws</div><b>{st?.draws!==undefined&&st?.draws!==null?st.draws:'—'}</b></div>
       <div className="card pad12"><div className="label">Last played</div><b style={{fontSize:15}}>{result.last_played_at?new Date(result.last_played_at).toLocaleString():'—'}</b></div>
     </div>
     <div className="card pad12" style={{marginTop:12}}>
       <div className="label">Favourite operators — overall (most rounds this season)</div>
       {tops.length ? <div style={{marginTop:8}}>{tops.map((o:any,i:number)=><div key={o.slug||i} className="row" style={{justifyContent:'space-between',padding:'6px 0',borderBottom:'1px solid #ffffff14'}}><span><b style={{color:i===0?'#ffb347':'#fff'}}>{i===0?'★ ':''}{o.name}</b> <span className="small">· {o.rounds} rounds{o.wins!==null&&o.losses!==null?' · '+o.wins+'W–'+o.losses+'L':''}{o.kd!==null?' · K/D '+o.kd:''}</span></span>{i===0&&<span className="pill">FAVOURITE</span>}</div>)}</div>
       : <p className="small" style={{marginTop:6}}>No per-operator stats returned for this season yet — favourite will appear here once ranked matches are recorded. Overall = season across every playlist; it is never guessed.</p>}
     </div>
     <p className="small" style={{marginTop:10}}>Source: stats.cc Siege API (Ubisoft data) · fetched {fetchedAt}{summary?' · season-wide ranked totals':''}. Rank/K-D/win-rate come from this season's ranked record — not a 24-hour window. Only fields the service returned are shown — missing values stay “—”, never guessed. {result.updated_at?('Profile updated '+new Date(result.updated_at).toLocaleString()):''}</p>
     <div className="row" style={{marginTop:8}}>
       <button className="btn" onClick={applyToProfile}>Use this on my profile</button>
       <button className="btn sec" disabled={refreshing} onClick={refreshLatest}>{refreshing?'Refreshing…':'↻ Fetch latest'}</button>
     </div>
     {linked?.username===(result.username||uname) && <span className="badge" style={{marginLeft:8}}>✓ On your profile</span>}
   </div>}
  </div>
 </div>
}

function Challenges(){
 const daySeed=new Date().toDateString(); const seedIdx=Math.abs(daySeed.split('').reduce((a,c)=>a+c.charCodeAt(0),0))
 const init=()=>load('sh_chal_'+daySeed,[0,1,4].map(i=>CHALLENGE_POOL[(seedIdx+i)%CHALLENGE_POOL.length]).map((c:any,i:number)=>({...c,id:daySeed+i,done:false})))
 const [list,setList]=useState<any[]>(init); const [custom,setCustom]=useState(''); const [diff,setDiff]=useState('Easy')
 const [bank,setBank]=useState<number>(()=>load('sh_xpbank',0))
 useEffect(()=>save('sh_xpbank',bank),[bank])
 useEffect(()=>save('sh_chal_'+daySeed,list),[list])
 const gen=()=>setList([0,1,2].map(()=>{const c=rand(CHALLENGE_POOL);return {...c,id:Math.random()+'',done:false}}))
 const add=()=>{if(!custom.trim())return; setList([...list,{c:custom,diff,xp:100,id:Math.random()+'',done:false,custom:true}]);setCustom('')}
 const toggle=(id:string)=>{const ch=list.find(x=>x.id===id); if(ch&&!ch.done){const gain=ch.xp+(ch.diff==='Hard'?50:ch.diff==='Medium'?20:0); setBank(b=>b+gain)} if(ch&&ch.done){const gain=ch.xp+(ch.diff==='Hard'?50:ch.diff==='Medium'?20:0); setBank(b=>Math.max(0,b-gain))} setList(list.map(x=>x.id===id?{...x,done:!x.done}:x))}
 const totalXp=list.filter(x=>x.done).reduce((a,x)=>a+x.xp+(x.diff==='Hard'?50:x.diff==='Medium'?20:0),0)
 return <>
  <div className="card mb16"><div className="row spread"><div><h3>Daily Challenges</h3><p className="small">New set every day · {new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</p></div><span className="pill">XP today: {totalXp} · Lifetime XP: {bank}</span></div>
  <button className="btn mt10" onClick={gen}>🎲 Generate New Set</button>
  {(()=>{const ach=[['🌱 Getting Started',bank>=0],['🔥 XP Hunter',bank>=200],['⚔ Challenge Slayer',bank>=500],['🏆 Siege Legend',bank>=1000]]; return <div className="row mt10">{ach.map(([t,u]:any)=><span key={t} className="badge" style={u?{background:'#ff7a1a',color:'#fff',opacity:1}:{opacity:.45}}>{t}{u?' ✓':''}</span>)}</div>})()}
  <div style={{height:10,background:'#26262a',borderRadius:5,marginTop:12}}><div style={{width:(list.filter(x=>x.done).length/Math.max(1,list.length)*100)+'%',height:'100%',background:'#ff7a1a',borderRadius:5}}/></div>
  <p className="small">{list.filter(x=>x.done).length} / {list.length} complete</p></div>
  {list.map(ch=>(
   <div className="card" key={ch.id} style={{marginBottom:12,opacity:ch.done?.65:1}}><div className="row spread">
    <div><b style={{textDecoration:ch.done?'line-through':'none'}}>{ch.c}</b><div className="small">{ch.diff} · {ch.xp} XP {ch.custom?'· Custom':''}</div></div>
    <button className="btn sec" onClick={()=>toggle(ch.id)}>{ch.done?'✓ Done':'Mark done'}</button></div></div>))}
  <div className="card"><h3>Create custom challenge</h3><input className="inp" placeholder="e.g. Win a clutch with only pistol" value={custom} onChange={e=>setCustom(e.target.value)}/>
   <div className="row mt10">{['Easy','Medium','Hard'].map(d=><button key={d} className={diff===d?'btn':'btn sec'} onClick={()=>setDiff(d)}>{d}</button>)}
   <button className="btn" onClick={add}>＋ Add Challenge</button></div></div>
 </>
}


function ProfilePage({profile,setProfile}:{profile:Profile;setProfile:(p:Profile)=>void}){
 const AVATARS=['🦊','🐺','🦅','🎖','💀','🔥','🛡','⚔']
 const [avatar,setAvatar]=useState<string>(()=>load('sh_avatar','🦊'))
 useEffect(()=>save('sh_avatar',avatar),[avatar])
 const [name,setName]=useState(profile.name)
 const favs:string[]=load('sh_favs',[]); const squads:any[]=load('sh_squads',[]); const strats:any[]=load('sh_strats',[])
 const matches:MatchRec[]=load('sh_matches',[])
 const xp:number=load('sh_xpbank',0)
 const wins=matches.filter(m=>m.result==='Victory').length
 return <div className="grid g2">
  <div className="card" style={{textAlign:'center'}}><div style={{fontSize:64,background:'#ff7a1a22',border:'2px solid #ff7a1a66',borderRadius:'50%',width:110,height:110,display:'grid',placeItems:'center',margin:'0 auto 10px'}}>{avatar}</div>
   <h3 style={{fontSize:26,margin:0}}>{profile.name}</h3><div className="small">{(()=>{const l=load('sh_linked',null); return (l&&l.live)?((l.rank||'—')+' · K/D '+(l.kd??'—')+' · Win rate '+(l.winrate??'—')+'% · LIVE from '+(l.soloRank?' · Solo/Duo '+l.soloRank:'')+(l.totalGames!==undefined&&l.totalGames!==null?' · '+l.totalGames+' total games':'')+(l.favOp?' · ★ Favourite '+l.favOp:'')+l.username):(profile.rank+' · K/D '+profile.kd+' · Win rate '+profile.winrate+'% · manual (not linked)')})()}</div>
   <div className="label mt16">Choose avatar</div><div className="row" style={{justifyContent:'center',marginTop:8}}>{AVATARS.map(a=><button key={a} className={avatar===a?'btn':'btn sec'} style={{fontSize:22,padding:'8px 12px'}} onClick={()=>setAvatar(a)}>{a}</button>)}</div>
   <div className="row" style={{justifyContent:'center',marginTop:14}}><input className="inp" style={{maxWidth:240}} value={name} onChange={e=>setName(e.target.value)} aria-label="Username"/><button className="btn" onClick={()=>{setProfile({...profile,name:name||profile.name});toast('Username saved ✓')}}>Save</button></div>
  </div>
  <div>
   <div className="card"><h3>🏆 Achievements</h3>
    {[['🌱Getting Started',true],['🔥XP Hunter · 200 XP',xp>=200],['⚔Challenge Slayer · 500 XP',xp>=500],['🏆Siege Legend · 1000 XP',xp>=1000],['🎯Win a match (recorded)',wins>0],['👥Squad Leader · save a squad',squads.length>0],['🗺Strategist · save a strategy',strats.length>0],['⭐Collector · favourite an operator',favs.length>0]].map(([t,u]:any)=><div key={t} className="match"><span style={{opacity:u?1:.5}}>{t}</span><span className={u?'win':'small'}>{u?'Unlocked ✓':'Locked'}</span></div>)}
   </div>
   <div className="card mt16"><h3>📇 Saved Content</h3>
    <p className="small">⭐ Favourite operators: <b style={{color:'#fff'}}>{favs.length?OPERATORS.filter(o=>favs.includes(o.id)).map(o=>o.name).join(', '):'none yet'}</b></p>
    <p className="small">👥 Squads saved: <b style={{color:'#fff'}}>{squads.length}</b>{squads.length?' — '+squads.map(s=>s.name).join(', '):''}</p>
    <p className="small">🗺 Strategies saved: <b style={{color:'#fff'}}>{strats.length}</b></p>
    <p className="small">⚡ Lifetime challenge XP: <b style={{color:'#fff'}}>{xp}</b></p>
    <p className="small">📊 Recorded matches: <b style={{color:'#fff'}}>{matches.length}</b> ({wins} wins)</p>
   </div>
  </div>
 </div>
}


function NewsPage(){
 const [items,setItems]=useState<any[]>(NEWS_FALLBACK)
 return <>
  <div className="card hero"><h3>📰 Siege News & Updates</h3><p className="small">No live news feed is connected yet, so nothing here is presented as current patch news. Use the official Rainbow Six Siege channels for live announcements. SIEGE HUB never invents patch notes or statistics.</p>
   <div className="row mt8"><span className="pill">● LIVE SITE · NEWS FEED NOT CONNECTED</span><a className="btn" style={{textDecoration:'none'}} href="https://www.ubisoft.com/en-us/game/rainbow-six/siege" target="_blank" rel="noreferrer">Official Siege site ↗</a></div></div>
  <div className="grid g2 mt16">{items.map((n,i)=>(
   <article className="card" key={i}><div className="label">{n.source} · {n.date}</div><h3>{n.title}</h3><p className="small line17">{n.text}</p></article>))}
  </div>
 </>
}

function GlobalSearch({go}:{go:(p:string)=>void}){
 const [q,setQ]=useState('')
 const term=q.trim().toLowerCase()
 const ops=term?OPERATORS.filter(o=>(o.name+' '+o.ability+' '+o.weapon+' '+o.country+' '+o.role).toLowerCase().includes(term)).slice(0,6):[]
 const wps=term?WEAPONS.filter(w=>(w.name+' '+w.type+' '+w.op).toLowerCase().includes(term)).slice(0,6):[]
 const mps=term?MAPS.filter(m=>(m.name+' '+m.sites.join(' ')).toLowerCase().includes(term)): []
 const guides=term?GUIDES.filter(g=>(g.title+' '+g.text).toLowerCase().includes(term)).slice(0,4):[]
 const strats:any[]=load('sh_strats',[]); const myStrats=term?strats.filter(s=>(s.title+' '+s.note+' '+s.map).toLowerCase().includes(term)).slice(0,4):[]
 const empty=!term||(!ops.length&&!wps.length&&!mps.length&&!guides.length&&!myStrats.length)
 return <div style={{position:'relative'}}>
  <div className="searchbar"><span aria-hidden>🔎</span><input type="search" placeholder="Search operators, weapons, maps, guides, strategies…" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}} aria-label="Global search" role="search"/></div>
  {term&&<div className="card" style={{position:'absolute',top:'calc(100% + 8px)',left:0,right:0,zIndex:40,maxHeight:420,overflow:'auto'}}>
   {empty&&<p className="small">No results for “{q}”. Try Ash, Jäger, Clubhouse, or recoil.</p>}
   {ops.length>0&&<><div className="label">Operators</div>{ops.map(o=><div key={o.id} className="match"><span><b>{o.name}</b> <span className="small">· {o.ability}</span></span><button className="btn sec btnsm" onClick={()=>{go('operators');pushRecent('operator',o.name+' — '+o.ability)}}>Open</button></div>)}</>}
   {wps.length>0&&<><div className="label mt8">Weapons</div>{wps.map(w=><div key={w.name} className="match"><span><b>{w.name}</b> <span className="small">· {w.type} · used by {w.op}</span></span><button className="btn sec btnsm" onClick={()=>{go('loadout');pushRecent('weapon',w.name)}}>Lab</button></div>)}</>}
   {mps.length>0&&<><div className="label mt8">Maps</div>{mps.map(m=><div key={m.name} className="match"><span><b>{m.name}</b> <span className="small">· {m.sites.join(', ')}</span></span><button className="btn sec btnsm" onClick={()=>{go('maps');pushRecent('map',m.name)}}>Open</button></div>)}</>}
   {guides.length>0&&<><div className="label mt8">Guides</div>{guides.map(g=><div key={g.title} className="match"><span><b>{g.title}</b> <span className="small">· {g.level}</span></span><button className="btn sec btnsm" onClick={()=>go('training')}>Read</button></div>)}</>}
   {myStrats.length>0&&<><div className="label mt8">Your strategies</div>{myStrats.map((s:any,i:number)=><div key={i} className="match"><span><b>{s.title}</b></span><button className="btn sec btnsm" onClick={()=>go('maps')}>Open</button></div>)}</>}
  </div>}
 </div>
}
function Settings({profile,setProfile}:{profile:Profile;setProfile:(p:Profile)=>void}){
 const [name,setName]=useState(profile.name); const [rank,setRank]=useState(profile.rank); const [theme,setTheme]=useState(profile.theme); const [kd,setKd]=useState(profile.kd); const [wr,setWr]=useState(profile.winrate)
 const saveAll=()=>{setProfile({name,rank,theme,kd,winrate:wr,matches:profile.matches}); toast('Profile saved locally ✓')}
 const reset=()=>{if(confirm('Reset ALL SIEGE HUB data (profile, favourites, squads, strategies, aim bests)?')){Object.keys(localStorage).filter(k=>k.startsWith('sh_')).forEach(k=>localStorage.removeItem(k)); localStorage.removeItem('siegehub_profile'); location.reload()}}
 return <div className="grid g2">
  <div className="card"><h3>Custom Profile</h3>
   <label className="small">GamerTag<input className="inp" value={name} onChange={e=>setName(e.target.value)}/></label>
   <label className="small">Rank<select className="inp" value={rank} onChange={e=>setRank(e.target.value)}>{RANKS.map(r=><option key={r}>{r}</option>)}</select></label>
   <label className="small">K/D ratio<input className="inp" value={kd} onChange={e=>setKd(e.target.value)}/></label>
   <label className="small">Win rate %<input className="inp" value={wr} onChange={e=>setWr(e.target.value)}/></label>
   <button className="btn mt14" onClick={saveAll}>💾 Save Profile</button></div>
  <div className="card"><h3>Theme &amp; Data</h3>
   <label className="small">Accent theme<select className="inp" value={theme} onChange={e=>setTheme(e.target.value)}>{['Tactical Red','Stealth Black','Elite Gold','Arctic White'].map(t=><option key={t}>{t}</option>)}</select></label>
   <p className="small mt10">Theme preference is saved with your profile. All SIEGE HUB data lives only in this browser (localStorage) — nothing is sent to a server.</p>
   <div className="row mt12"><button className="btn" onClick={()=>{setProfile({...profile,name,rank,theme,kd,winrate:wr});toast('Theme saved: '+theme)}}>Save Theme</button>
   <button className="btn sec" onClick={reset}>⚠ Reset All Statistics</button></div>
   <p className="small mt10">Reset clears favourites, squads, strategies, aim records and challenges, then reloads defaults.</p></div>
 </div>
}

const NAV=[['dashboard','⬢','Dashboard'],['operators','🎯','Operators'],['maps','🗺','Map Strategies'],['squad','👥','Squad Builder'],['aim','⚡','Aim Trainer'],['loadout','🔫','Loadout Lab'],['training','🎓','Training'],['news','📰','News'],['player','🔎','Player Lookup'],['challenges','🏆','Challenges'],['profile','👤','Profile'],['settings','⚙','Settings']] as const

function App(){
 const [page,setPage]=useState<any>('dashboard');
 const [toastMsg,setToastMsg]=useState(''); const [toastKey,setToastKey]=useState(0)
 useEffect(()=>{toastFn=(m:string)=>{setToastMsg(m);setToastKey(Date.now())}},[])
 useEffect(()=>{const h=(e:any)=>setPage(e.detail);window.addEventListener('sh-nav',h);return ()=>window.removeEventListener('sh-nav',h)},[])
 useEffect(()=>{if(!toastMsg)return; const t=setTimeout(()=>setToastMsg(''),3200); return ()=>clearTimeout(t)},[toastMsg,toastKey]);
 const [profile,setProfile]=useState<Profile>(()=>load('siegehub_profile',DEF_PROFILE))
 useEffect(()=>save('siegehub_profile',profile),[profile])
 const titles:any={dashboard:'Operator Dashboard',operators:'Operator Picker',maps:'Map Strategies',squad:'Squad Builder',aim:'Aim Trainer',challenges:'Challenge Generator',settings:'Settings',profile:'Player Profile',loadout:'Loadout Lab',training:'Training Centre',news:'News & Updates',player:'Player Lookup'}
 return <div className="layout">
  <aside className="side sidenav"><div className="brandwrap"><div className="brand">SIEGE<b>HUB</b></div><div className="tag">RAINBOW SIX COMPANION</div></div>
   {NAV.map(([k,ic,l])=><button key={k} className={page===k?'navbtn active':'navbtn'} onClick={()=>setPage(k)}><span>{ic}</span>{l}</button>)}
   <div className="playerbox" style={{marginTop:'auto'}}><div className="card pad12"><div className="label">Player</div><b>{profile.name}</b><div className="small">{(()=>{const l=load('sh_linked',null); return (l&&l.live)?(l.rank||profile.rank)+' · K/D '+(l.kd??profile.kd)+(l.favOp?' · ★ '+l.favOp:''):profile.rank+' · K/D '+profile.kd})()}</div>
   <div className="small" style={{marginTop:6}}>● {(()=>{const l=load('sh_linked',null); return l&&l.live?('Live linked: '+l.username+' · real stats.cc data'):'Not linked — manual profile · Saved locally'})()}</div></div></div>
  </aside>
  <main className="main">
   <header className="top"><div><h1>{titles[page].split(' ')[0]} <span>{titles[page].split(' ').slice(1).join(' ')}</span></h1><div className="sub">Welcome back, {profile.name} · {(()=>{const l=load('sh_linked',null); return (l&&l.live)?((l.rank||'—')+' · live stats from '+l.username):(profile.rank+' · manual profile — link your account for live stats')})()}</div></div><GlobalSearch go={setPage}/><span className="pill">● LIVE SITE · SAVED ON THIS DEVICE</span></header>
   {page==='dashboard'&&<Dashboard profile={profile} setProfile={setProfile}/>}
   {page==='operators'&&<Operators/>}
   {page==='maps'&&<Maps/>}
   {page==='squad'&&<Squad/>}
   {page==='aim'&&<Aim/>}
   {page==='challenges'&&<Challenges/>}
   {page==='profile'&&<ProfilePage profile={profile} setProfile={setProfile}/>}
   {page==='loadout'&&<LoadoutLab/>}
   {page==='training'&&<Training/>}
   {page==='news'&&<NewsPage/>}
   {page==='player'&&<PlayerLookup profile={profile} setProfile={setProfile}/>}
   {page==='settings'&&<Settings profile={profile} setProfile={setProfile}/>}
   {toastMsg&&<div key={toastKey} role="status" style={{position:'fixed',bottom:20,left:'50%',transform:'translateX(-50%)',background:'linear-gradient(135deg,#ff7a1a,#e85d04)',color:'#fff',padding:'12px 22px',borderRadius:12,fontWeight:800,zIndex:99,boxShadow:'0 12px 32px #000a',animation:'fadeUp .3s ease both',maxWidth:'90vw',textAlign:'center'}}>{toastMsg}</div>}
   <footer className="small" style={{marginTop:28,textAlign:'center',borderTop:'1px solid #2c2c30',paddingTop:16}}>SIEGE HUB is a fan-made companion tool. Not affiliated with Ubisoft. All statistics are sample data stored locally in your browser.</footer>
  </main>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
