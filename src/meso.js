export const MAX_MESO=9999999999999;
export function formatMeso(value){
  if(value===null||!Number.isFinite(value))return '—';
  let n=Math.round(Math.abs(value));
  const parts=[];
  for(const [unit,label] of [[1e12,'조'],[1e8,'억'],[1e4,'만'],[1,'']]){
    const q=Math.floor(n/unit);if(q)parts.push(q+label);n%=unit;
  }
  return (value<0&&parts.length?'-':'')+(parts.join(' ')||'0');
}
