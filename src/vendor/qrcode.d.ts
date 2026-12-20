interface QRCode { addData(data:string,mode?:"Byte"):void; make():void; getModuleCount():number; isDark(row:number,col:number):boolean; createDataURL(cellSize?:number,margin?:number):string; }
export function qrcode(typeNumber:number,errorCorrectionLevel:"L"|"M"|"Q"|"H"):QRCode;
export default qrcode;
