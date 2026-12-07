import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { login, checkAuthentication } from "../service/auth";

function Login() {

    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();

    // Check if user is already logged in
    useEffect(() => {

        const checkUser = async () => {

            const user = await checkAuthentication();

            if (user) {
                navigate("/admin/dashboard", { replace: true });
            }
        };

        checkUser();

    }, [navigate]);


    const handleLogin = async (e) => {

        e.preventDefault();

        setError("");
        setLoading(true);

        try {

            await login(username, password);

            // Login successful
            navigate("/admin/dashboard", { replace: true });

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);
        }
    };


    return (
        <div className="login-container">

            <div className="login-box">

                <div className="d-flex justify-content-center align-items-center mb-3">

                    <span className="app-header-logo-text">
                        Mail<span className="app-header-logo-accent">
                            Mate
                        </span>
                    </span>

                </div>

                <form onSubmit={handleLogin}>

                    <div className="form-group">

                        <label>Username</label>

                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="Enter username"
                            required
                        />

                    </div>


                    <div className="form-group">

                        <label>Password</label>

                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter password"
                            required
                        />

                    </div>


                    {error && (
                        <p className="error">
                            {error}
                        </p>
                    )}


                    <button
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? "Logging in..." : "Login"}
                    </button>

                </form>

            </div>

        </div>
    );
}

export default Login;