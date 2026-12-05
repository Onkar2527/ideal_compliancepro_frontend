export interface AuthPublicKey {
  keyId: string;
  algorithm: string;
  publicKeyPem: string;
  modulusHex: string;
  exponentHex: string;
}

const ENCRYPTED_PREFIX = 'enc:v1:';

/**
 * Encrypts a password using the backend's RSA-OAEP (SHA-256) public key so
 * plaintext passwords never appear in network request payloads.
 * Uses native Web Crypto when available and falls back to BigInt RSA-OAEP
 * for non-HTTPS origins where `crypto.subtle` is undefined.
 */
export async function encryptPassword(password: string, key: AuthPublicKey): Promise<string> {
  if (!password || password.startsWith(ENCRYPTED_PREFIX)) {
    return password;
  }

  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    try {
      const spki = pemToArrayBuffer(key.publicKeyPem);
      const cryptoKey = await subtle.importKey(
        'spki',
        spki,
        { name: 'RSA-OAEP', hash: 'SHA-256' },
        false,
        ['encrypt']
      );
      const encoded = new TextEncoder().encode(password);
      const encrypted = await subtle.encrypt({ name: 'RSA-OAEP' }, cryptoKey, encoded);
      return `${ENCRYPTED_PREFIX}${key.keyId}:${bytesToBase64(new Uint8Array(encrypted))}`;
    } catch {
      // Fall through to pure-JS RSA-OAEP fallback
    }
  }

  const cipherBytes = rsaOaepSha256EncryptFallback(password, key.modulusHex, key.exponentHex);
  return `${ENCRYPTED_PREFIX}${key.keyId}:${bytesToBase64(cipherBytes)}`;
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  const bytes = base64ToBytes(b64);
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// ── Pure-TS RSA-OAEP (SHA-256) fallback for non-HTTPS LAN origins ───────────

function rsaOaepSha256EncryptFallback(
  plaintext: string,
  modulusHex: string,
  exponentHex: string
): Uint8Array {
  const k = Math.ceil(modulusHex.length / 2);
  const hLen = 32;
  const message = new TextEncoder().encode(plaintext);

  if (message.length > k - 2 * hLen - 2) {
    throw new Error('Password exceeds maximum RSA-OAEP payload length');
  }

  const lHash = sha256(new Uint8Array(0));
  const dbLen = k - hLen - 1;
  const db = new Uint8Array(dbLen);
  db.set(lHash, 0);
  db[dbLen - message.length - 1] = 0x01;
  db.set(message, dbLen - message.length);

  const seed = new Uint8Array(hLen);
  globalThis.crypto.getRandomValues(seed);

  const dbMask = mgf1Sha256(seed, dbLen);
  const maskedDB = xorBytes(db, dbMask);

  const seedMask = mgf1Sha256(maskedDB, hLen);
  const maskedSeed = xorBytes(seed, seedMask);

  const em = new Uint8Array(k);
  em[0] = 0x00;
  em.set(maskedSeed, 1);
  em.set(maskedDB, 1 + hLen);

  const m = bytesToBigInt(em);
  const e = BigInt('0x' + exponentHex);
  const n = BigInt('0x' + modulusHex);
  const c = modPow(m, e, n);

  return bigIntToBytes(c, k);
}

function xorBytes(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) {
    out[i] = a[i] ^ b[i];
  }
  return out;
}

function mgf1Sha256(seed: Uint8Array, maskLen: number): Uint8Array {
  const mask = new Uint8Array(maskLen);
  let offset = 0;
  let counter = 0;
  const input = new Uint8Array(seed.length + 4);
  input.set(seed, 0);

  while (offset < maskLen) {
    input[seed.length] = (counter >>> 24) & 0xff;
    input[seed.length + 1] = (counter >>> 16) & 0xff;
    input[seed.length + 2] = (counter >>> 8) & 0xff;
    input[seed.length + 3] = counter & 0xff;

    const digest = sha256(input);
    const take = Math.min(digest.length, maskLen - offset);
    mask.set(digest.subarray(0, take), offset);
    offset += take;
    counter++;
  }

  return mask;
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex ? BigInt('0x' + hex) : 0n;
}

function bigIntToBytes(value: bigint, length: number): Uint8Array {
  const hex = value.toString(16).padStart(length * 2, '0');
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) {
      result = (result * b) % mod;
    }
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = data.length * 8;
  const paddedLen = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(data, 0);
  padded[data.length] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setUint32(i * 4, h[i], false);
  }
  return out;
}

function rotr(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}
