import { apiFetch } from "./api";

export const getMailTemplates = async () => {
    return await apiFetch("/api/mailTemplate");
};

export const getMailTemplateById = async (id) => {
    return await apiFetch(`/api/mailTemplate/${id}`);
};

export const createMailTemplate = async (template) => {
    return await apiFetch("/api/mailTemplate", {
        method: "POST",
        body: JSON.stringify(template)
    });
};

export const updateMailTemplate = async (id, template) => {
    return await apiFetch(`/api/mailTemplate/${id}`, {
        method: "PUT",
        body: JSON.stringify(template)
    });
};

export const deleteMailTemplate = async (id) => {
    return await apiFetch(`/api/mailTemplate/${id}`, {
        method: "DELETE"
    });
};
