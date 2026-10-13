import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { effectiveStatus } from './campaigns.types';
import { CreateCampaignDto, UpdateCampaignDto } from './dto/save-campaign.dto';
import { CAMPAIGN_CREATIVES, creativeCatalog, validateCreative } from './creative-registry';

test('code-owned creative catalog exposes only real enabled creatives and honest pending Book identity',()=>{
  assert.equal(CAMPAIGN_CREATIVES.length,1);
  const [alice]=creativeCatalog({type:'PRODUCT_LAUNCH',placement:'HOME_CINEMATIC'});
  assert.equal(alice.key,'ALICE_CINEMATIC');assert.equal(alice.enabled,true);
  assert.equal(alice.compatibilityMode,'BOOK_SPECIFIC');assert.equal(alice.compatible,null);
  assert.equal(alice.compatibilityStatus,'NOT_IMPLEMENTED');
  assert.deepEqual(creativeCatalog({type:'MINIGAME'}),[]);
  assert.deepEqual(creativeCatalog({placement:'REWARDS_MINIGAME'}),[]);
  const input={creativeKey:'ALICE_CINEMATIC',type:'PRODUCT_LAUNCH',placement:'HOME_CINEMATIC'};
  assert.equal(validateCreative(input).key,'ALICE_CINEMATIC');
  for(const fields of [{creativeKey:'UNKNOWN_CREATIVE'},{creativeKey:'toString'},{placement:'REWARDS_MINIGAME'},{type:'MINIGAME'}])
    assert.throws(()=>validateCreative({...input,...fields}),{status:400});
});

test('all six effective states and exact inclusive-start/exclusive-end boundaries',()=>{
  const start=new Date('2026-10-11T00:00:00+07:00'),end=new Date('2026-10-12T00:00:00+07:00');
  for(const status of ['DRAFT','CANCELLED','ARCHIVED'] as const)
    assert.equal(effectiveStatus(status,start,end,start),status);
  assert.equal(effectiveStatus('PUBLISHED',start,end,new Date(start.getTime()-1)),'SCHEDULED');
  assert.equal(effectiveStatus('PUBLISHED',start,end,start),'ACTIVE');
  assert.equal(effectiveStatus('PUBLISHED',start,end,new Date(end.getTime()-1)),'ACTIVE');
  assert.equal(effectiveStatus('PUBLISHED',start,end,end),'ENDED');
});

test('DTO requires explicit offset, rejects invalid fields, and supports partial edits',()=>{
  const dto={code:'ALICE',name:'Alice',type:'PRODUCT_LAUNCH',placement:'HOME_CINEMATIC',
    startAt:'2026-10-11T00:00:00+07:00',endAt:'2026-10-12T00:00:00Z',bookId:1,creativeKey:'ALICE_CINEMATIC',reminderEnabled:true};
  assert.equal(validateSync(plainToInstance(CreateCampaignDto,dto)).length,0);
  for(const fields of [{startAt:'2026-10-11T00:00:00'},{endAt:'2026-02-30T00:00:00Z'},
    {placement:'REWARDS_MINIGAME'},{type:'MINIGAME'},{bookId:0},{creativeKey:' '},{reminderEnabled:'true'},{displayConfig:[]}])
    assert.ok(validateSync(plainToInstance(CreateCampaignDto,{...dto,...fields})).length);
  assert.equal(validateSync(plainToInstance(UpdateCampaignDto,{name:'New name'})).length,0);
  assert.ok(validateSync(plainToInstance(UpdateCampaignDto,{name:null})).length);
});
