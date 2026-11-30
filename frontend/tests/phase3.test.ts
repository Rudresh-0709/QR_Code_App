import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from '../src/hooks/useGenerateQRCodeLogo';
import { wizardToProjectDocument, projectToWizardPatch, applyTemplateAppearance } from '../src/utils/projectDocuments';
import { imageQRApi, createManagementApi, createBulkApi } from '../src/services/phase3Api';
import { DEFAULT_IMAGE_QR } from '../src/hooks/useImageQRCode';

test('project mapper restores private form fields and does not restore verification', () => {
  const config={...DEFAULT_CONFIG,studioMode:'classic_styled' as const,contentType:'wifi',downloadFormat:'pdf' as const,
    contentData:undefined,wifiData:{ssid:'Private;Network',password:' secret ',encryption:'WPA' as const,hidden:true}};
  const document=wizardToProjectDocument(config,{});
  assert.equal(document.content.data.password,' secret ');
  assert.equal(document.export_settings?.format,'pdf');
  const restored=projectToWizardPatch(document,'https://qr.example');
  assert.equal(restored.wifiData?.password,' secret ');
  assert.equal(restored.wifiData?.ssid,'Private;Network');
  assert.equal(restored.vcardData?.email,'');
  assert.equal(restored.downloadFormat,'pdf');
  assert.equal((restored as any).validation,undefined);
});

test('appearance templates preserve destinations, passwords and delivery bindings', () => {
  const document=wizardToProjectDocument({...DEFAULT_CONFIG,contentType:'wifi',contentData:{ssid:'Office',password:'keep-me'},isDynamic:true,dynamicSlug:'source'},{});
  const result=applyTemplateAppearance(document,{id:'template',title:'Look',revision:1,schema_version:1,
    appearance:{treatment:'classic_styled',settings:{foreground_color:'#113322'},artwork:{}}});
  assert.deepEqual(result.content,document.content);assert.deepEqual(result.delivery,document.delivery);
  assert.notEqual(result.content,document.content);assert.equal(result.render.treatment,'classic_styled');
});

test('Image QR upload stays distinct from center logos and preserves structured content', async () => {
  const previous=globalThis.fetch;let captured:any;
  globalThis.fetch=async(input,options)=>{captured={url:String(input),options};return new Response(JSON.stringify({success:true}));};
  try {
    const background=new File(['image'],'background.png',{type:'image/png'});
    await imageQRApi.generate(background,{type:'upi',data:{pa:'pay@upi',pn:'Studio'}},DEFAULT_IMAGE_QR);
    const form=captured.options.body as FormData;
    assert.equal((form.get('background') as File).name,background.name);assert.equal((form.get('background') as File).size,background.size);assert.equal(form.get('logo'),null);
    assert.equal(form.get('validation_level'),'quick');assert.equal(form.get('content_type'),'upi');
    assert.equal(JSON.parse(String(form.get('settings_json'))).plate_opacity,1);
  } finally {globalThis.fetch=previous;}
});

test('management/bulk adapters carry access and idempotency without implicit execution', async () => {
  const previous=globalThis.fetch;const calls:any[]=[];
  globalThis.fetch=async(input,options)=>{calls.push({url:String(input),options});return new Response(JSON.stringify({id:'job',state:'planned',table:{headers:['url'],rows:[]}}));};
  try {
    const api=createManagementApi(()=> 'test-session-token');const bulk=createBulkApi(api);
    const document=wizardToProjectDocument(DEFAULT_CONFIG,{});
    await bulk.preview({table:{headers:['url'],rows:[['https://example.com']]},content_type:'url',mapping:{url:'url'},design:document.render,delivery:{mode:'static',tier:'free'},format:'png'});
    assert.equal(calls.length,1);assert.ok(calls[0].url.endsWith('/bulk/preview'));
    assert.equal(calls[0].options.headers.Authorization,'Bearer test-session-token');
    await bulk.create({table:{headers:['url'],rows:[['https://example.com']]},content_type:'url',mapping:{url:'url'},design:document.render,delivery:{mode:'static',tier:'free'},format:'png'},'stable-retry-key');
    assert.equal(JSON.parse(calls[1].options.body).idempotency_key,'stable-retry-key');
    assert.ok(!calls.some(c=>c.url.endsWith('/start')));
    await bulk.parse(new File(['url\nhttps://example.com'],'input.csv'));
    assert.equal(calls[2].options.headers.Authorization,'Bearer test-session-token');
  } finally {globalThis.fetch=previous;}
});
