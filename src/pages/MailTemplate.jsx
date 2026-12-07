import { useEffect, useState, useMemo } from "react";
import {
    getMailTemplates,
    createMailTemplate,
    updateMailTemplate,
    deleteMailTemplate
} from "../service/mailTemplateService";
import Breadcrumb from "../layouts/Breadcrumb";
import "../css/mailTemplate.css";

const escapeHtml = (text) => {
    if (!text) return "";
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
};

const generatePreviewHtml = (body, isHtml) => {
    const content = isHtml
        ? (body || '<p style="color:#94a3b8;font-style:italic;">No content provided</p>')
        : `<pre style="font-family: inherit; white-space: pre-wrap; margin: 0; word-break: break-word;">${escapeHtml(body || "No content provided")}</pre>`;

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body {
      margin: 0;
      padding: 12px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      color: #1e293b;
      background-color: #ffffff;
      word-break: break-word;
    }
    * { box-sizing: border-box; }
    h1, h2, h3, h4, h5, h6 { margin-top: 0; }
    p { margin-bottom: 8px; }
    img { max-width: 100%; height: auto; }
    table { max-width: 100%; border-collapse: collapse; }
    a { color: #2563eb; }
  </style>
</head>
<body>
  ${content}
</body>
</html>`;
};

const formatDate = (dateString) => {
    if (!dateString) return "";
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;
        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    } catch {
        return dateString;
    }
};

const initialFormState = {
    templateName: "",
    subject: "",
    isHtml: true,
    body: "<h1>Hello {{name}}</h1>\n<p>Your message goes here.</p>"
};

function MailTemplate() {
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");

    // Modal state for Add/Edit
    const [modalOpen, setModalOpen] = useState(false);
    const [editingTemplateId, setEditingTemplateId] = useState(null);
    const [formData, setFormData] = useState(initialFormState);
    const [formErrors, setFormErrors] = useState({});
    const [saving, setSaving] = useState(false);

    // Delete confirmation state
    const [deleteModal, setDeleteModal] = useState({
        isOpen: false,
        template: null,
        deleting: false
    });

    // Full preview modal state
    const [previewModal, setPreviewModal] = useState({
        isOpen: false,
        template: null
    });

    useEffect(() => {
        let isMounted = true;
        getMailTemplates()
            .then((data) => {
                if (isMounted) {
                    setTemplates(Array.isArray(data) ? data : []);
                    setLoading(false);
                }
            })
            .catch((err) => {
                if (isMounted) {
                    console.error("Failed to load mail templates:", err);
                    setError(err.message || "Failed to load mail templates from server.");
                    setLoading(false);
                }
            });
        return () => {
            isMounted = false;
        };
    }, []);

    const handleRefresh = async () => {
        try {
            setLoading(true);
            setError("");
            const data = await getMailTemplates();
            setTemplates(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Failed to load mail templates:", err);
            setError(err.message || "Failed to load mail templates from server.");
        } finally {
            setLoading(false);
        }
    };

    const showSuccess = (msg) => {
        setSuccessMessage(msg);
        setTimeout(() => {
            setSuccessMessage("");
        }, 3500);
    };

    // Filtered templates list
    const filteredTemplates = useMemo(() => {
        return templates.filter((template) => {
            const matchesSearch =
                (template.templateName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                (template.subject || "").toLowerCase().includes(searchTerm.toLowerCase());

            if (!matchesSearch) return false;

            if (typeFilter === "html") return !!template.isHtml;
            if (typeFilter === "text") return !template.isHtml;

            return true;
        });
    }, [templates, searchTerm, typeFilter]);

    // Open Modal for Create
    const handleOpenCreateModal = () => {
        setEditingTemplateId(null);
        setFormData(initialFormState);
        setFormErrors({});
        setModalOpen(true);
    };

    // Open Modal for Edit
    const handleOpenEditModal = (template) => {
        setEditingTemplateId(template.id);
        setFormData({
            templateName: template.templateName || "",
            subject: template.subject || "",
            isHtml: template.isHtml ?? true,
            body: template.body || ""
        });
        setFormErrors({});
        setModalOpen(true);
    };

    const handleCloseModal = () => {
        if (saving) return;
        setModalOpen(false);
        setEditingTemplateId(null);
        setFormErrors({});
    };

    const validateForm = () => {
        const errors = {};
        if (!formData.templateName.trim()) {
            errors.templateName = "Template name is required";
        }
        if (!formData.subject.trim()) {
            errors.subject = "Subject is required";
        }
        if (!formData.body.trim()) {
            errors.body = "Template body is required";
        }
        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;

        try {
            setSaving(true);
            const payload = {
                templateName: formData.templateName.trim(),
                subject: formData.subject.trim(),
                isHtml: !!formData.isHtml,
                body: formData.body
            };

            if (editingTemplateId) {
                payload.id = editingTemplateId;
                const updated = await updateMailTemplate(editingTemplateId, payload);
                setTemplates((prev) =>
                    prev.map((t) => (t.id === editingTemplateId ? { ...t, ...updated } : t))
                );
                showSuccess("Mail template updated successfully!");
            } else {
                const created = await createMailTemplate(payload);
                setTemplates((prev) => [created, ...prev]);
                showSuccess("Mail template created successfully!");
            }

            handleCloseModal();
        } catch (err) {
            console.error("Failed to save template:", err);
            setFormErrors({ submit: err.message || "Failed to save template. Please try again." });
        } finally {
            setSaving(false);
        }
    };

    // Delete flow
    const handleOpenDeleteConfirm = (template) => {
        setDeleteModal({
            isOpen: true,
            template,
            deleting: false
        });
    };

    const handleCloseDeleteConfirm = () => {
        if (deleteModal.deleting) return;
        setDeleteModal({ isOpen: false, template: null, deleting: false });
    };

    const handleConfirmDelete = async () => {
        const template = deleteModal.template;
        if (!template) return;

        try {
            setDeleteModal((prev) => ({ ...prev, deleting: true }));
            await deleteMailTemplate(template.id);
            setTemplates((prev) => prev.filter((t) => t.id !== template.id));
            showSuccess(`Template "${template.templateName}" deleted successfully!`);
            handleCloseDeleteConfirm();
        } catch (err) {
            console.error("Failed to delete template:", err);
            setError(err.message || "Failed to delete template. Make sure server DELETE endpoint is active.");
            handleCloseDeleteConfirm();
        }
    };

    return (
        <div className="container-fluid mail-template-page py-3">
            {/* Page Header */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <div>
                    <Breadcrumb items={[{ label: "Administration" }, { label: "Mail Templates" }]} />
                    
                </div>

                <div className="d-flex align-items-center gap-2">
                    <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={handleRefresh}
                        disabled={loading}
                        title="Refresh templates">
                        <i className={`bi bi-arrow-clockwise me-1 ${loading ? "spin" : ""}`}></i>
                        Refresh
                    </button>
                    <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleOpenCreateModal}>
                        <i className="bi bi-plus-lg me-1"></i>
                        Add Template
                    </button>
                </div>
            </div>
            <hr className="mt-0" />

            {/* Flash Messages */}
            {successMessage && (
                <div
                    className="alert alert-success alert-dismissible fade show shadow-sm py-2 px-3 mb-3"
                    role="alert">
                    <i className="bi bi-check-circle-fill me-2"></i>
                    {successMessage}
                    <button
                        type="button"
                        className="btn-close py-2"
                        aria-label="Close"
                        onClick={() => setSuccessMessage("")}></button>
                </div>
            )}

            {error && (
                <div
                    className="alert alert-danger alert-dismissible fade show shadow-sm py-2 px-3 mb-3"
                    role="alert">
                    <i className="bi bi-exclamation-triangle-fill me-2"></i>
                    {error}
                    <button
                        type="button"
                        className="btn-close py-2"
                        aria-label="Close"
                        onClick={() => setError("")}></button>
                </div>
            )}

            {/* Filter and Search Bar */}
            <div className="card shadow-sm border-0 mb-4 bg-light-subtle">
                <div className="card-body py-2 px-3">
                    <div className="row g-2 align-items-center">
                        <div className="col-12 col-md-5">
                            <div className="input-group input-group-sm">
                                <span className="input-group-text bg-white text-muted">
                                    <i className="bi bi-search"></i>
                                </span>
                                <input
                                    type="text"
                                    className="form-control"
                                    placeholder="Search by template name or subject..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                                {searchTerm && (
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary"
                                        onClick={() => setSearchTerm("")}>
                                        <i className="bi bi-x"></i>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="col-6 col-md-3">
                            <div className="btn-group btn-group-sm w-100" role="group">
                                <button
                                    type="button"
                                    className={`btn ${typeFilter === "all" ? "btn-secondary" : "btn-outline-secondary"}`}
                                    onClick={() => setTypeFilter("all")}>
                                    All ({templates.length})
                                </button>
                                <button
                                    type="button"
                                    className={`btn ${typeFilter === "html" ? "btn-secondary" : "btn-outline-secondary"}`}
                                    onClick={() => setTypeFilter("html")}>
                                    HTML
                                </button>
                                <button
                                    type="button"
                                    className={`btn ${typeFilter === "text" ? "btn-secondary" : "btn-outline-secondary"}`}
                                    onClick={() => setTypeFilter("text")}>
                                    Plain
                                </button>
                            </div>
                        </div>

                        <div className="col-6 col-md-4 text-end text-muted small">
                            Showing {filteredTemplates.length} of {templates.length} templates
                        </div>
                    </div>
                </div>
            </div>

            {/* Loading State */}
            {loading && (
                <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                        <span className="visually-hidden">Loading templates...</span>
                    </div>
                    <div className="text-muted mt-2 small">Loading mail templates...</div>
                </div>
            )}

            {/* Empty State */}
            {!loading && filteredTemplates.length === 0 && (
                <div className="empty-state-box">
                    <i className="bi bi-envelope-paper empty-state-icon"></i>
                    <h5 className="fw-semibold text-dark mb-1">No templates found</h5>
                    <p className="text-muted small mb-3">
                        {searchTerm || typeFilter !== "all"
                            ? "No templates match your search or filter criteria."
                            : "No email templates have been created yet."}
                    </p>
                    <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleOpenCreateModal}>
                        <i className="bi bi-plus-lg me-1"></i>
                        Add New Template
                    </button>
                </div>
            )}

            {/* Grid of Mail Templates with Iframe Previews */}
            {!loading && filteredTemplates.length > 0 && (
                <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
                    {filteredTemplates.map((template) => (
                        <div className="col" key={template.id}>
                            <div className="mail-template-card shadow-sm">
                                {/* Card Header */}
                                <div className="card-header d-flex justify-content-between align-items-start gap-2">
                                    <div className="overflow-hidden">
                                        <h3
                                            className="template-title"
                                            title={template.templateName}>
                                            {template.templateName}
                                        </h3>
                                        <div
                                            className="template-subject"
                                            title={`Subject: ${template.subject}`}>
                                            <i className="bi bi-envelope-fill me-1 text-secondary"></i>
                                            {template.subject}
                                        </div>
                                    </div>

                                    <span
                                        className={`badge ${template.isHtml ? "bg-primary-subtle text-primary border border-primary-subtle" : "bg-secondary-subtle text-secondary border border-secondary-subtle"}`}>
                                        {template.isHtml ? "HTML" : "TEXT"}
                                    </span>
                                </div>

                                {/* Iframe Preview */}
                                <div className="preview-wrapper">
                                    <iframe
                                        title={`Preview of ${template.templateName}`}
                                        className="preview-iframe"
                                        srcDoc={generatePreviewHtml(template.body, template.isHtml)}
                                        sandbox="allow-same-origin"
                                        loading="lazy"
                                    />
                                </div>

                                {/* Card Footer with Actions */}
                                <div className="card-footer d-flex justify-content-between align-items-center gap-2">
                                    <div className="metadata-text">
                                        <div>
                                            <i className="bi bi-person me-1"></i>
                                            {template.createdBy?.username || "Admin"}
                                        </div>
                                        {template.createdAt && (
                                            <div>
                                                <i className="bi bi-calendar3 me-1"></i>
                                                {formatDate(template.createdAt)}
                                            </div>
                                        )}
                                    </div>

                                    <div className="d-flex align-items-center gap-1">
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-secondary py-1 px-2"
                                            title="Full preview"
                                            onClick={() => setPreviewModal({ isOpen: true, template })}>
                                            <i className="bi bi-arrows-fullscreen"></i>
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-primary py-1 px-2"
                                            title="Edit template"
                                            onClick={() => handleOpenEditModal(template)}>
                                            <i className="bi bi-pencil-square me-1"></i>
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-danger py-1 px-2"
                                            title="Delete template"
                                            onClick={() => handleOpenDeleteConfirm(template)}>
                                            <i className="bi bi-trash3 me-1"></i>
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create / Edit Modal */}
            {modalOpen && (
                <div className={`modal-backdrop-custom${editingTemplateId ? " modal-edit-fullscreen" : ""}`} role="dialog" aria-modal="true">
                    <div className={`modal-custom-dialog${editingTemplateId ? " modal-edit-fullscreen" : ""}`}>
                        <div className="modal-custom-header">
                            <h5>
                                <i className={`bi ${editingTemplateId ? "bi-pencil-square" : "bi-plus-circle"} me-2 text-primary`}></i>
                                {editingTemplateId ? "Edit Mail Template" : "Add New Mail Template"}
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={handleCloseModal}
                                disabled={saving}></button>
                        </div>

                        <form onSubmit={handleFormSubmit} noValidate>
                            <div className="modal-custom-body">
                                {formErrors.submit && (
                                    <div className="alert alert-danger py-2 mb-3" role="alert">
                                        {formErrors.submit}
                                    </div>
                                )}

                                <div className="row g-3">
                                    {/* Left Side: Form Fields */}
                                    <div className="col-12 col-lg-6">
                                        <div className="mb-2">
                                            <label className="form-label fw-semibold small mb-1" htmlFor="templateName">
                                                Template Name <span className="text-danger">*</span>
                                            </label>
                                            <input
                                                id="templateName"
                                                type="text"
                                                className={`form-control form-control-sm ${formErrors.templateName ? "is-invalid" : ""}`}
                                                placeholder="e.g. Account Creation"
                                                value={formData.templateName}
                                                onChange={(e) =>
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        templateName: e.target.value
                                                    }))
                                                }
                                            />
                                            {formErrors.templateName && (
                                                <div className="invalid-feedback">
                                                    {formErrors.templateName}
                                                </div>
                                            )}
                                        </div>

                                        <div className="mb-2">
                                            <label className="form-label fw-semibold small mb-1" htmlFor="subject">
                                                Subject <span className="text-danger">*</span>
                                            </label>
                                            <input
                                                id="subject"
                                                type="text"
                                                className={`form-control form-control-sm ${formErrors.subject ? "is-invalid" : ""}`}
                                                placeholder="e.g. Account Created Successfully"
                                                value={formData.subject}
                                                onChange={(e) =>
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        subject: e.target.value
                                                    }))
                                                }
                                            />
                                            {formErrors.subject && (
                                                <div className="invalid-feedback">
                                                    {formErrors.subject}
                                                </div>
                                            )}
                                        </div>

                                        <div className="mb-2">
                                            <label className="form-label fw-semibold small mb-1">
                                                Format Type
                                            </label>
                                            <div className="d-flex align-items-center gap-3">
                                                <div className="form-check form-check-inline mb-0">
                                                    <input
                                                        className="form-check-input"
                                                        type="radio"
                                                        name="isHtml"
                                                        id="formatHtml"
                                                        checked={!!formData.isHtml}
                                                        onChange={() =>
                                                            setFormData((prev) => ({ ...prev, isHtml: true }))
                                                        }
                                                    />
                                                    <label className="form-check-label small" htmlFor="formatHtml">
                                                        HTML Template
                                                    </label>
                                                </div>
                                                <div className="form-check form-check-inline mb-0">
                                                    <input
                                                        className="form-check-input"
                                                        type="radio"
                                                        name="isHtml"
                                                        id="formatText"
                                                        checked={!formData.isHtml}
                                                        onChange={() =>
                                                            setFormData((prev) => ({ ...prev, isHtml: false }))
                                                        }
                                                    />
                                                    <label className="form-check-label small" htmlFor="formatText">
                                                        Plain Text
                                                    </label>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mb-1">
                                            <div className="d-flex justify-content-between align-items-center mb-1">
                                                <label className="form-label fw-semibold small mb-0" htmlFor="templateBody">
                                                    Template Body <span className="text-danger">*</span>
                                                </label>
                                                <span className="text-muted" style={{ fontSize: "11px" }}>
                                                    Supports placeholders like {"{{name}}"}
                                                </span>
                                            </div>
                                            <textarea
                                                id="templateBody"
                                                rows={10}
                                                className={`form-control form-control-sm font-monospace ${formErrors.body ? "is-invalid" : ""}`}
                                                placeholder={
                                                    formData.isHtml
                                                        ? "<h1>Hello {{name}}</h1>\n<p>Your content here</p>"
                                                        : "Hello {{name}},\nYour content here"
                                                }
                                                value={formData.body}
                                                onChange={(e) =>
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        body: e.target.value
                                                    }))
                                                }
                                                style={{ fontSize: "12px" }}
                                            />
                                            {formErrors.body && (
                                                <div className="invalid-feedback">
                                                    {formErrors.body}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right Side: Live Iframe Preview */}
                                    <div className="col-12 col-lg-6">
                                        <div className="d-flex justify-content-between align-items-center mb-1">
                                            <label className="form-label fw-semibold small mb-0">
                                                <i className="bi bi-eye me-1 text-primary"></i>
                                                Live Preview
                                            </label>
                                            <span className="badge bg-light text-dark border">
                                                {formData.isHtml ? "HTML" : "TEXT"}
                                            </span>
                                        </div>

                                        <div className="border rounded p-2 bg-light mb-2">
                                            <div className="text-truncate small fw-semibold text-dark">
                                                Subject: {formData.subject || "(No subject)"}
                                            </div>
                                        </div>

                                        <div className="modal-preview-box">
                                            <iframe
                                                title="Template Live Preview"
                                                srcDoc={generatePreviewHtml(formData.body, formData.isHtml)}
                                                sandbox="allow-same-origin"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="modal-custom-footer">
                                <button
                                    type="button"
                                    className="btn btn-outline-secondary btn-sm"
                                    onClick={handleCloseModal}
                                    disabled={saving}>
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary btn-sm"
                                    disabled={saving}>
                                    {saving && (
                                        <span
                                            className="spinner-border spinner-border-sm me-1"
                                            role="status"
                                            aria-hidden="true"></span>
                                    )}
                                    {editingTemplateId ? "Save Changes" : "Create Template"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteModal.isOpen && (
                <div className="modal-backdrop-custom" role="dialog" aria-modal="true">
                    <div className="modal-custom-dialog modal-sm-dialog">
                        <div className="modal-custom-header">
                            <h5 className="text-danger">
                                <i className="bi bi-exclamation-triangle-fill me-2"></i>
                                Confirm Deletion
                            </h5>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={handleCloseDeleteConfirm}
                                disabled={deleteModal.deleting}></button>
                        </div>

                        <div className="modal-custom-body py-3">
                            <p className="mb-2">
                                Are you sure you want to delete the template:
                            </p>
                            <div className="p-2 bg-light border rounded fw-semibold text-dark mb-2">
                                {deleteModal.template?.templateName}
                            </div>
                            <small className="text-muted">
                                This action cannot be undone. Scheduled mails relying on this template may be affected.
                            </small>
                        </div>

                        <div className="modal-custom-footer">
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={handleCloseDeleteConfirm}
                                disabled={deleteModal.deleting}>
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={handleConfirmDelete}
                                disabled={deleteModal.deleting}>
                                {deleteModal.deleting && (
                                    <span
                                        className="spinner-border spinner-border-sm me-1"
                                        role="status"
                                        aria-hidden="true"></span>
                                )}
                                Delete Template
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Full Preview Modal */}
            {previewModal.isOpen && previewModal.template && (
                <div className="modal-backdrop-custom" role="dialog" aria-modal="true">
                    <div className="modal-custom-dialog">
                        <div className="modal-custom-header">
                            <div>
                                <h5 className="mb-0">{previewModal.template.templateName}</h5>
                                <small className="text-muted">
                                    Subject: {previewModal.template.subject}
                                </small>
                            </div>
                            <button
                                type="button"
                                className="btn-close"
                                aria-label="Close"
                                onClick={() => setPreviewModal({ isOpen: false, template: null })}></button>
                        </div>

                        <div className="modal-custom-body p-0" style={{ height: "65vh" }}>
                            <iframe
                                title={`Full Preview of ${previewModal.template.templateName}`}
                                style={{ width: "100%", height: "100%", border: "none" }}
                                srcDoc={generatePreviewHtml(
                                    previewModal.template.body,
                                    previewModal.template.isHtml
                                )}
                                sandbox="allow-same-origin"
                            />
                        </div>

                        <div className="modal-custom-footer">
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                onClick={() => setPreviewModal({ isOpen: false, template: null })}>
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default MailTemplate;