import { useEffect, useState } from "react";
import {
    getSchedulerTemplates,
    getTimeZones,
    createSchedulerTemplate,
    updateSchedulerTemplate,
    deleteSchedulerTemplate
} from "../service/schedulerTemplateService";
import { useNavigate } from "react-router-dom";
import Breadcrumb from "../layouts/Breadcrumb";
import DataTable from "datatables.net-react";
import DT from "datatables.net-dt";
import "datatables.net-dt/css/dataTables.dataTables.css";
import "../css/mailTemplate.css";
import "../css/dataTable.css";

DataTable.use(DT);

const FREQUENCIES = ["Daily", "Weekly", "Monthly"];

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const pad = (n) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));
const MONTH_DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));

const toUiFrequency = (frequency) => FREQUENCIES.find(
    (option) => option.toLowerCase() === String(frequency ?? "").toLowerCase()
) ?? "Weekly";

const parseScheduleFields = (template) => {
    const frequency = toUiFrequency(template.frequency);
    const legacyParts = String(template.scheduleDate ?? "").trim().split(/\s+/);
    const scheduleTime = template.scheduleTime ?? legacyParts[legacyParts.length - 1] ?? "";
    const [rawHour, rawMinute] = String(scheduleTime).split(":");
    const hour = HOURS.includes(rawHour) ? rawHour : "00";
    const minute = MINUTES.includes(rawMinute) ? rawMinute : "00";
    const rawDay = frequency === "Weekly"
        ? template.dayOfWeek ?? legacyParts[0]
        : frequency === "Monthly"
            ? template.dayOfMonth ?? legacyParts[0]
            : null;
    const day = frequency === "Weekly"
        ? DAYS.find((option) => option.toLowerCase() === String(rawDay ?? "").toLowerCase()) ?? DAYS[0]
        : frequency === "Monthly" && MONTH_DAYS.includes(String(rawDay))
            ? String(rawDay)
            : "1";

    return { frequency, day, hour, minute };
};

const buildTemplatePayload = ({ scheduleName, frequency, day, hour, minute, timeZoneId, isActive }) => ({
    scheduleName: scheduleName.trim(),
    frequency: frequency.toUpperCase(),
    scheduleTime: `${hour}:${minute}:00`,
    dayOfWeek: frequency === "Weekly" ? day.toUpperCase() : null,
    dayOfMonth: frequency === "Monthly" ? Number(day) : null,
    isActive,
    timeZone: { id: Number(timeZoneId) }
});

const formatSchedule = (template) => {
    if (template.scheduleDate) return template.scheduleDate;
    const { frequency, day, hour, minute } = parseScheduleFields(template);
    const time = `${hour}:${minute}`;
    if (frequency === "Weekly") return `${day} ${time}`;
    if (frequency === "Monthly") return `${day} ${time}`;
    return time;
};

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
}[character]));

const initialFormState = {
    scheduleName: "",
    frequency: "Weekly",
    day: DAYS[0],
    hour: "00",
    minute: "00",
    timeZoneId: "",
    isActive: true
};

