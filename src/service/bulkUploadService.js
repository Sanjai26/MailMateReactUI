import { apiFetch, downloadFile, uploadFile } from "./api";

export const uploadBulkFile = (file) => uploadFile("/api/bulk-upload", file);

export const getBulkUploads = () => apiFetch("/api/bulk-upload");

export const downloadBulkUploadResult = (id, originalName) =>
    downloadFile(`/api/bulk-upload/${id}/result`, `result_${originalName ?? id}`);
