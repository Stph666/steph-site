import net from 'node:net';

function encodeCommand(parts) {
  let out = `*${parts.length}\r\n`;
  for (const p of parts) {
    const s = String(p);
    out += `$${Buffer.byteLength(s)}\r\n${s}\r\n`;
  }
  return out;
}

/** Non-mutating recursive parser: returns { value, end } on success, or null if incomplete. */
function parseAt(buf, start) {
  if (start >= buf.length) return null;
  const crlf = buf.indexOf('\r\n', start);
  if (crlf < 0) return null;
  const line = buf.slice(start + 1, crlf);
  const type = buf[start];
  if (type === '+' || type === '-') {
    return { value: type === '-' ? { error: line } : line, end: crlf + 2 };
  }
  if (type === ':') {
    return { value: Number(line), end: crlf + 2 };
  }
  if (type === '$') {
    const len = Number(line);
    if (len === -1) return { value: null, end: crlf + 2 };
    const dataEnd = crlf + 2 + len;
    if (dataEnd + 2 > buf.length) return null;
    return { value: buf.slice(crlf + 2, dataEnd), end: dataEnd + 2 };
  }
  if (type === '*') {
    const count = Number(line);
    if (count === -1) return { value: null, end: crlf + 2 };
    let pos = crlf + 2;
    const items = [];
    for (let i = 0; i < count; i++) {
      const child = parseAt(buf, pos);
      if (!child) return null;
      items.push(child.value);
      pos = child.end;
    }
    return { value: items, end: pos };
  }
  throw new Error(`Unknown RESP prefix: ${type}`);
}

/** Minimal RESP2 client over TCP — safe with Redis 3.2, never passes password on CLI. */
export async function queryRedis(host, port, password, commandParts, timeoutMs = 2500) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port: Number(port) });
    let buffer = '';
    const needAuth = Boolean(password);
    let authed = !needAuth;
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('Redis RESP query timeout'));
    }, timeoutMs);

    function finish(err, val) {
      clearTimeout(timer);
      socket.destroy();
      if (err) reject(err);
      else resolve(val);
    }

    socket.on('connect', () => {
      if (needAuth) socket.write(encodeCommand(['AUTH', password]));
      else socket.write(encodeCommand(commandParts));
    });
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let parsed = null;
      try {
        parsed = parseAt(buffer, 0);
      } catch (e) {
        finish(e);
        return;
      }
      if (!parsed) return;
      buffer = buffer.slice(parsed.end);
      if (parsed.value && typeof parsed.value === 'object' && 'error' in parsed.value) {
        finish(new Error(parsed.value.error));
        return;
      }
      if (!authed) {
        authed = true;
        socket.write(encodeCommand(commandParts));
        return;
      }
      finish(null, parsed.value);
    });
    socket.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

export async function countStephCacheKeys(env) {
  const host = env.REDIS_HOST || '127.0.0.1';
  const port = Number(env.REDIS_PORT || 6379);
  const reply = await queryRedis(host, port, env.REDIS_PASSWORD || '', ['KEYS', 'steph:cache:*']);
  return Array.isArray(reply) ? reply.length : 0;
}
