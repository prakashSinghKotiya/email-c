import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createDraftsRequest, getMatchesRequest } from "../Api/Api.jsx";

const MAX_BATCH = 20;

export default function FetchedData() {
  const navigate = useNavigate();

  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(50);
  const [search, setSearch] = useState("");
  const [onlyPositiveScore, setOnlyPositiveScore] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const loadMatches = async (fetchLimit = limit) => {
    setError("");
    setLoading(true);
    try {
      const data = await getMatchesRequest(fetchLimit);
      setMatches(data.matches || []);
    } catch (err) {
      setError(err.message || "Failed to load matched people.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function fetchInitial() {
      try {
        const data = await getMatchesRequest(limit);
        if (active) setMatches(data.matches || []);
      } catch (err) {
        if (active) setError(err.message || "Failed to load matched people.");
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchInitial();
    return () => {
      active = false;
    };
  }, [limit]);

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return matches.filter((m) => {
      if (onlyPositiveScore && m.score <= 0) return false;
      if (!q) return true;
      const c = m.contact || {};
      const haystack = [
        c.name,
        c.email,
        c.company,
        c.role,
        c.city,
        ...(c.tags || []),
        ...(m.reasons || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [matches, search, onlyPositiveScore]);

  const toggleContact = (contactId) => {
    setError("");
    setSelectedIds((prev) => {
      if (prev.includes(contactId)) {
        return prev.filter((id) => id !== contactId);
      }
      if (prev.length >= MAX_BATCH) {
        setError(`You can select at most ${MAX_BATCH} contacts per draft batch.`);
        return prev;
      }
      return [...prev, contactId];
    });
  };

  const selectTopMatches = () => {
    setError("");
    const ids = filteredMatches
      .slice(0, MAX_BATCH)
      .map((m) => m.contact?._id)
      .filter(Boolean);
    setSelectedIds(ids);
  };

  const handleGenerateDrafts = async () => {
    if (selectedIds.length === 0) return;
    setError("");
    setGenerating(true);
    try {
      const data = await createDraftsRequest(selectedIds);
      navigate("/mail", {
        state: { createdCount: data.drafts?.length || selectedIds.length },
      });
    } catch (err) {
      setError(err.message || "Failed to generate drafts.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Matched People</h1>
          <p className="page-subtitle">
            Contacts ranked by skill, interest, company, city, and role overlap with your resume.
          </p>
        </div>

        <div className="row-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadMatches(limit)}
            disabled={loading}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={selectedIds.length === 0 || generating}
            onClick={handleGenerateDrafts}
          >
            {generating
              ? "Generating AI Drafts..."
              : `Generate Drafts (${selectedIds.length})`}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="toolbar">
          <div className="row-actions" style={{ flex: 1, minWidth: 260 }}>
            <input
              type="text"
              className="input"
              style={{ maxWidth: 340 }}
              placeholder="Search name, company, role, city, tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              style={{ width: 130 }}
              value={limit}
              onChange={(e) => {
                setLoading(true);
                setLimit(Number(e.target.value));
              }}
              aria-label="Matches limit"
            >
              <option value={20}>Top 20</option>
              <option value={50}>Top 50</option>
              <option value={100}>Top 100</option>
              <option value={200}>Top 200</option>
            </select>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.88rem" }}>
              <input
                type="checkbox"
                checked={onlyPositiveScore}
                onChange={(e) => setOnlyPositiveScore(e.target.checked)}
              />
              Score &gt; 0 only
            </label>
          </div>

          <div className="row-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={selectTopMatches}
              disabled={filteredMatches.length === 0}
            >
              Select Top {Math.min(MAX_BATCH, filteredMatches.length)}
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIds([])}
              >
                Clear ({selectedIds.length})
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading matched contacts...</p>
        ) : matches.length === 0 ? (
          <div className="empty-state">
            <p style={{ marginTop: 0 }}>
              No matches available yet. Make sure you have uploaded your resume and contacts exist in the database.
            </p>
            <Link to="/" className="btn btn-primary">
              Go to Resume Parser
            </Link>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: 0 }}>No contacts match your current filter.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 42 }}>Pick</th>
                  <th>Person</th>
                  <th>Role &amp; Company</th>
                  <th>City</th>
                  <th>Score &amp; Match Reasons</th>
                  <th>Tags</th>
                </tr>
              </thead>
              <tbody>
                {filteredMatches.map((m) => {
                  const c = m.contact || {};
                  const checked = selectedIds.includes(c._id);
                  return (
                    <tr key={m.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleContact(c._id)}
                          aria-label={`Select ${c.name}`}
                        />
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.name}</div>
                        <div className="muted">{c.email}</div>
                      </td>
                      <td>
                        <div>{c.role || "—"}</div>
                        <div className="muted">{c.company || "—"}</div>
                      </td>
                      <td>{c.city || "—"}</td>
                      <td>
                        <div style={{ marginBottom: 6 }}>
                          <span className={`chip ${m.score > 0 ? "chip-primary" : ""}`}>
                            Score: {m.score}
                          </span>
                        </div>
                        {m.reasons?.length > 0 ? (
                          <div className="chip-list">
                            {m.reasons.map((reason, idx) => (
                              <span key={idx} className="chip chip-success">
                                {reason}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="muted">No direct overlap</span>
                        )}
                      </td>
                      <td>
                        <div className="chip-list">
                          {(c.tags || []).map((tag, idx) => (
                            <span key={`${tag}-${idx}`} className="chip">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
