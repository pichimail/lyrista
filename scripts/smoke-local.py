#!/usr/bin/env python3
"""Integration gate, run against the running local Compose stack. Uses real inference."""
import json, time, urllib.request, urllib.error, http.cookiejar, uuid
from pathlib import Path
BASE='http://localhost:3000'; ROOT=Path(__file__).resolve().parents[1]
owner=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
stranger=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def call(opener,path,method='GET',body=None,ctype=None):
    req=urllib.request.Request(BASE+path,data=body,method=method,headers={'Content-Type':ctype} if ctype else {})
    try:
        with opener.open(req,timeout=180) as r: return r.status,r.read()
    except urllib.error.HTTPError as e:return e.code,e.read()
def check(status,body,want):
    assert status==want,(status,want,body[:300]);return body
A='/api/worker'; status,body=call(owner,A+'/health'); health=json.loads(check(status,body,200));assert health['device']=='cpu' and not health['ytdlp']
for page in ['/', '/workspace','/studio','/demo/mix.mp3','/demo/bass.mid']:
    check(*call(owner,page),200)
boundary=uuid.uuid4().hex
parts=[]
for key,value in [('model','htdemucs'),('start','0'),('end','5')]:parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="sample.wav"\r\nContent-Type: audio/wav\r\n\r\n'.encode()+(ROOT/'public/demo/mix.wav').read_bytes()+b'\r\n');parts.append(f'--{boundary}--\r\n'.encode())
job=json.loads(check(*call(owner,A+'/jobs','POST',b''.join(parts),f'multipart/form-data; boundary={boundary}'),201));j=job['id'];print('Real CPU job:',j,flush=True)
try:
    check(*call(stranger,A+'/jobs/'+j),404)
    midi_req=json.dumps({'job_id':j,'stem':'bass'}).encode()
    check(*call(stranger,A+'/midi','POST',midi_req,'application/json'),404)
    until=time.monotonic()+1800
    while time.monotonic()<until:
        job=json.loads(check(*call(owner,A+'/jobs/'+j),200));print(job['status'],job.get('stage'),job.get('progress'),flush=True)
        if job['status']=='done':break
        assert job['status'] not in ['error','cancelled'],job
        time.sleep(4)
    assert job['status']=='done',job
    assert set(job['result']['stems'])=={'vocals','drums','bass','other'},job
    check(*call(owner,A+'/jobs/'+j+'/stems/bass?format=wav'),200)
    check(*call(owner,A+'/jobs/'+j+'/peaks/bass'),200)
    m=json.loads(check(*call(owner,A+'/midi','POST',midi_req,'application/json'),200));print('MIDI notes:',m['notes']);assert m['notes']>0,m
    mid=check(*call(owner,A+'/jobs/'+j+'/midi/bass.mid'),200);assert mid[:4]==b'MThd'
    check(*call(stranger,A+'/jobs/'+j+'/midi/bass.mid'),404)
    print('PASS: CPU inference, MIDI, audio retrieval, ownership isolation')
finally:
    call(owner,A+'/jobs/'+j,'DELETE')
