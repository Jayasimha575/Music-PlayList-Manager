import { useState, useEffect } from "react";
import "./App.css";
import { fetchPlaylists, createPlaylist, addSong, removeSong } from "./api";

function App() {
  // ---- STATE ----

  // List of all playlists. Each playlist: { id, name, songs: [{ id, name }] }
  const [playlists, setPlaylists] = useState([]);

  // Text currently typed in the "new playlist" input box
  const [playlistNameInput, setPlaylistNameInput] = useState("");

  // Text typed into each playlist's "add song" input.
  // Stored as an object so every playlist has its own independent input:
  // e.g. { "playlist-id-1": "Bohemian Rhapsody", "playlist-id-2": "" }
  const [songNameInputs, setSongNameInputs] = useState({});

  // Validation / feedback message shown to the user, e.g. "Playlist name cannot be empty"
  const [message, setMessage] = useState("");

  // Whether we're still loading playlists from the backend on first render
  const [isLoading, setIsLoading] = useState(true);

  // ---- HELPERS ----

  // Shows a message for 2.5 seconds, then clears it automatically.
  const showMessage = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(""), 2500);
  };

  // ---- LOAD DATA FROM BACKEND ON FIRST RENDER ----

  useEffect(() => {
    const loadPlaylists = async () => {
      try {
        const data = await fetchPlaylists();
        setPlaylists(data);
      } catch (err) {
        showMessage("Could not reach the server. Is the backend running?");
      } finally {
        setIsLoading(false);
      }
    };

    loadPlaylists();
  }, []);

  // ---- PLAYLIST ACTIONS ----

  const handleCreatePlaylist = async () => {
    const trimmedName = playlistNameInput.trim();

    if (trimmedName === "") {
      showMessage("Playlist name cannot be empty.");
      return;
    }

    // Case-insensitive duplicate check (also enforced by the backend)
    const isDuplicate = playlists.some(
      (playlist) => playlist.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (isDuplicate) {
      showMessage(`A playlist named "${trimmedName}" already exists.`);
      return;
    }

    try {
      const newPlaylist = await createPlaylist(trimmedName);
      setPlaylists([...playlists, newPlaylist]);
      setPlaylistNameInput(""); // clear the input box after creating
      showMessage(`Playlist "${trimmedName}" created.`);
    } catch (err) {
      showMessage(err.message);
    }
  };

  // ---- SONG ACTIONS ----

  // Updates just the input text for one specific playlist's song box
  const handleSongInputChange = (playlistId, value) => {
    setSongNameInputs({
      ...songNameInputs,
      [playlistId]: value,
    });
  };

  const handleAddSong = async (playlistId) => {
    const rawInput = songNameInputs[playlistId] || "";
    const trimmedName = rawInput.trim();

    if (trimmedName === "") {
      showMessage("Song name cannot be empty.");
      return;
    }

    const targetPlaylist = playlists.find((p) => p.id === playlistId);

    const isDuplicate = targetPlaylist.songs.some(
      (song) => song.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (isDuplicate) {
      showMessage(`"${trimmedName}" is already in this playlist.`);
      return;
    }

    try {
      const newSong = await addSong(playlistId, trimmedName);

      // Update only the matching playlist, leave all others untouched
      const updatedPlaylists = playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist;
        return { ...playlist, songs: [...playlist.songs, newSong] };
      });

      setPlaylists(updatedPlaylists);
      handleSongInputChange(playlistId, ""); // clear that playlist's input box
    } catch (err) {
      showMessage(err.message);
    }
  };

  const handleRemoveSong = async (playlistId, songId) => {
    try {
      await removeSong(playlistId, songId);

      const updatedPlaylists = playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist;
        return {
          ...playlist,
          songs: playlist.songs.filter((song) => song.id !== songId),
        };
      });

      setPlaylists(updatedPlaylists);
    } catch (err) {
      showMessage(err.message);
    }
  };

  // ---- RENDER ----

  return (
    <div className="app">
      <h1 className="app-title">🎵 Music Playlist Manager</h1>

      {/* Create playlist section */}
      <div className="create-playlist-box">
        <input
          type="text"
          placeholder="Enter playlist name..."
          value={playlistNameInput}
          onChange={(e) => setPlaylistNameInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleCreatePlaylist()}
        />
        <button onClick={handleCreatePlaylist}>Create Playlist</button>
      </div>

      {/* Validation / feedback message */}
      {message && <p className="message">{message}</p>}

      {/* Playlists grid */}
      <div className="playlist-grid">
        {isLoading && <p className="empty-state">Loading playlists...</p>}

        {!isLoading && playlists.length === 0 && (
          <p className="empty-state">No playlists yet. Create one above to get started.</p>
        )}

        {playlists.map((playlist) => (
          <div className="playlist-card" key={playlist.id}>
            <h2 className="playlist-name">{playlist.name}</h2>

            {/* Song list */}
            <ul className="song-list">
              {playlist.songs.length === 0 && (
                <li className="empty-state-small">No songs added yet.</li>
              )}
              {playlist.songs.map((song) => (
                <li className="song-item" key={song.id}>
                  <span>{song.name}</span>
                  <button
                    className="remove-button"
                    onClick={() => handleRemoveSong(playlist.id, song.id)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>

            {/* Add song section, scoped to this playlist */}
            <div className="add-song-box">
              <input
                type="text"
                placeholder="Enter song name..."
                value={songNameInputs[playlist.id] || ""}
                onChange={(e) => handleSongInputChange(playlist.id, e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddSong(playlist.id)}
              />
              <button onClick={() => handleAddSong(playlist.id)}>Add Song</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
