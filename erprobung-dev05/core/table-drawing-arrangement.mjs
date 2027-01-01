// Dev05.011 used the sheets after the overview for cut lists. Keep an empty
// A4 target only where a drawing element had actually been moved onto one.
export function tableArrangementWithoutCuts(value,cutSheets){
 if(!value||value.tableDrawingVersion===2||!cutSheets)return value;
 const positions=value.positions??{},anchors=value.anchors??{};
 const cutId=id=>/^cabinet-\d+-table-cuts-/u.test(id);
 const cutSheet=index=>index>=1&&index<=cutSheets;
 const nativeCount=value.originalCount??cutSheets+1;
 const reassigned=new Map();
 for(const [id,position] of Object.entries(positions)){
  if(cutId(id))continue;
  const target=anchors[id]?.sheet??position.sheet;
  if(cutSheet(target)&&!reassigned.has(target))
   reassigned.set(target,nativeCount-cutSheets+(value.extraSheets??0)+reassigned.size);
 }
 const newSheet=sheet=>cutSheet(sheet)?reassigned.get(sheet):sheet>cutSheets?sheet-cutSheets:sheet;
 const nextPositions={},nextAnchors={};
 for(const [id,position] of Object.entries(positions)){
  if(cutId(id))continue;
  const origin=Number(/^cabinet-(\d+)-/u.exec(id)?.[1])-1;
  const newId=id.replace(/^cabinet-\d+-/u,'cabinet-'+(newSheet(origin)+1)+'-');
  const anchor=anchors[id],target=newSheet(anchor?.sheet??position.sheet??origin);
  if(!Number.isInteger(target))continue;
  nextPositions[newId]=Array.isArray(position)?position:{...position,sheet:target};
  if(anchor)nextAnchors[newId]={...anchor,sheet:target};
 }
 return {...value,tableDrawingVersion:2,signature:null,positions:nextPositions,anchors:nextAnchors,
  originalCount:nativeCount-cutSheets,extraSheets:(value.extraSheets??0)+reassigned.size,
  extraFormats:[...(value.extraFormats??Array(value.extraSheets??0).fill('landscape')),...Array(reassigned.size).fill('landscape')],
  hiddenSheets:(value.hiddenSheets??[]).filter(index=>!cutSheet(index)).map(newSheet),
  excludedKeys:(value.excludedKeys??[]).filter(key=>!key.startsWith('table-cuts-'))};
}
