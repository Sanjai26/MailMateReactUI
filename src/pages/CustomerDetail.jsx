import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Breadcrumb from "../layouts/Breadcrumb";

import {
    getCustomAttributeDefinitions,
    getUserById,
    getUsers,
    updateCustomer,
    createCustomer
} from "../service/customerService";
import "../css/common.css";

const isDropdownAttribute = (attribute) =>
    String(attribute?.attributeType ?? attribute?.type).toUpperCase() === "DROPDOWN";

const getDropdownOptions = (attribute) =>
    Array.isArray(attribute?.values)
        ? attribute.values
        : Array.isArray(attribute?.options)
            ? attribute.options
            : [];

const getDropdownOptionId = (option) =>
    option && typeof option === "object" ? option.id : option;

const getDropdownOptionLabel = (option) =>
    option && typeof option === "object" ? option.optionValue : option;

const getDropdownOptionForValue = (options, value) =>
    options.find((option) =>
        String(getDropdownOptionId(option)) === String(value) ||
        String(getDropdownOptionLabel(option)) === String(value)
    );

const getCustomerAttributeName = (attribute) =>
    attribute?.name ?? attribute?.attributeName;

const MAX_FLAT_ATTRIBUTES = 5;

const sortDefinitions = (definitions) =>
    (Array.isArray(definitions) ? definitions : [])
        .map((definition, index) => ({ definition, index }))
        .sort((a, b) =>
            (Number(a.definition.order) || a.index) - (Number(b.definition.order) || b.index))
        .map(({ definition }) => definition);

// The backend stores values in flat attribute1..attribute5 columns, ordered like the definitions.
const getFlatAttributeSlot = (name, definitions) => {
    const slot = sortDefinitions(definitions).findIndex(
        (item) => (item.attributeName ?? item.name) === name
    );
    return slot >= 0 && slot < MAX_FLAT_ATTRIBUTES ? slot + 1 : null;
};

const normalizeCustomerAttributes = (attributes, definitions, customer = {}) => {
    const existingAttributes = Array.isArray(attributes)
        ? attributes.filter((attribute) => attribute && typeof attribute === "object")
        : [];
    if (existingAttributes.length > 0) {
        return existingAttributes
            .map((attribute) => {
                const name = getCustomerAttributeName(attribute);
                return name == null
                    ? null
                    : {
                        ...attribute,
                        name,
                        value: attribute.value ?? attribute.attributeValue ?? ""
                    };
            })
            .filter(Boolean);
    }

    return sortDefinitions(definitions)
        .map((definition, index) => {
            const name = definition.attributeName ?? definition.name;
            return name == null
                ? null
                : { name, value: customer[`attribute${index + 1}`] ?? "" };
        })
        .filter(Boolean);
};

