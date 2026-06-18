# Music Playlist Manager — Full Stack Setup

Your original frontend now talks to a real backend, so playlists and songs
are saved permanently in MongoDB Atlas instead of disappearing on refresh.

The UI looks and behaves exactly the same — only the data storage changed.


## 1. What you need to install

| Tool | Why | Link |
|---|---|---|
| Python 3.10+ | to run the backend | https://www.python.org/downloads/ |
| Node.js 18+ | to run the React frontend (you already have this) | https://nodejs.org/ |
| A free MongoDB Atlas account | cloud database, no local install needed | https://www.mongodb.com/cloud/atlas/register |

You do **not** need to install MongoDB itself on your machine — Atlas is
fully cloud-hosted (free tier is enough).

---

## 2. Set up MongoDB Atlas (one-time)

1. Sign up / log in at https://cloud.mongodb.com
2. Create a free cluster (the M0 free tier is fine).
3. Under **Database Access**, create a database user with a username and password.
4. Under **Network Access**, add your current IP address (or `0.0.0.0/0` to allow access from anywhere while developing).
5. Click **Connect** on your cluster → **Drivers** → copy the connection string. It looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. Replace `<username>` and `<password>` with the database user you created.

---

## 3. Backend setup (FastAPI)

```bash
cd backend
python -m venv venv

# activate the virtual environment
source venv/bin/activate        # Mac/Linux
venv\Scripts\activate           # Windows

pip install -r requirements.txt
```

Create your real `.env` file from the example:

```bash
cp .env.example .env
```

Open `.env` and paste in your Atlas connection string:

```
MONGO_URI=mongodb+srv://yourname:yourpassword@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
DB_NAME=playlist_manager
```

Run the server:

```bash
uvicorn main:app --reload
```

The API will be running at **http://localhost:8000**.
You can view interactive API docs at **http://localhost:8000/docs**.

---

## 4. Frontend setup (React + Vite)

```bash
cd frontend/my-app
npm install
npm run dev
```

The app runs at **http://localhost:5173** as before, and now persists
data through the backend.

A `.env` file is already included pointing the frontend at the backend:

```
VITE_API_URL=http://localhost:8000
```

(If you later deploy the backend somewhere else, just update this URL.)

---

## 5. How it works

- The frontend keeps the exact same UI/components — `App.jsx` now calls
  `api.js`, which sends requests to the FastAPI backend using `fetch`.
- The backend exposes simple REST endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/playlists` | get all playlists with their songs |
| POST | `/playlists` | create a playlist `{ "name": "..." }` |
| DELETE | `/playlists/{id}` | delete a playlist |
| POST | `/playlists/{id}/songs` | add a song `{ "name": "..." }` |
| DELETE | `/playlists/{id}/songs/{song_id}` | remove a song |

- All the same validation rules you had before (no empty names, no duplicate
  playlist/song names) are enforced on the backend too, so the app behaves
  the same even if someone calls the API directly.

---

## 6. Run both together

You need **two terminals** open at the same time:

```bash
# Terminal 1
cd backend
source venv/bin/activate
uvicorn main:app --reload

# Terminal 2
cd frontend/my-app
npm run dev
```

Then open http://localhost:5173 in your browser.
