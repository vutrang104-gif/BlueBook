const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const cache=new Map();
function load(file){
  file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;
  const compiled=new Module(file,module);cache.set(file,compiled);
  compiled.require=name=>name.startsWith('.')?load(path.resolve(path.dirname(file),name)+'.ts'):require(name);
  compiled._compile(ts.transpile(fs.readFileSync(file,'utf8'),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}),file);
  return compiled.exports;
}
const presentation=load(path.join(__dirname,'../src/admin/campaignPresentation.ts'));
const {ApiError}=load(path.join(__dirname,'../src/services/ApiError.ts'));
const book={id:1,title:'Book',is_active:true,category_is_active:true,stock:10,release_status:'scheduled',release_at:'2099-11-20T01:00:00Z',is_upcoming:true,is_purchasable:false};
const campaign={id:1,name:'Alice',code:'ALICE',type:'PRODUCT_LAUNCH',placement:'HOME_CINEMATIC',managementStatus:'PUBLISHED',effectiveStatus:'SCHEDULED',
  startAt:'2099-11-01T01:00:00Z',endAt:'2099-11-25T02:00:00Z',bookId:1,book,creativeKey:'ALICE_CINEMATIC',reminderEnabled:true,displayConfig:{existing:'preserve'}};

test('Vietnam date inputs produce the exact UTC instant independently of host timezone',()=>{
  const old=process.env.TZ;
  try {process.env.TZ='America/Los_Angeles';
    assert.equal(presentation.campaignInstant('2099-11-20T08:00'),'2099-11-20T01:00:00.000Z');
    assert.equal(presentation.campaignLocalInput('2099-11-20T01:00:00Z'),'2099-11-20T08:00');
    assert.equal(presentation.campaignDate('2099-11-20T01:00:00Z'),'20/11/2099 08:00');
    assert.throws(()=>presentation.campaignInstant('2099-02-30T08:00'));
    assert.throws(()=>presentation.campaignInstant(''));
  }finally{if(old===undefined)delete process.env.TZ;else process.env.TZ=old;}
});
test('create draft validates required book, dates, range, code and reminder schedule',()=>{
  assert.equal(presentation.initialCampaignDraft().creativeKey,'');
  const draft={...presentation.initialCampaignDraft(),name:'Launch',code:'LAUNCH',book,creativeKey:'ALICE_CINEMATIC'};
  assert.equal(presentation.campaignDraftError(draft),'');
  for(const fields of [{name:' '},{code:''},{code:'bad code'},{book:null},{startAt:''},{endAt:draft.startAt},{creativeKey:''},{placement:''},
    {reminderEnabled:true,book:{...book,release_status:'on_sale',is_upcoming:false}}])
    assert.ok(presentation.campaignDraftError({...draft,...fields}));
  const body=presentation.campaignPayload(draft);
  assert.equal(body.type,'PRODUCT_LAUNCH');assert.equal(body.bookId,book.id);
  assert.equal(body.creativeKey,'ALICE_CINEMATIC');assert.equal('status' in body,false);
  assert.equal('releaseAt' in body,false);assert.equal('displayConfig' in body,false);
});
test('actions follow backend effective states; minigame and archived records are read-only',()=>{
  const expected={DRAFT:['edit','publish'],SCHEDULED:['edit','cancel'],ACTIVE:['edit','end','cancel'],ENDED:['archive'],CANCELLED:['archive'],ARCHIVED:[]};
  for(const [effectiveStatus,actions]of Object.entries(expected))assert.deepEqual(presentation.campaignActions({...campaign,effectiveStatus}),actions);
  assert.deepEqual(presentation.campaignActions({...campaign,type:'MINIGAME'}),[]);
});
test('active edit sends only supported fields and never overwrites business identity or display config',()=>{
  const active={...campaign,effectiveStatus:'ACTIVE',startAt:new Date(Date.now()-3600000).toISOString(),endAt:new Date(Date.now()+3600000).toISOString()};
  const draft=presentation.initialCampaignDraft(active);draft.name='Changed';
  assert.deepEqual(presentation.campaignPayload(draft,active),{name:'Changed'});
  draft.endAt=presentation.campaignLocalInput(new Date(Date.now()+7200000));
  assert.deepEqual(Object.keys(presentation.campaignPayload(draft,active)).sort(),['endAt','name']);
});
test('scheduled edits omit unchanged dates and historical reminder flag after product release',()=>{
  const released={...campaign,book:{...book,release_status:'on_sale',is_upcoming:false,is_purchasable:true}};
  const draft=presentation.initialCampaignDraft(released);draft.name='New name';
  assert.equal(presentation.campaignDraftError(draft,released),'');
  assert.deepEqual(presentation.campaignPayload(draft,released),{name:'New name'});
});
test('overlap error is readable while other backend errors remain intact',()=>{
  assert.match(presentation.campaignError(new ApiError('Đã có chiến dịch published trùng placement và thời gian',409)),/Khoảng thời gian này đã có/);
  assert.equal(presentation.campaignError(new ApiError('Mã chiến dịch đã tồn tại',409)),'Mã chiến dịch đã tồn tại');
  assert.equal(presentation.campaignError(new ApiError('Book không tồn tại',400)),'Book không tồn tại');
});
test('reminder eligibility and release labels use server state rather than browser time',()=>{
  assert.equal(presentation.canEnableReminder(book),true);
  assert.equal(presentation.canEnableReminder({...book,category_is_active:false}),false);
  assert.equal(presentation.canEnableReminder({...book,is_upcoming:false}),false);
  assert.equal(presentation.bookReleaseLabel({...book,release_status:'on_sale',is_upcoming:false,is_purchasable:true}),'Cuốn sách này hiện đã mở bán.');
  assert.match(presentation.bookReleaseLabel(book),/^Sắp mở bán:/);
});
