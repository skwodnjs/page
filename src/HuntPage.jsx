import React,{useState} from 'react';
import {ArrowLeft,Pencil,Play,Square,Trash2} from 'lucide-react';
import './hunt.css';

const fields=[['meso','메소'],['exp','경험치 (%)'],['solErdaEnergy','솔 에르다 기운'],['solErdaFragment','솔 에르다 조각']];
const blank=()=>Object.fromEntries(fields.map(([k])=>[k,'']));
const pad=n=>String(n).padStart(2,'0');
const local=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
const number=v=>v.trim()!==''&&Number.isFinite(Number(v.replaceAll(',','')))?Number(v.replaceAll(',','')):null;
const format=(v,d=3)=>v===null?'—':v.toLocaleString('ko-KR',{maximumFractionDigits:d});
export default function HuntPage({date,go}){
  const [before,setBefore]=useState(blank);
  const [after,setAfter]=useState(blank);
  const [start,setStart]=useState('');
  const [end,setEnd]=useState('');
  const [editing,setEditing]=useState(null);
  const [time,setTime]=useState('');
  const [error,setError]=useState('');
  const elapsed=start&&end?(new Date(end)-new Date(start))/60000:null;
  const valid=elapsed!==null&&elapsed>0;
  const edit=(key,value)=>{setTime(value||date+'T09:00');setEditing(key);setError('')};
  const apply=()=>{if(!time||!Number.isFinite(new Date(time).getTime())){setError('시간을 입력해 주세요.');return}if((editing==='start'&&end&&time>=end)||(editing==='end'&&start&&time<=start)){setError('종료 시간은 시작 시간보다 늦어야 합니다.');return}(editing==='start'?setStart:setEnd)(time);setEditing(null)};
  const clock=(key,value)=> <div><span>{key==='start'?'시작 시간':'종료 시간'}</span><div className="daily-time-editable">{value?<strong onDoubleClick={()=>edit(key,value)}>{value.slice(11)}{value.slice(0,10)!==date&&<small>{value.slice(5,10)}</small>}</strong>:key==='start'||start?<button className="daily-attendance-action" onClick={()=>{const now=local(new Date());if(key==='end'&&now<=start){edit(key,now);return}(key==='start'?setStart:setEnd)(now)}}>{key==='start'?<Play size={14}/>:<Square size={14}/>} {key==='start'?'사냥 시작':'사냥 종료'}</button>:<strong>—</strong>}<button className="daily-time-edit-trigger" aria-label={(key==='start'?'시작':'종료')+' 시간 수정'} onClick={()=>edit(key,value)}><Pencil size={12}/></button></div></div>;
  return <div className="hunt-page">
    <button className="back" onClick={()=>go('/game')}><ArrowLeft size={15}/> 게임</button>
    <div className="section-head"><div><div className="eyebrow">HUNT</div><h1>사냥 기록</h1><p className="subtle small-text">{new Date(date+'T12:00:00').toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</p></div><span className="muted small-text">미리보기</span></div>
    <section className="daily-day-card hunt-time"><div className="panelhead"><h3>사냥 시간</h3></div><div className="daily-attendance">{clock('start',start)}{clock('end',end)}<div><span>총 사냥 시간</span><strong>{valid?Math.floor(elapsed/60)+'시간 '+pad(elapsed%60)+'분':'—'}</strong></div></div></section>
    <section className="panel hunt-values"><div className="hunt-columns">{[[before,setBefore,'사냥 전'],[after,setAfter,'사냥 후']].map(([values,setValues,label])=><div className="fields" key={label}><h3>{label}</h3>{fields.map(([k,name])=><label className="field" key={k}><span>{name}</span><input inputMode={k==='exp'?'decimal':'numeric'} placeholder="0" value={values[k]} onChange={e=>{const v=e.target.value;if(/^[0-9,]*$/.test(v)||(k==='exp'&&/^\d*(\.\d*)?$/.test(v)))setValues(old=>({...old,[k]:v}))}}/></label>)}</div>)}</div></section>
    <section className="panel hunt-results"><div className="panelhead"><h3>사냥 결과</h3></div><table><thead><tr><th>항목</th><th>총 획득량</th><th>시간당 획득량</th></tr></thead><tbody>{fields.map(([k,name])=>{const a=number(before[k]),b=number(after[k]),diff=a===null||b===null?null:b-a;return <tr key={k}><td>{name}</td><td>{format(diff)}{k==='exp'&&diff!==null?'%':''}</td><td>{format(valid&&diff!==null?diff*60/elapsed:null,k==='meso'?0:3)}{k==='exp'&&valid&&diff!==null?'%':''}</td></tr>})}</tbody></table></section>
    <div className="modal-buttons"><button className="btn danger-link" onClick={()=>{if(window.confirm('입력한 내용을 초기화할까요?')){setBefore(blank());setAfter(blank());setStart('');setEnd('')}}}><Trash2 size={15}/> 초기화</button><span className="push"/><button className="btn primary" disabled title="저장 기능은 추후 연결 예정">저장하기</button></div>
    {editing&&<div className="daily-edit-overlay" onMouseDown={()=>setEditing(null)}><div className="daily-edit-dialog" role="dialog" aria-modal="true" onMouseDown={e=>e.stopPropagation()}><div className="daily-edit-heading"><h3>{editing==='start'?'시작':'종료'} 시간 수정</h3></div><input type="datetime-local" value={time} onChange={e=>setTime(e.target.value)}/>{error&&<p className="daily-edit-error">{error}</p>}<div className="daily-edit-actions"><button className="daily-edit-cancel" onClick={()=>setEditing(null)}>취소</button><button className="daily-edit-save" onClick={apply}>확인</button></div></div></div>}
  </div>
}
