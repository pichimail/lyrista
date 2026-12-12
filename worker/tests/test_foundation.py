import os, sys, tempfile, unittest, shutil, json
from pathlib import Path
from unittest.mock import patch
ROOT = Path(__file__).resolve().parents[2]
TMP = tempfile.TemporaryDirectory()
os.environ['DATA_DIR'] = TMP.name
os.environ['REDIS_URL'] = ''
os.environ['ENABLE_YTDLP'] = 'false'
os.environ['DEVICE'] = 'cuda' # local profile must still force CPU
sys.path.insert(0, str(ROOT/'worker'))
from app import pipeline, store
from app.main import app, QUEUE
from fastapi.testclient import TestClient
import soundfile as sf
import pretty_midi

class Foundation(unittest.TestCase):
    def setUp(self): self.client = TestClient(app)
    def test_health_cpu_and_network_disabled(self):
        r=self.client.get('/health'); self.assertEqual(r.status_code,200)
        self.assertEqual(r.json()['device'],'cpu'); self.assertFalse(r.json()['ytdlp']); self.assertFalse(r.json()['lyrics'])
    def test_url_import_denied(self):
        for url in ['http://127.0.0.1/x.mp3','http://169.254.169.254/x','https://example.com/a.mp3']:
            r=self.client.post('/jobs',data={'url':url}); self.assertEqual(r.status_code,403)
    def test_youtube_validation(self):
        target = "https://www.youtube.com/watch?v=BaW_jenozKc"
        for url in [target+"&list=abc", "https://youtu.be/BaW_jenozKc?si=x", "https://music.youtube.com/watch?v=BaW_jenozKc", "https://www.youtube.com/shorts/BaW_jenozKc"]:
            self.assertEqual(pipeline.normalize_url(url),target)
        for url in ["http://127.0.0.1/x.mp3","https://169.254.169.254/","https://youtube.com.evil.example/watch?v=BaW_jenozKc","https://youtube.com@127.0.0.1/watch?v=BaW_jenozKc","https://youtube.com:8080/watch?v=BaW_jenozKc","https://youtube.com/playlist?list=abc","file:///etc/passwd","https://youtube.com/watch?v=bad"]:
            with self.assertRaises(pipeline.PipelineError): pipeline.normalize_url(url)
    def test_enabled_youtube_admission(self):
        with patch.object(pipeline,"settings", __import__("dataclasses").replace(pipeline.settings,enable_ytdlp=True)) as unused:
            with patch("app.main.settings",pipeline.settings),patch.object(QUEUE,"enqueue") as enqueue:
                r=self.client.post("/jobs",data={"url":"https://youtu.be/BaW_jenozKc?list=abc"})
                self.assertEqual(r.status_code,201,r.text)
                j=r.json()["id"];self.assertEqual(store.read(j)["source"]["url"],"https://www.youtube.com/watch?v=BaW_jenozKc")
                enqueue.assert_called_with(j);store.remove(j)
                self.assertEqual(self.client.post("/jobs",data={"url":"https://127.0.0.1/a.mp3"}).status_code,400)
    def test_lyrics_denied(self): self.assertEqual(self.client.post('/lyrics',json={'q':'test'}).status_code,403)
    def test_unknown_job(self): self.assertEqual(self.client.get('/jobs/0123456789ab').status_code,404)
    def test_id_validation(self):
        self.assertFalse(store.valid_id('0123456789ab\n'));self.assertFalse(store.valid_id('../other'));self.assertTrue(store.valid_id('0123456789ab'))
    def test_empty_upload(self): self.assertEqual(self.client.post('/jobs',files={'file':('empty.wav',b'','audio/wav')}).status_code,400)
    def test_upload_admission_and_duplicate(self):
        with patch.object(QUEUE,'enqueue') as enqueue, patch.object(pipeline,'QUEUE_ENQUEUER',enqueue):
            r=self.client.post('/jobs',files={'file':('sample.wav',(ROOT/'public/demo/bass.wav').read_bytes(),'audio/wav')}); self.assertEqual(r.status_code,201,r.text)
            j=r.json()['id']; enqueue.assert_called_with(j)
            r=self.client.post(f'/jobs/{j}/duplicate'); self.assertEqual(r.status_code,200,r.text)
            other=r.json()['id']; self.assertNotEqual(j,other); enqueue.assert_called_with(other)
            self.assertEqual(store.read(other)['status'],'queued'); self.assertEqual(self.client.delete(f'/jobs/{other}').status_code,202)
            store.remove(j);store.remove(other)
    def test_normalize_probe_peaks_mp3(self):
        with tempfile.TemporaryDirectory() as d:
            out=Path(d)/'norm.wav'; self.assertAlmostEqual(pipeline.normalize(ROOT/'public/demo/mix.wav',out,0,2),2,places=2)
            self.assertEqual(sf.info(out).channels,2);self.assertEqual(sf.info(out).samplerate,44100)
            self.assertEqual(len(pipeline.compute_peaks(out)['peaks']),1600)
            self.assertAlmostEqual(float(pipeline.ffprobe(out)['format']['duration']),2,places=2)
            r=self.client.post('/convert',files={'file':('norm.wav',out.read_bytes(),'audio/wav')});self.assertEqual(r.status_code,200,r.text[:100]);self.assertGreater(len(r.content),1000)
    def test_playlist_and_concat_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            inp=Path(d)/'playlist';out=Path(d)/'out.wav'
            for text in ['#EXTM3U\nhttp://127.0.0.1/a.wav\n',f"ffconcat version 1.0\nfile '{ROOT/'public/demo/mix.wav'}'\n"]:
                inp.write_text(text)
                with self.assertRaises(pipeline.PipelineError):pipeline.normalize(inp,out)
    def test_real_mix_render(self):
        j=store.new_id();folder=store.job_dir(j)/'stems';folder.mkdir(parents=True)
        for stem in ['bass','drums']: pipeline.normalize(ROOT/f'public/demo/{stem}.wav',folder/f'{stem}.wav',0,2)
        out=pipeline.render_mix(j,{'bass':-3,'drums':-6});self.assertGreater(sf.info(out).frames,80000);store.remove(j)
    def test_demo_assets(self):
        meta=json.loads((ROOT/'public/demo/meta.json').read_text());self.assertIn('Synthetic',meta['model'])
        for s in ['mix',*meta['stems']]:
            for ext in ['wav','mp3','peaks.json']:self.assertGreater((ROOT/f'public/demo/{s}.{ext}').stat().st_size,100)
        for s in ['bass','vocals']:
            m=pretty_midi.PrettyMIDI(str(ROOT/f'public/demo/{s}.mid'));self.assertEqual(sum(len(i.notes) for i in m.instruments),meta['midi'][s]['notes'])
if __name__=='__main__': unittest.main()
