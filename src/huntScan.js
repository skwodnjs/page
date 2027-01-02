import anchors from './huntAnchors.js';
import {MAX_MESO} from './meso.js';

// Each integer is a column of pixels, least significant bit at the top.
const expFont=[[62,65,65,65,62],[2,127],[66,97,81,73,70],[34,65,73,73,54],[24,20,18,127,16],[39,73,73,73,49],[62,73,73,73,50],[1,1,97,25,7],[54,73,73,73,54],[38,73,73,73,62]];
const mesoFont=[[126,255,129,129,255,126],[2,255,255],[134,199,225,177,159,142],[66,195,137,137,255,118],[56,60,38,255,255,32],[79,207,137,137,249,113],[126,255,137,137,251,114],[1,1,225,249,31,7],[118,255,137,137,255,118],[78,223,145,145,255,126]];
// Alternate pixel shapes observed with WebP compression and the inventory font.
const mesoVariants={3:[[66,203,137,137,255,118]],5:[[95,223,137,137,249,113]]};
const smallFont=[[14,17,17,17,14],[1,31],[25,21,21,21,22],[17,21,21,21,14],[7,4,4,4,31],[23,21,21,21,9],[14,21,21,21,8],[1,1,25,7],[10,21,21,21,10],[2,21,21,21,14]];
const countFont=[[14,31,17,17,31,14],[1,31,31],[25,29,21,21,23,18],[17,21,21,21,31,10],[7,7,4,4,31,31],[23,23,21,21,29,9],[14,31,21,21,29,8],[1,1,25,29,7,3],[10,31,21,21,31,10],[2,23,21,21,31,14]];
const levelFont=mesoFont.map(cols=>Array.from({length:8},(_,x)=>{
  const col=cols[Math.floor(x*cols.length/8)];
  let mask=0;
  for(let y=0;y<15;y++)mask|=((col>>Math.floor(y*8/15))&1)<<y;
  return mask;
}));
levelFont[2]=[30732,31774,28423,25347,24963,25027,24831,24702];
levelFont[8]=[16156,32766,25063,16579,16579,24771,32767,16190];

function distance(a,b){
  let errors=0;
  for(let i=0;i<a.length;i++){
    let d=a[i]^b[i];
    while(d){d&=d-1;errors++}
  }
  return errors;
}

function locate(gray,width,height,{w,h,step,a},limit){
  const offsets=[];
  for(let j=0;j<h;j+=step)for(let i=0;i<w;i+=step)offsets.push(j*width+i);
  // Check high contrast samples first to discard most positions cheaply.
  const order=offsets.map((_,i)=>i).sort((i,j)=>Math.abs(a[j]-125)-Math.abs(a[i]-125));
  let best=null,score=limit*a.length;
  for(let y=0;y<=height-h;y++)candidate:for(let x=0;x<=width-w;x++){
    const p=y*width+x;
    if(Math.abs(gray[p+offsets[order[0]]]-a[order[0]])>60)continue;
    let sum=0;
    for(let k=0;k<order.length;k++){
      const i=order[k];
      sum+=Math.abs(gray[p+offsets[i]]-a[i]);
      if(sum>=score||(k===9&&sum>450))continue candidate;
    }
    best={x,y};
    score=sum;
  }
  return best;
}

