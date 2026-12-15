const KEY = "turntime.sessions.v1";
const empty = () => ({ standard: [], stages: [] });

export function loadSessions() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY));
    return parsed && Array.isArray(parsed.standard) && Array.isArray(parsed.stages) ? parsed : empty();
  } catch { return empty(); }
}
export function saveSessions(sessions) {
  localStorage.setItem(KEY, JSON.stringify(sessions));
}
export function exportSessions(sessions) {
  const blob = new Blob([JSON.stringify({ app: "Turntime", version: 1, exportedAt: new Date().toISOString(), sessions }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `turntime-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
export async function importSessions(file) {
  const parsed = JSON.parse(await file.text());
  const data = parsed.sessions || parsed;
  if (!data || !Array.isArray(data.standard) || !Array.isArray(data.stages)) throw new Error("That file doesn't look like a Turntime backup.");
  for (const mode of ["standard", "stages"]) {
    if (!data[mode].every(s => typeof s.totalMs === "number" && typeof s.scramble === "string")) throw new Error("The backup contains invalid solve data.");
  }
  return data;
}