function CustomerDetail() {

    const { id } = useParams();
    const navigate = useNavigate();
    const isNew = !id || id === "new";

    const [customer, setCustomer] = useState({
        firstName: "",
        lastName: "",
        mailAddress: "",
        phoneNumber: "",
        active: false
    });

    const [loading, setLoading] = useState(!isNew);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [attributeDefinitions, setAttributeDefinitions] = useState([]);


    useEffect(() => {

        console.debug("[CustomerDetail] Initializing page", { id, isNew });

        if (isNew) {

            const fetchAttributeNames = async () => {

                try {

                    console.debug("[CustomerDetail] Loading attribute definitions for new customer");
                    const [users, definitionsResponse] = await Promise.all([
                        getUsers(),
                        getCustomAttributeDefinitions()
                    ]);
                    const definitions = Array.isArray(definitionsResponse)
                        ? definitionsResponse
                        : definitionsResponse.data ?? [];

                    const userWithAttributes =
                        users.find((user) => user.attributes?.length > 0);

                    const attributes =
                        (userWithAttributes?.attributes || []).map((attribute) => ({
                            name: attribute.name,
                            value: ""
                        }));

                    setAttributeDefinitions(definitions);
                    setCustomer((previous) => ({
                        ...previous,
                        attributes
                    }));

                    console.debug("[CustomerDetail] Initialized customer attributes", {
                        attributeCount: attributes.length
                    });

                } catch (error) {
                    console.error(error);
                }
            };

            fetchAttributeNames();

            return;
        }

        const fetchCustomer = async () => {

            try {

                setLoading(true);
                setError("");

                console.debug("[CustomerDetail] Loading customer", { id });
                const [data, definitionsResponse] = await Promise.all([
                    getUserById(id),
                    getCustomAttributeDefinitions()
                ]);
                const definitions = Array.isArray(definitionsResponse)
                    ? definitionsResponse
                    : definitionsResponse.data ?? [];

                setCustomer({
                    ...data,
                    attributes: normalizeCustomerAttributes(data.attributes, definitions, data)
                });
                setAttributeDefinitions(definitions);
                console.debug("[CustomerDetail] Customer loaded", { id });

            } catch (error) {

                console.error(error);
                setError("Failed to load customer.");

            } finally {

                setLoading(false);
            }
        };

        fetchCustomer();

    }, [id, isNew]);


    const handleChange = (e) => {

        const { name, value, type, checked } = e.target;

        setCustomer((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));
    };


    const handleAttributeChange = (index, value) => {

        setCustomer((previous) => {

            const attributes = [...(previous.attributes || [])];

            attributes[index] = {
                ...attributes[index],
                value
            };

            return {
                ...previous,
                attributes
            };
        });
    };


    const handleSubmit = async (e) => {

        e.preventDefault();

        try {

            setSaving(true);
            setError("");

            console.debug("[CustomerDetail] Saving customer", {
                id: isNew ? null : id,
                mode: isNew ? "create" : "update"
            });

            const resolvedAttributes = (customer.attributes || []).map((attribute) => {
                    const definition = attributeDefinitions.find(
                        (item) => item.attributeName === attribute.name || item.name === attribute.name
                    );
                    if (!isDropdownAttribute(attribute) && !isDropdownAttribute(definition)) {
                        return attribute;
                    }

                    const options = getDropdownOptions(attribute).length > 0
                        ? getDropdownOptions(attribute)
                        : getDropdownOptions(definition);
                    const selectedOption = getDropdownOptionForValue(options, attribute.value);

                    return selectedOption
                        ? { ...attribute, value: getDropdownOptionId(selectedOption) }
                        : attribute;
                });

            const customerToSave = { ...customer, attributes: resolvedAttributes };
            for (let slot = 1; slot <= MAX_FLAT_ATTRIBUTES; slot++) {
                customerToSave[`attribute${slot}`] = null;
            }
            resolvedAttributes.forEach((attribute) => {
                const slot = getFlatAttributeSlot(attribute.name, attributeDefinitions);
                if (slot) {
                    const value = attribute.value;
                    customerToSave[`attribute${slot}`] =
                        value === "" || value == null ? null : String(value);
                }
            });

            if (isNew) {
                await createCustomer(customerToSave);
            } else {
                await updateCustomer(id, customerToSave);
            }

            console.debug("[CustomerDetail] Customer saved", {
                id: isNew ? null : id,
                mode: isNew ? "create" : "update"
            });
            navigate("/admin/customers");

        } catch (error) {

            console.error(error);
            setError("Failed to save customer.");

        } finally {

            setSaving(false);
        }
    };


    if (loading) {

        return (
            <div className="container-fluid customer-detail-page">
                <div className="d-flex justify-content-center align-items-center" style={{ minHeight: "200px" }}>
                    <div className="spinner-border text-primary" role="status" aria-hidden="true"></div>
                    <span className="ms-3 text-muted">Loading customer...</span>
                </div>
            </div>
        );
    }


    return (

        <div className="container-fluid customer-detail-page py-2">

            <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-2 pb-2 border-bottom">

                <div>
                    <Breadcrumb items={[
                        { label: "Administration" },
                        { label: "Users", path: "/admin/customers" },
                        { label: isNew ? "Add Customer" : "Edit Customer" }
                    ]} />
                </div>

                <span className={`badge rounded-pill px-2 py-1 ${customer.active ? "bg-success" : "bg-secondary"}`}>
                    {customer.active ? "Active" : "Inactive"}
                </span>

            </div>


            {error && (
                <div className="alert alert-danger" role="alert">
                    {error}
                </div>
            )}


            <form onSubmit={handleSubmit} noValidate>

                <div className="card shadow-sm border-0 mb-2">
                    <h6 className="card-header bg-white fw-semibold text-start py-1 mb-0">
                        Basic Information
                    </h6>
                    <div className="card-body py-2">

                        <div className="row g-2">

                            <div className="col-12 col-md-6">
                                <label className="form-label mb-0" htmlFor="firstName">
                                    First Name
                                </label>
                                <input
                                    id="firstName"
                                    name="firstName"
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={customer.firstName ?? ""}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-12 col-md-6">
                                <label className="form-label mb-0" htmlFor="lastName">
                                    Last Name
                                </label>
                                <input
                                    id="lastName"
                                    name="lastName"
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={customer.lastName ?? ""}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-12 col-md-6">
                                <label className="form-label mb-0" htmlFor="mailAddress">
                                    Email
                                </label>
                                <input
                                    id="mailAddress"
                                    name="mailAddress"
                                    type="email"
                                    className="form-control form-control-sm"
                                    value={customer.mailAddress ?? ""}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-12 col-md-6">
                                <label className="form-label mb-0" htmlFor="phoneNumber">
                                    Phone
                                </label>
                                <input
                                    id="phoneNumber"
                                    name="phoneNumber"
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={customer.phoneNumber ?? ""}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-12">
                                <fieldset className="customer-active-radio-group">
                                    <legend>Active</legend>
                                    <label>
                                        <input
                                            type="radio"
                                            name="active"
                                            checked={!!customer.active}
                                            onChange={() => setCustomer((previous) => ({ ...previous, active: true }))}
                                        />
                                        Yes
                                    </label>
                                    <label>
                                        <input
                                            type="radio"
                                            name="active"
                                            checked={!customer.active}
                                            onChange={() => setCustomer((previous) => ({ ...previous, active: false }))}
                                        />
                                        No
                                    </label>
                                </fieldset>
                            </div>

                        </div>

                    </div>
                </div>


                <div className="card shadow-sm border-0 mb-2">
                    <h6 className="card-header bg-white fw-semibold text-start py-1 mb-0">
                        Attributes
                    </h6>
                    <div className="card-body py-2">

                        {(!customer.attributes || customer.attributes.length === 0) ? (

                            <div className="text-muted fst-italic">
                                No user attributes available.
                            </div>

                        ) : (

                            <div className="row g-2">

                                {customer.attributes.map((attribute, index) => {
                                    const definition = attributeDefinitions.find(
                                        (item) => item.attributeName === attribute.name || item.name === attribute.name
                                    );
                                    const dropdownAttribute = isDropdownAttribute(attribute) || isDropdownAttribute(definition);
                                    const dropdownOptions = getDropdownOptions(attribute).length > 0
                                        ? getDropdownOptions(attribute)
                                        : getDropdownOptions(definition);
                                    const selectedOption = getDropdownOptionForValue(dropdownOptions, attribute.value);
                                    const dropdownValue = selectedOption
                                        ? String(getDropdownOptionId(selectedOption) ?? "")
                                        : String(attribute.value ?? "");

                                    return (

                                    <div className="col-12 col-md-6" key={attribute.name ?? index}>

                                        <label
                                            className="form-label mb-0"
                                            htmlFor={`attribute-${index}`}>

                                            {attribute.name}

                                        </label>

                                        {dropdownAttribute ? (
                                            <select
                                                id={`attribute-${index}`}
                                                className="form-select form-select-sm"
                                                value={dropdownValue}
                                                onChange={(e) => {
                                                    const option = getDropdownOptionForValue(dropdownOptions, e.target.value);
                                                    handleAttributeChange(
                                                        index,
                                                        option && typeof option === "object" ? option.id : e.target.value
                                                    );
                                                }}>
                                                <option value="">Select {attribute.name}</option>
                                                {dropdownOptions.map((option, optionIndex) => (
                                                    <option
                                                        key={getDropdownOptionId(option) ?? `${getDropdownOptionLabel(option)}-${optionIndex}`}
                                                        value={getDropdownOptionId(option) ?? ""}>
                                                        {getDropdownOptionLabel(option)}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                id={`attribute-${index}`}
                                                type="text"
                                                className="form-control form-control-sm"
                                                value={attribute.value ?? ""}
                                                onChange={(e) =>
                                                    handleAttributeChange(index, e.target.value)
                                                }
                                            />
                                        )}

                                    </div>
                                    );
                                })}

                            </div>
                        )}

                    </div>
                </div>


                <div className="d-flex justify-content-end gap-2">

                    <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary px-3"
                        onClick={() => navigate("/admin/customers")}>

                        Cancel

                    </button>

                    <button
                        type="submit"
                        className="btn btn-sm btn-primary px-3"
                        disabled={saving}>

                        {saving ? "Saving..." : "Save"}

                    </button>

                </div>

            </form>

        </div>
    );
}

export default CustomerDetail;
