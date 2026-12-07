import { Navigate, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import { checkAuthentication } from "../service/auth";

function ProtectedRoute() {

    const [loading, setLoading] = useState(true);
    const [user, setUser] = useState(null);

    useEffect(() => {

        const verifyUser = async () => {

            const authenticatedUser = await checkAuthentication();

            setUser(authenticatedUser);
            setLoading(false);
        };

        verifyUser();

    }, []);

    if (loading) {
        return <div>Checking authentication...</div>;
    }

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
}

export default ProtectedRoute;