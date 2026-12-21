import { useAuthWorker } from "./useAuthWorker";
import "./Form.scss";
import { PiFlowerBold } from "react-icons/pi";
import { NavLink } from "react-router";
import { createElement, useState } from "react";

const MIN_LENGTH = 12;
const MAX_LENGTH = 64;

type Rule = { message: string; test: (pw: string, username: string) => boolean };

const PASSWORD_RULES: Rule[] = [
    { message: `At least ${MIN_LENGTH} characters`, test: (pw) => pw.length >= MIN_LENGTH },
    { message: `At most ${MAX_LENGTH} characters`, test: (pw) => pw.length <= MAX_LENGTH },
    { message: "At least one lowercase letter", test: (pw) => /[a-z]/.test(pw) },
    { message: "At least one uppercase letter", test: (pw) => /[A-Z]/.test(pw) },
    { message: "At least one number", test: (pw) => /[0-9]/.test(pw) },
    { message: "At least one special character (e.g. ! ? # $ %)", test: (pw) => /[^A-Za-z0-9\s]/.test(pw) },
    { message: "No spaces at the start or end", test: (pw) => pw === pw.trim() },
    {
        message: "Must not contain your username",
        test: (pw, username) =>
            username.trim() === "" || pw.toLowerCase().includes(username.trim().toLowerCase()) === false,
    },
];

export function getPasswordErrors(password: string, username: string): string[] {
    return PASSWORD_RULES.filter((rule) => rule.test(password, username) === false).map((rule) => rule.message);
}

function RegisterForm() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const { register, status } = useAuthWorker();

    const passwordErrors = getPasswordErrors(password, username);
    const passwordsMatch = password === confirmPassword;
    const usernameMissing = username.trim() === "";

    const showPasswordErrors = (password.length > 0 || submitted) && passwordErrors.length > 0;
    const showMismatch = (confirmPassword.length > 0 || submitted) && passwordsMatch === false;

    const handleRegister = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitted(true);
        if (usernameMissing || passwordErrors.length > 0 || passwordsMatch === false) return;
        register(username.trim(), password);
    };
    return (
        <div className="register">
            <form className="register-form" onSubmit={handleRegister} noValidate>
                <div className="form-title">
                    <PiFlowerBold className="form-logo" />
                    <h3>Create your account</h3>
                    <p>Start chatting in under a minute</p>
                </div>

                <label className="form-label" htmlFor="reg-username">Username</label>
                <Field
                    id="reg-username"
                    className="input-field"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                />
                {submitted && usernameMissing ? <p className="field-error">Please enter a username</p> : null}

                <label className="form-label" htmlFor="reg-password">Password</label>
                <Field
                    id="reg-password"
                    className={`input-field${showPasswordErrors ? " input-invalid" : ""}`}
                    type="password"
                    autoComplete="new-password"
                    maxLength={MAX_LENGTH}
                    aria-invalid={showPasswordErrors}
                    aria-describedby="reg-password-rules"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                {showPasswordErrors ? (
                    <ul id="reg-password-rules" className="field-error-list" aria-live="polite">
                        {passwordErrors.map((msg) => <li key={msg}>{msg}</li>)}
                    </ul>
                ) : null}

                <label className="form-label" htmlFor="reg-confirm">Confirm password</label>
                <Field
                    id="reg-confirm"
                    className={`input-field${showMismatch ? " input-invalid" : ""}`}
                    type="password"
                    autoComplete="new-password"
                    maxLength={MAX_LENGTH}
                    aria-invalid={showMismatch}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                />
                {showMismatch ? <p className="field-error" aria-live="polite">Passwords do not match</p> : null}

                <button className="submit-btn" type="submit">Create account</button>
                <NavLink to="/login" className="form-label">Have an account?</NavLink>
                {status ? <p className={status.type == "error" ? "form-error" : "form-ok"}>{status.message}</p> : null}
            </form>
        </div>
    );
}

function Field(props: React.InputHTMLAttributes<HTMLInputElement>) {
    return createElement("input", props);
}

export default RegisterForm;
