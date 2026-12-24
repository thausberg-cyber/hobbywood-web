export function zinkenTeilung(depth,count,shift=null,{
 add=(a,b)=>a+b,
 sub=(a,b)=>a-b,
 mul=(a,b)=>a*b,
 div=(a,b)=>a/b
}={}){
 function boundary(index,outside){
  if(index===0)return 0;
  if(index===count)return depth;
  const centre=div(mul(depth,index),count);
  if(shift===null)return centre;
  return (index%2===1)===outside?sub(centre,shift):add(centre,shift);
 }
 return Array.from({length:count},(_,index)=>({
  outer:[boundary(index,true),boundary(index+1,true)],
  inner:[boundary(index,false),boundary(index+1,false)]
 }));
}

export function oddZinkenCount(ratio,rounding){
 const lower=Math.floor((ratio-1)/2)*2+1;
 const upper=Math.ceil((ratio-1)/2)*2+1;
 const selected=rounding==='lower'?lower:rounding==='upper'?upper:ratio-lower<=upper-ratio?lower:upper;
 return Math.max(3,Math.min(79,selected));
}
