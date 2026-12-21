import { useContext, useState, useEffect } from "react";
import "./SideMenuNew.scss"
import { CgMenuBoxed } from "react-icons/cg";
import { MessagesContext, UserMessageContext, TitleContext } from "../Contexts.tsx";
import { NavLink, useNavigate } from "react-router";
import Account from "./Account.tsx";
import ChatItem from "./ChatItem.tsx";
import { fetchChatList } from "../utils";

type ChatSummary = { chat_uuid: string, title: string }

type SideMenuProps = {
  activeChatUuid?: string
  activeTitle?: string
}

function SideMenuNew({ activeChatUuid, activeTitle }: SideMenuProps) {
  const [showMenu, setShowMenu] = useState(true);
  const { setMessages } = useContext(MessagesContext)
  const { setTitle } = useContext(TitleContext)
  const { setUserMessage } = useContext(UserMessageContext)
  const [chatList, setChatList] = useState<ChatSummary[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    let cancelled = false
    fetchChatList()
      .then((chats) => { if (!cancelled) setChatList(chats) })
      .catch((err) => {
        if (err.name === "UnauthorizedError") navigate("/login", { replace: true })
        else console.error("Could not load chats:", err)
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [navigate])

  const clearChat = () => {
    setMessages([])
    setTitle("")
    setUserMessage("")
    console.log("cleared.")
  }

  return (
      <div className="sidemenu">

      <div className="sidemenu-top">
        <button className={"back-btn"} onClick={() => setShowMenu(!showMenu)}>
          <CgMenuBoxed size="2em" className={"back-btn-img" + (showMenu ? "" : " closed")} />
        </button>
        <p className="logo-name">LINO</p>
      </div>

      <div className={"sidemenu-bot " + (showMenu ? "open ": "")}>
        <NavLink to="/" style={{width: "100%", display: "flex", justifyContent: "center", textDecoration: "none"}}>
          <button className="new-btn" onClick={clearChat}>
            + New chat
          </button>
        </NavLink>
        <div className="chats">
          <p style={{ color: "grey", padding: "8px" }}>Chats</p>
          {loading && <p style={{ color: "grey", padding: "8px" }}>Loading…</p>}
          {!loading && chatList.length === 0 && <p style={{ color: "grey", padding: "8px" }}>No chats yet</p>}
          {chatList.map((c) => (
            <ChatItem
              key={c.chat_uuid}
              chat_uuid={c.chat_uuid}
              chat_title={(c.chat_uuid === activeChatUuid && activeTitle) || c.title}
              onDeleted={(id) => {
                setChatList((l) => l.filter((x) => x.chat_uuid !== id))
                if (id === activeChatUuid) navigate("/")
              }}
            />
          ))}
        </div>
        <Account />
      </div>
    </div>
  )
}

export default SideMenuNew
