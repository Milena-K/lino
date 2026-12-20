import { base64UrlToBytes, decryptWithAesKey, encryptWithAesKey, encryptWithLLMKey } from "./crypto-lib";
import { getUserAesKey } from "./indexedDB-lib";


const URL_BASE_STR = "http://localhost:8000/chat"

export function toB64( bytes ) {
    var binary = '';
    var len = bytes.byteLength;
    for (var i = 0; i < len; i++) {
        binary += String.fromCharCode( bytes[ i ] );
    }
    return btoa( binary );
}

export async function getAssistantResponse (data) {
  console.log(data)
  let body = JSON.stringify ({
    enc_messages: toB64(data.enc_messages),
    enc_aes: data.enc_aes
  })
  const response = await fetch(URL_BASE_STR + "/llm", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: body
  })

  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  return response.body.getReader()
}

export async function createChatDB(username, messages) {
  const priv_key = await getUserAesKey()
  const enc_messages = await encryptWithAesKey(priv_key, JSON.stringify(messages))
  const result = await fetch(URL_BASE_STR + "/create", {
      method: "POST",
      headers: {
      "Content-Type": "application/json",
      },
      body: JSON.stringify({
          enc_messages: toB64(enc_messages),
          username: username,
      })
  })
  return result
}

export async function generateTitle(aes_key, messages) {
  const enc_aes = await encryptWithLLMKey(aes_key)
  const command = "Generate and return just one title for this topic: "
  const title_message = {
        role: "user",
    content: command + messages[0].content,
  }
  const blob = await encryptWithAesKey(aes_key, JSON.stringify(title_message))
  let body = JSON.stringify ({
    enc_title_message: toB64(blob),
    enc_aes
  })
  const response = await fetch(URL_BASE_STR + "/llm/title", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: body
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { enc_title } = await response.json()      // a base64 string
  const title_blob = base64UrlToBytes(enc_title)
  const plaintext = await decryptWithAesKey(aes_key, title_blob)
  if (plaintext) return plaintext
  return "No title"
}
