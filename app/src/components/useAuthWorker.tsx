import { useEffect, useRef, useState } from "react"


export function useAuthWorker() {
  const [ status, setStatus ] = useState()
  const workerRef = useRef<Worker | null>(null)


  useEffect(() => {
    const worker = new Worker(new URL("../auth-worker.js", import.meta.url), {type: "module"});
    workerRef.current = worker

    worker.onmessage = (e) => {
      setStatus(e.data)
      console.log(e.data)
    }
    worker.onerror = (e) => {
      console.error("Worker error:", e ?? "(no message)")
    }
    return () => { //cleanup
      worker.terminate()
    }

  }, [])

  const register = ( username: string, password: string) => {
    if (workerRef.current) {
      workerRef.current.postMessage({ action: "register", id: username, pw: password })
    }
  }

  const login = (username: string, password: string) => {
    if (workerRef.current) {
      workerRef.current.postMessage({ action: "login", id: username, pw: password })
    }
  }

  const logout = (username: string) => {
    if (workerRef.current) {
      workerRef.current.postMessage({ action: "logout", id: username })
    }
  }

  return { register, login, logout, status }
}
