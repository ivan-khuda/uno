import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

const OPCODE_CONT = 0x0;
const OPCODE_TEXT = 0x1;
const OPCODE_BINARY = 0x2;
const OPCODE_CLOSE = 0x8;
const OPCODE_PING = 0x9;
const OPCODE_PONG = 0xa;

const MAX_PAYLOAD_BYTES = 64 * 1024;

function encodeFrame(opcode, payloadBuf = Buffer.alloc(0)) {
  const length = payloadBuf.length;
  let header;

  if (length < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = length;
  } else if (length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(length), 2);
  }

  return Buffer.concat([header, payloadBuf]);
}

export class WSClient extends EventEmitter {
  constructor(socket, req) {
    super();
    this.socket = socket;
    this.req = req;
    this.isAlive = true;
    this.closed = false;
    this.closeSent = false;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentOpcode = null;

    socket.setNoDelay(true);

    socket.on('data', (chunk) => this.#onData(chunk));
    socket.on('close', () => this.#cleanup());
    socket.on('end', () => this.#cleanup());
    socket.on('error', (err) => {
      if (this.listenerCount('error') > 0) {
        this.emit('error', err);
      }
      this.#cleanup();
    });
  }

  get isOpen() {
    return !this.closed && !this.socket.destroyed && this.socket.writable;
  }

  send(data) {
    if (!this.isOpen) return false;
    const text = typeof data === 'string' ? data : JSON.stringify(data);
    this.#writeFrame(OPCODE_TEXT, Buffer.from(text, 'utf8'));
    return true;
  }

  ping() {
    if (!this.isOpen) return false;
    this.#writeFrame(OPCODE_PING, Buffer.alloc(0));
    return true;
  }

  close(code = 1000, reason = '') {
    if (this.closed) return;
    if (!this.closeSent && !this.socket.destroyed && this.socket.writable) {
      this.closeSent = true;
      const reasonBuf = Buffer.from(reason, 'utf8').subarray(0, 123);
      const payload = Buffer.alloc(2 + reasonBuf.length);
      payload.writeUInt16BE(code, 0);
      reasonBuf.copy(payload, 2);
      this.#writeFrame(OPCODE_CLOSE, payload);
    }
    try {
      this.socket.end();
    } catch {
      this.socket.destroy();
    }
  }

  terminate() {
    if (!this.socket.destroyed) {
      this.socket.destroy();
    }
    this.#cleanup();
  }

  #writeFrame(opcode, payload) {
    try {
      this.socket.write(encodeFrame(opcode, payload));
    } catch {
      this.#cleanup();
    }
  }

  #cleanup() {
    if (this.closed) return;
    this.closed = true;
    this.buffer = Buffer.alloc(0);
    this.fragments = [];
    this.fragmentOpcode = null;
    this.emit('close');
  }

  #onData(chunk) {
    this.isAlive = true;
    if (this.buffer.length + chunk.length > MAX_PAYLOAD_BYTES * 2) {
      this.close(1009, 'Message too large');
      return;
    }

    this.buffer = this.buffer.length === 0 ? chunk : Buffer.concat([this.buffer, chunk]);

    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const rsv = b0 & 0x70;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (rsv !== 0) {
        this.close(1002, 'Unexpected RSV bits');
        return;
      }

      if (!masked) {
        this.close(1002, 'Client frames must be masked');
        return;
      }

      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        const bigLen = this.buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_PAYLOAD_BYTES)) {
          this.close(1009, 'Message too large');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_PAYLOAD_BYTES) {
        this.close(1009, 'Message too large');
        return;
      }

      const totalLen = offset + 4 + payloadLen;
      if (this.buffer.length < totalLen) return;

      const maskKey = this.buffer.subarray(offset, offset + 4);
      const rawPayload = this.buffer.subarray(offset + 4, totalLen);
      const payload = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        payload[i] = rawPayload[i] ^ maskKey[i & 3];
      }

      this.buffer = this.buffer.subarray(totalLen);

      if (opcode >= 0x8) {
        if (!fin || payloadLen > 125) {
          this.close(1002, 'Invalid control frame');
          return;
        }
        if (opcode === OPCODE_CLOSE) {
          if (!this.closeSent) {
            this.closeSent = true;
            this.#writeFrame(OPCODE_CLOSE, payload.subarray(0, Math.min(payload.length, 2)));
          }
          this.socket.end();
          this.#cleanup();
          return;
        }
        if (opcode === OPCODE_PING) {
          this.#writeFrame(OPCODE_PONG, payload);
        } else if (opcode === OPCODE_PONG) {
          this.isAlive = true;
          this.emit('pong');
        }
        continue;
      }

      if (opcode === OPCODE_CONT) {
        if (this.fragmentOpcode === null) {
          this.close(1002, 'Unexpected continuation frame');
          return;
        }
        this.fragments.push(payload);
        const totalFrag = this.fragments.reduce((sum, b) => sum + b.length, 0);
        if (totalFrag > MAX_PAYLOAD_BYTES) {
          this.close(1009, 'Message too large');
          return;
        }
        if (fin) {
          const full = Buffer.concat(this.fragments);
          const msgOpcode = this.fragmentOpcode;
          this.fragments = [];
          this.fragmentOpcode = null;
          this.#handleMessage(msgOpcode, full);
        }
      } else if (opcode === OPCODE_TEXT || opcode === OPCODE_BINARY) {
        if (this.fragmentOpcode !== null) {
          this.close(1002, 'Expected continuation frame');
          return;
        }
        if (fin) {
          this.#handleMessage(opcode, payload);
        } else {
          this.fragmentOpcode = opcode;
          this.fragments = [payload];
        }
      } else {
        this.close(1002, 'Unsupported opcode');
        return;
      }
    }
  }

  #handleMessage(opcode, payload) {
    if (opcode === OPCODE_TEXT) {
      this.emit('message', payload.toString('utf8'));
    } else {
      this.emit('message', payload);
    }
  }
}

export class WSServer extends EventEmitter {
  constructor(httpServer, { path = '/ws', heartbeatMs = 25000 } = {}) {
    super();
    this.path = path;
    this.clients = new Set();

    httpServer.on('upgrade', (req, socket, head) => {
      this.#handleUpgrade(req, socket, head);
    });

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (!client.isAlive) {
          client.terminate();
          continue;
        }
        client.isAlive = false;
        client.ping();
      }
    }, heartbeatMs);
    this.heartbeatTimer.unref?.();
  }

  #handleUpgrade(req, socket, head) {
    let pathname = '/';
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      pathname = url.pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (this.path && pathname !== this.path) {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const upgrade = String(req.headers.upgrade || '').toLowerCase();
    const key = req.headers['sec-websocket-key'];
    const version = req.headers['sec-websocket-version'];

    if (upgrade !== 'websocket' || !key || version !== '13') {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = crypto
      .createHash('sha1')
      .update(key + WS_GUID)
      .digest('base64');

    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
    ];
    socket.write(headers.join('\r\n') + '\r\n\r\n');

    const client = new WSClient(socket, req);
    this.clients.add(client);
    client.on('close', () => {
      this.clients.delete(client);
    });

    this.emit('connection', client, req);

    if (head && head.length > 0) {
      socket.unshift(head);
    }
  }

  closeAll() {
    clearInterval(this.heartbeatTimer);
    for (const client of this.clients) {
      client.close(1001, 'Server shutting down');
    }
    this.clients.clear();
  }
}
