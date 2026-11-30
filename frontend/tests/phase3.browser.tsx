import React, { useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useImageQRCode } from '../src/hooks/useImageQRCode';
import { useProjectLibrary } from '../src/hooks/useProjectLibrary';
import { useBulkGeneration } from '../src/hooks/useBulkGeneration';
import { imageQRApi } from '../src/services/phase3Api';
import { qrLogoApi } from '../src/services/qrLogoApi';
const probe:any={renders:[],projectRequests:{},retry:null,cancel:null,ready:false};
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=';
const imageFile=(name:string)=>new File([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],name,{type:'image/png'});
const validation={status:'software_checks_passed',scannable:true,matches_expected:true,robustness_score:1,robustness_performed:true,physical_phone_guarantee:false,decoder_states:{},decoders_tested:[],decoders_passed:[]};
qrLogoApi.validateArtifact=async()=>validation as any;
imageQRApi.generate=async(_file,content,settings,signal)=>new Promise(resolve=>{
  const id='image-'+(probe.renders.length+1);
  probe.renders.push({signal,resolve:()=>resolve({success:true,artifact_id:id,artifact_fingerprint:id,artifact_expires_in:1800,image_base64:'data:image/png;base64,'+png,svg_data:'',report:{mode:'image_qr',validation,scan_status:validation.status,scannable:true,requested_settings:settings,applied_settings:settings,reported_adjustments:[],limitations:[],payload:content.data.url}} as any)});
});
const projectApi:any={getProject:(id:string)=>new Promise(resolve=>{probe.projectRequests[id]=()=>resolve({id,title:id,revision:1,requires_regeneration:true,validation:null,document:{schema_version:1,content:{type:'url',data:{url:'https://example.com'}},delivery:{mode:'static',tier:'free'},render:{treatment:'image_qr',settings:{},artwork:{background:'asset-'+id}}}});}),getArtwork:async()=>new Blob([imageFile('asset.png')],{type:'image/png'}),listProjects:async()=>[],listTemplates:async()=>[]};
const bulkApi:any={get:async(id:string)=>({id,state:'failed',rows:[],counts:{},total:1,processed:1,progress:1,limits:{}}),retry:(id:string)=>new Promise(resolve=>{probe.retry=()=>resolve({id,state:'queued',rows:[],counts:{},total:1,processed:0,progress:0,limits:{}});}),cancel:(id:string)=>new Promise(resolve=>{probe.cancel=()=>resolve({id,state:'cancelled',rows:[],counts:{},total:1,processed:1,progress:1,limits:{}});})};
function Fixture(){const image=useImageQRCode();const projects=useProjectLibrary(projectApi);const bulk=useBulkGeneration(bulkApi);
  useLayoutEffect(()=>{Object.assign(probe,{image,projects,bulk,imageFile,ready:true});});
  return <main><h1>Phase 3 headless contracts</h1><p id="image">{image.result?.artifact_id||'none'}:{image.renderState}</p>
    <p id="project">{projects.opened?.project.id||'none'}</p><p id="bulk">{bulk.job?.id||'none'}</p></main>;
}
(window as any).__phase3=probe;createRoot(document.getElementById('root')!).render(<Fixture/>);
