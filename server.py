#!/usr/bin/env python3
"""
Mini-CPU Simulator - Local Development & Academic Server
Serves files with correct MIME types and auto-launches in browser.
"""

import http.server
import socketserver
import webbrowser
import os
import sys

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def end_headers(self):
        # Prevent aggressive caching during development/exploration
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

def main():
    os.chdir(DIRECTORY)
    # Ensure .js is served as application/javascript
    Handler.extensions_map.update({
        '.js': 'application/javascript',
        '.mjs': 'application/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.json': 'application/json'
    })

    # Allow port reuse
    socketserver.TCPServer.allow_reuse_address = True

    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            url = f"http://localhost:{PORT}/index.html"
            print("=" * 65)
            print("🚀 Mini-CPU & RAM Architecture Simulator is running!")
            print(f"📡 Local Server URL: {url}")
            print("=" * 65)
            print("💡 Press Ctrl+C to stop the server.")

            # Try to open browser automatically
            try:
                webbrowser.open(url)
            except Exception:
                pass

            httpd.serve_forever()
    except OSError as e:
        if e.errno == 98 or e.errno == 10048:
            alt_port = PORT + 1
            print(f"Port {PORT} is in use. Trying port {alt_port}...")
            # Fallback
            with socketserver.TCPServer(("", alt_port), Handler) as httpd:
                url = f"http://localhost:{alt_port}/index.html"
                print(f"📡 Local Server URL: {url}")
                try:
                    webbrowser.open(url)
                except Exception:
                    pass
                httpd.serve_forever()
        else:
            raise e
    except KeyboardInterrupt:
        print("\n🛑 Simulator server stopped.")

if __name__ == '__main__':
    main()
