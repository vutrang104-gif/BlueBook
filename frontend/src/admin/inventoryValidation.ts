export function validateAdjustment(operation:'restock'|'manual_adjustment',delta:number,stock:number,reason:string){
 const length=Array.from(reason.trim()).length;
 const reasonError=length<2?'Lý do phải có ít nhất 2 ký tự.':length>500?'Lý do không được vượt quá 500 ký tự.':'';
 const deltaError=!Number.isInteger(delta)||(operation==='restock'?delta<1:delta===0)||stock+delta<0?'Số lượng phải là số nguyên, khác 0, nhập thêm phải dương và tồn kho sau điều chỉnh không được âm.':'';
 return {reasonError,deltaError};
}
export function validateThreshold(value:number){return !Number.isInteger(value)||value<0||value>100000?'Ngưỡng phải là số nguyên từ 0 đến 100000.':''}
