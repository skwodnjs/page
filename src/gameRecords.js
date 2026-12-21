import {auth,db} from './firebase.js';
import {collection,doc,setDoc,deleteDoc,onSnapshot,serverTimestamp} from 'firebase/firestore';
const uid=()=>{if(!auth.currentUser)throw new Error('로그인이 필요합니다.');return auth.currentUser.uid};
const records=()=>collection(db,'users',uid(),'gameRecords');
const key=()=> 'page-hunt-draft-v1:'+uid();
export const readDraft=()=>{const raw=localStorage.getItem(key());return raw?JSON.parse(raw):null};
export const writeDraft=d=>localStorage.setItem(key(),JSON.stringify(d));
export const clearDraft=id=>{if(readDraft()?.id===id)localStorage.removeItem(key())};
export const newDraft=(date,defaults={})=>{const d={id:doc(records()).id,date,characterName:defaults.characterName||'',characterJob:defaults.characterJob||'',before:{},after:{},start:'',end:''};writeDraft(d);return d};
export const watchRecords=(next,error)=>onSnapshot(records(),s=>next(s.docs.map(d=>({...d.data(),id:d.id}))),error);
export const saveHunt=(id,data)=>setDoc(doc(records(),id),{...data,type:'hunt',updatedAt:serverTimestamp()},{merge:true});
export const removeHunt=id=>deleteDoc(doc(records(),id));

export const saveCharacterDefaults=data=>setDoc(doc(records(),'character-defaults'),{type:'settings',characterName:data.characterName.trim(),characterJob:data.characterJob.trim(),updatedAt:serverTimestamp()},{merge:true});
