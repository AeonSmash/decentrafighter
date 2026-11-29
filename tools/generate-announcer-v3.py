"""One owner-requested replacement take; refuses retries after any request attempt."""
import argparse, base64, hashlib, importlib.util, json, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/audio/announcer-v3'

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--generate', action='store_true')
    args = parser.parse_args()
    plan = json.loads((OUT/'generation-plan.json').read_text())
    if not args.generate:
        print(json.dumps(plan, indent=2)); return
    receipt = OUT/'generation-receipt.json'
    if receipt.exists():
        raise RuntimeError('A request was already attempted. No automatic retries.')
    spec = importlib.util.spec_from_file_location('prior_generator', ROOT/'tools/generate-fighter-audio-v2.py')
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    key = module.credential(ROOT.parent/'grants/.env')
    row = {'status':'pending', 'authorization':plan['authorization'], 'payload':plan['payload'], 'endpoint':plan['endpoint']}
    def save(): receipt.write_text(json.dumps(row, indent=2)+'\n')
    save()
    req = urllib.request.Request(plan['endpoint'], data=json.dumps(plan['payload']).encode(), headers={'xi-api-key':key, 'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=90) as response:
            result = json.load(response); cost = response.headers.get('character-cost')
        data = base64.b64decode(result.pop('audio_base64'))
        if len(data)<500: raise ValueError('Invalid audio response')
        (OUT/'performance.mp3').write_bytes(data)
        (OUT/'alignment.json').write_text(json.dumps(result,indent=2)+'\n')
        row.update(status='complete', bytes=len(data), sha256=hashlib.sha256(data).hexdigest(), reportedCharacterCost=cost)
        save(); print(json.dumps({k:row[k] for k in ['status','bytes','reportedCharacterCost']}))
    except urllib.error.HTTPError as error:
        row.update(status='failed',httpStatus=error.code); save()
        raise RuntimeError(f'Provider HTTP {error.code}; no retry') from None
    except Exception:
        row['status']='uncertain'; save()
        raise RuntimeError('Uncertain request; inspect provider usage before retry') from None

if __name__=='__main__': main()
