#!/usr/bin/env python3
# A stand-in for another device with Stand on the same Wi-Fi (StandLan.kt / StandLan.swift), for the
# emulator test: it listens on a port of the computer the emulator runs on (the emulator reaches it at
# 10.0.2.2), says yes to an invitation or an offer, answers every word with the same word back, takes
# a file and says it arrived, and — once joined in Play together — sends a small file of its own.
# What happened is written to lanpeer.log.
import socket, struct, json, sys, threading, time, hashlib

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 47123
LOG = open('lanpeer.log', 'a', buffering=1)
def log(*a): LOG.write(time.strftime('%H:%M:%S ') + ' '.join(str(x) for x in a) + '\n')

def frame(k, payload=b''):
    if isinstance(payload, str): payload = payload.encode()
    return struct.pack('>I', len(payload) + 1) + k.encode() + payload

def read_exact(s, n):
    b = b''
    while len(b) < n:
        c = s.recv(n - len(b))
        if not c: raise EOFError
        b += c
    return b

def handle(s, addr):
    log('connection from', addr)
    s.sendall(frame('H', json.dumps({'v': 1, 't': 'pyhost', 'n': 'Test peer', 'k': 'iPad'})))
    svc = None; fin = None; got = 0
    try:
        while True:
            n = struct.unpack('>I', read_exact(s, 4))[0]
            body = read_exact(s, n); k = chr(body[0]); p = body[1:]
            if k == 'C':
                got += len(p); fin['h'].update(p); continue
            if k == 'P': continue
            log('got', k, p[:200])
            if k == 'H': continue
            if k == 'I':
                ctx = json.loads(p); svc = 'play' if 'sid' in ctx else 'share'
                log('invitation', svc, 'from', ctx.get('n'))
                s.sendall(frame('A', json.dumps({'yes': True})))
                if svc == 'play':
                    def later():
                        time.sleep(3)
                        data = b'stand-lan-test-file ' * 5000
                        s.sendall(frame('B', json.dumps({'id': 'py1', 'name': 'py.standplay', 'size': len(data)})))
                        for i in range(0, len(data), 65536): s.sendall(frame('C', data[i:i + 65536]))
                        s.sendall(frame('E', json.dumps({'id': 'py1'})))
                        log('sent a file', len(data))
                    threading.Thread(target=later, daemon=True).start()
            elif k == 'D':
                s.sendall(frame('D', p))
            elif k == 'B':
                fin = json.loads(p); fin['h'] = hashlib.sha256(); got = 0
            elif k == 'E':
                ok = got == fin.get('size')
                log('file', fin.get('name'), got, 'bytes', 'ok' if ok else 'SHORT', fin['h'].hexdigest()[:16])
                s.sendall(frame('K', json.dumps({'id': fin.get('id'), 'ok': ok})))
            elif k == 'K':
                log('my file arrived', p)
            elif k == 'X':
                break
    except EOFError:
        pass
    log('closed', addr)

srv = socket.socket(); srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
srv.bind(('0.0.0.0', PORT)); srv.listen(8)
log('listening on', PORT)
while True:
    c, a = srv.accept()
    threading.Thread(target=handle, args=(c, a), daemon=True).start()
