import * as opaque from "@serenity-kit/opaque";
import { deleteIDB, createUser } from "./indexedDB-lib.js"
import { base64UrlToBytes, deriveAesKeyFromExportKey } from "./crypto-lib.js"
import { apiFetch } from "./api.js"

async function register(username, password) {
  const { clientRegistrationState, registrationRequest } =
    opaque.client.startRegistration({ password });
  const obj = {
      username,
      regReq: registrationRequest,
    }
  const response = await apiFetch("/auth/register", { method: "POST", json: obj })
  const registrationResponse = await response.json()
  const result = { clientRegistrationState, registrationResponse };
  return result
}

async function register_finish(username,
                               password,
                               clientRegistrationState,
                               registrationResponse) {
  const { exportKey, registrationRecord } = opaque.client.finishRegistration({
    clientRegistrationState,
    registrationResponse,
    password
  })

  const obj = {
      username,
      registration_record: registrationRecord,
  }
  const result = await apiFetch("/auth/register_finish", { method: "POST", json: obj })
  if (result.status == 200) {
    postMessage({type: "ok", message: "Registration successful."})
  }
  if (result.status != 200) {
    postMessage({type: "error", message: "Username is not available"})
  }
}

// REGISTER FUNCTIONS ABOVE

async function login(username, password) {
  const { clientLoginState, startLoginRequest } = opaque.client.startLogin({
    password
  })
  const obj = {
      username,
      login_request: startLoginRequest
  }
  const response = await apiFetch("/auth/login", { method: "POST", json: obj })
  var loginResponse  = await response.json()
  var result = { clientLoginState, loginResponse }

  return result
}

async function login_finish(username, password, clientLoginState, loginResponse) {
  const { exportKey, finishLoginRequest } = opaque.client.finishLogin({ clientLoginState, loginResponse, password })
  let res;
  try {
    res = await apiFetch("/auth/login_finish", {
      method: "POST",
      json: { username, request_finish: finishLoginRequest },
    })
  } catch {
    // 401 = wrong password
    return false
  }
  const { username: confirmed } = await res.json()
  await storeAes(confirmed, exportKey)
  return true
}

async function logout() {
  try {
    await apiFetch("/auth/logout", { method: "POST" })
  } catch (err) {
    console.warn("Server logout failed, clearing local data anyway:", err)
  } finally {
    await deleteIDB()
  }
}

async function storeAes(username, exportKey) {  
    // convert exportKey to AES key
    const rawBytes = base64UrlToBytes(exportKey)
    const aesKey = await deriveAesKeyFromExportKey(rawBytes)
    // store AES key in IndexedDB
    await createUser(username, aesKey)
}

onmessage = async (e) => {
    const { action, id, pw } = e.data
    if (action === "register") {
      const { clientRegistrationState, registrationResponse } = await register(id, pw)
      await register_finish(id, pw, clientRegistrationState, registrationResponse)
    } else if (action === "login") {
      try {
        const { clientLoginState, loginResponse } = await login(id, pw)
        const ok = await login_finish(id, pw, clientLoginState, loginResponse)
        self.postMessage(ok
          ? { type: "ok", message: "Login successful." }
          : { type: "error", message: "Please double check the login credentials." })
      } catch (error) {
        self.postMessage({ type: "error", message: "User does not exist." })
      }
    } else if (action == "logout") {
      await logout()
      self.postMessage({ type: "loggedOut" })
    } else {
        console.log("action is not defined.")
    }
};
