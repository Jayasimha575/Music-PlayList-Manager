// Small wrapper around fetch for talking to the FastAPI backend.
// Base URL comes from the .env file (VITE_API_URL).

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function handleResponse(res) {
  if (res.status === 204) return null; // no content
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // FastAPI sends errors as { detail: "..." }
    throw new Error(data.detail || "Something went wrong.");
  }
  return data;
}

export async function fetchPlaylists() {
  const res = await fetch(`${API_URL}/playlists`);
  return handleResponse(res);
}

export async function createPlaylist(name) {
  const res = await fetch(`${API_URL}/playlists`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return handleResponse(res);
}

export async function addSong(playlistId, name) {
  const res = await fetch(`${API_URL}/playlists/${playlistId}/songs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return handleResponse(res);
}

export async function removeSong(playlistId, songId) {
  const res = await fetch(`${API_URL}/playlists/${playlistId}/songs/${songId}`, {
    method: "DELETE",
  });
  return handleResponse(res);
}
