import { webcrypto as crypto } from "node:crypto";

const { performance } = globalThis;

function fillRandom(size) {
  const data = new Uint8Array(size);
  for (let o = 0; o < size; o += 65536) {
    crypto.getRandomValues(data.subarray(o, Math.min(o + 65536, size)));
  }
  return data;
}

function stats(times) {
  const sorted = [...times].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b) / sorted.length;
  return {
    min: sorted[0],
    median: sorted[sorted.length >> 1],
    mean,
  };
}

async function benchEncrypt(iterations = 200) {
  console.log("--- Encrypt conversation (AES-GCM) ---");
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, false, ["encrypt"]
  );

  for (const [label, size] of [["2KB", 2048], ["64KB", 65536], ["1MB", 1048576]]) {
    const data = fillRandom(size);

    for (let i = 0; i < 20; i++) {
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv: crypto.getRandomValues(new Uint8Array(12)) }, key, data
      );
    }

    const POOL = 20;
    const pool = Array.from({ length: POOL }, () => fillRandom(size));
    const times = [];
    for (let i = 0; i < iterations; i++) {
        const data = pool[i % POOL];
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const t0 = performance.now();
        await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data);
        times.push(performance.now() - t0);
    }
    const s = stats(times);
    console.log(
      `${label}: min ${s.min.toFixed(4)} ms | median ${s.median.toFixed(4)} ms | mean ${s.mean.toFixed(4)} ms`
    );
  }
}

async function benchDecryptToken(iterations = 1000) {
  console.log("--- Decrypt token (AES-GCM) ---");
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const token = new TextEncoder().encode("example-token-" + crypto.randomUUID());
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, token);

  for (let i = 0; i < 50; i++) {
    await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  }

  const times = [];
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    times.push(performance.now() - t0);
  }

  const s = stats(times);
  console.log(
    `token: min ${s.min.toFixed(4)} ms | median ${s.median.toFixed(4)} ms | mean ${s.mean.toFixed(4)} ms`
  );
}

await benchEncrypt();
await benchDecryptToken();
