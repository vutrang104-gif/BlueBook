export function createQuoteSequence(){let input='',version=0;return {setInput(key:string){if(key!==input){input=key;version++}},begin(){const request=++version;const key=input;return {isCurrent:()=>request===version&&key===input}},invalidate(){version++}}}
export function currentQuote<T>(stored:{key:string;value:T}|null,key:string):T|null{return stored?.key===key?stored.value:null}
