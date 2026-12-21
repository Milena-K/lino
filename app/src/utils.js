import { base64UrlToBytes, decryptWithAesKey, encryptWithAesKey, encryptWithLLMKey, generateAesKey } from "./crypto-lib";
import { getUserAesKey, saveChatIDB, deleteChatIDB } from "./indexedDB-lib";
import { apiFetch, UnauthorizedError } from "./api.js"

export async function deleteChat(chat_uuid) {
  const res = await apiFetch("/chat/delete", { method: "POST", json: { chat_uuid } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  await deleteChatIDB(chat_uuid)
}

export function toB64( bytes ) {
    var binary = '';
    var len = bytes.byteLength;
    for (var i = 0; i < len; i++) {
        binary += String.fromCharCode( bytes[ i ] );
    }
    return btoa( binary );
}
export async function getAssistantResponse(data) {
  const response = await apiFetch("/llm", {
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
  const response = await apiFetch("/llm/title", { method: "POST", json: { enc_title_message: toB64(blob), enc_aes } })
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { enc_title } = await response.json()
  const title_blob = base64UrlToBytes(enc_title)
  const plaintext = await decryptWithAesKey(aes_key, title_blob)
  if (plaintext) return plaintext
  return "No title"
}

async function decryptJson(key, b64) {
  if (!b64) return null
  try {
    const text = await decryptWithAesKey(key, base64UrlToBytes(b64))
    return text ? JSON.parse(text) : null
  } catch (err) {
    console.error("Could not decrypt:", err)
    return null
  }
}

export async function fetchChatList() {
  const res = await apiFetch("/chat/list")
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const rows = await res.json()
  const userKey = await getUserAesKey()
  if (!userKey) throw new UnauthorizedError() // cookie alive but no key on this device
  return Promise.all(rows.map(async (r) => ({
    chat_uuid: r.chat_uuid,
    title: (await decryptJson(userKey, r.title)) || "New chat",
  })))
}

export async function loadChatFromServer(chat_uuid) {
  const res = await apiFetch("/chat/" + chat_uuid)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const { title, messages } = await res.json()
  const userKey = await getUserAesKey()
  const chat = {
    chat_uuid,
    title: (await decryptJson(userKey, title)) ?? "",
    messages: (await decryptJson(userKey, messages)) ?? [],
    aes_key: await generateAesKey(true),
  }
  await saveChatIDB(chat)
  return chat
}
