import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/client";

export default function Analytics() {
  const { shortCode } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/analytics/${shortCode}`)
      .then(({ data }) => setData(data))
      .catch(() => setError("Could not load analytics"));
  }, [shortCode]);

  if (error)
    return <p className="text-sm text-red-500 text-center py-12">{error}</p>;
  if (!data)
    return (
      <div className="flex items-center justify-center py-24">
        <span className="text-sm text-muted">Loading...</span>
      </div>
    );

  const { record, events } = data;

  return (
    <div>
      {/* back */}
      <Link
        to="/dashboard"
        className="text-xs text-muted hover:text-ink transition-colors flex items-center gap-1 mb-8"
      >
        ← Dashboard
      </Link>

      {/* link info */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold tracking-tight">
          /{record.shortCode}
        </h2>
        <p className="text-xs text-muted mt-1 break-all">
          {record.originalUrl}
        </p>
      </div>

      {/* stats row */}
      <div className="grid grid-cols-3 gap-3 mb-10">
        <StatCard label="Total clicks" value={record.clickCount} />
        <StatCard
          label="Created"
          value={new Date(record.createdAt).toLocaleDateString()}
        />
        <StatCard
          label="Last accessed"
          value={
            record.lastAccessed
              ? new Date(record.lastAccessed).toLocaleDateString()
              : "—"
          }
        />
      </div>

      {/* click log */}
      <div>
        <h3 className="text-sm font-medium mb-3">Recent clicks</h3>
        {events.length === 0 ? (
          <div className="border border-dashed border-border rounded-lg py-10 text-center">
            <p className="text-sm text-muted">No clicks recorded yet</p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-subtle">
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-muted">
                    Time
                  </th>
                  <th className="px-4 py-2.5 text-left text-xs font-medium text-muted">
                    IP address
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events.map((e) => (
                  <tr key={e._id} className="bg-card">
                    <td className="px-4 py-3 text-xs text-ink">
                      {new Date(e.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted font-mono">
                      {e.ipAddress || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="border border-border rounded-lg p-4 bg-card">
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      <p className="text-xs text-muted mt-1">{label}</p>
    </div>
  );
}
