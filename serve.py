"""
Custom HTTP server for EngiSim that correctly serves ES modules
with proper MIME types (text/javascript for .js files).
"""
import http.server
import socketserver
import os

PORT = 8080
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class CorrectMIMEHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    extensions_map = {
        '': 'application/octet-stream',
        '.html': 'text/html',
        '.htm': 'text/html',
        '.css': 'text/css',
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
        '.woff': 'font/woff',
        '.woff2': 'font/woff2',
        '.ttf': 'font/ttf',
    }

    def log_message(self, format, *args):
        print(f"[EngiSim Server] {self.address_string()} - {format % args}")

socketserver.TCPServer.allow_reuse_address = True

with socketserver.TCPServer(("", PORT), CorrectMIMEHandler) as httpd:
    print(f"[EngiSim] Server running at http://localhost:{PORT}")
    print(f"[EngiSim] Serving from: {DIRECTORY}")
    httpd.serve_forever()
