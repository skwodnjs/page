import React,{useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,Plus,Swords,Target,X} from 'lucide-react';
import './daily.css';
import HuntPage from './HuntPage.jsx';
import {readDraft,newDraft,clearDraft,watchRecords} from './gameRecords.js';

const pad=n=>String(n).padStart(2,'0');
const keyOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dateOf=k=>new Date(k+'T12:00:00');
const shift=(k,n)=>{const d=dateOf(k);d.setDate(d.getDate()+n);return keyOf(d)};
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
  useEffect(()=>{try{setDraft(readDraft())}catch{setDraftError('임시 기록을 읽을 수 없습니다. 브라우저 저장소를 확인해 주세요.')}},[huntDate,editId]);
  useEffect(()=>{try{return watchRecords(r=>{setRecords(r);setLoaded(true);setLoadError('')},()=>{setLoadError('게임 기록을 불러오지 못했습니다.');setLoaded(true)})}catch{setLoadError('게임 기록을 불러오지 못했습니다.');setLoaded(true)}},[]);
  const resume=d=>{setDraft(d);setDialog(null);go('/game/hunt/'+d.date)};
  const begin=()=>{try{const existing=readDraft();if(existing){setDraft(existing);setDialog('draft');return}resume(newDraft(selected))}catch{setDraftError('임시 기록을 생성하지 못했습니다.');setDialog(null)}};
  const discard=()=>{if(!draft||!window.confirm('임시 사냥 기록을 삭제할까요?'))return;try{clearDraft(draft.id);setDraft(null);setDialog(null)}catch{setDraftError('임시 기록을 삭제하지 못했습니다.')}};
  const dayRecords=records.filter(r=>r.date===selected&&r.type==='hunt').sort((a,b)=>String(a.startAt).localeCompare(String(b.startAt)));
  const choose=k=>{setSelected(k);setMonth(dateOf(k))};
  const move=n=>setMonth(d=>new Date(d.getFullYear(),d.getMonth()+n,1,12));
  const y=month.getFullYear(),m=month.getMonth();
  const days=[...Array(new Date(y,m,1).getDay()).fill(null),...Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>i+1)];
  useEffect(()=>{if(!dialog)return;const fn=e=>{if(e.key==='Escape')setDialog(null)};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[dialog]);
  if(huntDate){
    const record=editId?records.find(r=>r.id===editId&&r.type==='hunt'&&r.date===huntDate):draft?.date===huntDate?draft:null;
    if(record)return <HuntPage key={record.id} date={huntDate} go={p=>{choose(huntDate);go(p)}} BlackScreen={BlackScreen} record={record} isEdit={!!editId}/>;
    return <div className="panel"><p>{editId&&!loaded?'기록을 불러오는 중입니다.':loadError||draftError||'해당 기록이 없습니다. 게임 페이지에서 기록을 추가하거나 이어서 작성해 주세요.'}</p><button className="btn outline" onClick={()=>go('/game')}>게임으로 돌아가기</button></div>;
  }
  return <div className="daily-page">
    <div className="section-head daily-section-head"><div><div className="eyebrow">GAME</div><h1>게임</h1></div></div>
    <div className="daily-topline"><div><h2>메이플스토리</h2><p>날짜별 사냥 및 보스 기록</p></div></div>
    {draftError&&<p role="alert">{draftError}</p>}
    {draft&&<section className="panel" style={{marginBottom:16}}><div className="panelhead"><div><h3>작성 중인 사냥 기록</h3><p className="subtle small-text">{draft.date} · 임시 저장됨</p></div><div style={{display:'flex',gap:8}}><button className="btn outline small" onClick={discard}>삭제</button><button className="btn primary small" onClick={()=>resume(draft)}>이어서 작성</button></div></div></section>}
    <div className="daily-main-layout">
      <section className="daily-calendar-card">
        <div className="daily-calendar-head"><h3>{y}년 {m+1}월</h3><div className="daily-nav-controls"><button onClick={()=>move(-1)} aria-label="이전 달"><ChevronLeft size={18}/></button><button onClick={()=>move(1)} aria-label="다음 달"><ChevronRight size={18}/></button></div></div>
        <div className="daily-calendar-grid">
          {['일','월','화','수','목','금','토'].map((d,i)=><span key={d} className={'daily-weekday'+(i===0?' sunday':'')}>{d}</span>)}
          {days.map((d,i)=>{if(d===null)return <span key={'gap-'+i} aria-hidden="true"/>;const k=y+'-'+pad(m+1)+'-'+pad(d);return <button key={k} className={'daily-cal-day'+(selected===k?' selected':'')} aria-label={k+' 기록 보기'} aria-pressed={selected===k} onClick={()=>choose(k)}><span>{d}</span>{records.some(r=>r.date===k&&r.type==='hunt')&&<i className="work"/>}</button>})}
        </div>
      </section>
      <section className="daily-day-card">
        <div className="daily-day-head"><div className="daily-day-heading"><span>선택한 날짜</span><h3>{dateOf(selected).toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long'})}</h3></div><div className="daily-nav-controls"><button aria-label="이전 날짜" onClick={()=>choose(shift(selected,-1))}><ChevronLeft size={18}/></button><button aria-label="다음 날짜" onClick={()=>choose(shift(selected,1))}><ChevronRight size={18}/></button></div></div>
        <div className="daily-timeline-head" style={{borderTop:'1px solid var(--line)',alignItems:'center'}}><h3>게임 기록</h3><button className="textlink" onClick={()=>setDialog('choose')}><Plus size={15}/> 추가</button></div>
        {loadError?<div className="empty" role="alert">{loadError}</div>:!loaded?<div className="empty">불러오는 중…</div>:dayRecords.length===0?<div className="empty">기록된 내용이 없습니다.</div>:dayRecords.map(r=><button key={r.id} className="btn outline" style={{width:'100%',justifyContent:'space-between',marginTop:8}} onClick={()=>go('/game/hunt/'+r.date+'/'+r.id)}><span><Target size={15}/> 사냥 기록</span><span>{new Date(r.startAt).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})} – {new Date(r.endAt).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit',hour12:false})}</span></button>)}
      </section>
    </div>
    {dialog&&<div className="overlay" onMouseDown={()=>setDialog(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="기록 추가" onMouseDown={e=>e.stopPropagation()}><div className="modalhead"><h2>{dialog==='choose'?'기록 추가':dialog==='draft'?'작성 중인 사냥 기록':'보스 기록'}</h2><button className="iconbtn" aria-label="닫기" onClick={()=>setDialog(null)}><X size={18}/></button></div>
      {dialog==='choose'?<div className="fields"><button className="btn outline" onClick={begin}><Target size={17}/> 사냥 기록</button><button className="btn outline" onClick={()=>setDialog('boss')}><Swords size={17}/> 보스 기록</button></div>:dialog==='draft'?<div className="fields"><p className="subtle">{draft?.date}의 임시 기록이 남아 있습니다.</p><button className="btn primary" onClick={()=>resume(draft)}>이어서 작성</button><button className="btn outline" onClick={()=>{if(!window.confirm('기존 임시 기록을 삭제하고 새로 작성할까요?'))return;try{resume(newDraft(selected))}catch{setDraftError('임시 기록을 생성하지 못했습니다.');setDialog(null)}}}>기존 기록 삭제 후 새로 작성</button><button className="btn outline" onClick={()=>setDialog(null)}>취소</button></div>:<><p className="subtle">기록 입력 기능은 추후 추가될 예정입니다.</p><div className="modal-buttons"><button className="btn outline" onClick={()=>setDialog('choose')}>뒤로</button></div></>}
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
