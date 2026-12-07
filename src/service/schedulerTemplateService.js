import { apiFetch } from "./api";

export const getSchedulerTemplates = async () => {
    return await apiFetch("/api/schedulerTemplate");
};

export const createSchedulerTemplate = async (template) => {
    return await apiFetch("/api/schedulerTemplate", {
        method: "POST",
        body: JSON.stringify(template)
    });
};

export const updateSchedulerTemplate = async (id, template) => {
    return await apiFetch(`/api/schedulerTemplate/${id}`, {
        method: "PUT",
        body: JSON.stringify(template)
    });
};

export const deleteSchedulerTemplate = async (id) => {
    return await apiFetch(`/api/schedulerTemplate/${id}`, {
        method: "DELETE"
    });
};

export const getTimeZones = async () => {
    return await apiFetch("/api/cutomerTimezone");
};

export const getSchedulerMailsByTemplate = async (templateId) => {
    return await apiFetch(`/api/schedulerMail/${templateId}`);
};

export const updateSchedulerMail = async (id, schedulerMail) => {
    return await apiFetch(`/api/schedulerMail/${id}`, {
        method: "PUT",
        body: JSON.stringify(schedulerMail)
    });
};

export const deleteSchedulerMail = async (id) => {
    return await apiFetch(`/api/schedulerMail/${id}`, {
        method: "DELETE"
    });
};

export const createSchedulerMail = async (schedulerMail) => {
    return await apiFetch("/api/schedulerMail", {
        method: "POST",
        body: JSON.stringify(schedulerMail)
    });
};
