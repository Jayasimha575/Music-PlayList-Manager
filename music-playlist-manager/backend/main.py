"""
Music Playlist Manager - Backend API
-------------------------------------
A simple FastAPI backend that stores playlists & songs in MongoDB Atlas.

Run locally with:
    uvicorn main:app --reload

Make sure you create a `.env` file (see .env.example) with your
MongoDB Atlas connection string before running.
"""

import os
from datetime import datetime, timezone
from typing import List, Optional

from bson import ObjectId
from bson.errors import InvalidId
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# Setup
# ---------------------------------------------------------------------------

load_dotenv()  # reads variables from a local .env file

MONGO_URI = os.getenv("MONGO_URI")
DB_NAME = os.getenv("DB_NAME", "playlistManager")

if not MONGO_URI:
    raise RuntimeError(
        "MONGO_URI is not set. Create a .env file based on .env.example "
        "and paste in your MongoDB Atlas connection string."
    )

client = AsyncIOMotorClient(MONGO_URI)
db = client[DB_NAME]
playlists_collection = db["playlists"]

app = FastAPI(title="Music Playlist Manager API")

# Allow the React dev server (Vite default port) to call this API.
# Add your deployed frontend URL here too once you host it.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def oid_to_str(value: ObjectId) -> str:
    return str(value)


def serialize_song(song: dict) -> dict:
    return {"id": song["id"], "name": song["name"]}


def serialize_playlist(doc: dict) -> dict:
    return {
        "id": oid_to_str(doc["_id"]),
        "name": doc["name"],
        "songs": [serialize_song(s) for s in doc.get("songs", [])],
    }


def new_song_id() -> str:
    # Simple unique id, same style the frontend used to generate locally.
    return f"{int(datetime.now(timezone.utc).timestamp() * 1000)}-{os.urandom(4).hex()}"


def to_object_id(playlist_id: str) -> ObjectId:
    try:
        return ObjectId(playlist_id)
    except InvalidId:
        raise HTTPException(status_code=404, detail="Playlist not found.")


# ---------------------------------------------------------------------------
# Request models
# ---------------------------------------------------------------------------

class PlaylistCreate(BaseModel):
    name: str = Field(..., min_length=1)


class SongCreate(BaseModel):
    name: str = Field(..., min_length=1)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/")
async def root():
    return {"status": "ok", "message": "Music Playlist Manager API is running."}


@app.get("/playlists")
async def get_playlists():
    """Return every playlist, each with its songs."""
    docs = await playlists_collection.find().sort("_id", 1).to_list(length=1000)
    return [serialize_playlist(doc) for doc in docs]


@app.post("/playlists", status_code=201)
async def create_playlist(payload: PlaylistCreate):
    """Create a new playlist. Rejects duplicate names (case-insensitive)."""
    trimmed_name = payload.name.strip()
    if not trimmed_name:
        raise HTTPException(status_code=400, detail="Playlist name cannot be empty.")

    existing = await playlists_collection.find_one(
        {"name": {"$regex": f"^{trimmed_name}$", "$options": "i"}}
    )
    if existing:
        raise HTTPException(
            status_code=409, detail=f'A playlist named "{trimmed_name}" already exists.'
        )

    doc = {"name": trimmed_name, "songs": []}
    result = await playlists_collection.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_playlist(doc)


@app.delete("/playlists/{playlist_id}", status_code=204)
async def delete_playlist(playlist_id: str):
    """Optional helper, not used by the current UI but handy to have."""
    oid = to_object_id(playlist_id)
    result = await playlists_collection.delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Playlist not found.")
    return None


@app.post("/playlists/{playlist_id}/songs", status_code=201)
async def add_song(playlist_id: str, payload: SongCreate):
    """Add a song to a playlist. Rejects duplicate song names within that playlist."""
    oid = to_object_id(playlist_id)
    trimmed_name = payload.name.strip()
    if not trimmed_name:
        raise HTTPException(status_code=400, detail="Song name cannot be empty.")

    playlist = await playlists_collection.find_one({"_id": oid})
    if not playlist:
        raise HTTPException(status_code=404, detail="Playlist not found.")

    is_duplicate = any(
        s["name"].lower() == trimmed_name.lower() for s in playlist.get("songs", [])
    )
    if is_duplicate:
        raise HTTPException(
            status_code=409, detail=f'"{trimmed_name}" is already in this playlist.'
        )

    new_song = {"id": new_song_id(), "name": trimmed_name}
    await playlists_collection.update_one(
        {"_id": oid}, {"$push": {"songs": new_song}}
    )
    return serialize_song(new_song)


@app.delete("/playlists/{playlist_id}/songs/{song_id}", status_code=204)
async def remove_song(playlist_id: str, song_id: str):
    """Remove a single song from a playlist."""
    oid = to_object_id(playlist_id)
    result = await playlists_collection.update_one(
        {"_id": oid}, {"$pull": {"songs": {"id": song_id}}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Playlist not found.")
    return None
