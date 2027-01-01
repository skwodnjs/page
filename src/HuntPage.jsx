import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeft,Pencil,Play,Square,Trash2,Monitor,ImagePlus,ArrowRight,X} from 'lucide-react';
import './hunt.css';
import {MAX_MESO,formatMeso} from './meso.js';
import {writeDraft,clearDraft,saveHunt,removeHunt} from './gameRecords.js';

const fields=[['meso','메소'],['level','레벨'],['exp','경험치 (%)'],['solErda','솔 에르다 (개)'],['solErdaEnergy','솔 에르다 기운'],['solErdaFragment','솔 에르다 조각']];
const resultFields=fields.filter(([k])=>k!=='level'&&k!=='solErda'&&k!=='exp');
const blank=()=>Object.fromEntries(fields.map(([k])=>[k,'']));
const pad=n=>String(n).padStart(2,'0');
const local=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
const number=v=>{const raw=v.replaceAll(',','').trim();return raw!==''&&Number.isFinite(Number(raw))?Number(raw):null};
const format=(v,d=3)=>v===null?'—':v.toLocaleString('ko-KR',{maximumFractionDigits:d});
function ScreenshotPicker({label,file,onChange,disabled,status}){
  const input=useRef(null);
  const [preview,setPreview]=useState(null);
  const [dragging,setDragging]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(!file){setPreview(null);return}
    const url=URL.createObjectURL(file);
    setPreview({file,url});
    return ()=>URL.revokeObjectURL(url);
  },[file]);
  const select=next=>{
    if(!next||disabled)return;
    if(!(next.type.startsWith('image/')||(!next.type&&/\.(png|jpe?g|webp|bmp|gif|avif)$/i.test(next.name)))){
      setError('이미지 파일을 선택해 주세요.');return;
    }
    setError('');onChange(next);
  };
  const drop=e=>{
    e.preventDefault();setDragging(false);
    if(!disabled)select(e.dataTransfer.files[0]);
  };
  const active=preview?.file===file?preview.url:null;
  return <div className="hunt-upload-slot">
    <h3>{label}</h3>
    <input ref={input} type="file" accept="image/*" hidden aria-label={label+' 이미지 선택'} onChange={e=>{select(e.target.files[0]);e.target.value=''}}/>
    <button type="button" className={'hunt-upload-target'+(dragging?' dragging':'')+(file?' has-image':'')} disabled={disabled}
      onClick={()=>input.current?.click()} onDragOver={e=>{if(!disabled){e.preventDefault();setDragging(true)}}}
      onDragLeave={()=>setDragging(false)} onDrop={drop} aria-label={label+(file?' 이미지 변경':' 이미지 업로드')}>
      {active?<img src={active} alt={label+' 스크린샷'} onError={()=>{setError('이미지를 열 수 없습니다. 다른 파일을 선택해 주세요.');onChange(null)}}/>:file?<span>미리보기 준비 중…</span>:<><ImagePlus size={23}/><strong>이미지 선택</strong><span>또는 여기로 끌어 놓기</span></>}
    </button>
    {file&&<div className="hunt-upload-info"><span title={file.name}>{file.name}</span><button type="button" className="iconbtn" disabled={disabled} aria-label={label+' 이미지 제거'} onClick={()=>{setError('');onChange(null)}}><X size={16}/></button></div>}
    {status&&<span role="status" className="subtle small-text">{status.message}</span>}
    {error&&<p className="hunt-upload-error" role="alert">{error}</p>}
  </div>;
}
function MesoInput({value,onChange}){
  const raw=value.replaceAll(',','');
  const shown=raw===''?'':formatMeso(Number(raw));
  const [editingRaw,setEditingRaw]=useState(false);
  const accept=next=>{if(/^\d*$/.test(next)&&(next===''||Number(next)<=MAX_MESO))onChange(next===''?'':String(Number(next)))};
  return <input inputMode="numeric" placeholder="0" value={editingRaw?raw:shown} style={{fontSize:13}} onBlur={()=>setEditingRaw(false)} onDoubleClick={e=>{setEditingRaw(true);const el=e.currentTarget;requestAnimationFrame(()=>el.select())}} onChange={e=>{
    const typed=e.target.value;
    if(editingRaw){accept(typed.replaceAll(',',''));return}
    if(typed.startsWith(shown)&&/^\d+$/.test(typed.slice(shown.length))){accept(raw+typed.slice(shown.length));return}
    if(/^\d*$/.test(typed.replaceAll(',',''))){accept(typed.replaceAll(',',''));return}
    if(typed===shown.slice(0,-1)){accept(raw.slice(0,-1));return}
    // Interior changes use raw digits, avoiding ambiguity from omitted zero groups.
    setEditingRaw(true);
  }} onKeyDown={e=>{
    if(editingRaw||e.ctrlKey||e.metaKey||e.altKey)return;
    const el=e.currentTarget;
    if(e.key==='Backspace'&&el.selectionStart===shown.length&&el.selectionEnd===shown.length){e.preventDefault();accept(raw.slice(0,-1))}
    else if((/^\d$/.test(e.key)||e.key==='Backspace'||e.key==='Delete')&&!(el.selectionStart===shown.length&&el.selectionEnd===shown.length)&&!(el.selectionStart===0&&el.selectionEnd===shown.length)){e.preventDefault();setEditingRaw(true);requestAnimationFrame(()=>el.select())}
  }} title="숫자 입력 · 중간 수정은 더블클릭"/>;
}
export default function HuntPage({date,go,BlackScreen,record,isEdit}){
  const [black,setBlack]=useState(false);
  const [screenshots,setScreenshots]=useState({before:null,after:null});
  const [uploadVersion,setUploadVersion]=useState(0);
  const initialValues=k=>Object.fromEntries(fields.map(([f])=>[f,String(record[k]?.[f]??'')]));
  const [form,setForm]=useState(()=>({characterName:record.characterName||'',characterJob:record.characterJob||'',before:initialValues('before'),after:initialValues('after'),start:record.startAt?local(new Date(record.startAt)):record.start||'',end:record.endAt?local(new Date(record.endAt)):record.end||''}));
  const {before,after,start,end,characterName,characterJob}=form;
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState('');
  const [draftOK,setDraftOK]=useState(true);
  const current=useRef(form);
  const tasks=useRef({});
  const [status,setStatus]=useState({});
  const scanning=Object.values(status).some(item=>item?.busy);
  useEffect(()=>()=>{for(const worker of Object.values(tasks.current))worker.terminate();tasks.current={}},[]);
  const commitForm=next=>{
    current.current=next;
    if(!isEdit){
      try{writeDraft({id:record.id,date,...next});setDraftOK(true)}catch{setDraftOK(false)}
    }
    setForm(next);
  };
  const change=(k,v)=>{
    const old=current.current;
    commitForm({...old,[k]:typeof v==='function'?v(old[k]):v});
  };
  const selectScreenshot=(key,file)=>{
    tasks.current[key]?.terminate();
    delete tasks.current[key];
    setScreenshots(old=>({...old,[key]:file}));
    const report=item=>setStatus(old=>({...old,[key]:item}));
    if(!file){report(null);return}
    report({busy:true,message:'인식 중…'});
    const initial=current.current;
    const failed={message:'인식 실패 · 직접 입력해 주세요.'};
    let worker;
    try{
      worker=new Worker(new URL('./huntScan.worker.js',import.meta.url),{type:'module'});
      tasks.current[key]=worker;
      const finish=result=>{
        if(tasks.current[key]!==worker)return;
        worker.terminate();
        delete tasks.current[key];
        if(result.error){report(failed);return}
        const {values,review}=result;
        const latest=current.current;
        const next={...latest,[key]:{...latest[key]}};
        const missing=[],check=[];
        for(const [field,label] of fields){
          if(latest[key][field]!==initial[key][field])continue;
          if(!(field in values)){missing.push(label);continue}
          next[key][field]=values[field];
          if(review.includes(field))check.push(label);
        }
        const timeKey=key==='before'?'start':'end';
        const match=/^Maple_(\d{2})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})\./i.exec(file.name);
        if(match&&!latest[timeKey]&&latest[timeKey]===initial[timeKey]&&Object.keys(values).length){
          const [,yy,mm,dd,hh,min,ss]=match;
          const time='20'+yy+'-'+mm+'-'+dd+'T'+hh+':'+min;
          if(+ss<60&&local(new Date(time))===time)next[timeKey]=time;
        }
        commitForm(next);
        report({message:[missing.length?'미인식 · '+missing.join(', '):'',check.length?'확인 필요 · '+check.join(', '):''].filter(Boolean).join(' / ')||'인식 완료'});
      };
      worker.onmessage=e=>finish(e.data);
      worker.onerror=()=>finish({error:true});
      worker.postMessage(file);
    }catch{worker?.terminate();delete tasks.current[key];report(failed)}
  };
  const setBefore=v=>change('before',v),setAfter=v=>change('after',v),setStart=v=>change('start',v),setEnd=v=>change('end',v);
  const reset=()=>{if(!window.confirm('입력한 내용을 초기화할까요?'))return;for(const worker of Object.values(tasks.current))worker.terminate();tasks.current={};setStatus({});setScreenshots({before:null,after:null});setUploadVersion(v=>v+1);const next={characterName,characterJob,before:blank(),after:blank(),start:'',end:''};commitForm(next)};
  const save=async()=>{if(saving||scanning)return;setSaveError('');if((start&&!Number.isFinite(new Date(start).getTime()))||(end&&!Number.isFinite(new Date(end).getTime()))||(start&&end&&!valid)){setSaveError('시작 및 종료 시간을 확인해 주세요.');return}const convert=values=>Object.fromEntries(fields.map(([k])=>[k,number(values[k])]));const b=convert(before),a=convert(after);if([[before,b],[after,a]].some(([raw,v])=>fields.some(([k])=>raw[k].trim()!==''&&(v[k]===null||v[k]<0||(k!=='exp'&&!Number.isSafeInteger(v[k]))||(k==='meso'&&v[k]>MAX_MESO)||(k==='exp'&&v[k]>100)||(k==='level'&&v[k]<1))))){setSaveError('입력한 항목에 올바른 값을 입력해 주세요.');return}setSaving(true);try{await saveHunt(record.id,{date,characterName:characterName.trim(),characterJob:characterJob.trim(),startAt:start?new Date(start).toISOString():null,endAt:end?new Date(end).toISOString():null,before:b,after:a});if(!isEdit)clearDraft(record.id);go('/game')}catch{setSaveError('저장하지 못했습니다. 입력값을 유지합니다. 다시 시도해 주세요.')}finally{setSaving(false)}};
  const discard=async()=>{if(saving||!window.confirm(isEdit?'저장된 사냥 기록을 삭제할까요?':'임시 기록을 삭제할까요?'))return;setSaving(true);try{if(isEdit)await removeHunt(record.id);else clearDraft(record.id);go('/game')}catch{setSaveError('삭제하지 못했습니다. 다시 시도해 주세요.')}finally{setSaving(false)}};
  const [editing,setEditing]=useState(null);
  const [time,setTime]=useState('');
  const [error,setError]=useState('');
  const elapsed=start&&end?(new Date(end)-new Date(start))/60000:null;
  const valid=elapsed!==null&&elapsed>0;
  const edit=(key,value)=>{setTime(value||date+'T09:00');setEditing(key);setError('')};
  const apply=()=>{if(!time){(editing==='start'?setStart:setEnd)('');setEditing(null);return}if(!Number.isFinite(new Date(time).getTime())){setError('시간을 입력해 주세요.');return}if((editing==='start'&&end&&time>=end)||(editing==='end'&&start&&time<=start)){setError('종료 시간은 시작 시간보다 늦어야 합니다.');return}(editing==='start'?setStart:setEnd)(time);setEditing(null)};
  const clock=(key,value)=> <div className="hunt-clock"><span>{key==='start'?'시작 시간':'종료 시간'}</span><div className="daily-time-editable">{value?<strong onDoubleClick={()=>edit(key,value)}>{value.slice(11)}{value.slice(0,10)!==date&&<small>{value.slice(5,10)}</small>}</strong>:key==='start'||start?<button className="daily-attendance-action" onClick={()=>{const now=local(new Date());if(key==='end'&&now<=start){edit(key,now);return}(key==='start'?setStart:setEnd)(now)}}>{key==='start'?<Play size={14}/>:<Square size={14}/>} {key==='start'?'사냥 시작':'사냥 종료'}</button>:<strong>—</strong>}<button className="daily-time-edit-trigger" aria-label={(key==='start'?'시작':'종료')+' 시간 수정'} onClick={()=>edit(key,value)}><Pencil size={12}/></button></div></div>;
  return <div className="hunt-page">
    <button className="back" disabled={saving} onClick={()=>go('/game')}><ArrowLeft size={15}/> 게임</button>
    <div className="section-head"><div><div className="eyebrow">HUNT</div><h1>{isEdit?'사냥 기록 수정':'사냥 기록'}</h1><p className="subtle small-text">{new Date(date+'T12:00:00').toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</p></div><button className="btn outline small" disabled={saving} onClick={()=>setBlack(true)}><Monitor size={15}/> 검정 화면</button></div>
    {!isEdit&&<p className="subtle small-text" role="status">{draftOK?'임시 저장됨 (이 브라우저)':'임시 저장 실패: 페이지를 닫지 마세요.'}</p>}
    <fieldset disabled={saving} style={{border:0,padding:0,margin:0,minWidth:0}}><section className="panel"><div className="panelhead"><h3>캐릭터 정보</h3></div><div className="hunt-columns"><label className="field"><span>캐릭터 이름</span><input value={characterName} onChange={e=>change('characterName',e.target.value)}/></label><label className="field"><span>직업</span><input value={characterJob} onChange={e=>change('characterJob',e.target.value)}/></label></div></section>
    <section className="panel hunt-upload"><div className="panelhead"><h3>이미지 업로드</h3></div>
      <div className="hunt-columns" key={uploadVersion}>{[['before','사냥 전'],['after','사냥 후']].map(([key,label])=><ScreenshotPicker key={key} label={label} file={screenshots[key]} disabled={saving} status={status[key]} onChange={file=>selectScreenshot(key,file)}/>)}</div>
    </section>
    <section className="panel hunt-values"><div className="hunt-columns">{[[before,setBefore,'사냥 전'],[after,setAfter,'사냥 후']].map(([values,setValues,label])=><div className="fields" key={label}><h3>{label}</h3>{label==='사냥 전'?clock('start',start):clock('end',end)}{fields.map(([k,name])=><label className="field" key={k}><span>{name}</span>{k==='meso'?<MesoInput value={values[k]} onChange={v=>setValues(old=>({...old,[k]:v}))}/>:<input inputMode={k==='exp'?'decimal':'numeric'} placeholder="0" value={values[k]} onChange={e=>{const v=e.target.value;if(k==='exp'?/^\d*(\.\d*)?$/.test(v):/^[0-9,]*$/.test(v))setValues(old=>({...old,[k]:v}))}}/>}</label>)}</div>)}</div><div className="hunt-duration"><span>총 사냥 시간</span><strong>{valid?Math.floor(elapsed/60)+'시간 '+pad(elapsed%60)+'분':'—'}</strong></div></section>
    <section className="panel hunt-results"><div className="panelhead"><h3>사냥 결과</h3></div>
      <div className="hunt-result-grid">{resultFields.map(([k,name])=>{const a=number(before[k]),b=number(after[k]);const s1=number(before.solErda),s2=number(after.solErda);let diff=a===null||b===null?null:b-a;if(k==='solErdaEnergy')diff=diff===null||s1===null||s2===null?null:diff+1000*(s2-s1);return <div className={'hunt-result-item hunt-result-'+k} key={k}><span>{name}</span><strong>{k==='meso'?formatMeso(diff):format(diff)}</strong></div>})}</div>
      <div className="hunt-exp-result"><span className="hunt-exp-label">경험치</span><div className="hunt-exp-values">{[before,after].map((v,i)=>{const level=number(v.level),exp=number(v.exp);return <React.Fragment key={i}>{i===1&&<ArrowRight className="hunt-exp-arrow" size={16} aria-hidden="true"/>}<div><span className="hunt-exp-side">{i===0?'사냥 전':'사냥 후'}</span><strong>{[level===null?'':'Lv. '+format(level,0),exp===null?'':format(exp)+'%'].filter(Boolean).join(' · ')||'—'}</strong></div></React.Fragment>})}</div></div>
    </section>
    {saveError&&<p role="alert">{saveError}</p>}<div className="modal-buttons"><button className="btn danger-link" onClick={discard}><Trash2 size={15}/> {isEdit?"기록 삭제":"임시 기록 삭제"}</button><button className="btn outline" onClick={reset}>초기화</button><span className="push"/><button className="btn primary" onClick={save}>{saving?"저장 중…":"저장하기"}</button></div></fieldset>
    {black&&<BlackScreen go={go} onClose={()=>setBlack(false)}/>}
    {editing&&<div className="daily-edit-overlay" onMouseDown={()=>setEditing(null)}><div className="daily-edit-dialog" role="dialog" aria-modal="true" onMouseDown={e=>e.stopPropagation()}><div className="daily-edit-heading"><h3>{editing==='start'?'시작':'종료'} 시간 수정</h3></div><input type="datetime-local" value={time} onChange={e=>setTime(e.target.value)}/>{error&&<p className="daily-edit-error">{error}</p>}<div className="daily-edit-actions"><button className="daily-edit-cancel" onClick={()=>setEditing(null)}>취소</button><button className="daily-edit-save" onClick={apply}>확인</button></div></div></div>}
  </div>
}
