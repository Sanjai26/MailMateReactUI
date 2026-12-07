import { Link, useLocation } from "react-router-dom";

const ERROR_MESSAGES = {
    400: "Bad request. Please check the request and try again.",
    401: "You are not authorized. Please log in to continue.",
    403: "Access denied. You don't have permission to view this page.",
    404: "The page you are looking for does not exist.",
    500: "Something went wrong on our end. Please try again later.",
    503: "Service unavailable. Please try again later.",
};

function ErrorPage({ code, message }) {

    const location = useLocation();

    // code/message can be passed as props or via router state (e.g. Navigate state={{ code: 403 }})
    const errorCode = code ?? location.state?.code ?? 404;
    const errorMessage = message ?? location.state?.message ?? ERROR_MESSAGES[errorCode] ?? "An unexpected error occurred.";

    return (
        <div style={{ textAlign: "center", padding: "40px 20px", color: "#000000" }}>
            <div>
                <h1 style={{ fontSize: "3rem", color: "#000000", margin: 0 }}>{errorCode}</h1>
                <p style={{ color: "#000000" }}>{errorMessage}</p>
                <Link to="/admin/dashboard">Go back to Dashboard</Link>
            </div>
            <img
                src="/images/error.png"
                alt="Error"
                style={{ maxWidth: "400px", width: "100%" }}
            />

        </div>
    );
}

export default ErrorPage;
