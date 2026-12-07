import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
    getCustomAttributeDefinitions,
    updateCustomAttributeDefinition
} from "../service/customerService";
import Breadcrumb from "../layouts/Breadcrumb";
import "../css/dynamicAttributeDetails.css";

const isStatusActive = (status) =>
    status === true ||
    status === 1 ||
    status === "1" ||
    String(status).toLowerCase() === "true" ||
    String(status).toLowerCase() === "active";

const getDropdownValueLabel = (value) =>
    value && typeof value === "object" ? value.optionValue : value;

const getAttributePayload = (attribute) => ({
    id: attribute.id,
    attributeName: attribute.attributeName ?? "",
    attributeType: attribute.attributeType ?? "",
    status: isStatusActive(attribute.status),
    order: Number(attribute.order ?? 0),
    values: (Array.isArray(attribute.values) ? attribute.values : [])
        .map(getDropdownValueLabel)
        .filter((value) => value != null)
        .map(String)
});

const arePayloadsEqual = (left, right) =>
    JSON.stringify(left) === JSON.stringify(right);

function DynamicAttributeDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [attribute, setAttribute] = useState(null);
    const [originalAttribute, setOriginalAttribute] = useState(null);
    const [newDropdownValue, setNewDropdownValue] = useState("");
    const [editingIndex, setEditingIndex] = useState(null);
    const [editingValue, setEditingValue] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const lastSavedPayloadRef = useRef(null);
    const saveQueueRef = useRef(Promise.resolve());

    useEffect(() => {
        const fetchAttribute = async () => {
            try {
                const response = await getCustomAttributeDefinitions();
                const definitions = Array.isArray(response) ? response : response.data ?? [];
                const found = definitions.find((definition) => String(definition.id) === id);

                if (!found) {
                    setError("Custom attribute not found.");
                    return;
                }

                const normalized = {
                    ...found,
                    values: Array.isArray(found.values) ? [...found.values] : [],
                    isMandatory: found.isMandatory ?? found.mandatory ?? false
                };
                lastSavedPayloadRef.current = getAttributePayload(normalized);
                setAttribute(normalized);
                setOriginalAttribute(normalized);
            } catch (fetchError) {
                console.error(fetchError);
                setError("Failed to load custom attribute.");
            } finally {
                setLoading(false);
            }
        };

        fetchAttribute();
    }, [id]);

    const saveAttribute = (payload) => {
        const saveOperation = saveQueueRef.current.then(async () => {
            if (arePayloadsEqual(payload, lastSavedPayloadRef.current)) {
                return;
            }

            setSaving(true);
            setError("");
            setSuccessMessage("");
            try {
                const response = await updateCustomAttributeDefinition(payload.id, payload);
                lastSavedPayloadRef.current = payload;
                setSuccessMessage(response?.message ?? "");
            } catch (saveError) {
                console.error(saveError);
                setError(saveError.message || "Failed to save this attribute.");
                throw saveError;
            } finally {
                setSaving(false);
            }
        });

        saveQueueRef.current = saveOperation.catch(() => {});
        return saveOperation;
    };

    const handleAddDropdownValue = () => {
        const value = newDropdownValue.trim();

        if (!value || attribute.values.some((existing) => getDropdownValueLabel(existing) === value)) {
            return;
        }

        setAttribute((previous) => ({
            ...previous,
            values: [...previous.values, { optionValue: value }]
        }));
        setNewDropdownValue("");
    };

    const handleDeleteDropdownValue = (index) => {
        setAttribute((previous) => ({
            ...previous,
            values: previous.values.filter((_value, valueIndex) => valueIndex !== index)
        }));
    };

    const handleSaveDropdownValue = (index) => {
        const value = editingValue.trim();
        if (!value || attribute.values.some((existing, valueIndex) =>
            valueIndex !== index && getDropdownValueLabel(existing) === value
        )) {
            return;
        }

        setAttribute((previous) => ({
            ...previous,
            values: previous.values.map((existing, valueIndex) => {
                if (valueIndex !== index) {
                    return existing;
                }
                return existing && typeof existing === "object"
                    ? { ...existing, optionValue: value }
                    : value;
            })
        }));
        setEditingIndex(null);
        setEditingValue("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();

        try {
            await saveQueueRef.current;
            await saveAttribute(getAttributePayload(attribute));
        } catch (saveError) {
            setError(saveError.message || "Failed to save this attribute.");
        }
    };

    const handleClear = () => {
        setAttribute({ ...originalAttribute, values: [...originalAttribute.values] });
        setNewDropdownValue("");
        setEditingIndex(null);
        setEditingValue("");
        setError("");
    };

    const setBooleanField = (field, value) => {
        setAttribute((previous) => ({ ...previous, [field]: value }));
    };

    if (loading) {
        return <div className="container-fluid text-center mt-4">Loading attribute...</div>;
    }

    if (error && !attribute) {
        return (
            <div className="container-fluid">
                <div className="alert alert-danger mt-3 attribute-error-message">{error}</div>
                <button type="button" className="btn btn-outline-secondary" onClick={() => navigate("/admin/dynamicAttributes")}>
                    Back
                </button>
            </div>
        );
    }

    return (
        <div className="container-fluid dynamic-attribute-details py-2">
            <div className="mb-2 pb-2 border-bottom">
                <Breadcrumb items={[
                    { label: "Administration" },
                    { label: "Customer" },
                    { label: "Dynamic Attributes", path: "/admin/dynamicAttributes" },
                    { label: "Edit Attribute" }
                ]} />
            </div>
            {error && <div className="alert alert-danger attribute-error-message" role="alert">{error}</div>}
            {successMessage && <div className="alert alert-success attribute-success-message" role="status">{successMessage}</div>}

            <form onSubmit={handleSubmit}>
                <p className="text-muted small mb-2" role="status">
                    Click SAVE to save your changes.
                </p>
                <div className="attribute-form-row">
                    <label htmlFor="attributeName">Attribute Name<span className="required-marker">*</span></label>
                    <div className="attribute-field attribute-name-field">
                            <input
                                id="attributeName"
                                className="form-control"
                                maxLength={100}
                                value={attribute.attributeName ?? ""}
                                onChange={(event) => setAttribute((previous) => ({
                                    ...previous,
                                    attributeName: event.target.value
                                }))}
                                required
                            />
                            <span className="attribute-limit">#100</span>
                    </div>
                </div>

                <div className="attribute-form-row">
                    <label htmlFor="attributeType">Field Type<span className="required-marker">*</span></label>
                    <div className="attribute-field">
                        <div className="attribute-type-value" id="attributeType"> {String(attribute.attributeType).toUpperCase() === "DROPDOWN" ? "DROPDOWN" : "TEXT"} </div>
                    </div>
                </div>

                {String(attribute.attributeType).toUpperCase() === "DROPDOWN" && (
                    <div className="attribute-form-row attribute-options-row">
                        <label htmlFor="newDropdownValue">Attribute Option</label>
                        <div className="attribute-field">
                            <div className="attribute-option-entry">
                                    <input
                                        id="newDropdownValue"
                                        className="form-control"
                                        maxLength={100}
                                        value={newDropdownValue}
                                        onChange={(event) => setNewDropdownValue(event.target.value)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") {
                                                event.preventDefault();
                                                handleAddDropdownValue();
                                            }
                                        }}
                                    />
                                    <button type="button" className="btn btn-primary" onClick={handleAddDropdownValue}>
                                        ADD
                                    </button>
                            </div>
                            <span className="attribute-limit option-limit">#100</span>
                            <div className="attribute-options-table">
                                <div className="attribute-options-heading"><span>Actions</span><span>Name</span></div>
                                {attribute.values.map((value, index) => (
                                    <div className="attribute-option-row" key={`${value?.id ?? getDropdownValueLabel(value)}-${index}`}>
                                        <div className="attribute-option-actions">
                                            {editingIndex === index ? (
                                                <>
                                                    <button type="button" className="icon-action" title="Save option" aria-label="Save option" onClick={() => handleSaveDropdownValue(index)}>
                                                        <i className="bi bi-check-lg" />
                                                    </button>
                                                    <button type="button" className="icon-action" title="Cancel edit" aria-label="Cancel edit" onClick={() => { setEditingIndex(null); setEditingValue(""); }}>
                                                        <i className="bi bi-x-lg" />
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button type="button" className="icon-action" title={`Edit ${getDropdownValueLabel(value)}`} aria-label={`Edit ${getDropdownValueLabel(value)}`} onClick={() => { setEditingIndex(index); setEditingValue(getDropdownValueLabel(value)); }}>
                                                        <i className="bi bi-pencil-square" />
                                                    </button>
                                                    <button type="button" className="icon-action" title={`Delete ${getDropdownValueLabel(value)}`} aria-label={`Delete ${getDropdownValueLabel(value)}`} onClick={() => handleDeleteDropdownValue(index)}>
                                                        <i className="bi bi-trash" />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                        {editingIndex === index ? (
                                            <input className="form-control option-edit-input" value={editingValue} maxLength={100} onChange={(event) => setEditingValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); handleSaveDropdownValue(index); } }} autoFocus />
                                        ) : <span>{getDropdownValueLabel(value)}</span>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                <div className="attribute-form-row">
                    <span className="attribute-label">Is Active</span>
                    <div className="attribute-field attribute-radio-group">
                        <label><input type="radio" name="active" checked={isStatusActive(attribute.status)} onChange={() => setBooleanField("status", true)} /> Yes</label>
                        <label><input type="radio" name="active" checked={!isStatusActive(attribute.status)} onChange={() => setBooleanField("status", false)} /> No</label>
                    </div>
                </div>

                <div className="attribute-form-actions">
                    <button type="button" className="btn btn-secondary" onClick={handleClear}>CLEAR</button>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                        {saving ? "SAVING..." : "SAVE"}
                    </button>
                </div>
            </form>
        </div>
    );
}

export default DynamicAttributeDetails;