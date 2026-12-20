import { openDB, deleteDB } from "idb"

let dbPromise;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB("SecureDB", 1, {
      upgrade(db) {
        db.createObjectStore("chats", { keyPath: "chat_uuid" });
        db.createObjectStore("user", { keyPath: "username" });
      },
      blocking(_currentVersion, _blockedVersion, event) {
        event.target.close();
        dbPromise = null;
      },
      terminated() { dbPromise = null; },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export async function findChatByUuid(chatUuid) {
    const db = await getDB();
    const chat = await db.get("chats", chatUuid);
    return chat ?? null;
}

export async function createUser(username, aes_key) {
    const user = {username, aes_key}
    const db = await getDB();
    await db.clear("user");
    await db.put("user", user)
    return user
}

async function getStoredUser() {
    const db = await getDB();
    const [user] = await db.getAll("user");
    return user ?? null;
}

export async function getUsername() {
    return (await getStoredUser())?.username ?? null;
}

export async function getUserAesKey() {
    return (await getStoredUser())?.aes_key ?? null;
}

export async function createChatIDB(messages, chat_uuid, aes_key) {
    const chat = {
        chat_uuid,
        messages,
        aes_key
    }
    const db = await getDB()
    await db.add("chats", chat)
    return chat
}

export async function saveChatIDB(chat) {
    const db = await getDB()
    await db.put("chats", chat)
}

export async function getAesKey(chat_uuid) {
    // check db if chat is stored and AES key present
    let result = await findChatByUuid(chat_uuid)
    if (!result) { // chat doesn't exists
        console.error("chat not found.")
        return null 
    }
    return result.aes_key
}

export async function deleteIDB() {
    if (dbPromise) {
        const db = await dbPromise;
        db.close();
        dbPromise = null;
    }
    await deleteDB("SecureDB", {
        blocked() { console.warn("Delete blocked by another tab"); },
    });
}

export async function deleteChatIDB(uuid) {
    const db = await getDB()
    const tx = db.transaction("chats", "readwrite");
    await tx.store.delete(uuid);
    await tx.done;
}
