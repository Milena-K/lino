import { useEffect, useState } from "react";
import "./Form.scss";
import { useAuthWorker } from "./useAuthWorker";
import { PiFlowerBold } from "react-icons/pi";
import { NavLink, useNavigate } from "react-router";

function LoginForm() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const { login, logout, status } = useAuthWorker();
    const navigate = useNavigate()   // from "react-router"

    useEffect(() => { if (status?.type === "ok") navigate("/") }, [status])

    const handleLogin = (e) => {
        e.preventDefault()
        login(username, password)
        // TODO get chats from DB
    }

    const handleLogOut = (e) => {
        e.preventDefault()
        logout()
    }

    return (
        <div className="login">
            <form className="login-form">
                <div className="form-title">
                    <PiFlowerBold className="form-logo" />
                    <h3>Welcome back</h3>
                    <p>Log in to continue chatting</p>
                </div>
                <p className="form-label">Username</p>
                <input className="input-field" value={username} onChange={(e) => setUsername(e.target.value)} />
                <p className="form-label">Password</p>
                <input className="input-field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button className="submit-btn" onClick={handleLogin}>Log in</button>
                <button className="submit-btn" onClick={handleLogOut}>Log out</button>
                <NavLink to="/register" className="form-label">Don't have an account?</NavLink>
                { status ? <p className={status.type == "error" ? "form-error" : "form-ok"}>{status.message}</p> : null}
            </form>
        </div>
    )
}

export default LoginForm
