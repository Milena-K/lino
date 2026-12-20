import "./Account.scss"
import { useEffect, useState } from "react";
import { PiFlowerBold } from "react-icons/pi";
import { IoIosLogOut } from "react-icons/io";
import { getUsername } from "../indexedDB-lib";
import { useAuthWorker } from "./useAuthWorker";
import { useNavigate } from "react-router";

function Account() {
  const [username, setUsername] = useState<string | null>(null);
  const { logout, status } = useAuthWorker();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    getUsername()
      .then((name) => { if (!cancelled) setUsername(name); })
      .catch((err) => console.error("Could not read username:", err));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (status?.type === "loggedOut") navigate("/login", { replace: true });
  }, [status, navigate]);

  return (
      <div className="account">
        <PiFlowerBold className="account-icon" />
        <p className="account-name">{username ?? ""}</p>
        <div className="sign-out" onClick={logout}><IoIosLogOut /> </div>
      </div>
  )
}

export default Account
