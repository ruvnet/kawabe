# The game's test server with the rule the artifact frame applies to pictures, sound and fonts: only data: and blob: addresses (and the listed font hosts).
# usage: python3 cspsrv.py <dir> <port>
import sys, http.server, functools
CSP = "img-src data: blob:; media-src data: blob:; font-src data: https://fonts.gstatic.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com"
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Content-Security-Policy', CSP); super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[2])), functools.partial(H, directory=sys.argv[1])).serve_forever()
