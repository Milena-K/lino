import { useEffect, useState } from 'react';
import { type Message } from '../types';
/* import { MessagesContext, UserMessageContext } from '../Contexts.tsx'; */
import './StartChat.scss';
import { useNavigate } from 'react-router';
import { FaArrowUp } from 'react-icons/fa6';
import SideMenuNew from './SideMenuNew';
import { useChatWorker } from './useChatWorker';

type StartChatProps = {
  setFirstMessage: (message: string) => void,
  setIsFirstMessage: (value: boolean) => void,
  setTitle: (title: string) => void,
}

function StartChat(props: StartChatProps) {
  let navigate = useNavigate();
    /* const { setMessages } = useContext(MessagesContext); */
    /* const { userMessage, setUserMessage } = useContext(UserMessageContext); */
  const [userMessage, setUserMessage] = useState("");
  const { createChat, chatUuid } = useChatWorker()
  const username = "milena" // TODO change later

  useEffect(() => {
    resizeTextarea();
  }, [userMessage])

  // event listeners
  useEffect(() => {

    window.addEventListener('resize', resizeTextarea)
    window.addEventListener('load', resizeTextarea)

    // Remove the event listener when the component unmounts
    return () => {
      window.removeEventListener('resize', resizeTextarea);
      window.removeEventListener('load', resizeTextarea)
    };
  }, [])

  const handleSubmit = async (event: KeyboardEvent) => {
    if(event.key === 'Enter' && event.shiftKey) {
      event.preventDefault();
      document.execCommand("insertLineBreak");
    }

    if(event.key === 'Enter' && !event.shiftKey && userMessage) {
      sendMessage()
      event.preventDefault();
    }
  }

  useEffect(() => {
    if (chatUuid != "") {
      props.setIsFirstMessage(true)
      navigate("/chat/" + chatUuid)
    }
  }, [chatUuid])

  const sendMessage = () => {
      // TODO ignore adding /n after pressing Enter
      const user_message: Message = {
        "role": "user",
        "content": userMessage,
      }
      props.setFirstMessage(userMessage)
      createChat(username, user_message)
  }

  const resizeTextarea = () => {
    const textarea = document.querySelector('.auto-resize-textarea');
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 2 + 'px';
  }


  return (
    <div className='side-chat'>
    <SideMenuNew />
    <div className='start-chat'>
      <p className='start-title'>What's on your mind?</p>
      <div className='textarea-container'>
        <textarea contentEditable="true" className='auto-resize-textarea'
                    value={userMessage} onChange={(e) => setUserMessage(e.target.value)}
                    rows={1} placeholder='Ask anything' onKeyDown={handleSubmit}/>
        <button onClick={sendMessage} className='send-btn'>
          <FaArrowUp />
        </button>
      </div>
    </div>
  </div>
  )

}

export default StartChat
