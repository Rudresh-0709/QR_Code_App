"""UTF-8 CSV parsing, explicit mapping, per-row validation and stable filenames."""
from __future__ import annotations
import csv
import io
import json
import re
import unicodedata
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator
import segno
from app.engine.content_registry import REGISTRY, build_content_payload, ContentValidationError, url_payload
from app.services.project_contracts import DesignSpec, DeliverySpec

MAX_CSV_BYTES=256*1024
MAX_ROWS=50
MAX_COLUMNS=32
MAX_CELL_BYTES=8192

class CSVTable(BaseModel):
    model_config=ConfigDict(extra='forbid')
    headers:list[str]
    rows:list[list[str]]

    @model_validator(mode='after')
    def bounded(self):
        if not 1<=len(self.headers)<=MAX_COLUMNS:raise ValueError('CSV requires 1-32 columns.')
        if any(not h or len(h.encode())>128 or '\x00' in h for h in self.headers):raise ValueError('CSV headers must be nonempty, at most 128 bytes and contain no NUL.')
        if len(set(h.casefold() for h in self.headers))!=len(self.headers):raise ValueError('CSV headers must be unique (case-insensitive).')
        if not 1<=len(self.rows)<=MAX_ROWS:raise ValueError('CSV requires 1-50 data rows. No rows are truncated.')
        for row in self.rows:
            if len(row)>MAX_COLUMNS:raise ValueError('A CSV row exceeds 32 columns.')
            if any(len(c.encode())>MAX_CELL_BYTES or '\x00' in c for c in row):raise ValueError('Cells must be at most 8192 UTF-8 bytes and contain no NUL.')
        if len(self.model_dump_json().encode())>512*1024:raise ValueError('Mapped workspace exceeds 512 KiB.')
        return self

class BulkSpec(BaseModel):
    model_config=ConfigDict(extra='forbid',allow_inf_nan=False)
    table:CSVTable
    content_type:str='url'
    mapping:dict[str,str]
    design:DesignSpec
    delivery:DeliverySpec=Field(default_factory=DeliverySpec)
    format:Literal['png','jpeg','webp','svg','pdf']='png'
    width_mm:float=Field(100,ge=10,le=300)
    public_base_url:str=''

    @model_validator(mode='after')
    def mapping_contract(self):
        fields={f.id for entry in REGISTRY.values() for f in entry.fields}|{'__content_type','__filename'}
        if set(self.mapping)-fields:raise ValueError('Mapping contains unknown content fields.')
        if set(self.mapping.values())-set(self.table.headers):raise ValueError('Mapping references missing CSV columns.')
        if self.content_type not in REGISTRY:raise ValueError('Unsupported default content type.')
        if self.delivery.dynamic_slug:raise ValueError('Bulk rows cannot share a preexisting dynamic record. Choose delivery mode/tier only.')
        if self.delivery.mode=='dynamic':
            if not self.public_base_url.startswith(('http://','https://')):raise ValueError('Dynamic bulk jobs require an absolute public HTTP(S) base URL.')
            self.public_base_url=url_payload(self.public_base_url).rstrip('/')
        return self


def parse_csv(data:bytes):
    if not data or len(data)>MAX_CSV_BYTES:raise ValueError('Upload a nonempty UTF-8 CSV of at most 256 KiB.')
    try:text=data.decode('utf-8-sig')
    except UnicodeDecodeError as exc:raise ValueError('CSV must use UTF-8 encoding.') from exc
    try:
        reader=csv.reader(io.StringIO(text,newline=''),strict=True)
        headers=[h.strip() for h in next(reader)]
        rows=[]
        for row in reader:
            rows.append(row)
            if len(rows)>MAX_ROWS:raise ValueError('CSV exceeds 50 rows; split it into smaller workspaces.')
        return CSVTable(headers=headers,rows=rows)
    except (csv.Error,StopIteration) as exc:raise ValueError('CSV is empty or has malformed quoting.') from exc


def sample_csv(content_type='url'):
    if content_type not in REGISTRY:raise ValueError('Unknown content type.')
    fields=REGISTRY[content_type].fields
    out=io.StringIO(newline='');writer=csv.writer(out)
    writer.writerow([f.id for f in fields]+['filename'])
    values=[]
    for f in fields:
        value=f.example or f.default
        if f.id=='password' and content_type=='wifi':value='ExamplePassword'
        if f.kind=='boolean':value='true' if f.default else 'false'
        values.append(value)
    writer.writerow(values+['example-qr'])
    return out.getvalue().encode('utf-8')


def stable_filename(number,label,format_):
    label=unicodedata.normalize('NFKD',str(label)).encode('ascii','ignore').decode()
    label=re.sub(r'[^A-Za-z0-9._-]+','-',label).strip('.-')[:50] or 'qr'
    return f'{number:04d}-{label}.{format_}'


def preview_rows(spec:BulkSpec):
    outcomes=[]
    for index,row in enumerate(spec.table.rows,1):
        values=dict(zip(spec.table.headers,row))
        type_=values.get(spec.mapping.get('__content_type',''),'').strip() or spec.content_type
        label=values.get(spec.mapping.get('__filename',''),'') or 'qr'
        data={};errors={};payload=None
        if len(row)!=len(spec.table.headers):errors['row']=f'Expected {len(spec.table.headers)} cells, received {len(row)}; row was not skipped.'
        entry=REGISTRY.get(type_)
        if entry is None:errors['content_type']='Unknown content type.'
        if entry:
            for field in entry.fields:
                if field.id not in spec.mapping:continue
                value=values.get(spec.mapping[field.id],'')
                if field.kind=='boolean':
                    if not value:value=field.default
                    elif value.lower() in ('true','1'):value=True
                    elif value.lower() in ('false','0'):value=False
                    else:errors[field.id]='Use true/false or 1/0.'
                data[field.id]=value
            if not errors:
                try:
                    payload=build_content_payload(type_,data,dynamic=spec.delivery.mode=='dynamic')
                    # Check the intended content; dynamic rows encode their shorter explicit redirect later.
                    if spec.delivery.mode=='static':
                        segno.make(payload,error=spec.design.settings.get('error_correction','H').lower(),version=spec.design.settings.get('qr_version'),micro=False,boost_error=False)
                except ContentValidationError as exc:errors.update(exc.errors)
                except ValueError as exc:errors['capacity']=str(exc)
        outcomes.append({'row_number':index,'source_record':index+1,'content_type':type_,'data':data,
            'payload':payload if not errors else None,'valid':not errors,'field_errors':errors,
            'filename':stable_filename(index,label,spec.format),'trackable':False,'tracking_requested':spec.delivery.mode=='dynamic'})
    return outcomes
