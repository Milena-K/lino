import * as openpgp from 'openpgp';
import { getAesKey } from './indexedDB-lib';


var LLM_PUBLIC_KEY = `-----BEGIN PGP PUBLIC KEY BLOCK-----

mDMEato/vBYJKwYBBAHaRw8BAQdAFeBwi4/eqSTcolri4lXH5/F9BdhyTgO7cI/8
yV3S8d60J01pbGVuYSBLdWtvbGogPHB1YmxpY19taWxlbmFAcHJvdG9uLm1lPoiQ
BBMWCgA4FiEEbQ46OTE1h4cI+9mMLkl0O+s2ltoFAmraP7wCGwEFCwkIBwIGFQoJ
CAsCBBYCAwECHgECF4AACgkQLkl0O+s2ltrZxQD/cQ+wie6ZIrgaXdRIPF8pjAgP
ohMAAuz6rbe46cYwfQUA/Rvi1z9A2S7noB/cbqR+Vu2VWOE7Hp68KCLCvhb05yMI
uDgEato/vBIKKwYBBAGXVQEFAQEHQB9M8/FvSDIjtf+hUMg1Xd0TfognegOMa2GC
2w7DfFJsAwEIB4h4BBgWCgAgFiEEbQ46OTE1h4cI+9mMLkl0O+s2ltoFAmraP7wC
GwwACgkQLkl0O+s2ltpxHwEAjZqWtgp+omRVFbgUk6nCt3cb79WRcrVkBjFHsfWV
QGgA/2avQU35IQAQPFKEbhg90ZHZtR3uNfzVjjOxaIgXJ9sL
=T5K+
-----END PGP PUBLIC KEY BLOCK-----`


export async function encryptWithLLMKey(aesKey) {
    var cleanKey = LLM_PUBLIC_KEY
    .split("\n")
    .map(l => l.replace(/^\s+/, ""))   
    .join("\n");

    const publicKey = await openpgp.readKey({ armoredKey: cleanKey });
    const rawKey = await crypto.subtle.exportKey('raw', aesKey)
    const keyBytes = new Uint8Array(rawKey)
    const message = await openpgp.createMessage({binary: keyBytes})

    const secret = await openpgp.encrypt({
        message,
        encryptionKeys: publicKey,
        format: 'armored'
    })
    return secret
}


export async function generatePgpKey(name, email, passphrase = '') {
    const cv25519_algorithm = {
        type: 'ecc',
        curve: 'curve25519',
        userIDs: [{name, email}],
    }
    let {
        privateKey,
        publicKey,
        revocationCertificate } = await openpgp.generateKey(cv25519_algorithm)

    return { privateKey, publicKey, revocationCertificate }
}


export async function generateAesKey(extractable=false) {
    console.log("extractable:", extractable)
    let length = 256
    const key = await crypto.subtle.generateKey(
        { name: 'AES-GCM', length: length },
        extractable,
        ['encrypt', 'decrypt']
    )
    return key
}


export async function exportAesKey(key) {
    const raw = await crypto.subtle.exportKey('raw', key)
    return btoa(String.fromCharCode(...new Uint8Array(raw)))
};


const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';


export function base64UrlToBytes(b64url) {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';

  const clean = b64.replace(/=+$/, '');
  const byteLength = Math.floor((clean.length * 6) / 8);
  const bytes = new Uint8Array(byteLength);

  let bitBuffer = 0;
  let bitsInBuffer = 0;
  let byteIndex = 0;

  for (let i = 0; i < clean.length; i++) {
    const charIndex = BASE64_CHARS.indexOf(clean[i]);
    if (charIndex === -1) {
      throw new Error(`Invalid base64 character: ${clean[i]}`);
    }
    bitBuffer = (bitBuffer << 6) | charIndex;
    bitsInBuffer += 6;

    if (bitsInBuffer >= 8) {
      bitsInBuffer -= 8;
      bytes[byteIndex++] = (bitBuffer >> bitsInBuffer) & 0xff;
    }
  }
  return bytes;
}


export async function deriveAesKeyFromExportKey(exportKeyBytes, info = "aes-key") {
  const ikm = await crypto.subtle.importKey(
    "raw",
    exportKeyBytes,
    "HKDF",
    false,
    ["deriveKey"]
  );
  const aesKey = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(0),
      info: new TextEncoder().encode(info),
    },
    ikm,
    { name: "AES-GCM", length: 256 },
    false, // non-extractable
    ["encrypt", "decrypt"]
  );

  return aesKey;
}


export async function encryptWithAesKey(key, plaintext) {
    const bytes = new TextEncoder().encode(plaintext)
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const ct = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        bytes
    )
    const out = new Uint8Array(iv.length + ct.byteLength)
    out.set(iv, 0)
    out.set(new Uint8Array(ct), iv.length)
    return out;
}


export async function decryptWithAesKey(key, blob) {
    const iv = blob.slice(0,12)
    const ct = blob.slice(12)
    return new TextDecoder().decode(
        await crypto.subtle.decrypt(
            { name: "AES-GCM", iv },
            key,
            ct
        )
    )
}


export async function encryptChatToLLM(messages, chat_uuid=null, chat_key=null) {
    if (!chat_key)
        chat_key = await getAesKey(chat_uuid)
    const enc_messages = await encryptWithAesKey(chat_key, JSON.stringify(messages)) 
    console.log("enc_messages")
    console.log(enc_messages)
    const enc_aes = await encryptWithLLMKey(chat_key)
    console.log("enc_aes")
    console.log(enc_aes)
    return {enc_messages, enc_aes}
}