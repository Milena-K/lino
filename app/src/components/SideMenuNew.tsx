import { useContext, useState, useEffect } from "react";
import "./SideMenuNew.scss"
import { CgMenuBoxed } from "react-icons/cg";
import { ButtonContext, MessagesContext, UserMessageContext, TitleContext } from "../Contexts.tsx";
import { NavLink } from "react-router";
import Account from "./Account.tsx";
import { getDB } from "../indexedDB-lib";

function SideMenuNew() {
  const [showMenu, setShowMenu] = useState(true);
  const { setMessages } = useContext(MessagesContext)
  const { setTitle } = useContext(TitleContext)
  const { setUserMessage } = useContext(UserMessageContext)
  const [chatList, setChatList] = useState()

  useEffect(() => {
    const getChats = async () => {
      const db = await getDB()
      const chats = await db.getAll("chats")
      const chatTitles = [
        "Why Does My Recursive Fibonacci Function Take Forever?",
        "Explaining Big O Notation With Real-World Examples",
        "Choosing Between a Hash Map and a Binary Search Tree",
        "How Does TCP Handle Packet Loss?",
        "Understanding Deadlocks in Multithreaded Programs",
      ];
      const chatname_uuid = chats.map((c, i) => [ chatTitles[i], c.chat_uuid ]) // TODO change with title
      setChatList(chatname_uuid)
    }
    getChats()

  }, []);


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
          {
            chatList ?
            chatList.map((c) =>
              <NavLink to={"/chat/"+c[1]} className="chat-link" key={c[1]}>{c[0]}</NavLink>
            ) : null
          }
        </div>
        <Account />
      </div>
    </div>
  )
}

export default SideMenuNew
