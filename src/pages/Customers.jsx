import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "datatables.net-react";
import DT from "datatables.net-dt";

import {
    getUsers,
    getCustomAttributeDefinitions,
    changeUserStatus,
    deleteCustomer
} from "../service/customerService";
import Breadcrumb from "../layouts/Breadcrumb";

import "datatables.net-dt/css/dataTables.dataTables.css";
import "../css/dataTable.css";

DataTable.use(DT);

function Customers() {

    const navigate = useNavigate();

    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [actionError, setActionError] = useState("");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [attributeDefinitions, setAttributeDefinitions] = useState([]);

    useEffect(() => {

        const fetchUsers = async () => {

            try {

                setLoading(true);
                setError("");

                const [data, definitionsResponse] = await Promise.all([
                    getUsers(),
                    getCustomAttributeDefinitions()
                ]);
                const definitions = Array.isArray(definitionsResponse)
                    ? definitionsResponse
                    : definitionsResponse.data ?? [];

                setUsers(data);
                setAttributeDefinitions(definitions);

            } catch (error) {

                console.error(error);
                setError("Failed to load users.");

            } finally {

                setLoading(false);

            }
        };

        fetchUsers();

    }, []);


    const handleEditClick = (userId) => {

        navigate(`/admin/customers/${userId}`);
    };

    const handleStatusClick = async (rowData) => {

        setActionError("");

        const newStatus = !(
            rowData.active === true ||
            rowData.active === 1 ||
            String(rowData.active).toLowerCase() === "true" ||
            String(rowData.active).toLowerCase() === "1" ||
            String(rowData.active).toLowerCase() === "active"
        );

        try {

            console.log("[customer-status] Requesting status change", {
                customerId: rowData.id,
                currentStatus: rowData.active,
                newStatus,
                url: `/api/customers/${rowData.id}/status?status=${newStatus}`
            });

            const response = await changeUserStatus(rowData.id, newStatus);
            console.log("[customer-status] PATCH response", response);

            const updatedUsers = await getUsers();
            setUsers(updatedUsers);
            console.log(
                "[customer-status] Status after refresh",
                updatedUsers.find((user) => String(user.id) === String(rowData.id))?.active
            );

            setSuccessMessage(
                `User status changed to ${newStatus ? "Active" : "Inactive"} successfully.`
            );

            setTimeout(() => setSuccessMessage(""), 3000);

        } catch (err) {

            console.error("[customer-status] Status change failed", {
                customerId: rowData.id,
                requestedStatus: newStatus,
                error: err
            });
            setSuccessMessage("");
            setActionError(err.message || "Failed to change user status.");
        }
    };

    const handleDeleteClick = (rowData) => {

        setActionError("");
        setDeleteTarget(rowData);
    };

    const handleConfirmDelete = async () => {

        try {

            setDeleting(true);

            await deleteCustomer(deleteTarget.id);

            setUsers(prev => prev.filter(u => u.id !== deleteTarget.id));
            setDeleteTarget(null);

            setSuccessMessage("User deleted successfully.");
            setTimeout(() => setSuccessMessage(""), 3000);

        } catch (err) {

            console.error(err);
            setSuccessMessage("");
            setDeleteTarget(null);
            setActionError(err.message || "Failed to delete user.");

        } finally {

            setDeleting(false);
        }
    };

    function handleDynamicAttributes()
    {
        navigate(`/admin/dynamicAttributes`);
    }


    const getDisplayValue = (attribute) => {
        const definition = attributeDefinitions.find(
            (item) =>
                item.attributeName === attribute.name ||
                item.name === attribute.name
        );
        const attributeType = attribute.attributeType ?? attribute.type ??
            definition?.attributeType ?? definition?.type;

        if (String(attributeType).toUpperCase() !== "DROPDOWN") {
            return attribute.value ?? "-";
        }

        const options = Array.isArray(attribute.values)
            ? attribute.values
            : Array.isArray(attribute.options)
                ? attribute.options
                : Array.isArray(definition?.values)
                    ? definition.values
                    : Array.isArray(definition?.options)
                        ? definition.options
                        : [];
        const selectedOption = options.find((option) => {
            const optionId = option && typeof option === "object"
                ? option.id
                : option;
            const optionLabel = option && typeof option === "object"
                ? option.optionValue
                : option;

            return String(optionId) === String(attribute.value) ||
                String(optionLabel) === String(attribute.value);
        });

        if (selectedOption && typeof selectedOption === "object") {
            return selectedOption.optionValue ?? attribute.value ?? "-";
        }

        return selectedOption ?? attribute.value ?? "-";
    };


    if (loading) {

        return (
            <div className="container-fluid">

                <div className="text-center mt-4">
                    Loading users...
                </div>

            </div>
        );
    }


    if (error) {

        return (
            <div className="container-fluid">

                <div className="alert alert-danger mt-3">
                    {error}
                </div>

            </div>
        );
    }



    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    }[ch]));

    const attributeColumns = attributeDefinitions.map((definition) => {
        const name = definition.attributeName ?? definition.name;
        return {
            title: escapeHtml(name),
            data: null,
            defaultContent: "-",
            render: function (_data, _type, row) {
                const attribute = (row.attributes || []).find((item) => item.name === name);
                return attribute ? escapeHtml(getDisplayValue(attribute)) : "-";
            }
        };
    });

    const columns = [

        /*
         * Action
         */
        {
            title: "Action",
            data: null,
            orderable: false,
            searchable: false,
            className: "action-column",
            width: "3%",

            render: function (_data, _type, row) {

                const userId = row.id;

                return `
                    <div class="d-flex justify-content-center">

                        <button
                            type="button"
                            class="btn btn-sm edit-user p-0"
                            data-user-id="${userId}"
                            title="Edit user"
                            aria-label="Edit user">

                            <img
                                src="/images/edit.png"
                                alt=""
                                width="12"
                                height="12"
                            >

                        </button>

                        <button
                            type="button"
                            class="btn btn-sm delete-user p-0"
                            data-user-id="${userId}"
                            title="Delete user"
                            aria-label="Delete user">

                            <img
                                src="/images/trash.png"
                                alt=""
                                width="12"
                                height="12"
                            >

                        </button>

                    </div>
                `;
            }
        },


        /*
         * First Name
         */
        {
            title: "First Name",
            width: "15%",
            data: "firstName"
        },


        /*
         * Last Name
         */
        {
            title: "Last Name",
            width: "15%",
            data: "lastName"
        },


        /*
         * Email
         */
        {
            title: "Email",
            width: "15%",
            data: "mailAddress"
        },


        /*
         * Phone
         */
        {
            title: "Phone",
            width: "15%",
            data: "phoneNumber"
        },


        ...attributeColumns,


        /*
         * Status
         */
        {
            title: "Status",
            data: "active",
            width: "3%",

            render: function (data, type) {

                const isActive =
                    data === true ||
                    data === 1 ||
                    data === "1" ||
                    String(data).toLowerCase() === "true" ||
                    String(data).toLowerCase() === "active";


                if (type === "sort" || type === "type") {

                    return isActive ? 1 : 0;
                }


                return isActive

                    ? `
                        <span class="d-flex justify-content-center align-items-center w-100">

                            <i
                                class="bi bi-circle-fill status-toggle"
                                style="color: #009900; cursor: pointer;"
                                title="Active"
                                aria-label="Active">
                            </i>

                        </span>
                    `

                    : `
                        <span class="d-flex justify-content-center align-items-center w-100">

                            <i
                                class="bi bi-circle-fill status-toggle"
                                style="color: #c52a2a; cursor: pointer;"
                                title="Inactive"
                                aria-label="Inactive">
                            </i>

                        </span>
                    `;
            }
        }
    ];


    return (

        <div className="container-fluid users-page">


            {/* Header */}

            <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-2 border-bottom">

                <div>
                    <Breadcrumb items={[{ label: "Administration" }, { label: "Customers" }]} />
                </div>


                <div className="d-flex gap-2">

                    <div className="dropdown">

                        <button
                            type="button"
                            className="dropdown-toggle btn button-style"
                            data-bs-toggle="dropdown"
                            aria-expanded="false">

                            More Actions

                        </button>


                        <ul className="dropdown-menu dropdown-menu-end shadow-sm mt-2 p-1 small-dropdown">

                            <li>

                                <button
                                    type="button"
                                    className="dropdown-item"
                                    onClick={() => navigate("/admin/customers/bulk-upload")}>

                                    Bulk Upload

                                </button>

                            </li>


                            <li>

                                <button
                                    type="button"
                                    className="dropdown-item" onClick={handleDynamicAttributes}>
                                    Custom Attributes
                                </button>

                            </li>

                        </ul>

                    </div>


                    <button
                        type="button"
                        className="btn button-style"
                        onClick={() => navigate("/admin/customers/new")}>

                        Add User

                    </button>

                </div>

            </div>


            {successMessage && (
                <div
                    className="alert alert-success shadow-sm py-2 px-3 mb-0"
                    role="alert"
                    style={{
                        position: "fixed",
                        top: "70px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        width: "fit-content",
                        maxWidth: "90vw",
                        zIndex: 2000
                    }}>
                    {successMessage}
                </div>
            )}


            {actionError && (
                <div
                    className="alert alert-danger alert-dismissible shadow-sm py-2 ps-3 pe-5 mb-0"
                    role="alert"
                    style={{
                        position: "fixed",
                        top: "70px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        width: "fit-content",
                        maxWidth: "90vw",
                        zIndex: 2000
                    }}>
                    {actionError}
                    <button
                        type="button"
                        className="btn-close"
                        aria-label="Close"
                        onClick={() => setActionError("")}>
                    </button>
                </div>
            )}


            {deleteTarget && (
                <>
                    <div className="modal d-block" tabIndex="-1" role="dialog" aria-modal="true">
                        <div className="modal-dialog modal-dialog-centered">
                            <div className="modal-content">
                                <div className="modal-header">
                                    <h5 className="modal-title">Delete User</h5>
                                    <button
                                        type="button"
                                        className="btn-close"
                                        aria-label="Close"
                                        disabled={deleting}
                                        onClick={() => setDeleteTarget(null)}>
                                    </button>
                                </div>
                                <div className="modal-body">
                                    Are you sure you want to delete{" "}
                                    <strong>
                                        {[deleteTarget.firstName, deleteTarget.lastName].filter(Boolean).join(" ") || deleteTarget.mailAddress || "this user"}
                                    </strong>?
                                </div>
                                <div className="modal-footer">
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-secondary"
                                        disabled={deleting}
                                        onClick={() => setDeleteTarget(null)}>
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-danger"
                                        disabled={deleting}
                                        onClick={handleConfirmDelete}>
                                        {deleting ? "Deleting..." : "Delete"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="modal-backdrop show"></div>
                </>
            )}


            {/* DataTable */}

            <div className="table-responsive">

                <DataTable

                    data={users}

                    columns={columns}

                    className="display table table-bordered table-hover"

                    options={{

                        pageLength: 10,

                        lengthMenu: [10, 25, 50, 100],

                        searching: true,

                        ordering: true,

                        paging: true,

                        info: true,

                        autoWidth: false,


                        createdRow: function (row, rowData) {

                            const statusIcon =
                                row.querySelector(".status-toggle");

                            if (statusIcon) {

                                statusIcon.addEventListener(
                                    "click",
                                    function () {

                                        handleStatusClick(rowData);
                                    }
                                );
                            }


                            const editButton =
                                row.querySelector(".edit-user");

                            if (editButton) {

                                editButton.addEventListener(
                                    "click",
                                    function () {

                                        handleEditClick(rowData.id);
                                    }
                                );
                            }


                            const deleteButton =
                                row.querySelector(".delete-user");

                            if (deleteButton) {

                                deleteButton.addEventListener(
                                    "click",
                                    function () {

                                        handleDeleteClick(rowData);
                                    }
                                );
                            }
                        },


                        language: {

                            search: "Search:",

                            lengthMenu:
                                "Record to display _MENU_",

                            emptyTable:
                                "No users found",

                            zeroRecords:
                                "No matching users found"
                        }

                    }}

                />

            </div>

        </div>
    );
}

export default Customers;