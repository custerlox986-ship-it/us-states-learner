import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = '/home/user/build/site'
os.chdir(ROOT)

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.json': 'application/json',
        '.webmanifest': 'application/manifest+json',
        '.png': 'image/png',
        '.css': 'text/css',
        '.html': 'text/html; charset=utf-8',
    }
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def log_message(self, *a):
        pass

if __name__ == '__main__':
    httpd = ThreadingHTTPServer(('0.0.0.0', 8080), Handler)
    print('Serving US States Learner on port 8080')
    httpd.serve_forever()
