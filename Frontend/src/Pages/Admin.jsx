import { useCallback, useEffect, useState } from "react";
import {
  createContactRequest,
  deleteContactRequest,
  listContactsRequest,
  uploadContactsFileRequest,
} from "../Api/Api.jsx";

const EMPTY_FORM = {
  name: "",
  email: "",
  company: "",
  role: "",
  city: "",
  tags: "",
};

export default function Admin() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);

  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [contacts, setContacts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [loadingContacts, setLoadingContacts] = useState(true);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadContacts = useCallback(async () => {
    setLoadingContacts(true);
    try {
      const data = await listContactsRequest({ page, limit, q: query });
      setContacts(data.contacts || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message || "Failed to fetch contacts.");
    } finally {
      setLoadingContacts(false);
    }
  }, [page, query]);

  useEffect(() => {
    let active = true;
    async function fetchInitial() {
      try {
        const data = await listContactsRequest({ page, limit, q: query });
        if (active) {
          setContacts(data.contacts || []);
          setTotal(data.total || 0);
        }
      } catch (err) {
        if (active) setError(err.message || "Failed to fetch contacts.");
      } finally {
        if (active) setLoadingContacts(false);
      }
    }
    fetchInitial();
    return () => {
      active = false;
    };
  }, [page, query]);

  const handleFieldChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleCreateContact = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.name.trim() || !form.email.trim()) {
      setError("Name and email are required.");
      return;
    }

    const parsedTags = form.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    setCreating(true);
    try {
      await createContactRequest({
        name: form.name.trim(),
        email: form.email.trim(),
        company: form.company.trim(),
        role: form.role.trim(),
        city: form.city.trim(),
        tags: parsedTags,
      });
      setForm(EMPTY_FORM);
      setSuccess("Contact added successfully.");
      setPage(1);
      await loadContacts();
    } catch (err) {
      setError(err.message || "Failed to add contact.");
    } finally {
      setCreating(false);
    }
  };

  const handleBulkFileChange = (e) => {
    setError("");
    setSuccess("");
    const file = e.target.files?.[0] || null;
    if (!file) {
      setUploadFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".docx")) {
      setError("Only PDF or DOCX files are allowed.");
      setUploadFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("File size must be 5 MB or smaller.");
      setUploadFile(null);
      return;
    }
    setUploadFile(file);
  };

  const handleBulkUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;

    setError("");
    setSuccess("");
    setUploading(true);
    try {
      const res = await uploadContactsFileRequest(uploadFile);
      setUploadFile(null);
      setSuccess(
        `Bulk import complete: ${res.inserted} inserted, ${res.updated} updated, ${res.skipped} skipped.`
      );
      setPage(1);
      await loadContacts();
    } catch (err) {
      setError(err.message || "Failed to upload contacts file.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (contact) => {
    if (!window.confirm(`Delete ${contact.name} (${contact.email})?`)) return;
    setError("");
    setSuccess("");
    try {
      await deleteContactRequest(contact._id);
      setSuccess(`Deleted ${contact.name}.`);
      await loadContacts();
    } catch (err) {
      setError(err.message || "Failed to delete contact.");
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Dashboard — People Directory</h1>
          <p className="page-subtitle">
            Add individual contacts, bulk-extract people from PDF/DOCX documents, and manage the directory.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h2 className="card-title">Add Person Manually</h2>
          <form onSubmit={handleCreateContact}>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="c-name">
                  Name *
                </label>
                <input
                  id="c-name"
                  className="input"
                  placeholder="Aarav Mehta"
                  value={form.name}
                  onChange={handleFieldChange("name")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="c-email">
                  Email *
                </label>
                <input
                  id="c-email"
                  type="email"
                  className="input"
                  placeholder="aarav@company.com"
                  value={form.email}
                  onChange={handleFieldChange("email")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="c-company">
                  Company
                </label>
                <input
                  id="c-company"
                  className="input"
                  placeholder="Razorpay"
                  value={form.company}
                  onChange={handleFieldChange("company")}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="c-role">
                  Role
                </label>
                <input
                  id="c-role"
                  className="input"
                  placeholder="Staff Software Engineer"
                  value={form.role}
                  onChange={handleFieldChange("role")}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="c-city">
                  City
                </label>
                <input
                  id="c-city"
                  className="input"
                  placeholder="Bengaluru"
                  value={form.city}
                  onChange={handleFieldChange("city")}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="c-tags">
                  Tags (comma-separated)
                </label>
                <input
                  id="c-tags"
                  className="input"
                  placeholder="Node.js, FinTech, React"
                  value={form.tags}
                  onChange={handleFieldChange("tags")}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={creating}
            >
              {creating ? "Adding Contact..." : "Add Contact"}
            </button>
          </form>
        </div>

        <div className="card" style={{ marginTop: 0 }}>
          <h2 className="card-title">Bulk Import Contacts (PDF / DOCX)</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Upload a document containing a list of people. AI will extract and upsert their name, email, company, role, city, and tags.
          </p>
          <form onSubmit={handleBulkUpload}>
            <div className={`dropzone ${uploadFile ? "has-file" : ""}`}>
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleBulkFileChange}
                style={{ marginBottom: 10 }}
              />
              <p className="muted" style={{ margin: 0 }}>
                {uploadFile
                  ? `Selected: ${uploadFile.name} (${(uploadFile.size / 1024).toFixed(1)} KB)`
                  : "Choose a .pdf or .docx contacts file (max 5 MB)"}
              </p>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ marginTop: 14 }}
              disabled={uploading || !uploadFile}
            >
              {uploading ? "Extracting & Importing..." : "Upload Contacts File"}
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div>
            <h2 className="card-title" style={{ margin: 0 }}>
              All Contacts ({total})
            </h2>
          </div>

          <form onSubmit={handleSearchSubmit} className="row-actions">
            <input
              type="text"
              className="input"
              style={{ width: 260 }}
              placeholder="Search name, email, company, tag..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary btn-sm">
              Search
            </button>
            {query && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSearchInput("");
                  setQuery("");
                  setPage(1);
                }}
              >
                Reset
              </button>
            )}
          </form>
        </div>

        {loadingContacts ? (
          <p className="muted">Loading contacts...</p>
        ) : contacts.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0 }}>No contacts found.</p>
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role &amp; Company</th>
                    <th>City</th>
                    <th>Tags</th>
                    <th style={{ width: 90 }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {contacts.map((c) => (
                    <tr key={c._id}>
                      <td style={{ fontWeight: 600 }}>{c.name}</td>
                      <td>{c.email}</td>
                      <td>
                        <div>{c.role || "—"}</div>
                        <div className="muted">{c.company || "—"}</div>
                      </td>
                      <td>{c.city || "—"}</td>
                      <td>
                        <div className="chip-list">
                          {(c.tags || []).map((tag, idx) => (
                            <span key={`${tag}-${idx}`} className="chip">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(c)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="toolbar" style={{ marginTop: 14, marginBottom: 0 }}>
              <span className="muted">
                Page {page} of {totalPages}
              </span>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
