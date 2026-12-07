import { apiFetch } from "./api";

export const getSettings = async () => {
    return await apiFetch("/api/settings");
};

export const sendTestMail = async (email) => {
    return await apiFetch("/api/settings/testMail", {
        method: "POST",
        body: email,
    });
};

export const saveSettings = async (settings) => {
    return await apiFetch("/api/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
    });
};
