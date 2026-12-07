import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import DashBoard from "../pages/DashBoard";
import Customers from "../pages/Customers";
import BulkUpload from "../pages/BulkUpload";
import CustomerDetail from "../pages/CustomerDetail";
import DynamicAttributes from "../pages/DynamicAttributes";
import DynamicAttributeDetails from "../pages/DynamicAttributeDetails";
import SchedulerTemplate from "../pages/SchedulerTemplate";
import Scheduler from "../pages/Scheduler";
import MailTemplate from "../pages/MailTemplate";
import Settings from "../pages/Settings";
import Login from "../pages/Login";
import ErrorPage from "../pages/errors/ErrorPage";

import MainLayout from "../layouts/MainLayout";
import ProtectedRoute from "./ProtectedRoute";

function AppRoutes() {

    return (
        <BrowserRouter>

            <Routes>

                {/* Public Route */}
                <Route path="/login" element={<Login />}/>

                {/* Protected Routes */}
                <Route element={<ProtectedRoute />}>
                    <Route path="/" element={<MainLayout />}>
                    <Route index element={<Navigate  to="/admin/dashboard"  replace/>}/>
                    <Route path="admin/dashboard" element={<DashBoard />} />
                    <Route path="admin/customers" element={<Customers />}/>
                    <Route path="admin/customers/bulk-upload" element={<BulkUpload />}/>
                    <Route path="admin/customers/new" element={<CustomerDetail />}/>
                    <Route path="admin/customers/:id" element={<CustomerDetail />}/>
                    <Route path="admin/dynamicAttributes" element={<DynamicAttributes />}/>
                    <Route path="admin/dynamicAttributes/:id" element={<DynamicAttributeDetails />}/>
                    <Route path="admin/reportscheduler" element={<SchedulerTemplate />}/>
                    <Route path="admin/reportscheduler/:templateId/mails" element={<Scheduler />}/>
                    <Route path="admin/mailtemplate" element={<MailTemplate />}/>
                    <Route path="admin/settings" element={<Settings />}/>
                    </Route>
                </Route>

                {/* Catch-all 404 */}
                <Route path="*" element={<ErrorPage />} />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;