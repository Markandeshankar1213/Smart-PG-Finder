import { api } from './api.js';

const STORAGE_PREFIX = 'smartpg_e2ee_keys_';
const inFlightKeyEnsures = new Map();

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getStorageKey(userId) {
  return `${STORAGE_PREFIX}${userId}`;
}

function isSamePublicKey(a, b) {
  return Boolean(a?.x && b?.x && a.x === b.x && a.y === b.y);
}

export function getLocalKeyPair(userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getAllLocalKeyPairs(userId) {
  const stored = getLocalKeyPair(userId);
  if (!stored) return [];
  const pairs = [];
  if (stored.publicKeyJwk && stored.privateKeyJwk) {
    pairs.push({
      publicKeyJwk: stored.publicKeyJwk,
      privateKeyJwk: stored.privateKeyJwk,
    });
  }
  if (Array.isArray(stored.history)) {
    for (const entry of stored.history) {
      if (
        entry?.publicKeyJwk &&
        entry?.privateKeyJwk &&
        !pairs.some((p) => isSamePublicKey(p.publicKeyJwk, entry.publicKeyJwk))
      ) {
        pairs.push(entry);
      }
    }
  }
  return pairs;
}

/**
 * Ensures the signed-in user has an ECDH P-256 keypair in this browser
 * and syncs only the public JWK to the server. Private key never leaves the browser.
 */
export async function ensureUserKeyPair(user) {
  const userId = user?.id || user?._id;
  if (!userId || !window.crypto?.subtle) return null;

  if (inFlightKeyEnsures.has(userId)) {
    return inFlightKeyEnsures.get(userId);
  }

  const task = (async () => {
    let stored = getLocalKeyPair(userId);
    if (!stored?.publicKeyJwk || !stored?.privateKeyJwk) {
      const keyPair = await window.crypto.subtle.generateKey(
        { name: 'ECDH', namedCurve: 'P-256' },
        true,
        ['deriveKey']
      );
      const [publicKeyJwk, privateKeyJwk] = await Promise.all([
        window.crypto.subtle.exportKey('jwk', keyPair.publicKey),
        window.crypto.subtle.exportKey('jwk', keyPair.privateKey),
      ]);
      const history = Array.isArray(stored?.history) ? stored.history : [];
      stored = {
        publicKeyJwk,
        privateKeyJwk,
        history: [...history, { publicKeyJwk, privateKeyJwk }].slice(-10),
      };
      localStorage.setItem(getStorageKey(userId), JSON.stringify(stored));
    }

    const needsSync = !isSamePublicKey(user.publicKey, stored.publicKeyJwk);
    if (needsSync) {
      await api.put('/chat/keys', { publicKey: stored.publicKeyJwk });
    }

    return stored;
  })().finally(() => {
    inFlightKeyEnsures.delete(userId);
  });

  inFlightKeyEnsures.set(userId, task);
  return task;
}

async function deriveSharedAesKey(myPrivateKeyJwk, peerPublicKeyJwk) {
  const [privateKey, publicKey] = await Promise.all([
    window.crypto.subtle.importKey(
      'jwk',
      myPrivateKeyJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveKey']
    ),
    window.crypto.subtle.importKey(
      'jwk',
      peerPublicKeyJwk,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      []
    ),
  ]);

  return window.crypto.subtle.deriveKey(
    { name: 'ECDH', public: publicKey },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptMessageForPeer(userId, peerPublicKeyJwk, plaintext) {
  const localKeys = getLocalKeyPair(userId);
  if (!localKeys?.privateKeyJwk) {
    throw new Error('Local encryption key is not initialized.');
  }
  if (!peerPublicKeyJwk?.x || !peerPublicKeyJwk?.y) {
    throw new Error('Recipient encryption key is not available yet.');
  }

  const aesKey = await deriveSharedAesKey(localKeys.privateKeyJwk, peerPublicKeyJwk);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );

  return {
    ciphertext: arrayBufferToBase64(encryptedBuffer),
    iv: arrayBufferToBase64(iv.buffer),
    senderPublicKey: localKeys.publicKeyJwk,
    recipientPublicKey: {
      kty: peerPublicKeyJwk.kty,
      crv: peerPublicKeyJwk.crv,
      x: peerPublicKeyJwk.x,
      y: peerPublicKeyJwk.y,
      ext: true,
    },
  };
}

export async function decryptMessageRecord(userId, msg) {
  try {
    const keyPairs = getAllLocalKeyPairs(userId);
    if (keyPairs.length === 0) {
      return { text: '🔒 Encrypted message (local key unavailable)', failed: true };
    }

    const isMine = msg.senderId === userId || msg.senderId?._id === userId;
    const peerKey = isMine ? msg.recipientPublicKey : msg.senderPublicKey;
    const myMsgPubKey = isMine ? msg.senderPublicKey : msg.recipientPublicKey;
    if (!peerKey?.x || !peerKey?.y) {
      return { text: '🔒 Encrypted message (missing key metadata)', failed: true };
    }

    // Prefer the local keypair matching the public key recorded on the message
    const orderedPairs = [
      ...keyPairs.filter((kp) => isSamePublicKey(kp.publicKeyJwk, myMsgPubKey)),
      ...keyPairs.filter((kp) => !isSamePublicKey(kp.publicKeyJwk, myMsgPubKey)),
    ];

    const ivBytes = base64ToUint8Array(msg.iv);
    const cipherBytes = base64ToUint8Array(msg.ciphertext);

    for (const kp of orderedPairs) {
      try {
        const aesKey = await deriveSharedAesKey(kp.privateKeyJwk, peerKey);
        const decryptedBuffer = await window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: ivBytes },
          aesKey,
          cipherBytes
        );
        return {
          text: new TextDecoder().decode(decryptedBuffer),
          failed: false,
        };
      } catch {
        // try next historical key
      }
    }

    return {
      text: '🔒 Encrypted with a previous device key',
      failed: true,
    };
  } catch {
    return {
      text: '🔒 Encrypted with a previous device key',
      failed: true,
    };
  }
}
