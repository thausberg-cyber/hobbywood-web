import './drawing-standard.js?v=schnittunterbrechung';
const {technicalLineStyles,wavePath,breakLine,interruptedContour,extensionLine,arrowTip,leaderLine,materialDesignation}=globalThis.Dev05DrawingStandard;
export {technicalLineStyles,wavePath,breakLine,interruptedContour,extensionLine,arrowTip,leaderLine,materialDesignation};

export function drawingBlock(id,label,body,formerBlock){
 const former=formerBlock?' data-drawing-former-block="'+formerBlock+'"':'';
 return '<g data-drawing-block="'+id+'" data-drawing-block-label="'+label+'"'+former+'>'+body+'</g>';
}

export function drawingTextField(id,label,body){
 return '<g data-drawing-text-field="'+id+'" data-drawing-text-label="'+label+'">'+body+'</g>';
}
