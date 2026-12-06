import * as opaque from "@serenity-kit/opaque";
import { deleteIDB, createUser } from "./indexedDB-lib.js"
import { base64UrlToBytes, deriveAesKeyFromExportKey } from "./crypto-lib.js"
var URL_BASE_STR = "http://localhost:8000/auth"

async function register(username, password) {
  const { clientRegistrationState, registrationRequest } =
    opaque.client.startRegistration({ password });
  const response = await fetch(URL_BASE_STR + "/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      username,
      regReq: registrationRequest,
    })
  })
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
  const result = await fetch(URL_BASE_STR + "/register_finish", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      username,
      registration_record: registrationRecord,
    })
  })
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
  var response = await fetch(URL_BASE_STR + "/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      username,
      login_request: startLoginRequest
    })
  })
  var loginResponse  = await response.json()
  var result = { clientLoginState, loginResponse }

  return result
}

async function login_finish(username, password, clientLoginState, loginResponse) {
  const loginResult = opaque.client.finishLogin({
    clientLoginState,
    loginResponse,
    password
  })

  const { exportKey, finishLoginRequest, sessionKey } = loginResult
  let loginRequest = await fetch(URL_BASE_STR + "/login_finish", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      username,
      request_finish: finishLoginRequest
    })
  })

  if (loginRequest.status != 200) {
    postMessage({type: "error", message: "Please double check the login credentials."})
    console.log("not logged in")
  }

  await storeAes(username, exportKey)
  if (loginRequest.ok) {
    await storeAes(username, exportKey)
  }
}

async function storeAes(username, exportKey) {  
    // convert exportKey to AES key
    const rawBytes = base64UrlToBytes(exportKey)
    const aesKey = await deriveAesKeyFromExportKey(rawBytes)
    // store AES key in IndexedDB
    void createUser(username, aesKey)
}

async function logout(username) {
  await deleteIDB()
  // TODO add safety check so that it checks if the user has permissions for this action.
  await fetch(URL_BASE_STR + "/logout", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      username
    })
  })
}

onmessage = async (e) => {
    const { action, id, pw } = e.data
    if (action === "register") {
        const { clientRegistrationState, registrationResponse } = await register(id, pw)
        await register_finish(id, pw, clientRegistrationState, registrationResponse)
    } else if (action === "login") {
        try {
            const { clientLoginState, loginResponse } = await login(id, pw)
            await login_finish(id, pw, clientLoginState, loginResponse)
            self.postMessage({type: "ok", message: "Login successful."})
        } catch (error) {
          console.log(error)
          self.postMessage({type: "error", message: "User does not exists."})
        }
    } else if (action == "logout") {
      await logout(id)
    } else {
        console.log("action is not defined.")
    }
};
