import { useState } from "react";
import { Link } from "react-router-dom";
import { IoChatbubblesOutline } from "react-icons/io5";
import useSignup from "../../hooks/useSignup";
export default function SignUp() {
  const [inputs, setInputs] = useState({
    fullName: "",
    username: "",
    password: "",
    confirmPassword: "",
    gender: "",
  });
  const { loading, signup, error } = useSignup();
  const field = (key, label, type = "text", autocomplete) => (
    <div>
      <label htmlFor={"signup-" + key} className="field-label">
        {label}
      </label>
      <input
        id={"signup-" + key}
        className="text-field"
        type={type}
        autoComplete={autocomplete}
        value={inputs[key]}
        onChange={(e) => setInputs({ ...inputs, [key]: e.target.value })}
        required
        minLength={type === "password" ? 6 : undefined}
        maxLength={type === "password" ? 128 : 80}
      />
    </div>
  );
  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="auth-mark">
          <IoChatbubblesOutline aria-hidden="true" />
        </span>
        <h1>Make yourself at home.</h1>
        <p className="auth-description">
          Create your NexoChat account and start a conversation.
        </p>
        <form
          className="form-stack"
          onSubmit={async (e) => {
            e.preventDefault();
            await signup(inputs);
          }}
        >
          {field("fullName", "Full name", "text", "name")}
          {field("username", "Username", "text", "username")}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("password", "Password", "password", "new-password")}
            {field(
              "confirmPassword",
              "Confirm password",
              "password",
              "new-password",
            )}
          </div>
          <fieldset>
            <legend className="field-label">Gender</legend>
            <div className="segment">
              {["male", "female"].map((gender) => (
                <label key={gender}>
                  <input
                    type="radio"
                    name="gender"
                    value={gender}
                    checked={inputs.gender === gender}
                    onChange={() => setInputs({ ...inputs, gender })}
                    required
                  />
                  {gender === "male" ? "Male" : "Female"}
                </label>
              ))}
            </div>
            <p className="field-help">Used to choose your default avatar.</p>
          </fieldset>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="primary-button" disabled={loading}>
            {loading ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm subtle">
          Already a member?{" "}
          <Link className="text-button" to="/login">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
