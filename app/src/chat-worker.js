import { createChatIDB, deleteChatIDB, getAesKey, getUserAesKey, saveChatIDB } from "./indexedDB-lib"
import { encryptWithAesKey, encryptChatToLLM, decryptWithAesKey, generateAesKey } from "./crypto-lib"
import { createChatDB, getAssistantResponse, toB64, generateTitle } from "./utils"

self.addEventListener('error', (e) => console.log('inside worker:', e.message, e.filename, e.lineno));
self.addEventListener('unhandledrejection', (e) => console.log('rejection:', e.reason));

const queue = []
let processing = false

onmessage = (e) => {
    queue.push(e.data)
    void processQueue()
}

async function processQueue() {
    if (processing) return;

    processing = true;
    try {
        while (queue.length > 0) {
            const task = queue.shift();
            try {
                let action = task.action
                let messages = task.messages
                let chat_uuid = task.chat_uuid
                let username = "milena" // TODO change later
                // let username = getUsername()
                let isFirstMessage = task.isFirstMessage
                const URL_BASE_STR = "http://localhost:8000/chat"
                if (action == "createChat") {
                    console.log("creating chat.")
                    const result = await createChatDB(username, messages)
                    const data = await result.json();
                    self.postMessage({type: "createChat", chat_uuid: data.chat_uuid })
                } else if (action == "getAssistantMessage") {
                    console.log("started writing response")
                    let aes_key;
                    if(isFirstMessage) {
                        aes_key = await generateAesKey(true)
                        await createChatIDB(messages, chat_uuid, aes_key)
                        const title = await generateTitle(aes_key, messages)
                        self.postMessage({type: "chatTitle", title: title})
                    }else {
                        aes_key = await getAesKey(chat_uuid)
                    }
                    const data = await encryptChatToLLM(messages, null, aes_key) // {enc_messages, enc_aes_key}
                    const reader = await getAssistantResponse(data)

                    while(true) {
                        const { done, value } = await reader.read()
                        if (done) break
                        const plaintext = await decryptWithAesKey(aes_key, value)
                        if (plaintext) self.postMessage({ type: "chunk", text: plaintext })
                    }
                    self.postMessage({type: "done"})
                } else if (action == "saveChat") {
                    const title = task.title
                    const aes_key = await getAesKey(chat_uuid)
                    const chat = {
                        chat_uuid,
                        messages,
                        aes_key,
                        title
                    }
                    await saveChatIDB(chat)
                    const priv_key = await getUserAesKey()
                    const enc_messages = await encryptWithAesKey(priv_key, JSON.stringify(messages))
                    const enc_title = await encryptWithAesKey(priv_key, JSON.stringify(title))
                    await fetch(URL_BASE_STR + "/save", {
                        method: "POST",
                        headers: {
                        "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            enc_messages: toB64(enc_messages),
                            enc_title: toB64(enc_title),
                            username,
                            chat_uuid,
                        })
                    })
                } else if (action == "deleteChat") {
                    await fetch(URL_BASE_STR + "/delete", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            username,
                            chat_uuid
                        })
                    })
                    await deleteChatIDB(chat_uuid)
                    console.log("deletechat")
                // } else if (action == "getChat") {
                //     // This should be called after opening /chat/chat_uuid (from button in sidemenu or from directly typing in URL)
                //     // TODO call API to request chat_uuid
                //     // TODO save chat to IndexedDB
                // }
                }
            } catch (err) {
                if (err.name === "AbortError") {
                    self.postMessage({ type: "aborted", error: String(err) })
                } else {
                    self.postMessage({ type: "error", error: String(err) })
                }
            }
        }
    } finally {
        processing = false
    }
}


