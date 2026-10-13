const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const root=path.resolve(__dirname,'../src');
function load(file,mocks={},cache=new Map()) {
  file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;
  const compiled=new Module(file,module);cache.set(file,compiled);
  compiled.require=name=>Object.hasOwn(mocks,name)?mocks[name]:name.startsWith('.')?
    load(path.resolve(path.dirname(file),name)+(fs.existsSync(path.resolve(path.dirname(file),name)+'.tsx')?'.tsx':'.ts'),mocks,cache):require(name);
  compiled._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}),file);
  return compiled.exports;
}
const presentation=load(path.join(root,'components/home/productLaunch.ts'));
const active={id:734,code:'ALICE_QA',name:'Alice',type:'PRODUCT_LAUNCH',placement:'HOME_CINEMATIC',
  managementStatus:'PUBLISHED',effectiveStatus:'ACTIVE',creativeKey:'ALICE_CINEMATIC',reminderEnabled:true,
  startAt:'2026-01-01T00:00:00Z',endAt:'2099-01-01T00:00:00Z',displayConfig:{},
  book:{id:928,title:"Alice's Adventures in Wonderland",stock:10,release_status:'scheduled',release_at:'2098-01-01T00:00:00Z',
    is_upcoming:true,is_purchasable:false,is_active:true,category_is_active:true}};

test('renderer registry maps Alice to the existing component and unknown keys to a palette-free baseline',()=>{
  const calls=[];
  const CinematicHome=props=>{calls.push(props);return React.createElement('div',{'data-mode':props.campaign?'alice':'baseline'});};
  const registry=load(path.join(root,'components/home/rendererRegistry.tsx'),{'./CinematicHome':{CinematicHome}});
  assert.equal(registry.getHomeCinematicRenderer('ALICE_CINEMATIC'),CinematicHome);
  for(const key of ['UNKNOWN','toString','__proto__','',undefined])assert.equal(registry.getHomeCinematicRenderer(key),null);
  const render=campaign=>renderToStaticMarkup(React.createElement(registry.HomeCampaignRenderer,{campaign,placementStatus:'active'}));
  assert.match(render(active),/data-mode="alice"/);assert.equal(calls.at(-1).campaign,active);
  assert.match(render({...active,creativeKey:'UNKNOWN'}),/data-mode="baseline"/);
  assert.equal(calls.at(-1).campaign,null);assert.equal(calls.at(-1).placementStatus,'none');
});

