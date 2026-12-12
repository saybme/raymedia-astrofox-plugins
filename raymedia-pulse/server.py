from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path
ROOT = Path(__file__).resolve().parent
FILES = {'/astrofox.plugin.json': ('astrofox.plugin.json','application/json; charset=utf-8'), '/index.js':('index.js','text/javascript; charset=utf-8')}
class Handler(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin','*')
        self.send_header('Access-Control-Allow-Methods','GET, HEAD, OPTIONS')
        self.send_header('Access-Control-Allow-Headers','*')
        self.send_header('Access-Control-Allow-Private-Network','true')
        self.send_header('Cache-Control','no-store')
        super().end_headers()
    def do_OPTIONS(self):
        self.send_response(204); self.end_headers()
    def serve(self, body=True):
        f=FILES.get(self.path.split('?')[0])
        if not f: self.send_error(404); return
        data=(ROOT/f[0]).read_bytes()
        self.send_response(200); self.send_header('Content-Type',f[1]); self.send_header('Content-Length',str(len(data))); self.end_headers()
        if body: self.wfile.write(data)
    def do_GET(self): self.serve()
    def do_HEAD(self): self.serve(False)
print('Raymedia Pulse: http://localhost:8765/astrofox.plugin.json\nKeep this window open while testing. Ctrl+C to stop.',flush=True)
HTTPServer(('127.0.0.1',8765),Handler).serve_forever()
