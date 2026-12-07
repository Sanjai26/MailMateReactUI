import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DataTable from "datatables.net-react";
import DT from "datatables.net-dt";

import Breadcrumb from "../layouts/Breadcrumb";
import { getCustomAttributeDefinitions } from "../service/customerService";

import "datatables.net-dt/css/dataTables.dataTables.css";
import "../css/dataTable.css";

DataTable.use(DT);

const isStatusActive = (status) =>
    status === true ||
    status === 1 ||
    status === "1" ||
    String(status).toLowerCase() === "true" ||
    String(status).toLowerCase() === "active";

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
}[character]));

const getAttributeValues = (values) => {
    if (!Array.isArray(values)) {
        return "-";
    }

    const labels = values
        .map((value) => value && typeof value === "object" ? value.optionValue : value)
        .filter((value) => value != null && String(value).trim() !== "")
        .map(String);

    return labels.length ? labels.join(", ") : "-";
};

function DynamicAttributes() {
    const navigate = useNavigate();
    const [attributes, setAttributes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchAttributes = async () => {
            try {
                setError("");
                const response = await getCustomAttributeDefinitions();
                setAttributes(Array.isArray(response) ? response : response.data ?? []);
            } catch (error) {
                console.error(error);
                setError("Failed to load custom attributes.");
            } finally {
                setLoading(false);
            }
        };

        fetchAttributes();
    }, []);

    const columns = [
        {
            title: "Action",
            data: null,
            orderable: false,
            searchable: false,
            className: "action-column",
            width: "0%",
            render: (_data, _type, row) => `
                <div class="d-flex justify-content-center">
                    <button
                        type="button"
                        class="btn btn-sm edit-attribute p-0"
                        data-attribute-id="${row.id}"
                        title="Edit attribute ${row.attributeName ?? ""}"
                        aria-label="Edit attribute ${row.attributeName ?? ""}">
                        <img src="/images/edit.png" alt="" width="12" height="12">
                    </button>
                </div>
            `
        },
        { title: "Order", data: "order", width:"0%" },
        { title: "Attribute Name", data: "attributeName", width: "25%" },
        { title: "Attribute Type", data: "attributeType", width: "15%" },
        {
            title: "Values",
            data: null,
            width: "45%",
            render: (_data, _type, row) => escapeHtml(getAttributeValues(row.values))
        },
        {
            title: "Status",
            data: "status",
            width: "5%",
            render: (data, type) => {
                const isActive = isStatusActive(data);

                if (type === "sort" || type === "type") {
                    return isActive ? 1 : 0;
                }

                return `
                    <span class="d-flex justify-content-center align-items-center w-100">
                        <i
                            class="bi bi-circle-fill"
                            style="color: ${isActive ? "#009900" : "#c52a2a"}"
                            title="${isActive ? "Active" : "Inactive"}"
                            aria-label="${isActive ? "Active" : "Inactive"}">
                        </i>
                    </span>
                `;
            }
        }
    ];

    if (loading) {
        return <div className="container-fluid text-center mt-4">Loading attributes...</div>;
    }

    if (error) {
        return <div className="container-fluid"><div className="alert alert-danger mt-3">{error}</div></div>;
    }

    return (
        <div className="container-fluid users-page">
            <div className="mb-2 pb-2 border-bottom">
                <Breadcrumb items={[{ label: "Administration" }, { label: "Customer" }, { label: "Dynamic Attributes" }]} />
            </div>

            <div className="table-responsive">
                <DataTable
                    data={attributes}
                    columns={columns}
                    className="display table table-bordered table-hover"
                    options={{
                        pageLength: 10,
                        searching: true,
                        ordering: true,
                        paging: true,
                        info: true,
                        autoWidth: false,
                        language: {
                            emptyTable: "No custom attributes found",
                            zeroRecords: "No matching custom attributes found"
                        },
                        createdRow: (row, rowData) => {
                            const editButton = row.querySelector(".edit-attribute");
                            editButton?.addEventListener("click", () =>
                                navigate(`/admin/dynamicAttributes/${rowData.id}`)
                            );
                        }
                    }}
                />
            </div>
        </div>
    );
}

export default DynamicAttributes;