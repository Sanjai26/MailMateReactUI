const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const downloadFile = async (endpoint, fallbackName) => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "GET",
        credentials: "include"
    });

    if (!response.ok) {
        throw new Error((await response.text()) || `API Error: ${response.status}`);
    }

    const disposition = response.headers.get("Content-Disposition") ?? "";
    const match = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : fallbackName;

    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
};

export const apiFetch = async (endpoint, options = {}) => {

    const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        {
            ...options,
            credentials: "include",
            headers: {
                "Content-Type": "application/json",
                ...options.headers
            }
        }
    );

    if (!response.ok) {
        const responseText = await response.text();
        let errorMessage = responseText;

        if (responseText) {
            try {
                const errorBody = JSON.parse(responseText);
                errorMessage = errorBody.error ?? errorBody.message ?? responseText;
            } catch {
                // Keep the plain-text response as the error message.
            }
        }

        throw new Error(errorMessage || `API Error: ${response.status}`);
    }

    if (response.status === 204) {
        return null;
    }

    const text = await response.text();
    if (!text) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
};
export const uploadFile = async (endpoint, file) => {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        credentials: "include",
        body: formData
    });

    const text = await response.text();
    let body = null;
    try {
        body = text ? JSON.parse(text) : null;
    } catch {
        body = text;
    }

    if (!response.ok) {
        throw new Error(body?.message || body?.error || (typeof body === "string" && body) || `API Error: ${response.status}`);
    }
    return body;
};
