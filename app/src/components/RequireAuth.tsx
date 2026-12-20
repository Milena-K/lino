import { useEffect, useState, type ReactNode } from "react"
import { Navigate } from "react-router"
import { getUsername } from "../indexedDB-lib.js"
import { API_BASE } from "../api.js"

export default function RequireAuth({ children }: { children: ReactNode }) {

  const [state, setState] = useState<"loading" | "in" | "out">("loading")

  useEffect(() => {
    (async () => {
        try {
            const r = await fetch(API_BASE + "/auth/me", { credentials: "include" })
            if (!r.ok) return setState("out")
            /* const { username } = await r.json() */
            /* setState((await getUsername()) === username ? "in" : "out") */
            setState("in")
        } catch {
            setState("out")
        }
    })()
  }, [])

  if (state === "loading") return null

  return state === "in" ? <>{children}</> : <Navigate to="/login" replace />
}
