import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Breadcrumb from "../layouts/Breadcrumb";
import { downloadFile } from "../service/api";
import { downloadBulkUploadResult, getBulkUploads, uploadBulkFile } from "../service/bulkUploadService";
import "../css/bulkUpload.css";

const formatDate = (value) => (value ? new Date(value).toLocaleString() : "");

function BulkUpload() {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [template, setTemplate] = useState("Blank Template");
    const [search, setSearch] = useState("");
    const [message, setMessage] = useState("");

    const [uploads, setUploads] = useState([]);
    const [records, setRecords] = useState(200);
    const [loading, setLoading] = useState(false);

    const loadUploads = useCallback(async () => {
        setLoading(true);
        try {
            setUploads((await getBulkUploads()) ?? []);
        } catch (error) {
            setMessage(error.message || "Failed to load bulk uploads.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadUploads();
    }, [loadUploads]);

    const filteredHistory = uploads
        .filter((item) =>
            Object.values(item).some((value) =>
                String(value ?? "").toLowerCase().includes(search.toLowerCase())
            )
        )
        .slice(0, records);

    const handleUpload = async () => {
        if (!selectedFile) {
            setMessage("Please choose an Excel file to upload.");
            return;
        }
        try {
            await uploadBulkFile(selectedFile);
            setMessage(`${selectedFile.name} uploaded successfully.`);
            setSelectedFile(null);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
            await loadUploads();
        } catch (error) {
            setMessage(error.message || "Failed to upload the file.");
        }
    };

    const handleResultDownload = async (item) => {
        try {
            await downloadBulkUploadResult(item.id, item.originalName);
        } catch (error) {
            setMessage(error.message || "Failed to download the result file.");
        }
    };

    const handleDownload = async () => {
        try {
            if (template === "Existing Data Template") {
                await downloadFile("/api/user-bulk-upload-data-template", "user-bulk-upload-data-template.xlsx");
            } else {
                await downloadFile("/api/user-bulk-upload-blank-template", "user-bulk-upload-blank-template.xlsx");
            }
            setMessage("");
        } catch (error) {
            setMessage(error.message || "Failed to download the template.");
        }
    };

    return (
        <div className="bulk-upload-page">
            <header className="bulk-upload-header">
                <Breadcrumb items={[
                    { label: "Administration" },
                    { label: "Customer", path: "/admin/customers" },
                    { label: "Customer Bulk Upload" }
                ]} />
                <button type="button" className="bulk-upload-back" onClick={() => navigate("/admin/customers")}>
                    BACK
                </button>
            </header>

            <section className="bulk-upload-controls">
                <div className="bulk-upload-file-row">
                    <label htmlFor="bulk-upload-file">Upload File</label>
                    <div className="bulk-upload-file-input">
                        <input
                            ref={fileInputRef}
                            id="bulk-upload-file"
                            type="file"
                            accept=".xls,.xlsx,.csv"
                            onChange={(event) => {
                                setSelectedFile(event.target.files?.[0] ?? null);
                                setMessage("");
                            }}
                        />
                    </div>
                    <button type="button" className="btn btn-primary bulk-upload-button" onClick={handleUpload}>
                        UPLOAD
                    </button>
                    <i className="bi bi-info-circle-fill bulk-upload-info" title="Upload an Excel template file" aria-label="Upload information" />
                </div>

                <div className="bulk-upload-template-row">
                    <span><strong>Click here</strong> to download an excel template to make bulk changes to users configuration</span>
                    <select value={template} onChange={(event) => setTemplate(event.target.value)} aria-label="Excel template">
                        <option>Blank Template</option>
                        <option>Existing Data Template</option>
                    </select>
                    <button
                        type="button"
                        className="bulk-upload-download"
                        onClick={handleDownload}
                    >
                        <i className="bi bi-download" aria-hidden="true" />
                    </button>
                </div>
            </section>

            <section className="bulk-upload-history">
                <div className="bulk-upload-refresh-row">
                    <button type="button" className="btn btn-primary bulk-upload-refresh" onClick={loadUploads} disabled={loading}>
                        REFRESH
                    </button>
                </div>
                <div className="bulk-upload-history-toolbar">
                    <label htmlFor="bulk-upload-records">Records to display</label>
                    <select id="bulk-upload-records" value={records} onChange={(event) => setRecords(Number(event.target.value))}>
                        <option>50</option>
                        <option>100</option>
                        <option>200</option>
                    </select>
                    <label htmlFor="bulk-upload-search">Search</label>
                    <input id="bulk-upload-search" value={search} onChange={(event) => setSearch(event.target.value)} />
                </div>

                <div className="table-responsive">
                    <table className="table table-bordered bulk-upload-table">
                        <thead>
                            <tr>
                                <th aria-label="Delete" className="bulk-upload-icon-column" />
                                <th>Uploaded By</th>
                                <th>Uploaded At <i className="bi bi-caret-down-fill" aria-hidden="true" /></th>
                                <th>Status</th>
                                <th>Started At</th>
                                <th>Completed At</th>
                                <th aria-label="Attachment" className="bulk-upload-icon-column" />
                            </tr>
                        </thead>
                        <tbody>
                            {filteredHistory.length === 0 && (
                                <tr><td colSpan={7} className="text-center">{loading ? "Loading..." : "No uploads found"}</td></tr>
                            )}
                            {filteredHistory.map((item) => (
                                <tr key={item.id}>
                                    <td className="text-center"><button type="button" className="bulk-upload-icon-button" aria-label={`Delete upload ${item.id}`}><i className="bi bi-trash3" /></button></td>
                                    <td>{item.createdBy}</td>
                                    <td>{formatDate(item.createdAt)}</td>
                                    <td className={`bulk-upload-status ${String(item.status ?? "").toLowerCase()}`}>{item.status}</td>
                                    <td>{formatDate(item.startedAt)}</td>
                                    <td>{formatDate(item.completedAt)}</td>
                                    <td className="text-center">
                                        {item.resultFileName && (
                                            <button type="button" className="bulk-upload-icon-button" aria-label={`Download result ${item.id}`} onClick={() => handleResultDownload(item)}><i className="bi bi-paperclip" /></button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}

export default BulkUpload;
