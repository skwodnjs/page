import React,{useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,Plus,Swords,Target,X,Settings} from 'lucide-react';
import './daily.css';
import './game.css';
import {formatMeso} from './meso.js';
import {auth} from './firebase.js';
import {useCloudMemo,SaveState} from './MemoPage.jsx';
import HuntPage from './HuntPage.jsx';
import {readDraft,newDraft,clearDraft,watchRecords,saveCharacterDefaults} from './gameRecords.js';

const pad=n=>String(n).padStart(2,'0');
const keyOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dateOf=k=>new Date(k+'T12:00:00');
const shift=(k,n)=>{const d=dateOf(k);d.setDate(d.getDate()+n);return keyOf(d)};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
const minutes=r=>{if(!r.startAt||!r.endAt)return null;const n=(new Date(r.endAt)-new Date(r.startAt))/60000;return Number.isFinite(n)&&n>0?n:null};
const duration=n=>Number.isFinite(n)?Math.floor(n/60)+'시간 '+pad(Math.floor(n%60))+'분':'—';
const time=t=>t&&Number.isFinite(new Date(t).getTime())?new Date(t).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false}):'—';
const diff=(r,k)=>Number.isFinite(r.before?.[k])&&Number.isFinite(r.after?.[k])?r.after[k]-r.before[k]:null;
const energy=r=>{const a=diff(r,'solErdaEnergy'),b=diff(r,'solErda');return a===null||b===null?null:a+1000*b};
const metrics=r=>[diff(r,'meso'),energy(r),diff(r,'solErdaFragment')];
const labels=['메소','솔 에르다 기운','솔 에르다 조각'];
const exp=v=>[Number.isFinite(v?.level)?'Lv. '+fmt(v.level):'',Number.isFinite(v?.exp)?fmt(v.exp)+'%':''].filter(Boolean).join(' · ')||'—';
const gain=n=>Number.isFinite(n)?(n>0?'+':'')+fmt(n):'—';
const statLabels=['사냥 시간',...labels];
function summarizeHunts(records){
  const totals=statLabels.map(()=>({sum:0,known:0}));
  for(const record of records){
    [minutes(record),...metrics(record)].forEach((value,i)=>{
      if(Number.isFinite(value)){totals[i].sum+=value;totals[i].known++}
    });
  }
  return totals.map(({sum,known},i)=>({
    label:statLabels[i],
    value:known?(i===0?duration(sum):i===1?formatMeso(sum):fmt(sum)):'—',
    partial:known>0&&known<records.length
  }));
}
function HuntStats({title,records,loaded,error,kind}){
  const stats=summarizeHunts(records);
  return <section className={'game-hunt-stats game-hunt-stats-'+kind} aria-label={title}>
    <h3>{title}</h3>
    {error?<p role="status">통계를 불러오지 못했습니다.</p>:!loaded?<p role="status">불러오는 중…</p>:<>
      <dl className="game-hunt-stat-grid">{stats.map(({label,value,partial})=><div key={label}>
        <dt>{label}</dt>
        <dd>{value}{partial&&<span className="game-hunt-stat-partial" aria-label="일부 기록 제외" title="미입력된 기록은 합산에서 제외됨">*</span>}</dd>
      </div>)}</dl>
      {stats.some(item=>item.partial)&&<p className="game-hunt-stat-note">* 일부 미입력 기록 제외</p>}
    </>}
  </section>
}
export default function GamePage({go}){
  const huntRoute=location.pathname.match(/^\/game\/hunt\/(\d{4}-\d{2}-\d{2})(?:\/([^/]+))?$/);
  const huntDate=huntRoute?.[1],editId=huntRoute?.[2];
  const [selected,setSelected]=useState(()=>keyOf(new Date()));
  const [month,setMonth]=useState(()=>dateOf(keyOf(new Date())));
  const [dialog,setDialog]=useState(null);
  const [records,setRecords]=useState([]);
  const [loaded,setLoaded]=useState(false);
  const [loadError,setLoadError]=useState('');
  const [draftError,setDraftError]=useState('');
  const [draft,setDraft]=useState(null);
  const {dated,loading:notesLoading,loadError:notesError,statuses,editDated,retry}=useCloudMemo(auth.currentUser?.uid,true);
  const defaults=records.find(r=>r.id==='character-defaults'&&r.type==='settings')||{};
  const [character,setCharacter]=useState({characterName:'',characterJob:''});
  const [settingsSaving,setSettingsSaving]=useState(false);
  const [settingsError,setSettingsError]=useState('');
  const openSettings=()=>{setCharacter({characterName:defaults.characterName||'',characterJob:defaults.characterJob||''});setSettingsError('');setDialog('settings')};
  const saveSettings=async()=>{if(settingsSaving)return;setSettingsSaving(true);setSettingsError('');try{await saveCharacterDefaults(character);setDialog(null)}catch{setSettingsError('기본 캐릭터 설정을 저장하지 못했습니다. 다시 시도해 주세요.')}finally{setSettingsSaving(false)}};
  useEffect(()=>{try{setDraft(readDraft())}catch{setDraftError('임시 기록을 읽을 수 없습니다. 브라우저 저장소를 확인해 주세요.')}},[huntDate,editId]);
  useEffect(()=>{try{return watchRecords(r=>{setRecords(r);setLoaded(true);setLoadError('')},()=>{setLoadError('게임 기록을 불러오지 못했습니다.');setLoaded(true)})}catch{setLoadError('게임 기록을 불러오지 못했습니다.');setLoaded(true)}},[]);
  const resume=d=>{setDraft(d);setDialog(null);go('/game/hunt/'+d.date)};
  const begin=()=>{if(!loaded||loadError)return;try{const existing=readDraft();if(existing){setDraft(existing);setDialog('draft');return}resume(newDraft(selected,defaults))}catch{setDraftError('임시 기록을 생성하지 못했습니다.');setDialog(null)}};
  const dayRecords=records.filter(r=>r.date===selected&&r.type==='hunt').sort((a,b)=>String(a.startAt).localeCompare(String(b.startAt)));
  const choose=k=>{setSelected(k);setMonth(dateOf(k))};
  const move=n=>setMonth(d=>new Date(d.getFullYear(),d.getMonth()+n,1,12));
  const y=month.getFullYear(),m=month.getMonth();
  const monthKey=y+'-'+pad(m+1)+'-';
  const monthRecords=records.filter(r=>r.type==='hunt'&&typeof r.date==='string'&&r.date.startsWith(monthKey));
  const days=[...Array(new Date(y,m,1).getDay()).fill(null),...Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>i+1)];
  useEffect(()=>{if(!dialog)return;const fn=e=>{if(e.key==='Escape'&&!settingsSaving)setDialog(null)};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[dialog,settingsSaving]);
  if(huntDate){
    const record=editId?records.find(r=>r.id===editId&&r.type==='hunt'&&r.date===huntDate):draft?.date===huntDate?draft:null;
    if(record)return <HuntPage key={record.id} date={huntDate} go={p=>{choose(huntDate);go(p)}} BlackScreen={BlackScreen} record={record} isEdit={!!editId}/>;
    return <div className="panel"><p>{editId&&!loaded?'기록을 불러오는 중입니다.':loadError||draftError||'해당 기록이 없습니다. 게임 페이지에서 기록을 추가하거나 이어서 작성해 주세요.'}</p><button className="btn outline" onClick={()=>go('/game')}>게임으로 돌아가기</button></div>;
  }
  return <div className="daily-page">
    <div className="section-head daily-section-head"><div><div className="eyebrow">GAME</div><h1>게임</h1></div></div>
    <div className="daily-topline"><div><h2>메이플스토리</h2><p>날짜별 사냥 및 보스 기록</p></div><button className="btn outline small" disabled={!loaded||!!loadError} onClick={openSettings}><Settings size={15}/> 기본 캐릭터 설정</button></div>
    {draftError&&<p role="alert">{draftError}</p>}
    <div className="daily-main-layout">
      <section className="daily-calendar-card">
        <div className="daily-calendar-head"><h3>{y}년 {m+1}월</h3><div className="daily-nav-controls"><button onClick={()=>move(-1)} aria-label="이전 달"><ChevronLeft size={18}/></button><button onClick={()=>move(1)} aria-label="다음 달"><ChevronRight size={18}/></button></div></div>
        <div className="daily-calendar-grid">
          {['일','월','화','수','목','금','토'].map((d,i)=><span key={d} className={'daily-weekday'+(i===0?' sunday':'')}>{d}</span>)}
          {days.map((d,i)=>{if(d===null)return <span key={'gap-'+i} aria-hidden="true"/>;const k=y+'-'+pad(m+1)+'-'+pad(d);return <button key={k} className={'daily-cal-day'+(selected===k?' selected':'')} aria-label={k+' 기록 보기'} aria-pressed={selected===k} onClick={()=>choose(k)}><span>{d}</span><span className="game-calendar-dots">{records.some(r=>r.date===k&&r.type==='hunt')&&<i className="work"/>}{dated[k]?.trim()&&<i className="only-timeline"/>}</span></button>})}
        </div>
        <HuntStats title={m+1+'월 사냥 통계'} records={monthRecords} loaded={loaded} error={loadError} kind="month"/>
      </section>
      <section className="daily-day-card">
        <div className="daily-day-head"><div className="daily-day-heading"><span>선택한 날짜</span><h3>{dateOf(selected).toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long'})}</h3></div><div className="daily-nav-controls"><button aria-label="이전 날짜" onClick={()=>choose(shift(selected,-1))}><ChevronLeft size={18}/></button><button aria-label="다음 날짜" onClick={()=>choose(shift(selected,1))}><ChevronRight size={18}/></button></div></div>
        <HuntStats title="일별 사냥 통계" records={dayRecords} loaded={loaded} error={loadError} kind="day"/>
        <div className="daily-timeline-head" style={{borderTop:'1px solid var(--line)',alignItems:'center'}}><h3>게임 기록</h3><button className="textlink" onClick={()=>setDialog('choose')}><Plus size={15}/> 추가</button></div>
        {loadError?<div className="empty" role="alert">{loadError}</div>:!loaded?<div className="empty">불러오는 중…</div>:dayRecords.length===0?<div className="empty">기록된 내용이 없습니다.</div>:<div className="game-record-list">{dayRecords.map(r=><button key={r.id} className="game-record" onClick={()=>go('/game/hunt/'+r.date+'/'+r.id)}>
          <div className="game-record-head"><strong><Target size={15}/> 사냥 기록</strong><span>{r.startAt||r.endAt?time(r.startAt)+' – '+time(r.endAt)+(minutes(r)===null?'':' · '+duration(minutes(r))):'—'}</span><ChevronRight size={14}/></div>
          {(r.characterName||r.characterJob)&&<div style={{fontSize:13,fontWeight:600,overflowWrap:"anywhere"}}>{r.characterName||"—"}{r.characterJob&&<span className="subtle" style={{fontWeight:400}}> · {r.characterJob}</span>}</div>}
          <div className="game-record-exp"><span>경험치</span><span>{exp(r.before)} → {exp(r.after)}</span></div>
          <div className="game-record-metrics">{metrics(r).map((v,i)=><div key={labels[i]}><span>{labels[i]}</span><strong>{i===0?(v>0?'+':'')+formatMeso(v):gain(v)}</strong></div>)}</div>
        </button>)}</div>}
        <div className="daily-dated-memo game-dated-memo"><div className="daily-dated-memo-head"><h3>날짜별 메모</h3>{!notesLoading&&!notesError&&<SaveState state={statuses['dated:'+selected]} onRetry={()=>retry('dated:'+selected)}/>}</div>{notesError?<p role="alert">메모를 불러오지 못했습니다. <button className="textlink" onClick={()=>location.reload()}>다시 시도</button></p>:<textarea disabled={notesLoading} aria-label={selected+' 게임 메모'} placeholder={notesLoading?'불러오는 중…':'이 날짜의 메모를 입력하세요.'} value={dated[selected]||''} onChange={e=>editDated(selected,e.target.value)}/>}</div>
      </section>
    </div>
    {dialog&&<div className="overlay" onMouseDown={()=>{if(!settingsSaving)setDialog(null)}}><div className="modal" role="dialog" aria-modal="true" aria-label={dialog==='settings'?'기본 캐릭터 설정':'기록 추가'} onMouseDown={e=>e.stopPropagation()}><div className="modalhead"><h2>{dialog==='settings'?'기본 캐릭터 설정':dialog==='choose'?'기록 추가':dialog==='draft'?'작성 중인 사냥 기록':'보스 기록'}</h2><button className="iconbtn" aria-label="닫기" disabled={settingsSaving} onClick={()=>setDialog(null)}><X size={18}/></button></div>
      {dialog==='settings'?<div className="fields"><p className="subtle small-text">새로운 사냥 기록에 자동으로 입력됩니다.</p><label className="field"><span>캐릭터 이름</span><input disabled={settingsSaving} value={character.characterName} onChange={e=>setCharacter(c=>({...c,characterName:e.target.value}))}/></label><label className="field"><span>직업</span><input disabled={settingsSaving} value={character.characterJob} onChange={e=>setCharacter(c=>({...c,characterJob:e.target.value}))}/></label>{settingsError&&<p role="alert">{settingsError}</p>}<div className="modal-buttons"><button className="btn outline" disabled={settingsSaving} onClick={()=>setDialog(null)}>취소</button><button className="btn primary" disabled={settingsSaving} onClick={saveSettings}>{settingsSaving?'저장 중…':'저장'}</button></div></div>:dialog==='choose'?<div className="fields"><button className="btn outline" onClick={begin}><Target size={17}/> 사냥 기록</button><button className="btn outline" onClick={()=>setDialog('boss')}><Swords size={17}/> 보스 기록</button></div>:dialog==='draft'?<div className="fields"><p className="subtle">{draft?.date}의 임시 기록이 남아 있습니다.</p><button className="btn primary" onClick={()=>resume(draft)}>이어서 작성</button><button className="btn outline" onClick={()=>{if(!window.confirm('기존 임시 기록을 삭제하고 새로 작성할까요?'))return;try{resume(newDraft(selected,defaults))}catch{setDraftError('임시 기록을 생성하지 못했습니다.');setDialog(null)}}}>기존 기록 삭제 후 새로 작성</button><button className="btn outline" onClick={()=>setDialog(null)}>취소</button></div>:<><p className="subtle">기록 입력 기능은 추후 추가될 예정입니다.</p><div className="modal-buttons"><button className="btn outline" onClick={()=>setDialog('choose')}>뒤로</button></div></>}
    </div></div>}
  </div>
}
export function BlackScreen({go,onClose}){
  useEffect(()=>{
    const handler=async e=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.code==='KeyF'){e.preventDefault();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
      if(e.code==='KeyB'){if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}if(onClose)onClose();else go('/game')}
    };
    window.addEventListener('keydown',handler);
    return()=>{window.removeEventListener('keydown',handler);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})};
  },[]);
  return <div aria-label="검정 화면. F 전체화면, B 돌아가기" style={{position:'fixed',inset:0,background:'#000',cursor:'default',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center'}}><span style={{color:'#555',fontSize:12,userSelect:'none'}}>F 전체화면 · B 돌아가기</span></div>;
}
