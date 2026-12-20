import { base64UrlToBytes, decryptWithAesKey, encryptWithAesKey, encryptWithLLMKey } from "./crypto-lib";
import { getUserAesKey } from "./indexedDB-lib";
import { apiFetch } from "./api.js"

export function toB64( bytes ) {
    var binary = '';
    var len = bytes.byteLength;
    for (var i = 0; i < len; i++) {
        binary += String.fromCharCode( bytes[ i ] );
    }
    return btoa( binary );
}
export async function getAssistantResponse(data) {
  const response = await apiFetch("/chat/llm", {
    method: "POST",
    json: { enc_messages: toB64(data.enc_messages), enc_aes: data.enc_aes },
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.body.getReader()
}

export async function createChatDB(messages) {
  const priv_key = await getUserAesKey()
  const enc_messages = await encryptWithAesKey(priv_key, JSON.stringify(messages))
  return apiFetch("/chat/create", { method: "POST", json: { enc_messages: toB64(enc_messages) } })
}

export async function generateTitle(aes_key, messages) {
  const enc_aes = await encryptWithLLMKey(aes_key)
  const command = "Generate and return just one title for this topic: "
  const title_message = {
        role: "user",
    content: command + messages[0].content,
  }
  const blob = await encryptWithAesKey(aes_key, JSON.stringify(title_message))
  const response = await apiFetch("/chat/llm/title", { method: "POST", json: { enc_title_message: toB64(blob), enc_aes } })
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { enc_title } = await response.json()      // a base64 string
  const title_blob = base64UrlToBytes(enc_title)
  const plaintext = await decryptWithAesKey(aes_key, title_blob)
  if (plaintext) return plaintext
  return "No title"
}
