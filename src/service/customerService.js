import { apiFetch } from "./api";

export const getUsers = async () => {
    return await apiFetch("/api/customers");
};

export const getUserById = async (id) => {
    return await apiFetch(`/api/customers/${id}`);
};

export const updateCustomer = async (id, customer) => {
    return await apiFetch(`/api/customers/${id}`, {
        method: "PUT",
        body: JSON.stringify(customer)
    });
};

export const deleteCustomer = async (id) => {
    return await apiFetch(`/api/customers/${id}`, {
        method: "DELETE"
    });
};

export const changeUserStatus = async (id, status) => {
    return await apiFetch(`/api/customers/${id}/status?status=${status}`, {
        method: "PATCH"
    });
};

export const createCustomer = async (customer) => {
    return await apiFetch("/api/customers", {
        method: "POST",
        body: JSON.stringify(customer)
    });
};

export const getCustomAttributeDefinitions = async () => {
    return await apiFetch("/api/customAttributeDefinition");
};

export const updateCustomAttributeDefinition = async (id, attribute) => {
    return await apiFetch(`/api/customAttributeDefinition/${id}`, {
        method: "PUT",
        body: JSON.stringify(attribute)
    });
};
