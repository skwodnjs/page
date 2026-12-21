import React,{useEffect,useState} from 'react';
import {ChevronLeft,ChevronRight,Plus,Monitor,Swords,Target,X} from 'lucide-react';
import './daily.css';
import HuntPage from './HuntPage.jsx';

const pad=n=>String(n).padStart(2,'0');
const keyOf=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dateOf=k=>new Date(k+'T12:00:00');
const shift=(k,n)=>{const d=dateOf(k);d.setDate(d.getDate()+n);return keyOf(d)};
export default function GamePage({go}){
  const huntDate=location.pathname.match(/^\/game\/hunt\/(\d{4}-\d{2}-\d{2})$/)?.[1];
  const [selected,setSelected]=useState(()=>keyOf(new Date()));
  const [month,setMonth]=useState(()=>dateOf(keyOf(new Date())));
  const [dialog,setDialog]=useState(null);
  const choose=k=>{setSelected(k);setMonth(dateOf(k))};
  const move=n=>setMonth(d=>new Date(d.getFullYear(),d.getMonth()+n,1,12));
  const y=month.getFullYear(),m=month.getMonth();
  const days=[...Array(new Date(y,m,1).getDay()).fill(null),...Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>i+1)];
  useEffect(()=>{if(!dialog)return;const fn=e=>{if(e.key==='Escape')setDialog(null)};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn)},[dialog]);
  if(huntDate)return <HuntPage key={huntDate} date={huntDate} go={go}/>;
  return <div className="daily-page">
    <div className="section-head daily-section-head"><div><div className="eyebrow">GAME</div><h1>게임</h1></div><button className="btn outline small" onClick={()=>go('/game/black-screen')}><Monitor size={15}/> 검정 화면</button></div>
    <div className="daily-topline"><div><h2>메이플스토리</h2><p>날짜별 사냥 및 보스 기록</p></div></div>
    <div className="daily-main-layout">
      <section className="daily-calendar-card">
        <div className="daily-calendar-head"><h3>{y}년 {m+1}월</h3><div className="daily-nav-controls"><button onClick={()=>move(-1)} aria-label="이전 달"><ChevronLeft size={18}/></button><button onClick={()=>move(1)} aria-label="다음 달"><ChevronRight size={18}/></button></div></div>
        <div className="daily-calendar-grid">
          {['일','월','화','수','목','금','토'].map((d,i)=><span key={d} className={'daily-weekday'+(i===0?' sunday':'')}>{d}</span>)}
          {days.map((d,i)=>{if(d===null)return <span key={'gap-'+i} aria-hidden="true"/>;const k=y+'-'+pad(m+1)+'-'+pad(d);return <button key={k} className={'daily-cal-day'+(selected===k?' selected':'')} aria-label={k+' 기록 보기'} aria-pressed={selected===k} onClick={()=>choose(k)}><span>{d}</span></button>})}
        </div>
      </section>
      <section className="daily-day-card">
        <div className="daily-day-head"><div className="daily-day-heading"><span>선택한 날짜</span><h3>{dateOf(selected).toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'long'})}</h3></div><div className="daily-nav-controls"><button aria-label="이전 날짜" onClick={()=>choose(shift(selected,-1))}><ChevronLeft size={18}/></button><button aria-label="다음 날짜" onClick={()=>choose(shift(selected,1))}><ChevronRight size={18}/></button></div></div>
        <div className="daily-timeline-head" style={{borderTop:'1px solid var(--line)',alignItems:'center'}}><h3>게임 기록</h3><button className="textlink" onClick={()=>setDialog('choose')}><Plus size={15}/> 추가</button></div>
        <div className="empty">기록된 내용이 없습니다.</div>
      </section>
    </div>
    {dialog&&<div className="overlay" onMouseDown={()=>setDialog(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="기록 추가" onMouseDown={e=>e.stopPropagation()}><div className="modalhead"><h2>{dialog==='choose'?'기록 추가':dialog==='hunt'?'사냥 기록':'보스 기록'}</h2><button className="iconbtn" aria-label="닫기" onClick={()=>setDialog(null)}><X size={18}/></button></div>
      {dialog==='choose'?<div className="fields"><button className="btn outline" onClick={()=>{setDialog(null);go('/game/hunt/'+selected)}}><Target size={17}/> 사냥 기록</button><button className="btn outline" onClick={()=>setDialog('boss')}><Swords size={17}/> 보스 기록</button></div>:<><p className="subtle">기록 입력 기능은 추후 추가될 예정입니다.</p><div className="modal-buttons"><button className="btn outline" onClick={()=>setDialog('choose')}>뒤로</button></div></>}
    </div></div>}
  </div>
}
export function BlackScreen({go}){
  useEffect(()=>{
    const handler=async e=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.key.toLowerCase()==='f'){e.preventDefault();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
      if(e.key.toLowerCase()==='b'){if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}go('/game')}
    };
    window.addEventListener('keydown',handler);
    return()=>{window.removeEventListener('keydown',handler);if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})};
  },[]);
  return <div aria-label="검정 화면. F 전체화면, B 돌아가기" style={{position:'fixed',inset:0,background:'#000',cursor:'default',zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center'}}><span style={{color:'#555',fontSize:12,userSelect:'none'}}>F 전체화면 · B 돌아가기</span></div>;
}