export function scan({data,width,height}){
  const gray=new Uint8Array(width*height);
  for(let i=0;i<gray.length;i++)gray[i]=(data[4*i]+2*data[4*i+1]+data[4*i+2]+2)>>2;
  const values={},review=[];
  function columns(x,y,w,h,t,dark=false){
    if(x<0||y<0||x+w>width||y+h>height)return [];
    return Array.from({length:w},(_,i)=>{
      let m=0;
      for(let j=0;j<h;j++)if((gray[(y+j)*width+x+i]>t)!==dark)m|=1<<j;
      return m;
    });
  }
  function read(cols,font,tolerance,key){
    let text='';
    for(let i=0;i<cols.length;){
      if(!cols[i]){i++;continue}
      const start=i;
      while(cols[i])i++;
      const glyph=cols.slice(start,i);
      const ranks=font.map((g,n)=>[n,Math.min(...[g,...(key==='meso'?(mesoVariants[n]||[]):[])].map(template=>template.length===glyph.length?distance(template,glyph):Infinity))]).sort((a,b)=>a[1]-b[1]);
      if(ranks[0][1]>tolerance||ranks[0][1]===ranks[1][1])return '';
      const uncertain=key==='meso'?ranks[0][1]>2||ranks[1][1]-ranks[0][1]<3:ranks[0][1]>(key==='level'?5:0);
      if(uncertain&&!review.includes(key))review.push(key);
      text+=ranks[0][0];
    }
    return text;
  }
  const inv=locate(gray,width,height,anchors.inventory,20);
  if(inv){
    const cols=columns(inv.x+25,inv.y+476,151,8,170,true);
    const units=[[1e8,[7,47,40,40,47,39,34,239,239]],[1e4,[15,207,200,8,15,15,0,31,31,2]]];
    let sum=0,start=0,ok=true;
    for(const [factor,mask] of units){
      for(let i=start;i<=cols.length-mask.length;i++){
        if(distance(mask,cols.slice(i,i+mask.length))>3)continue;
        const part=read(cols.slice(start,i),mesoFont,6,'meso');
        if(!/^\d{1,4}$/.test(part))ok=false;
        sum+=Number(part)*factor;
        start=i+mask.length;
        break;
      }
    }
    const rest=cols.slice(start);
    const part=read(rest,mesoFont,6,'meso');
    if(ok&&(part||start&&!rest.some(Boolean))&&part.length<=4&&sum+Number(part)<=MAX_MESO)values.meso=String(sum+Number(part));
  }
  const panel=locate(gray,width,height,anchors.erda,28);
  if(panel){
    const {x,y}=panel;
    const line=columns(x-23,y+29,144,5,196);
    const slash=line.findIndex((_,i)=>i>=24&&i<=36&&distance([16,8,4,2,1],line.slice(i,i+5))<=1);
    if(slash>=0&&read(line.slice(slash+6,slash+31),smallFont,2,'solErdaEnergy')==='1000'){
      const energy=read(line.slice(0,slash),smallFont,2,'solErdaEnergy');
      if(energy&&Number(energy)<=1000)values.solErdaEnergy=energy;
      const fragments=read(line.slice(75,137),smallFont,2,'solErdaFragment');
      if(fragments&&fragments.length<=6)values.solErdaFragment=fragments;
    }
    // Digits sit on an illustrated icon. Read each fixed-width cell separately
    // instead of treating the bright pixels around the digits as more characters.
    const countCell=(left)=>{
      const cols=columns(left,y+15,6,5,210);
      if(cols.length!==6)return null;
      const scores=countFont.map((glyph,digit)=>{
        const offset=Math.floor((6-glyph.length)/2);
        const template=Array(6).fill(0);
        glyph.forEach((col,i)=>{template[i+offset]=col});
        return {digit,score:distance(template,cols)};
      }).sort((a,b)=>a.score-b.score);
      const best=scores[0],margin=scores[1].score-best.score;
      return best.score<=3&&margin>=2?{...best,margin}:null;
    };
    const single=countCell(x+8),tens=countCell(x+4),ones=countCell(x+11);
    const pair=tens&&tens.digit!==0&&ones?{value:String(tens.digit)+ones.digit,score:tens.score+ones.score}:null;
    if(pair&&(!single||pair.score<single.score)){
      values.solErda=pair.value;
      if(pair.score>3)review.push('solErda');
    }else if(single&&!pair){
      values.solErda=String(single.digit);
      if(single.score>2)review.push('solErda');
    }
  }
  // The HUD is anchored to the bottom edge, independently of the movable panels.
  const level=read(columns(27,height-37,30,15,125),levelFont,28,'level');
  if(level&&Number(level)>0&&Number(level)<=350)values.level=level;
  const row=columns(Math.floor(width/2)-100,height-9,200,7,220);
  for(let i=125;i<=row.length-7;i++){
    if(distance([66,37,18,8,36,82,33],row.slice(i,i+7))>3)continue;
    let right=i-2,decimal='';
    for(let n=0;n<3;n++){
      const size=row[right-1]===127?2:5;
      const digit=read(row.slice(right-size,right),expFont,2,'exp');
      if(digit.length!==1)break;
      decimal=digit+decimal;right-=size+2;
    }
    const dot=right-1;
    if(decimal.length!==3||!(row[dot]&64))continue;
    let whole='';
    right=dot-2;
    for(let n=0;n<2;n++){
      const size=row[right-1]===127?2:5;
      const digit=read(row.slice(right-size,right),expFont,2,'exp');
      if(digit.length!==1)break;
      whole=digit+whole;right-=size+2;
    }
    if(whole&&(row[right-1]&64)&&row[right-2]===127)values.exp=whole+'.'+decimal;
  }
  return {values,review:review.filter(key=>key in values)};
}