test('Home trusts active placement contract and rejects missing/malformed/unsupported products without title matching',()=>{
  assert.equal(presentation.alicePlacement(active),active);
  for(const effectiveStatus of ['DRAFT','SCHEDULED','ENDED','CANCELLED','ARCHIVED'])assert.equal(presentation.alicePlacement({...active,effectiveStatus}),null);
  for(const value of [null,{}, {...active,type:'MINIGAME'},{...active,placement:'REWARDS_MINIGAME'},
    {...active,creativeKey:'OTHER'},{...active,book:null},{...active,endAt:'bad'},
    {...active,book:{...active.book,id:0}},{...active,book:{...active.book,release_at:null}},{...active,book:{...active.book,is_active:false}},
    {...active,book:{...active.book,category_is_active:false}},{...active,book:{...active.book,release_status:'cancelled'}}])
    assert.equal(presentation.alicePlacement(value),null);
  // Compatibility is explicit Admin configuration, never a title heuristic or client time derivation.
  assert.ok(presentation.alicePlacement({...active,endAt:'2000-01-01T00:00:00Z',book:{...active.book,title:'Configured edition'}}));
});
test('CTA uses server Book flags, campaign reminder switch and stock without changing lifecycle',()=>{
  assert.equal(presentation.campaignCta(active),'reminder');
  assert.equal(presentation.campaignCta({...active,reminderEnabled:false}),'detail');
  assert.equal(presentation.campaignCta({...active,book:{...active.book,is_upcoming:false,is_purchasable:true,release_status:'on_sale'}}),'purchase');
  assert.equal(presentation.campaignCta({...active,book:{...active.book,is_upcoming:false,is_purchasable:false,stock:0,release_status:'on_sale'}}),'detail');
  assert.equal(presentation.campaignCta({...active,book:{...active.book,is_upcoming:false,is_purchasable:false}}),'detail');
});
test('baseline contains only BlueBook hero and catalog anchor; active retains Alice story with actual Book links',()=>{
  const {CinematicHome}=load(path.join(root,'components/home/CinematicHome.tsx'),{
    react:{...React,useLayoutEffect(){}},
    'react-router-dom':{Link:({to,...props})=>React.createElement('a',{...props,href:to})},
    gsap:{default:{registerPlugin(){}}},'gsap/Observer':{Observer:{}},
    '../../features/store/StoreContext':{useStore:()=>({user:null,setLoginOpen(){}})},
  });
  const html=campaign=>renderToStaticMarkup(React.createElement(CinematicHome,{campaign,placementStatus:campaign?'active':'none'}));
  const baseline=html(null);
  assert.match(baseline,/Khám phá tủ sách/);assert.match(baseline,/featured-stage/);
  assert.doesNotMatch(baseline,/scene-two|scene-three|alice-cover|Alice|Xem chiến dịch mới/);
  const upcoming=html(active);
  assert.match(upcoming,/scene-two/);assert.match(upcoming,/scene-three/);assert.match(upcoming,/Nhắc tôi khi mở bán/);
  assert.match(upcoming,/href="\/books\/928"/);assert.doesNotMatch(upcoming,/Đến tủ sách/);
  const purchase=html({...active,book:{...active.book,is_upcoming:false,is_purchasable:true,release_status:'on_sale'}});
  assert.match(purchase,/Mua ngay/);assert.match(purchase,/Xem chi tiết/);
  const soldOut=html({...active,book:{...active.book,is_upcoming:false,is_purchasable:false,stock:0,release_status:'on_sale'}});
  assert.match(soldOut,/Tạm hết hàng/);assert.doesNotMatch(soldOut,/Mua ngay/);
});

const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function harness() {
  const slots=[],effects=[],listeners=new Map(),requests=[];let cursor=0;
  const oldWindow=global.window;
  global.window={addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name)}};
  const hooks={...React,useState(initial){const i=cursor++;if(!slots[i])slots[i]={value:initial};return[slots[i].value,value=>slots[i].value=value]},
    useEffect(callback,deps){const i=cursor++;if(!slots[i]){slots[i]={};effects.push(()=>{slots[i].cleanup=callback()})}}};
  const {useHomeCampaign}=load(path.join(root,'components/home/useHomeCampaign.ts'),{react:hooks,
    '../../services/campaigns':{fetchCampaignPlacement:(placement,signal)=>{const response=deferred();requests.push({placement,signal,...response});return response.promise}}});
  return{requests,listeners,render(){cursor=0;const state=useHomeCampaign();while(effects.length)effects.shift()();return state},
    close(){for(const slot of slots){slot?.cleanup?.();if(slot)slot.cleanup=undefined}global.window=oldWindow}};
}
test('placement loading/focus/error uses latest server response and cleans up on unmount',async()=>{
  const h=harness();try{
    assert.equal(h.render().status,'loading');assert.equal(h.requests[0].placement,'HOME_CINEMATIC');
    h.requests[0].resolve(active);await flush();assert.equal(h.render().status,'active');
    h.listeners.get('focus')();h.listeners.get('focus')();assert.equal(h.requests[1].signal.aborted,true);
    h.requests[2].resolve(null);await flush();assert.equal(h.render().status,'none');
    h.requests[1].resolve(active);await flush();assert.equal(h.render().status,'none');
    h.listeners.get('focus')();h.requests[3].reject(new Error('offline'));await flush();
    assert.deepEqual(h.render(),{status:'error',campaign:null});
    h.listeners.get('focus')();h.close();assert.equal(h.requests[4].signal.aborted,true);assert.equal(h.listeners.size,0);
    h.requests[4].resolve(active);await flush();assert.equal(h.render().status,'error');
  }finally{h.close()}
});
