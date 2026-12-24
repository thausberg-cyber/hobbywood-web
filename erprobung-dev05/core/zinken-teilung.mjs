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
