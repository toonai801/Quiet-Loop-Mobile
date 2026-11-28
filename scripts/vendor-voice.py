"""Rebuild the local, offline English voice from the pinned upstream release."""
import hashlib, io, pathlib, tarfile, urllib.request
root=pathlib.Path(__file__).resolve().parents[1]/'voice'
root.mkdir(exist_ok=True)
url='https://registry.npmjs.org/mespeak/-/mespeak-2.0.2.tgz'
raw=urllib.request.urlopen(url).read()
assert hashlib.sha256(raw).hexdigest()=='e7bf9285dd555ba921e975e944f451a0c2cde82f6f8b6072d5a162b0daa93a53'
with tarfile.open(fileobj=io.BytesIO(raw)) as archive:
    def get(path): return archive.extractfile('package/'+path).read().decode('latin-1' if path=='src/ESpeak.js' else 'utf-8')
    (root/'engine.js').write_text(get('src/ESpeak.js').replace('module.exports = function ESpeak()', 'export default function ESpeak()',1))
    (root/'speech.js').write_text(get('src/index.js').replace('var ESpeak = require("./ESpeak.js")','import ESpeak from "./engine.js"').replace('module.exports = {','export default {'))
    (root/'config.json').write_text(get('src/mespeak_config.json'))
    (root/'english.json').write_text(get('voices/en/en-us.json'))
