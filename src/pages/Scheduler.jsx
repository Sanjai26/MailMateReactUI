import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
    getSchedulerMailsByTemplate,
    deleteSchedulerMail,
    updateSchedulerMail,
    createSchedulerMail
} from "../service/schedulerTemplateService";
import { getMailTemplates } from "../service/mailTemplateService";
import { getUsers, getCustomAttributeDefinitions } from "../service/customerService";
import DataTable from "datatables.net-react";
import DT from "datatables.net-dt";
import "datatables.net-dt/css/dataTables.dataTables.css";
import "../css/mailTemplate.css";
import "../css/dataTable.css";

import "../css/common.css";
import Breadcrumb from "../layouts/Breadcrumb";

DataTable.use(DT);

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
}[character]));

const buildPreviewHtml = (body, isHtml) => {
    const content = isHtml
        ? (body || "<p>No content provided</p>")
        : `<pre style="font-family: inherit; white-space: pre-wrap; margin: 0;">${escapeHtml(body || "No content provided")}</pre>`;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{margin:0;padding:12px;font-family:Arial,sans-serif;font-size:13px;line-height:1.5;color:#1e293b}img{max-width:100%;height:auto}</style></head><body>${content}</body></html>`;
};

const MAX_VISIBLE_RECIPIENTS = 3;

const renderRecipients = (names, expanded) => {
    if (names.length <= MAX_VISIBLE_RECIPIENTS) {
        return escapeHtml(names.join(", "));
    }
    const hiddenCount = names.length - MAX_VISIBLE_RECIPIENTS;
    const shown = expanded ? names : names.slice(0, MAX_VISIBLE_RECIPIENTS);
    const label = expanded ? "[show less]" : `[+${hiddenCount}]`;
    return `${escapeHtml(shown.join(", "))}<button type="button" class="btn p-0 fw-bold font-size-12px recipients-toggle" aria-expanded="${expanded}">${label}</button>`;
};

const formatDateTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

function Scheduler()
{
    const { templateId } = useParams();

    const [mails, setMails] = useState([]);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const [addOpen, setAddOpen] = useState(false);
    const [templates, setTemplates] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [selectedTemplateId, setSelectedTemplateId] = useState(null);
    const [editTarget, setEditTarget] = useState(null);
    const selectedTemplateRef = useRef(null);
    const [selectedCustomerIds, setSelectedCustomerIds] = useState([]);
    const [addLoading, setAddLoading] = useState(false);
    const [addError, setAddError] = useState("");
    const [saving, setSaving] = useState(false);
    const [attributeDefinitions, setAttributeDefinitions] = useState([]);
    const [attributeFilter, setAttributeFilter] = useState({ name: "", value: "" });
    const [previewTemplate, setPreviewTemplate] = useState(null);

    // Finds the customers already scheduled on a mail, by id when the API returns them, otherwise by recipient name/email
    const getScheduledCustomerIds = (mail, allCustomers) => {
        if (Array.isArray(mail.customerIds)) {
            return mail.customerIds;
        }
        const listed = [mail.customers, mail.customerEntities, mail.customerEntityList]
            .find(Array.isArray);
        if (listed) {
            return listed.map((customer) => customer?.id ?? customer).filter((id) => id != null);
        }
        const recipients = new Set((Array.isArray(mail.recipients) ? mail.recipients : [])
            .map((recipient) => String(recipient).trim().toLowerCase()));
        return allCustomers
            .filter((customer) => {
                const fullName = `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim().toLowerCase();
                return recipients.has(fullName) || recipients.has(String(customer.mailAddress ?? "").toLowerCase());
            })
            .map((customer) => customer.id);
    };

    const openAddModal = async (mail = null) => {
        setEditTarget(mail);
        setAddOpen(true);
        setAddError("");
        const initialTemplateId = mail?.mailTemplateEntity?.id ?? null;
        selectedTemplateRef.current = initialTemplateId;
        setSelectedTemplateId(initialTemplateId);
        setSelectedCustomerIds([]);
        selectedCustomersRef.current = new Set();
        setAddLoading(true);
        try {
            const [t, c, d] = await Promise.all([getMailTemplates(), getUsers(), getCustomAttributeDefinitions()]);
            if (mail) {
                selectedCustomersRef.current = new Set(
                    getScheduledCustomerIds(mail, Array.isArray(c) ? c : [])
                );
                commitSelection();
            }
            setAttributeDefinitions(Array.isArray(d) ? d : d?.data ?? []);
            setAttributeFilter({ name: "", value: "" });
            setTemplates(Array.isArray(t) ? t : []);
            setCustomers(Array.isArray(c) ? c : []);
        } catch (err) {
            setAddError(err.message || "Failed to load templates or customers.");
        } finally {
            setAddLoading(false);
        }
    };

    // Resolves dropdown option ids to their labels, matching the Customers page
    const getAttributeDisplayValue = (attribute) => {
        const definition = attributeDefinitions.find(
            (item) => item.attributeName === attribute.name || item.name === attribute.name
        );
        const options = [attribute.values, attribute.options, definition?.values, definition?.options]
            .find(Array.isArray) ?? [];
        const match = options.find((option) => {
            const id = option && typeof option === "object" ? option.id : option;
            const label = option && typeof option === "object" ? option.optionValue : option;
            return String(id) === String(attribute.value) || String(label) === String(attribute.value);
        });
        const label = match && typeof match === "object" ? match.optionValue : match;
        return String(label ?? attribute.value ?? "");
    };

    const attributeValueOptions = attributeFilter.name
        ? [...new Set(customers.flatMap((c) => (c.attributes || [])
            .filter((a) => a.name === attributeFilter.name)
            .map(getAttributeDisplayValue)
            .filter((v) => v !== "")))].sort()
        : [];

    const filteredCustomers = attributeFilter.name
        ? customers.filter((c) => (c.attributes || []).some((a) =>
            a.name === attributeFilter.name &&
            (!attributeFilter.value || getAttributeDisplayValue(a) === attributeFilter.value)))
        : customers;

    const selectedCustomersRef = useRef(new Set());

    const commitSelection = () => setSelectedCustomerIds([...selectedCustomersRef.current]);

    // Keeps the header checkbox in line with the customers matching the current search
    const syncSelectAll = (api) => {
        const header = api.column(0).header().querySelector(".select-all-customers");
        if (!header) return;
        const ids = api.rows({ search: "applied" }).data().toArray().map((r) => r.id);
        const selectedCount = ids.filter((id) => selectedCustomersRef.current.has(id)).length;
        header.checked = ids.length > 0 && selectedCount === ids.length;
        header.indeterminate = selectedCount > 0 && selectedCount < ids.length;
    };

    const handleSelectAll = (api, checked) => {
        api.rows({ search: "applied" }).data().toArray().forEach((r) => {
            if (checked) selectedCustomersRef.current.add(r.id);
            else selectedCustomersRef.current.delete(r.id);
        });
        commitSelection();
        api.rows().invalidate("data").draw(false);
    };

    const templateColumns = [
        {
            title: "",
            data: null,
            orderable: false,
            searchable: false,
            width: "5%",
            render: (data, type, row) => `<input type="radio" name="mailTemplate"${selectedTemplateRef.current === row.id ? " checked" : ""}>`
        },
        { title: "Mail Template", data: "templateName", render: (data) => escapeHtml(data) },
        {
            title: "Preview",
            data: null,
            orderable: false,
            searchable: false,
            width: "10%",
            render: () => '<button type="button" class="btn btn-outline-secondary btn-sm py-0 preview-template">Preview</button>'
        }
    ];

    const customerColumns = [
        {
            title: '<input type="checkbox" class="select-all-customers" title="Select all customers" aria-label="Select all customers">',
            data: null,
            orderable: false,
            searchable: false,
            width: "5%",
            render: (data, type, row) => `<input type="checkbox" class="select-customer"${selectedCustomersRef.current.has(row.id) ? " checked" : ""}>`
        },
        {
            title: "Customer",
            data: null,
            render: (data, type, row) => {
                const name = escapeHtml(`${row.firstName ?? ""} ${row.lastName ?? ""}`.trim());
                const email = escapeHtml(row.mailAddress);
                if (type !== "display") return `${name} ${email}`;
                return `<div class="fw-semibold">${name}</div><div class="text-muted font-size-12px">${email}</div>`;
            }
        }
    ];

    const handleAdd = async () => {
        if (!selectedTemplateId || selectedCustomerIds.length === 0) {
            setAddError("Select a mail template and at least one customer.");
            return;
        }
        setSaving(true);
        try {
            const payload = {
                schedulerTemplateId: Number(templateId),
                mailTemplateId: selectedTemplateId,
                customerIds: selectedCustomerIds,
                active: editTarget ? editTarget.active : true
            };
            if (editTarget) {
                await updateSchedulerMail(editTarget.id, payload);
            } else {
                await createSchedulerMail(payload);
            }
            setAddOpen(false);
            setNotice({
                type: "success",
                message: editTarget ? "Scheduled mail updated successfully." : "Scheduled mail added successfully."
            });
            await loadMails();
        } catch (err) {
            setAddError(err.message || "Failed to save scheduled mail.");
        } finally {
            setSaving(false);
        }
    };

    const loadMails = useCallback(async () => {
        setError("");
        try {
            const data = await getSchedulerMailsByTemplate(templateId);
            setMails(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "Failed to load scheduled mails.");
        }
    }, [templateId]);

    useEffect(() => {
        loadMails();
    }, [loadMails]);

    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(() => setNotice(null), 4000);
        return () => clearTimeout(timer);
    }, [notice]);

    const handleStatusToggle = async (mail) => {
        try {
            await updateSchedulerMail(mail.id, {
                schedulerTemplateId: Number(templateId),
                mailTemplateId: mail.mailTemplateEntity?.id,
                active: !mail.active
            });
            await loadMails();
            setNotice({
                type: "success",
                message: `"${mail.mailTemplateEntity?.templateName}" ${mail.active ? "deactivated" : "activated"} successfully.`
            });
        } catch (err) {
            setNotice({ type: "danger", message: err.message || "Failed to change status." });
        }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await deleteSchedulerMail(deleteTarget.id);
            setDeleteTarget(null);
            await loadMails();
            setNotice({ type: "success", message: "Scheduled mail deleted successfully." });
        } catch (err) {
            setNotice({ type: "danger", message: err.message || "Failed to delete scheduled mail." });
            setDeleteTarget(null);
        } finally {
            setDeleting(false);
        }
    };

    const columns = [
        {
            title: "Action",
            data: null,
            orderable: false,
            searchable: false,
            className: "action-column",
            width: "3%",
            render: () => `
                <div class="d-flex justify-content-center">
                    <button type="button" class="btn btn-sm edit-mail p-0" title="Edit scheduled mail" aria-label="Edit scheduled mail">
                        <img src="/images/edit.png" alt="" width="12" height="12">
                    </button>
                    <button type="button" class="btn btn-sm delete-mail p-0" title="Delete scheduled mail" aria-label="Delete scheduled mail">
                        <img src="/images/trash.png" alt="" width="12" height="12">
                    </button>
                </div>
            `
        },
        { title: "Mail Template", data: "mailTemplateEntity.templateName", width: "16%" },
        {
            title: "Recipients",
            data: "recipients",
            width: "22%",
            render: (data, type) => {
                const names = Array.isArray(data) ? data.map((r) => String(r).trim()) : [];
                if (type !== "display") return names.join(", ");
                return renderRecipients(names, false);
            }
        },
        
        { title: "Scheduled By", data: "scheduledBy", width: "12%" },
        {
            title: "Last Updated",
            data: "lastUpdatedAt",
            width: "14%",
            render: (data, type) => (type === "display" ? formatDateTime(data) : data)
        },
        {
            title: "Status",
            data: "status",
            width: "9%",
            render: (data) => escapeHtml(data ?? "")
        },
        {
            title: "Message",
            data: "message",
            width: "20%",
            render: (data) => escapeHtml(data ?? "")
        },
        {
            title: "Active",
            data: "active",
            width: "5%",
            render: (data, type) => {
                const isActive = data === true || String(data).toLowerCase() === "true";
                if (type === "sort" || type === "type") return isActive ? 1 : 0;
                const color = isActive ? "#009900" : "#c52a2a";
                const label = isActive ? "Active" : "Inactive";
                return `
                    <span class="d-flex justify-content-center align-items-center w-100">
                        <i class="bi bi-circle-fill status-toggle" style="color: ${color}; cursor: pointer;" title="${label}" aria-label="${label}"></i>
                    </span>
                `;
            }
        }
    ];

    return (
        <div className="container-fluid users-page py-1">
            <div className="d-flex justify-content-between align-items-center mb-1">
                <Breadcrumb items={[
                    { label: "Report Scheduler", path: "/admin/reportscheduler" },
                    { label: "Scheduled Mails" }
                ]} />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openAddModal()}>
                    <i className="bi bi-plus-lg me-1"></i>
                    Add New Scheduled Mail
                </button>
            </div>
            <hr className="mt-0 mb-1" />

            {error && <div className="alert alert-danger py-2">{error}</div>}
            {notice && (
                <div className="position-fixed top-0 start-50 translate-middle-x mt-3" style={{ zIndex: 2000 }}>
                    <div className={`alert alert-${notice.type} py-2 w-auto shadow mb-0`} role="alert">{notice.message}</div>
                </div>
            )}

            <div className="table-responsive">
                <DataTable
                    data={mails}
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
                        order: [[1, "asc"]],
                        createdRow: function (row, rowData) {
                            row.dataset.id = rowData.id;
                            row.querySelectorAll(".edit-mail, .delete-mail")
                                .forEach((button) => { button.dataset.id = rowData.id; });
                            const recipientsCell = row.querySelector(".recipients-toggle")?.parentElement;
                            if (recipientsCell) {
                                const names = rowData.recipients.map((r) => String(r).trim());
                                let expanded = false;
                                recipientsCell.addEventListener("click", (event) => {
                                    if (!event.target.closest(".recipients-toggle")) return;
                                    expanded = !expanded;
                                    recipientsCell.innerHTML = renderRecipients(names, expanded);
                                });
                            }
                            row.querySelector(".edit-mail")
                                ?.addEventListener("click", () => openAddModal(rowData));
                            row.querySelector(".delete-mail")
                                ?.addEventListener("click", () => setDeleteTarget(rowData));
                            row.querySelector(".status-toggle")
                                ?.addEventListener("click", () => handleStatusToggle(rowData));
                        },
                        language: {
                            search: "Search:",
                            lengthMenu: "Record to display _MENU_",
                            emptyTable: "No scheduled mails found",
                            zeroRecords: "No matching scheduled mails found"
                        }
                    }}
                />
            </div>

            {addOpen && (
                <div className="modal-backdrop-custom" role="dialog" aria-modal="true">
                    <div className="modal-custom-dialog" style={{ width: "70%" }}>
                        <div className="modal-custom-header">
                            <h5>{editTarget ? "Edit Scheduled Mail" : "Add New Scheduled Mail"}</h5>
                        </div>
                        <div className="modal-custom-body" style={{ overflow: "auto" }}>
                            {addError && <div className="alert alert-danger py-2">{addError}</div>}
                            {addLoading ? "Loading..." : (
                                <div className="row">
                                    <div className="col-6 border-end">
                                        <h6>1. Select Mail Template (Choose One)</h6>
                                        <DataTable
                                            data={templates}
                                            columns={templateColumns}
                                            className="display table table-bordered table-hover"
                                            options={{
                                                pageLength: 5,
                                                lengthChange: false,
                                                autoWidth: false,
                                                order: [[1, "asc"]],
                                                createdRow: (row, rowData) => {
                                                    row.style.cursor = "pointer";
                                                    row.addEventListener("click", (event) => {
                                                        if (event.target.closest(".preview-template")) {
                                                            setPreviewTemplate(rowData);
                                                            return;
                                                        }
                                                        const input = row.querySelector("input");
                                                        if (event.target !== input) input.checked = true;
                                                        selectedTemplateRef.current = rowData.id;
                                                        setSelectedTemplateId(rowData.id);
                                                    });
                                                },
                                                language: { search: "Search:", emptyTable: "No mail templates found", zeroRecords: "No matching templates found" }
                                            }}
                                        />
                                    </div>
                                    <div className="col-6">
                                        <h6>2. Select Customers (Choose Multiple)</h6>
                                        <div className="d-flex gap-2 mb-2">
                                            <select
                                                className="form-select form-select-sm"
                                                aria-label="Filter by dynamic attribute"
                                                value={attributeFilter.name}
                                                onChange={(e) => setAttributeFilter({ name: e.target.value, value: "" })}>
                                                <option value="">All attributes</option>
                                                {attributeDefinitions.map((d) => {
                                                    const name = d.attributeName ?? d.name;
                                                    return <option key={d.id ?? name} value={name}>{name}</option>;
                                                })}
                                            </select>
                                            <select
                                                className="form-select form-select-sm"
                                                aria-label="Filter by attribute value"
                                                value={attributeFilter.value}
                                                disabled={!attributeFilter.name}
                                                onChange={(e) => setAttributeFilter((prev) => ({ ...prev, value: e.target.value }))}>
                                                <option value="">All values</option>
                                                {attributeValueOptions.map((v) => <option key={v} value={v}>{v}</option>)}
                                            </select>
                                        </div>
                                        <DataTable
                                            data={filteredCustomers}
                                            columns={customerColumns}
                                            className="display table table-bordered table-hover"
                                            options={{
                                                pageLength: 5,
                                                lengthChange: false,
                                                autoWidth: false,
                                                order: [[1, "asc"]],
                                                createdRow: (row, rowData) => {
                                                    row.style.cursor = "pointer";
                                                    row.addEventListener("click", (event) => {
                                                        const input = row.querySelector("input");
                                                        if (event.target !== input) input.checked = !input.checked;
                                                        if (input.checked) selectedCustomersRef.current.add(rowData.id);
                                                        else selectedCustomersRef.current.delete(rowData.id);
                                                        commitSelection();
                                                        syncSelectAll(new DT.Api(row.closest("table")));
                                                    });
                                                },
                                                initComplete: function () {
                                                    const api = this.api();
                                                    api.column(0).header().querySelector(".select-all-customers")
                                                        ?.addEventListener("change", (event) => handleSelectAll(api, event.target.checked));
                                                },
                                                drawCallback: function () {
                                                    syncSelectAll(this.api());
                                                },
                                                language: { search: "Search:", emptyTable: "No customers found", zeroRecords: "No matching customers found" }
                                            }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="modal-custom-footer d-flex justify-content-end gap-2 p-3">
                            <button type="button" className="btn btn-outline-secondary" onClick={() => setAddOpen(false)} disabled={saving}>
                                Cancel
                            </button>
                            <button type="button" className="btn btn-primary" onClick={handleAdd} disabled={saving || addLoading}>
                                {saving ? "Saving..." : (editTarget ? "Update Scheduled Mail" : "Schedule Mail")}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {previewTemplate && (
                <div className="modal-backdrop-custom" style={{ zIndex: 2100 }} role="dialog" aria-modal="true">
                    <div className="modal-custom-dialog">
                        <div className="modal-custom-header d-flex justify-content-between align-items-start">
                            <div>
                                <h5 className="mb-0">{previewTemplate.templateName}</h5>
                                {previewTemplate.subject && <small className="text-muted">Subject: {previewTemplate.subject}</small>}
                            </div>
                            <button type="button" className="btn-close" aria-label="Close" onClick={() => setPreviewTemplate(null)}></button>
                        </div>
                        <div className="modal-custom-body p-0" style={{ height: "60vh" }}>
                            <iframe
                                title={`Preview of ${previewTemplate.templateName}`}
                                style={{ width: "100%", height: "100%", border: "none" }}
                                srcDoc={buildPreviewHtml(previewTemplate.body, previewTemplate.isHtml)}
                                sandbox=""
                            />
                        </div>
                        <div className="modal-custom-footer d-flex justify-content-end p-3">
                            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setPreviewTemplate(null)}>Close</button>
                        </div>
                    </div>
                </div>
            )}

            {deleteTarget && (
                <div className="modal-backdrop-custom" role="dialog" aria-modal="true">
                    <div className="modal-custom-dialog">
                        <div className="modal-custom-header">
                            <h5>Delete Scheduled Mail</h5>
                        </div>
                        <div className="modal-custom-body">
                            Are you sure you want to delete the scheduled mail <strong>{deleteTarget.mailTemplateEntity?.templateName}</strong>?
                        </div>
                        <div className="modal-custom-footer d-flex justify-content-end gap-2 p-3">
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={() => setDeleteTarget(null)}
                                disabled={deleting}>
                                Cancel
                            </button>
                            <button type="button" className="btn btn-outline-danger" onClick={handleDelete} disabled={deleting}>
                                {deleting ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Scheduler;
