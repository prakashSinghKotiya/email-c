import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getMyResumeRequest, uploadResumeRequest } from "../Api/Api.jsx";

export default function Home() {
  const [resume, setResume] = useState(null);
  const [loadingResume, setLoadingResume] = useState(true);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    async function loadResume() {
      try {
        const data = await getMyResumeRequest();
        if (active) setResume(data.resume || null);
      } catch (err) {
        if (active && err.status !== 404) {
          setError(err.message || "Failed to load saved resume.");
        }
      } finally {
        if (active) setLoadingResume(false);
      }
    }
    loadResume();
    return () => {
      active = false;
    };
  }, []);

  const handleFileChange = (e) => {
    setError("");
    setSuccess("");
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".docx")) {
      setError("Only PDF or DOCX files are allowed.");
      setSelectedFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("File size must be 5 MB or smaller.");
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select a PDF or DOCX resume file first.");
      return;
    }

    setError("");
    setSuccess("");
    setUploading(true);
    try {
      const data = await uploadResumeRequest(selectedFile);
      setResume(data.resume);
      setSelectedFile(null);
      setSuccess("Resume parsed successfully and contact matches updated.");
    } catch (err) {
      setError(err.message || "Failed to parse resume.");
    } finally {
      setUploading(false);
    }
  };

  const parsed = resume?.parsed;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Resume Parser</h1>
          <p className="page-subtitle">
            Upload your PDF or DOCX resume to extract skills, experience, and compute matched contacts.
          </p>
        </div>
        {resume && (
          <Link to="/people" className="btn btn-primary">
            View Matched People &rarr;
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        <h2 className="card-title">Upload Resume (PDF or DOCX, max 5 MB)</h2>
        <form onSubmit={handleUpload}>
          <div className={`dropzone ${selectedFile ? "has-file" : ""}`}>
            <input
              id="resume-file-input"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              style={{ marginBottom: 10 }}
            />
            <p className="muted" style={{ margin: 0 }}>
              {selectedFile
                ? `Selected: ${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
                : "Choose a .pdf or .docx file to parse with AI"}
            </p>
          </div>

          <div className="row-actions" style={{ marginTop: 14 }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={uploading || !selectedFile}
            >
              {uploading ? "Parsing Resume & Matching..." : resume ? "Re-upload & Parse Resume" : "Upload & Parse Resume"}
            </button>
          </div>
        </form>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="toolbar" style={{ marginBottom: 10 }}>
          <h2 className="card-title" style={{ margin: 0 }}>
            Parsed Resume Profile
          </h2>
          {resume?.updatedAt && (
            <span className="muted">
              File: <strong>{resume.fileName}</strong> &middot; Updated{" "}
              {new Date(resume.updatedAt).toLocaleString()}
            </span>
          )}
        </div>

        {loadingResume ? (
          <p className="muted">Loading saved resume...</p>
        ) : !parsed ? (
          <div className="empty-state">
            <p style={{ margin: 0 }}>
              No resume uploaded yet. Upload your resume above to see extracted details and find matching contacts.
            </p>
          </div>
        ) : (
          <div>
            <div className="grid-2" style={{ marginBottom: 16 }}>
              <div>
                <div className="muted">Candidate Name</div>
                <div style={{ fontWeight: 600, fontSize: "1.05rem" }}>
                  {parsed.name || "Not detected"}
                </div>
              </div>
              <div>
                <div className="muted">City</div>
                <div style={{ fontWeight: 600, fontSize: "1.05rem" }}>
                  {parsed.city || "Not detected"}
                </div>
              </div>
            </div>

            {parsed.summary && (
              <div style={{ marginBottom: 16 }}>
                <div className="muted" style={{ marginBottom: 4 }}>
                  Summary
                </div>
                <p style={{ margin: 0 }}>{parsed.summary}</p>
              </div>
            )}

            <div className="grid-2">
              <div>
                <div className="muted" style={{ marginBottom: 6 }}>
                  Skills ({parsed.skills?.length || 0})
                </div>
                {parsed.skills?.length ? (
                  <div className="chip-list">
                    {parsed.skills.map((skill, idx) => (
                      <span key={`${skill}-${idx}`} className="chip chip-primary">
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted">None detected</span>
                )}
              </div>

              <div>
                <div className="muted" style={{ marginBottom: 6 }}>
                  Interests ({parsed.interests?.length || 0})
                </div>
                {parsed.interests?.length ? (
                  <div className="chip-list">
                    {parsed.interests.map((interest, idx) => (
                      <span key={`${interest}-${idx}`} className="chip chip-success">
                        {interest}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted">None detected</span>
                )}
              </div>

              <div>
                <div className="muted" style={{ marginBottom: 6 }}>
                  Companies ({parsed.companies?.length || 0})
                </div>
                {parsed.companies?.length ? (
                  <div className="chip-list">
                    {parsed.companies.map((company, idx) => (
                      <span key={`${company}-${idx}`} className="chip">
                        {company}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted">None detected</span>
                )}
              </div>

              <div>
                <div className="muted" style={{ marginBottom: 6 }}>
                  Education ({parsed.education?.length || 0})
                </div>
                {parsed.education?.length ? (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {parsed.education.map((edu, idx) => (
                      <li key={`${edu}-${idx}`}>{edu}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="muted">None detected</span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
