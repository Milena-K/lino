import { useContext, useState } from "react";
import "./SideMenuNew.scss"
import { CgMenuBoxed } from "react-icons/cg";
import { ButtonContext, MessagesContext, UserMessageContext, TitleContext } from "../Contexts.tsx";
import { NavLink } from "react-router";
import Account from "./Account.tsx";

function SideMenuNew() {
  const [showMenu, setShowMenu] = useState(true);
  const { setMessages } = useContext(MessagesContext)
  const { setTitle } = useContext(TitleContext)
  const { setUserMessage } = useContext(UserMessageContext)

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
          <NavLink to="/" className="chat-link">fake chat 1</NavLink>
          <NavLink to="/" className="chat-link">fake chat 1</NavLink>
          <NavLink to="/" className="chat-link">fake chat 1</NavLink>
        </div>
        <Account />
      </div>
    </div>
  )
}

export default SideMenuNew
