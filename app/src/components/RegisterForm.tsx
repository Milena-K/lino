import { useState } from "react";
import { useAuthWorker } from "./useAuthWorker";
import "./Form.scss";


function RegisterForm() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const { register } = useAuthWorker();

    const handleRegister = (event) => {
        event.preventDefault();
        register(username, password);
    }


    return (
        <div className="register">
            <form className="register-form">
                <div className="form-title">
                <h3>Create your account</h3>
                <p>Start chatting in under a minute</p>
                </div>
                <p className="form-label">Username</p>
                <input className="input-field" value={username} onChange={(e) => setUsername(e.target.value)} />
                <p className="form-label">Password</p>
                <input className="input-field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button className="submit-btn" onClick={handleRegister}>Create account</button>
            </form>
        </div>
    )
}


export default RegisterForm