function SchedulerTemplate()
{
    const [templates, setTemplates] = useState([]);
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState(null);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState(initialFormState);
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [timeZones, setTimeZones] = useState([]);

    const loadTemplates = async () => {
        setLoading(true);
        setError("");
        try {
            const data = await getSchedulerTemplates();
            setTemplates(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message || "Failed to load scheduler templates.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadTemplates();
    }, []);

    useEffect(() => {
        const loadTimeZones = async () => {
            try {
                const data = await getTimeZones();
                const zones = Array.isArray(data) ? data : data?.data ?? [];
                setTimeZones(zones
                    .filter((zone) => zone.active !== false)
                    .sort((a, b) => String(a.displayName).localeCompare(String(b.displayName))));
            } catch (err) {
                setError(err.message || "Failed to load time zones.");
            }
        };

        loadTimeZones();
    }, []);

    useEffect(() => {
        if (!notice) return undefined;
        const timer = setTimeout(() => setNotice(null), 4000);
        return () => clearTimeout(timer);
    }, [notice]);

    const openCreate = () => {
        setEditingId(null);
        setFormData(initialFormState);
        setFormError("");
        setModalOpen(true);
    };

    const openEdit = (template) => {
        setEditingId(template.id);
        setFormData({
            scheduleName: template.scheduleName || "",
            ...parseScheduleFields(template),
            timeZoneId: (template.timeZoneId ?? template.timeZone?.id) != null ? String(template.timeZoneId ?? template.timeZone?.id) : "",
            isActive: !!template.isActive
        });
        setFormError("");
        setModalOpen(true);
    };

    const closeModal = () => {
        if (saving) return;
        setModalOpen(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.scheduleName.trim()) {
            setFormError("Schedule name is required.");
            return;
        }
        if (!formData.timeZoneId) {
            setFormError("Time zone is required.");
            return;
        }
        const payload = buildTemplatePayload(formData);

        setSaving(true);
        setFormError("");
        try {
            const result = editingId
                ? await updateSchedulerTemplate(editingId, payload)
                : await createSchedulerTemplate(payload);
            setModalOpen(false);
            setNotice({
                type: "success",
                message: result?.message
                    ?? (editingId ? "Scheduler template updated successfully." : "Scheduler template added successfully.")
            });
            await loadTemplates();
        } catch (err) {
            const message = err.message || "Failed to save scheduler template.";
            setFormError(message);
            setNotice({ type: "danger", message });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            const result = await deleteSchedulerTemplate(deleteTarget.id);
            setDeleteTarget(null);
            setNotice({ type: "success", message: result?.message ?? "Scheduler template deleted successfully." });
            await loadTemplates();
        } catch (err) {
            setNotice({ type: "danger", message: err.message || "Failed to delete scheduler template." });
            setDeleteTarget(null);
        } finally {
            setDeleting(false);
        }
    };

    const handleStatusToggle = async (template) => {
        try {
            const timeZoneId = template.timeZoneId ?? template.timeZone?.id;
            const result = await updateSchedulerTemplate(template.id, buildTemplatePayload({
                scheduleName: template.scheduleName,
                ...parseScheduleFields(template),
                timeZoneId: String(timeZoneId),
                isActive: !template.isActive
            }));
            await loadTemplates();
            setNotice({
                type: "success",
                message: result?.message
                    ?? `"${template.scheduleName}" ${template.isActive ? "deactivated" : "activated"} successfully.`
            });
        } catch (err) {
            setNotice({ type: "danger", message: err.message || "Failed to change status." });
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
                    <button type="button" class="btn btn-sm edit-template p-0" title="Edit template" aria-label="Edit template">
                        <img src="/images/edit.png" alt="" width="12" height="12">
                    </button>
                    <button type="button" class="btn btn-sm delete-template p-0" title="Delete template" aria-label="Delete template">
                        <img src="/images/trash.png" alt="" width="12" height="12">
                    </button>
                </div>
            `
        },
        { title: "Schedule Name", data: "scheduleName", width: "25%" },
        {
            title: "Frequency",
            data: "frequency",
            width: "10%",
            render: (data) => toUiFrequency(data)
        },
        {
            title: "Schedule Date",
            data: null,
            width: "15%",
            render: (_data, _type, row) => formatSchedule(row)
        },
        {
            title: "Time Zone",
            data: "timeZoneName",
            width: "20%",
            render: (data) => escapeHtml(data ?? "-")
        },
        {
            title: "Scheduler Count",
            data: "schedulerCount",
            width: "10%",
            render: (data, type) => {
                if (type !== "display") return data;
                return `<button type="button" class="btn  p-0 fw-bold scheduler-count" aria-label="Edit scheduler template">${escapeHtml(data)}</button>`;
            }
        },
        {
            title: "Status",
            data: "isActive",
            width: "3%",
            render: (data, type) => {
                const isActive = data === true || String(data).toLowerCase() === "true";
                if (type === "sort" || type === "type") {
                    return isActive ? 1 : 0;
                }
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
                <Breadcrumb items={[{ label: "Administration" }, { label: "Report Scheduler Template" }]} />
                <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                    <i className="bi bi-plus-lg me-1"></i>
                    Add New Template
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
                    data={templates}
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
                            row.querySelectorAll(".edit-template, .delete-template, .scheduler-count")
                                .forEach((button) => { button.dataset.id = rowData.id; });
                            row.querySelector(".edit-template")
                                ?.addEventListener("click", () => openEdit(rowData));
                            row.querySelector(".delete-template")
                                ?.addEventListener("click", () => setDeleteTarget(rowData));
                            row.querySelector(".scheduler-count")
                                ?.addEventListener("click", () => navigate(`/admin/reportscheduler/${rowData.id}/mails`));
                            row.querySelector(".status-toggle")
                                ?.addEventListener("click", () => handleStatusToggle(rowData));
                        },
                        language: {
                            search: "Search:",
                            lengthMenu: "Record to display _MENU_",
                            emptyTable: loading ? "Loading..." : "No scheduler templates found",
                            zeroRecords: "No matching scheduler templates found"
                        }
                    }}
                />
            </div>

            {modalOpen && (
                <div className="modal-backdrop-custom" role="dialog" aria-modal="true">
                    <div className="modal-custom-dialog">
                        <div className="modal-custom-header">
                            <h5>{editingId ? "Edit Scheduler Template" : "Add New Scheduler Template"}</h5>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={closeModal}
                                disabled={saving}></button>
                        </div>

                        <form onSubmit={handleSubmit} noValidate>
                            <div className="modal-custom-body">
                                {formError && <div className="alert alert-danger py-2">{formError}</div>}
                                <div className="row g-3 align-items-center">
                                    <div className="col-md-4">
                                        <label className="form-label mb-0" htmlFor="scheduleName">Schedule Name</label>
                                    </div>
                                    <div className="col-md-8">
                                        <input
                                            id="scheduleName"
                                            type="text"
                                            className="form-control"
                                            value={formData.scheduleName}
                                            onChange={(e) => setFormData((p) => ({ ...p, scheduleName: e.target.value }))}
                                            disabled={saving} />
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label mb-0" htmlFor="scheduleFrequency">Frequency</label>
                                    </div>
                                    <div className="col-md-8">
                                        <select
                                            id="scheduleFrequency"
                                            className="form-select"
                                            value={formData.frequency}
                                            onChange={(e) => {
                                                const frequency = e.target.value;
                                                setFormData((p) => ({
                                                    ...p,
                                                    frequency,
                                                    day: frequency === "Weekly" ? DAYS[0] : "1"
                                                }));
                                            }}
                                            disabled={saving}>
                                            {FREQUENCIES.map((f) => (
                                                <option key={f} value={f}>{f}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label mb-0" htmlFor="scheduleDate">Schedule Date</label>
                                    </div>
                                    <div className="col-md-8">
                                        <div className="d-flex gap-2">
                                            {formData.frequency === "Weekly" && (
                                                <select
                                                    id="scheduleDate"
                                                    className="form-select"
                                                    value={formData.day}
                                                    onChange={(e) => setFormData((p) => ({ ...p, day: e.target.value }))}
                                                    disabled={saving}>
                                                    {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                                                </select>
                                            )}
                                            {formData.frequency === "Monthly" && (
                                                <select
                                                    id="scheduleDate"
                                                    className="form-select"
                                                    value={formData.day}
                                                    onChange={(e) => setFormData((p) => ({ ...p, day: e.target.value }))}
                                                    disabled={saving}>
                                                    {MONTH_DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                                                </select>
                                            )}
                                            <select
                                                aria-label="Hour"
                                                className="form-select"
                                                value={formData.hour}
                                                onChange={(e) => setFormData((p) => ({ ...p, hour: e.target.value }))}
                                                disabled={saving}>
                                                {HOURS.map((h) => <option key={h} value={h}>{h}</option>)}
                                            </select>
                                            <select
                                                aria-label="Minute"
                                                className="form-select"
                                                value={formData.minute}
                                                onChange={(e) => setFormData((p) => ({ ...p, minute: e.target.value }))}
                                                disabled={saving}>
                                                {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="col-md-4">
                                        <label className="form-label mb-0" htmlFor="scheduleTimeZone">Time Zone</label>
                                    </div>
                                    <div className="col-md-8">
                                        <select
                                            id="scheduleTimeZone"
                                            className="form-select"
                                            value={formData.timeZoneId}
                                            onChange={(e) => setFormData((p) => ({ ...p, timeZoneId: e.target.value }))}
                                            disabled={saving}>
                                            <option value="">Select time zone</option>
                                            {timeZones.map((zone) => (
                                                <option key={zone.id} value={String(zone.id)}>
                                                    {zone.displayName} (UTC{zone.utcOffset})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-4">
                                        <span className="form-label mb-0">Status</span>
                                    </div>
                                    <div className="col-md-8 d-flex gap-3">
                                        <div className="form-check">
                                            <input
                                                className="form-check-input"
                                                type="radio"
                                                name="schedulerStatus"
                                                id="schedulerActive"
                                                checked={formData.isActive}
                                                onChange={() => setFormData((p) => ({ ...p, isActive: true }))}
                                                disabled={saving} />
                                            <label className="form-check-label" htmlFor="schedulerActive">Active</label>
                                        </div>
                                        <div className="form-check">
                                            <input
                                                className="form-check-input"
                                                type="radio"
                                                name="schedulerStatus"
                                                id="schedulerInactive"
                                                checked={!formData.isActive}
                                                onChange={() => setFormData((p) => ({ ...p, isActive: false }))}
                                                disabled={saving} />
                                            <label className="form-check-label" htmlFor="schedulerInactive">Inactive</label>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="modal-custom-footer d-flex justify-content-end gap-2 p-3">
                                <button type="button" className="btn btn-outline-secondary" onClick={closeModal} disabled={saving}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={saving}>
                                    {saving ? "Saving..." : editingId ? "Update" : "Create"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteTarget && (
                <div className="modal-backdrop-custom" role="dialog" aria-modal="true">
                    <div className="modal-custom-dialog">
                        <div className="modal-custom-header">
                            <h5>Delete Scheduler Template</h5>
                        </div>
                        <div className="modal-custom-body">
                            Are you sure you want to delete <strong>{deleteTarget.scheduleName}</strong>?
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

export default SchedulerTemplate;
