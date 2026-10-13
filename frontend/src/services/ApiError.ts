export class ApiError extends Error {
 constructor(message:string, public status:number, public code?:string, public messages:string[]=[]){super(message);this.name='ApiError';}
}
export function responseError(data:{message?:string|string[];code?:string},status:number,fallback:string){const messages=Array.isArray(data.message)?data.message:[];return new ApiError(messages.length?messages.join(', '):typeof data.message==='string'?data.message:fallback,status,data.code,messages);}
