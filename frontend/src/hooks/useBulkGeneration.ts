import { useCallback, useEffect, useRef, useState } from 'react';
import { bulkApi } from '../services/phase3Api';
import type { BulkInput, BulkJob, BulkPreviewRow } from '../types/phase3';
import { RequestGate } from '../utils/requestGate';
/** Separate bounded workspace; no dependency on or mutation of the main wizard. */
export function useBulkGeneration(api = bulkApi) {
  const [input,setInputState]=useState<BulkInput|null>(null);
  const [previewRows,setPreviewRows]=useState<BulkPreviewRow[]>([]);
  const [job,setJob]=useState<BulkJob|null>(null);
  const [state,setState]=useState<'idle'|'loading'|'ready'|'error'>('idle');
  const [error,setError]=useState<string|null>(null);
  const gate=useRef(new RequestGate()); const polling=useRef(new RequestGate()); const downloading=useRef(new RequestGate());
  const idempotency=useRef('');
  const configure=useCallback((value:BulkInput) => {gate.current.invalidate();polling.current.invalidate();downloading.current.invalidate();
    idempotency.current=crypto.randomUUID();setInputState(value);setPreviewRows([]);setJob(null);setState('idle');setError(null);
  },[]);
  const validate=useCallback(async () => {
    if (!input) throw new Error('Parse a CSV and configure its mapping/design first.');
    const request=gate.current.begin();setState('loading');setError(null);
    try {const value=await api.preview(input,request.signal);if (!request.isCurrent()) return null;
      setPreviewRows(value.rows);setState('ready');return value;
    } catch(err) {if(request.isCurrent()){setState('error');setError(err instanceof Error?err.message:'Bulk validation failed');}return null;}
  },[api,input]);
  const execute=useCallback(async () => {
    if (!input) throw new Error('Configure the bulk workspace first.');
    const request=gate.current.begin();setState('loading');setError(null);
    try {const planned=await api.create(input,idempotency.current,request.signal);if(!request.isCurrent())return null;
      const running=planned.state==='planned'?await api.start(planned.id):planned;
      if(!request.isCurrent())return null;setJob(running);setState('ready');return running;
    } catch(err){if(request.isCurrent()){setState('error');setError(err instanceof Error?err.message:'Bulk execution failed');}return null;}
  },[api,input]);
  const active=!!job && ['queued','running','cancel_requested'].includes(job.state);
  useEffect(() => {if(!job || !active || state==='loading')return;const request=polling.current.begin();let timer:ReturnType<typeof setTimeout>;
    const poll=async () => {try {const value=await api.get(job.id,request.signal);if(!request.isCurrent())return;setJob(value);
      if(['queued','running','cancel_requested'].includes(value.state))timer=setTimeout(poll,1500);
    }catch(err){if(request.isCurrent()){setError(err instanceof Error?err.message:'Progress refresh failed');timer=setTimeout(poll,3000);}}};
    timer=setTimeout(poll,500);return()=>{clearTimeout(timer);polling.current.invalidate();};
  },[api,job?.id,active,state==='loading']);
  const openJob=useCallback(async(id:string)=>{const request=gate.current.begin();polling.current.invalidate();downloading.current.invalidate();
    setInputState(null);setPreviewRows([]);setJob(null);setState('loading');setError(null);
    try{const value=await api.get(id,request.signal);if(!request.isCurrent())return null;setJob(value);setState('ready');return value;
    }catch(err){if(request.isCurrent()){setState('error');setError(err instanceof Error?err.message:'Workspace loading failed');}return null;}},[api]);
  const command=useCallback(async(action:'start'|'retry'|'cancel')=>{if(!job)return null;const request=gate.current.begin();polling.current.invalidate();setState('loading');setError(null);
    try{const value=await api[action](job.id);if(!request.isCurrent())return null;setJob(value);setState('ready');return value;
    }catch(err){if(request.isCurrent()){setState('error');setError(err instanceof Error?err.message:`Bulk ${action} failed`);}return null;}},[api,job?.id]);
  const start=useCallback(()=>command('start'),[command]);
  const retry=useCallback(()=>command('retry'),[command]);
  const cancel=useCallback(()=>command('cancel'),[command]);
  const download=useCallback(async()=>{if(!job)throw new Error('Select a bulk workspace first.');const request=downloading.current.begin();
    const blob=await api.download(job.id,request.signal);return request.isCurrent()?{blob,filename:`qr-bulk-${job.id}.zip`}:null;},[api,job?.id]);
  useEffect(()=>()=>{gate.current.invalidate();polling.current.invalidate();downloading.current.invalidate();},[]);
  return{input,previewRows,job,state,error,active,configure,validate,execute,openJob,start,retry,cancel,download,
    parse:api.parse,sample:api.sample,list:api.list,remove:api.remove};
}
