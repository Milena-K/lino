import { NavLink } from "react-router"
import { IoTrashOutline } from "react-icons/io5";
import "./ChatItem.scss"
import { useChatWorker } from "./useChatWorker";

/* import "./SideMenuNew.scss" */

type ChatItemProps = {
  chat_uuid: string
  chat_title: string
}

function ChatItem(props: ChatItemProps) {
    const { deleteChat } = useChatWorker()
  const { chat_uuid, chat_title } = props

  const handleDeleteChat = () => {
    deleteChat(chat_uuid)
  }

  return (
    <div className="chat-item">
      <NavLink to={"/chat/"+chat_uuid} className="chat-link" >{chat_title}</NavLink>
      <div className="delete-chat" onClick={handleDeleteChat}><IoTrashOutline className="trash-icon"/></div>
    </div>
  )
}

export default ChatItem
