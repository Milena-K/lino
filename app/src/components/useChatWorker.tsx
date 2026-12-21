import { useEffect, useRef, useState, useCallback } from "react"
import { useNavigate } from "react-router";

interface Task {
  data: string;
}

const FLUSH_INTERVAL_MS = 30

export function useChatWorker() {
  const [reply, setReply] = useState("")
  const [chatUuid, setChatUuid] = useState("")
  const [title, setTitle] = useState("")
  const [isStreaming, setIsStreaming] = useState(false);
  const [titleChatUuid, setTitleChatUuid] = useState("")

  const workerRef = useRef<Worker | null>(null)
  const bufferRef = useRef("")
  const timerRef = useRef(null)
  const navigate = useNavigate()


  const flush = useCallback(() => {
    // cancel any scheduled flushes
    if (timerRef.current != null) {
      clearTimeout(timerRef.current) 
      timerRef.current = null
    }
    // read the buffer, if it's empty nothing to do
    const buffer_text = bufferRef.current
    if (!buffer_text) return
    // reset buffer, and append last buffer message
    bufferRef.current = ""
    setReply((prev) => prev + buffer_text)
  }, [])

  useEffect(() => {
    const worker = new Worker(new URL("../chat-worker.js", import.meta.url), {type: "module"});
    workerRef.current = worker

    worker.onmessage = (e) => {
      setChatUuid("")
      const { type, text, error } = e.data
      if (type === "chunk") {
        // console.log(text)
        bufferRef.current += text
        setIsStreaming(true) // should i set this here? Does it refresh the component?
        if(timerRef.current == null)
          timerRef.current = setTimeout(flush, FLUSH_INTERVAL_MS)
        return;
      }
      if (type === "unauthorized") { navigate("/login"); return }
      flush()
      setIsStreaming(false)
      if (type === "error") {
        setReply(`error: ${error}`)
      }
      if (type === "createChat") {
        setChatUuid(e.data.chat_uuid)
      }
      if (type === "chatTitle") {
        if (e.data.title) {
          const result = e.data.title.replaceAll('"', '')
          setTitle(result)
          setTitleChatUuid(e.data.chat_uuid)
        }
        else console.log("title is not defined")
      }
    }
    worker.onerror = (event) => console.error("Worker error:", event ?? "(no message)")
    return () => { //cleanup
      worker.terminate()
      if (timerRef.current != null)
        clearTimeout(timerRef.current)
    }
  }, [flush, navigate])

  const createChat = (user_message) => {
    workerRef.current?.postMessage({ action: "createChat", messages: [user_message] })
  }

  const deleteChat = (chat_uuid: string) => {
    console.log(chat_uuid)
    workerRef.current?.postMessage({
      action: "deleteChat",
      chat_uuid,
    })
  }

  const sendChat = (messages, chat_uuid, isFirstMessage=false) => {
    console.log("sending chat.")
    if (isStreaming || !messages) return
    setReply("") // clear a previous error, so it isn't added to the next answer
    workerRef.current?.postMessage({
      type: 'start',
      action: "getAssistantMessage",
      messages,
      chat_uuid: chat_uuid,
      isFirstMessage
    })
  }

  const saveChat = (messages, chat_uuid, title) => {
    if (isStreaming || !messages) return
    console.log("saving chat.")
    console.log(title)
    workerRef.current?.postMessage({
      action: "saveChat",
      messages,
      chat_uuid,
      title
    })
  }

  return { createChat, sendChat, saveChat, isStreaming, reply, setReply, chatUuid, title, titleChatUuid, deleteChat }
}
