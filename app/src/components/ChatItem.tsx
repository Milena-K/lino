import { NavLink, useNavigate } from "react-router"
import { IoTrashOutline } from "react-icons/io5";
import "./ChatItem.scss"
import { deleteChat } from "../utils";

type ChatItemProps = {
  chat_uuid: string
  chat_title: string
  onDeleted?: (chat_uuid: string) => void
}

function ChatItem({ chat_uuid, chat_title, onDeleted }: ChatItemProps) {
  const navigate = useNavigate()

  const handleDeleteChat = async () => {
    try {
      await deleteChat(chat_uuid)
      onDeleted?.(chat_uuid)
    } catch (err) {
      if (err.name === "UnauthorizedError") navigate("/login")
      else console.error("Could not delete chat:", err)
    }
  }

  return (
    <div className="chat-item">
      <NavLink to={"/chat/" + chat_uuid} className="chat-link">{chat_title}</NavLink>
      <div className="delete-chat" onClick={handleDeleteChat}><IoTrashOutline className="trash-icon"/></div>
    </div>
  )
}

export default ChatItem
