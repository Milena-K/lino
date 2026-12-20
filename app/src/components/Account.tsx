import "./Account.scss"
import { useEffect, useState } from "react";
import { PiFlowerBold } from "react-icons/pi";
import { IoIosLogOut } from "react-icons/io";
import { getUsername } from "../indexedDB-lib";

function Account() {
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getUsername()
      .then((name) => { if (!cancelled) setUsername(name); })
      .catch((err) => console.error("Could not read username:", err));
    return () => { cancelled = true; };
  }, []);

  return (
      <div className="account">
        <PiFlowerBold className="account-icon" />
        <p className="account-name">{username ?? ""}</p>
        <div >logout</div>
      </div>
  )
}

export default Account
