import SideMenuNew from './SideMenuNew';
import { getDB } from "../indexedDB-lib";
import { useEffect, useState } from 'react';
import { type Message } from '../types';
import './Chat.scss';
import { useNavigate, useParams }
from 'react-router';
import { useChatWorker } from './useChatWorker'
import { PiFlowerBold } from "react-icons/pi";
import { FaArrowUp } from "react-icons/fa6";
import { loadChatFromServer } from "../utils.js"

type ChatProps = {
  firstMessage: string,
  isFirstMessage: boolean,
  setIsFirstMessage: (value: boolean) => void,
}

function Chat(props: ChatProps) {
  const { sendChat, saveChat, isStreaming, reply, setReply, title, titleChatUuid } = useChatWorker()
  let { chat_uuid } = useParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatTitle, setChatTitle] = useState<string>("");
  const [userMessage, setUserMessage] = useState<string>("");
  const [isFirstMessage, setIsFirstMessage] = useState<boolean>(props.isFirstMessage);
  const liveTitle = titleChatUuid === chat_uuid ? title : ""
  const navigate = useNavigate();

  const getChatMessages = async () => {
    const db = await getDB();
    let chat = await db.get("chats", chat_uuid)
    if (!chat) {
      try {
        chat = await loadChatFromServer(chat_uuid)
      } catch (err) {
        if (err.name === "UnauthorizedError") return navigate("/login")
        console.error(err)
      }
    }
    if (chat) {
      setMessages(chat.messages)
      setChatTitle(chat.title)
    } else navigate("/")
  }

  useEffect(() => {
    setChatTitle("")
    if (!isFirstMessage) getChatMessages()
  }, [chat_uuid])

  useEffect(() => {
    resizeTextarea();
  }, [userMessage])

  useEffect(() => {
    if (!isStreaming && reply != "") {
      console.log("it's not streaming and there is a reply.")
      const new_messages = [...messages, {
        role: "assistant",
        content: reply
      }]
      setMessages(new_messages)
      setReply("")
      if (chatTitle) {
        saveChat(new_messages, chat_uuid, chatTitle)
      } else {
        saveChat(new_messages, chat_uuid, liveTitle)
      }
    }
    
  }, [isStreaming])

  useEffect(() => {
    if (isFirstMessage) {
      setIsFirstMessage(false)
      props.setIsFirstMessage(false)
      const user_message: Message = {
          "role": "user",
          "content": props.firstMessage,
      }
      setMessages([user_message])
      sendChat([user_message], chat_uuid, true)
    } else { // existing chat is opened
      getChatMessages()
    }
      // event listeners
    window.addEventListener('resize', resizeTextarea)
    window.addEventListener('load', resizeTextarea)
    // Remove the event listener when the component unmounts
    return () => {
      window.removeEventListener('resize', resizeTextarea);
      window.removeEventListener('load', resizeTextarea)
    };
  }, [])

  // const sendMessages = () => {
  //     const assistant_message: Message = {
  //       "role": "assistant",
  //       "content": reply,
  //     }
  //     let new_messages;
  //     if (reply) {
  //       new_messages = [...messages, assistant_message, user_message]
  //     } else {
  //       new_messages = [...messages, user_message]
  //     }
  //     setMessages(new_messages)
  //     setReply("")
  //     setUserMessage("")
  // }

  const sendUserMessage = () => {
      const user_message: Message = {
        "role": "user",
        "content": userMessage,
      }
      setMessages([...messages, user_message])
      sendChat([...messages, user_message], chat_uuid)
      setUserMessage("")
  }

  const handleSubmitKeyboard = (event: KeyboardEvent) => {
    if(event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      document.execCommand("insertLineBreak");
    }
    if(event.key === 'Enter' && !event.shiftKey && userMessage) {
      console.log(userMessage)
      sendUserMessage();
      event.preventDefault();
    }
  }

  const resizeTextarea = () => {
    const textarea = document.querySelector('.auto-resize-textarea');
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 2 + 'px';
  }

  return (
    <div className='side-chat'>
      <SideMenuNew activeChatUuid={chat_uuid} activeTitle={liveTitle} />
      <div className='chat'>
        <div className='title'>
          <p>{liveTitle || chatTitle}</p>
        </div>
        <div className='messages'>
          <div className='messages-area'>
            {
              messages ?
              messages.map((message: Message, index) => {
                if(message.role == "assistant") {
                  return <div key={index} className="assistant-message">
                    <PiFlowerBold className='assistant-icon'/>
                      <p className='message'>{message.content}</p>
                  </div>
                } else if(message.role == "user") {
                  return <div key={index} className={"user-message"}>
                      {message.content}
                  </div>
                }
              }): null
            }
            {
              reply ?
              (<div className='assistant-message'>
                <PiFlowerBold className='assistant-icon' />
                <p className="message">
                {reply}
                </p>
              </div>
              ) : null
            }

          </div>
          <div className='textarea-container'>
            <textarea contentEditable="true" className='auto-resize-textarea'
                        value={userMessage} onChange={(e) => setUserMessage(e.target.value)}
                        rows={1} placeholder='Ask anything' onKeyDown={handleSubmitKeyboard}/>
              <button onClick={sendUserMessage} className='send-btn'>
              <FaArrowUp />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Chat
