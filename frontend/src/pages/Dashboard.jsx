import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";

export default function Dashboard() {
  const [urls, setUrls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/urls")
      .then(({ data }) => setUrls(data))
      .catch(() => setError("Failed to load your links"))
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(id) {
    if (!confirm("Delete this link?")) return;
    try {
      await api.delete(`/url/${id}`);
      setUrls((prev) => prev.filter((u) => u._id !== id));
    } catch {
      alert("Could not delete");
    }
  }

  if (loading)
    return (
      <div className="flex items-center justify-center py-24">
        <span className="text-sm text-muted">Loading...</span>
      </div>
    );

  if (error)
    return <p className="text-sm text-red-500 text-center py-12">{error}</p>;

  return (
    <div>
      {/* header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Your links</h2>
          <p className="text-sm text-muted mt-0.5">
            {urls.length} {urls.length === 1 ? "link" : "links"}
          </p>
        </div>
        <Link
          to="/"
          className="text-xs bg-ink text-white px-3 py-1.5 rounded-md hover:bg-neutral-800 transition-colors"
        >
          + New link
        </Link>
      </div>

      {urls.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-border rounded-lg">
          <p className="text-sm text-muted mb-3">No links yet</p>
          <Link to="/" className="text-sm text-ink hover:underline">
            Shorten your first URL
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
          {urls.map((u) => (
            <div
              key={u._id}
              className="bg-card px-4 py-3.5 flex items-center gap-4"
            >
              <div className="min-w-0 flex-1">
                <a
                  href={`/${u.shortCode}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-accent hover:underline"
                >
                  {window.location.origin}/{u.shortCode}
                </a>
                <p className="text-xs text-muted truncate mt-0.5">
                  {u.originalUrl}
                </p>
                <p className="text-xs text-muted/60 mt-1">
                  {u.clickCount} {u.clickCount === 1 ? "click" : "clicks"}
                  <span className="mx-1.5">·</span>
                  {new Date(u.createdAt).toLocaleDateString()}
                  {u.expiresAt && (
                    <>
                      <span className="mx-1.5">·</span>expires{" "}
                      {new Date(u.expiresAt).toLocaleDateString()}
                    </>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/analytics/${u.shortCode}`}
                  className="text-xs text-muted border border-border rounded px-2.5 py-1 hover:bg-subtle transition-colors"
                >
                  Stats
                </Link>
                <button
                  onClick={() => handleDelete(u._id)}
                  className="text-xs text-red-400 border border-red-100 rounded px-2.5 py-1 hover:bg-red-50 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
