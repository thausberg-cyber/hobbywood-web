import './drawing-standard.js?v=schnittunterbrechung';
const {technicalLineStyles,wavePath,breakLine,interruptedContour,extensionLine,arrowTip,leaderLine,materialDesignation}=globalThis.Dev05DrawingStandard;
export {technicalLineStyles,wavePath,breakLine,interruptedContour,extensionLine,arrowTip,leaderLine,materialDesignation};

export function drawingBlock(id,label,body){
 return '<g data-drawing-block="'+id+'" data-drawing-block-label="'+label+'">'+body+'</g>';
}
