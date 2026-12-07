import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  listEmailsRequest,
  markEmailRepliedRequest,
  sendEmailsRequest,
  updateDraftRequest,
} from "../Api/Api.jsx";

const STATUS_TABS = ["", "DRAFT", "QUEUED", "SENT", "FAILED", "REPLIED"];

export default function Mail() {
  const location = useLocation();
  const createdCount = location.state?.createdCount;

  const [emails, setEmails] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedDraftIds, setSelectedDraftIds] = useState([]);
  const [sending, setSending] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(
    createdCount
      ? `Generated ${createdCount} AI email draft(s). Review, edit, or send them below.`
      : ""
  );

  const loadEmails = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const data = await listEmailsRequest(statusFilter);
        setEmails(data.emails || []);
      } catch (err) {
        setError(err.message || "Failed to load emails.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    let active = true;
    async function fetchEmails() {
      try {
        const data = await listEmailsRequest(statusFilter);
        if (active) setEmails(data.emails || []);
      } catch (err) {
        if (active) setError(err.message || "Failed to load emails.");
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchEmails();
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const hasQueued = useMemo(
    () => emails.some((e) => e.status === "QUEUED"),
    [emails]
  );

  useEffect(() => {
    if (!hasQueued) return undefined;
    const timer = setInterval(() => {
      loadEmails(true);
    }, 5000);
    return () => clearInterval(timer);
  }, [hasQueued, loadEmails]);

  const draftEmails = useMemo(
    () => emails.filter((e) => e.status === "DRAFT"),
    [emails]
  );

  const toggleSelectDraft = (id) => {
    setSelectedDraftIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllDrafts = () => {
    setSelectedDraftIds(draftEmails.map((d) => d._id));
  };

  const startEditing = (email) => {
    setError("");
    setEditingId(email._id);
    setEditSubject(email.subject || "");
    setEditBody(email.body || "");
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditSubject("");
    setEditBody("");
  };

  const handleSaveDraft = async (id) => {
    if (!editSubject.trim() || !editBody.trim()) {
      setError("Subject and body cannot be empty.");
      return;
    }
    setError("");
    setSuccess("");
    setSavingEdit(true);
    try {
      const data = await updateDraftRequest(id, {
        subject: editSubject.trim(),
        body: editBody.trim(),
      });
      setEmails((prev) =>
        prev.map((item) =>
          item._id === id
            ? { ...item, subject: data.email.subject, body: data.email.body }
            : item
        )
      );
      setEditingId(null);
      setSuccess("Draft updated.");
    } catch (err) {
      setError(err.message || "Failed to update draft.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSend = async (idsToSend) => {
    if (!idsToSend.length) return;
    setError("");
    setSuccess("");
    setSending(true);
    try {
      const data = await sendEmailsRequest(idsToSend);
      const count = data.queued?.length || idsToSend.length;
      setSuccess(`Queued ${count} email(s) for sending.`);
      setSelectedDraftIds((prev) => prev.filter((id) => !idsToSend.includes(id)));
      await loadEmails(true);
    } catch (err) {
      setError(err.message || "Failed to queue emails.");
    } finally {
      setSending(false);
    }
  };

  const handleMarkReplied = async (id) => {
    setError("");
    setSuccess("");
    try {
      await markEmailRepliedRequest(id);
      setEmails((prev) =>
        prev.map((item) =>
          item._id === id ? { ...item, status: "REPLIED" } : item
        )
      );
      setSuccess("Email marked as REPLIED.");
    } catch (err) {
      setError(err.message || "Failed to update email status.");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Mail Outreach</h1>
          <p className="page-subtitle">
            Review AI-generated drafts, edit subjects/bodies, queue emails for sending, and track replies.
          </p>
        </div>

        <div className="row-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadEmails(false)}
            disabled={loading}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={selectedDraftIds.length === 0 || sending}
            onClick={() => handleSend(selectedDraftIds)}
          >
            {sending ? "Queueing..." : `Send Selected (${selectedDraftIds.length})`}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="row-actions">
            {STATUS_TABS.map((status) => (
              <button
                key={status || "ALL"}
                type="button"
                className={`btn btn-sm ${
                  statusFilter === status ? "btn-primary" : "btn-secondary"
                }`}
                onClick={() => {
                  setSelectedDraftIds([]);
                  setLoading(true);
                  setStatusFilter(status);
                }}
              >
                {status || "ALL"}
              </button>
            ))}
          </div>

          {draftEmails.length > 0 && (
            <div className="row-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={selectAllDrafts}
              >
                Select All Drafts ({draftEmails.length})
              </button>
              {selectedDraftIds.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedDraftIds([])}
                >
                  Clear Selection
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <p className="muted">Loading outreach emails...</p>
        ) : emails.length === 0 ? (
          <div className="empty-state">
            <p style={{ marginTop: 0 }}>
              No emails found{statusFilter ? ` with status ${statusFilter}` : ""}.
            </p>
            <Link to="/people" className="btn btn-primary">
              Select People to Draft Emails
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {emails.map((email) => {
              const contact = email.contactId || {};
              const isDraft = email.status === "DRAFT";
              const isEditing = editingId === email._id;
              const isSelected = selectedDraftIds.includes(email._id);

              return (
                <div
                  key={email._id}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    padding: 16,
                    background: isSelected ? "#fafaff" : "#fff",
                  }}
                >
                  <div className="toolbar" style={{ marginBottom: 10 }}>
                    <div className="row-actions">
                      {isDraft && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectDraft(email._id)}
                          aria-label={`Select draft to ${contact.name || contact.email}`}
                        />
                      )}
                      <div>
                        <strong>{contact.name || "Unknown Contact"}</strong>{" "}
                        <span className="muted">
                          ({contact.email || "no email"})
                        </span>
                        {(contact.role || contact.company) && (
                          <div className="muted">
                            {[contact.role, contact.company].filter(Boolean).join(" @ ")}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="row-actions">
                      <span className={`status-badge status-${email.status}`}>
                        {email.status}
                      </span>
                      {email.sentAt && (
                        <span className="muted">
                          Sent {new Date(email.sentAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <div>
                      <div className="form-group">
                        <label className="form-label">Subject</label>
                        <input
                          type="text"
                          className="input"
                          value={editSubject}
                          onChange={(e) => setEditSubject(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Body</label>
                        <textarea
                          className="textarea"
                          rows={6}
                          value={editBody}
                          onChange={(e) => setEditBody(e.target.value)}
                        />
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={savingEdit}
                          onClick={() => handleSaveDraft(email._id)}
                        >
                          {savingEdit ? "Saving..." : "Save Changes"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={cancelEditing}
                          disabled={savingEdit}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontWeight: 600, marginBottom: 6 }}>
                        Subject: {email.subject}
                      </div>
                      <pre
                        style={{
                          margin: 0,
                          whiteSpace: "pre-wrap",
                          fontFamily: "inherit",
                          color: "var(--text-muted)",
                          background: "var(--bg)",
                          padding: 12,
                          borderRadius: 8,
                          border: "1px solid var(--border)",
                        }}
                      >
                        {email.body}
                      </pre>

                      {email.status === "FAILED" && email.error && (
                        <div className="alert alert-error" style={{ marginTop: 10, marginBottom: 0 }}>
                          Error: {email.error}
                        </div>
                      )}

                      <div className="row-actions" style={{ marginTop: 12 }}>
                        {isDraft && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => startEditing(email)}
                            >
                              Edit Draft
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={sending}
                              onClick={() => handleSend([email._id])}
                            >
                              Send Now
                            </button>
                          </>
                        )}

                        {email.status === "SENT" && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => handleMarkReplied(email._id)}
                          >
                            Mark as Replied
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
