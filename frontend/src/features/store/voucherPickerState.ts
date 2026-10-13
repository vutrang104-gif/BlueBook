import type { VoucherCandidate } from '../../types/app';

const deadReasons=new Set(['PROMOTION_EXPIRED','PROMOTION_INACTIVE','PROMOTION_USAGE_LIMIT_REACHED','PROMOTION_USER_LIMIT_REACHED','PROMOTION_INVALID']);
export function checkoutVoucherCandidates(candidates:VoucherCandidate[],now=Date.now()){
 return candidates.filter(voucher=>
  (voucher.status==='active'||voucher.status==='scheduled')&&
  !deadReasons.has(voucher.reasonCode||'')&&
  new Date(voucher.endAt).getTime()>now&&
  (voucher.perUserLimit===null||voucher.remainingByUser!==0)
 );
}
export function voucherCodeValidation(code:string){return code.trim()?'':'Vui lòng nhập mã voucher.'}

export type VoucherModalState={draft:string;codeError:string;actionError:string;checking:boolean};
export const emptyVoucherModal:VoucherModalState={draft:'',codeError:'',actionError:'',checking:false};
export type VoucherModalAction=
 |{type:'reset'}|{type:'edit';value:string}|{type:'codeError'|'actionError';value:string}
 |{type:'checking';value:boolean}|{type:'clearAppliedDraft';code:string};
export function voucherModalReducer(state:VoucherModalState,action:VoucherModalAction):VoucherModalState {
 switch(action.type){
  case 'reset':return {...emptyVoucherModal};
  case 'edit':return {...state,draft:action.value,codeError:''};
  case 'codeError':return {...state,codeError:action.value};
  case 'actionError':return {...state,actionError:action.value};
  case 'checking':return {...state,checking:action.value};
  case 'clearAppliedDraft':return state.draft.trim().toUpperCase()===action.code?{...state,draft:''}:state;
 }
}

// Replies from a closed modal cannot write into a later modal session.
export function createVoucherModalSession(){
 let generation=0;
 return {reset:()=>{generation++},capture:()=>{const current=generation;return()=>current===generation}};
}
