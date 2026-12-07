import { apiFetch } from "./api";

export const getDashboardSummary = async () => {
    return await apiFetch("/api/dashboard");
};

export const getDashboardChart = async (dateRange) => {
    const query = new URLSearchParams({ dateRange });
    return await apiFetch(`/api/dashboard/chart?${query}`);
};