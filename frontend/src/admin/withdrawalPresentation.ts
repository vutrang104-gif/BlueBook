import type { AdminWithdrawal } from './types';

export const withdrawalCode=(id:number)=>`WD${String(id).padStart(4,'0')}`;
export type WithdrawalDateRange={from?:string;to?:string};
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});
export function withdrawalDateValidation(range:WithdrawalDateRange){return range.from&&range.to&&range.from>range.to?'Từ ngày không được sau Đến ngày.':''}
function matches(item:AdminWithdrawal,search:string,range:WithdrawalDateRange){
  const q=search.trim().normalize('NFC').toLocaleLowerCase('vi');
  if(q&&![withdrawalCode(item.id),String(item.id),item.customer_name,item.email].some(value=>value.normalize('NFC').toLocaleLowerCase('vi').includes(q)))return false;
  if(!range.from&&!range.to)return true;
  const parts=dayFormat.formatToParts(new Date(item.requested_at));
  const part=(type:string)=>parts.find(item=>item.type===type)!.value;
  const day=`${part('year')}-${part('month')}-${part('day')}`;
  return (!range.from||day>=range.from)&&(!range.to||day<=range.to);
}
export function withdrawalCounts(items:AdminWithdrawal[],search='',range:WithdrawalDateRange={}){
  return items.filter(item=>matches(item,search,range)).reduce((counts,item)=>{counts[item.status]++;return counts},{pending:0,completed:0,rejected:0});
}
export function withdrawalRows(items:AdminWithdrawal[],status:AdminWithdrawal['status'],search:string,sort:'newest'|'oldest',range:WithdrawalDateRange={}){
  return items.filter(item=>item.status===status&&matches(item,search,range))
    .sort((a,b)=>(sort==='oldest'?1:-1)*(new Date(a.requested_at).getTime()-new Date(b.requested_at).getTime()||a.id-b.id));
}
