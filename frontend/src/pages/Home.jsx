import { useState } from "react";
import api from "../api/client";

export default function Home() {
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);

    try {
      const body = { originalUrl: url };
      if (alias) body.customAlias = alias;
      if (expiresAt) body.expiresAt = expiresAt;

      const { data } = await api.post("/shorten", body);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  function copy() {
    navigator.clipboard.writeText(result.shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="max-w-xl mx-auto">
      {/* hero */}
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-semibold tracking-tight mb-2">
          Shorten any URL
        </h1>
        <p className="text-muted text-sm">
          Paste a link, get a short one. Track every click.
        </p>
      </div>

      {/* form */}
      <div className="card">
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            className="input"
            type="url"
            placeholder="https://your-long-url.com/..."
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />

          {/* toggle advanced options */}
          <button
            type="button"
            onClick={() => setShowOptions(!showOptions)}
            className="text-xs text-muted hover:text-ink transition-colors flex items-center gap-1"
          >
            <span>{showOptions ? "− " : "+ "}</span>
            {showOptions ? "fewer options" : "custom alias / expiry"}
          </button>

          {showOptions && (
            <div className="space-y-3 pt-1">
              <input
                className="input"
                type="text"
                placeholder="custom alias (optional)"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
              />
              <div>
                <label className="text-xs text-muted block mb-1">
                  expires at
                </label>
                <input
                  className="input"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? "Shortening..." : "Shorten URL"}
          </button>
        </form>
      </div>

      {error && (
        <p className="mt-4 text-sm text-red-500 text-center">{error}</p>
      )}

      {/* result */}
      {result && (
        <div className="card mt-4">
          <p className="text-xs text-muted mb-2">Your short link</p>
          <div className="flex items-center justify-between gap-3">
            <a
              href={result.shortUrl}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-medium text-accent hover:underline truncate"
            >
              {result.shortUrl}
            </a>
            <button
              onClick={copy}
              className="shrink-0 text-xs border border-border rounded px-2.5 py-1 hover:bg-subtle transition-colors"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          {result.expiresAt && (
            <p className="text-xs text-muted mt-2">
              expires {new Date(result.expiresAt).toLocaleString()}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
