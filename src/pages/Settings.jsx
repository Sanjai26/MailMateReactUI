import { useEffect, useState } from "react";
import Breadcrumb from "../layouts/Breadcrumb";
import { Modal } from "react-bootstrap";
import { getSettings, saveSettings, sendTestMail } from "../service/settingsService";
import "./Settings.css";

const initialSettings = {
    senderEmail: "info@ajaipixel.com",
    host: "smtpout.secureserver.net",
    port: "465",
    username: "info@ajaipixel.com",
    password: "",
};

const settingNames = {
    senderEmail: "mailmate.smtp.email",
    host: "mailmate.smtp.host",
    port: "mailmate.smtp.port",
    username: "mailmate.smtp.username",
    password: "mailmate.smtp.password",
    security: "mailmate.smtp.security",
    auth: "mailmate.smtp.auth",
};

const initialOriginalValues = {
    [settingNames.senderEmail]: initialSettings.senderEmail,
    [settingNames.host]: initialSettings.host,
    [settingNames.port]: initialSettings.port,
    [settingNames.username]: initialSettings.username,
    [settingNames.security]: "SSL",
    [settingNames.auth]: "false",
};

function Settings() {
    const [settings, setSettings] = useState(initialSettings);
    const [security, setSecurity] = useState("SSL");
    const [authEnabled, setAuthEnabled] = useState(false);
    const [originalValues, setOriginalValues] = useState(initialOriginalValues);
    const [isSaving, setIsSaving] = useState(false);
    const [showTestDialog, setShowTestDialog] = useState(false);
    const [toMail, setToMail] = useState("");
    const [recipients, setRecipients] = useState([]);
    const [testError, setTestError] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("info");

    useEffect(() => {
        let isMounted = true;

        getSettings()
            .then((response) => {
                if (!Array.isArray(response)) {
                    throw new Error("Settings response must be an array.");
                }

                const values = new Map(
                    response
                        .filter(
                            (setting) =>
                                setting &&
                                typeof setting.propertyName === "string" &&
                                typeof setting.propertyValue === "string",
                        )
                        .map(({ propertyName, propertyValue }) => [propertyName, propertyValue]),
                );
                const loadedValues = {
                    ...initialOriginalValues,
                    ...Object.fromEntries(values),
                };
                delete loadedValues[settingNames.password];

                if (!isMounted) {
                    return;
                }

                setOriginalValues(loadedValues);
                setSettings((current) => ({
                    ...current,
                    senderEmail: loadedValues[settingNames.senderEmail],
                    host: loadedValues[settingNames.host],
                    port: loadedValues[settingNames.port],
                    username: loadedValues[settingNames.username],
                    password: "",
                }));

                const savedSecurity = values.get(settingNames.security);
                if (["SSL", "STARTTLS", "None"].includes(savedSecurity)) {
                    setSecurity(savedSecurity);
                }
                setAuthEnabled(values.get(settingNames.auth) === "true");
            })
            .catch((error) => {
                if (isMounted) {
                    setMessageType("error");
                    setMessage(`Unable to load sender settings: ${error.message}`);
                }
            });

        return () => {
            isMounted = false;
        };
    }, []);

    const updateSetting = (event) => {
        const { name, value } = event.target;
        setSettings((current) => ({ ...current, [name]: value }));
        setMessage("");
        setMessageType("info");
    };

    const closeTestDialog = () => {
        if (isSending) {
            return;
        }
        setShowTestDialog(false);
        setToMail("");
        setRecipients([]);
        setTestError("");
    };

    const addRecipient = () => {
        const email = toMail.trim();
        if (!email) {
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setTestError("Enter a valid email address.");
            return;
        }
        if (!recipients.includes(email)) {
            setRecipients((current) => [...current, email]);
        }
        setToMail("");
        setTestError("");
    };

    const handleSendTestMail = async () => {
        const email = toMail.trim();
        const targets = email && !recipients.includes(email) ? [...recipients, email] : recipients;
        if (targets.length === 0) {
            setTestError("Add at least one recipient.");
            return;
        }

        setIsSending(true);
        setTestError("");
        const failures = [];
        for (const target of targets) {
            try {
                await sendTestMail(target);
            } catch (error) {
                failures.push(`${target}: ${error.message}`);
            }
        }
        setIsSending(false);

        if (failures.length > 0) {
            setTestError(failures.join("; "));
            setRecipients(targets.filter((target) => failures.some((failure) => failure.startsWith(`${target}:`))));
            setToMail("");
            return;
        }

        setShowTestDialog(false);
        setToMail("");
        setRecipients([]);
        setMessageType("success");
        setMessage(`Test email sent successfully to ${targets.join(", ")}`);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        const changedSettings = [
            { propertyName: settingNames.senderEmail, propertyValue: settings.senderEmail },
            { propertyName: settingNames.host, propertyValue: settings.host },
            { propertyName: settingNames.port, propertyValue: settings.port },
            { propertyName: settingNames.username, propertyValue: settings.username },
            { propertyName: settingNames.security, propertyValue: security },
            { propertyName: settingNames.auth, propertyValue: String(authEnabled) },
        ].filter(({ propertyName, propertyValue }) => originalValues[propertyName] !== propertyValue);

        if (settings.password) {
            changedSettings.push({
                propertyName: settingNames.password,
                propertyValue: settings.password,
            });
        }

        if (changedSettings.length === 0) {
            setMessageType("info");
            setMessage("There are no changes to save.");
            return;
        }

        setIsSaving(true);
        setMessage("");
        setMessageType("info");
        try {
            const response = await saveSettings(changedSettings);

            setOriginalValues((current) => ({
                ...current,
                ...Object.fromEntries(
                    changedSettings.map(({ propertyName, propertyValue }) => [propertyName, propertyValue]),
                ),
            }));
            setSettings((current) => ({ ...current, password: "" }));
            setMessageType("success");
            setMessage(
                typeof response?.message === "string" && response.message.trim()
                    ? response.message
                    : "Sender settings saved successfully.",
            );
        } catch (error) {
            setMessageType("error");
            setMessage(`Unable to save sender settings: ${error.message}`);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <main className="settings-page">
            <div className="settings-content">
                <div className="mb-2 border-bottom">
                    <Breadcrumb items={[{ label: "Administration" }, { label: "Settings" }]} />
                </div>
                <section className="sender-settings" aria-labelledby="sender-settings-title">

                    <form className="sender-settings-form" onSubmit={handleSubmit}>
                    <div className="settings-field">
                        <label htmlFor="sender-email">Sender email</label>
                        <input
                            autoComplete="email"
                            id="sender-email"
                            name="senderEmail"
                            onChange={updateSetting}
                            type="email"
                            value={settings.senderEmail}
                        />
                    </div>

                    <div className="settings-host-port">
                        <div className="settings-field">
                            <label htmlFor="sender-host">Host</label>
                            <input
                                autoComplete="url"
                                id="sender-host"
                                name="host"
                                onChange={updateSetting}
                                type="text"
                                value={settings.host}
                            />
                        </div>
                        <div className="settings-field">
                            <label htmlFor="sender-port">Port</label>
                            <input
                                id="sender-port"
                                max="65535"
                                min="1"
                                name="port"
                                onChange={updateSetting}
                                type="number"
                                value={settings.port}
                            />
                        </div>
                    </div>

                    <fieldset className="settings-field">
                        <legend>Security</legend>
                        <div className="settings-radio-group">
                            {["SSL", "STARTTLS", "None"].map((option) => (
                                <label className="settings-radio-option" key={option}>
                                    <input
                                        checked={security === option}
                                        name="security"
                                        onChange={() => {
                                            setSecurity(option);
                                            setMessage("");
                                            setMessageType("info");
                                        }}
                                        type="radio"
                                        value={option}
                                    />
                                    {option}
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <div className="settings-field">
                        <label htmlFor="sender-auth">Authentication enable</label>
                        <input
                            checked={authEnabled}
                            className="settings-checkbox"
                            id="sender-auth"
                            onChange={(event) => {
                                setAuthEnabled(event.target.checked);
                                setMessage("");
                                setMessageType("info");
                            }}
                            type="checkbox"
                        />
                    </div>

                    <div className="settings-field">
                        <label htmlFor="sender-username">Username</label>
                        <input
                            autoComplete="username"
                            id="sender-username"
                            name="username"
                            onChange={updateSetting}
                            type="text"
                            value={settings.username}
                        />
                    </div>

                    <div className="settings-field">
                        <label htmlFor="sender-password">Password (blank keeps current)</label>
                        <input
                            autoComplete="new-password"
                            id="sender-password"
                            name="password"
                            onChange={updateSetting}
                            placeholder="Leave blank to keep current"
                            type="password"
                            value={settings.password}
                        />
                    </div>

                    <div className="settings-footer">
                        <button
                            className="settings-test-button"
                            onClick={() => setShowTestDialog(true)}
                            type="button"
                        >
                            <i className="bi bi-plug" aria-hidden="true" />
                            Test connection
                        </button>
                        <div className="settings-footer-actions">
                            <button className="settings-save-button" disabled={isSaving} type="submit">
                                {isSaving ? "Saving..." : "Save"}
                            </button>
                        </div>
                    </div>
                    </form>
                </section>
            </div>
            <Modal show={showTestDialog} onHide={closeTestDialog} centered>
                <Modal.Header closeButton>
                    <Modal.Title>Test connection</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <label className="form-label" htmlFor="test-to-mail">To mail</label>
                    <input
                        className="form-control"
                        id="test-to-mail"
                        onChange={(event) => {
                            setToMail(event.target.value);
                            setTestError("");
                        }}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                addRecipient();
                            }
                        }}
                        placeholder="recipient@example.com"
                        type="email"
                        value={toMail}
                    />
                    {recipients.length > 0 && (
                        <div className="d-flex flex-wrap gap-2 mt-3">
                            {recipients.map((recipient) => (
                                <span className="badge text-bg-light border d-inline-flex align-items-center gap-2" key={recipient}>
                                    {recipient}
                                    <button
                                        aria-label={`Remove ${recipient}`}
                                        className="btn-close"
                                        onClick={() =>
                                            setRecipients((current) => current.filter((item) => item !== recipient))
                                        }
                                        style={{ fontSize: "8px" }}
                                        type="button"
                                    />
                                </span>
                            ))}
                        </div>
                    )}
                    {testError && <div className="text-danger small mt-2">{testError}</div>}
                </Modal.Body>
                <Modal.Footer>
                    <button className="settings-cancel-button" disabled={isSending} onClick={closeTestDialog} type="button">
                        Cancel
                    </button>
                    <button className="settings-save-button" disabled={isSending} onClick={handleSendTestMail} type="button">
                        {isSending ? "Sending..." : "Send"}
                    </button>
                </Modal.Footer>
            </Modal>
            {message && (
                <div
                    className={`alert alert-${messageType === "error" ? "danger" : messageType === "success" ? "success" : "info"} shadow-sm py-2 px-3 mb-0`}
                    role="alert"
                    style={{
                        position: "fixed",
                        top: "70px",
                        left: "50%",
                        transform: "translateX(-50%)",
                        width: "fit-content",
                        maxWidth: "90vw",
                        zIndex: 2000,
                    }}
                >
                    {message}
                </div>
            )}
        </main>
    );
}

export default Settings;
