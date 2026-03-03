# Wanderlust - AI-Powered Travel Planner

## Overview
A full-stack travel planning application that uses AI to generate personalized trip itineraries based on user preferences including activities, food, and budget. References real rating sites (TripAdvisor, Google Reviews, Booking.com, Skytrax) to recommend the best options. Features user authentication, a visual hero-driven home page, and mock/demo mode for instant testing.

## Architecture
- **Frontend**: React + Vite + TailwindCSS + shadcn/ui (port 5000)
- **Backend**: Python FastAPI (port 8000)
- **Database**: PostgreSQL via SQLAlchemy
- **Auth**: JWT tokens (bcrypt password hashing, python-jose for JWT)
- **AI**: OpenAI (via Replit AI Integrations) for itinerary generation
- **Proxy**: Express proxies `/api` requests to Python backend

## Project Structure
```
backend/                  # Python FastAPI backend
  main.py                 # FastAPI app entry point
  database.py             # SQLAlchemy engine/session setup
  models.py               # SQLAlchemy models (User, Trip, ItineraryDay, Flight, Hotel, Booking)
  routes/
    auth.py               # Register, login, /me endpoints
    trips.py              # Trip CRUD, AI generation, booking endpoints
  services/
    auth.py               # Password hashing, JWT creation/validation, auth dependencies
    ai_planner.py         # OpenAI-powered itinerary generation
    mock_data.py          # Mock data for demo mode (?mock=true)

client/src/               # React frontend
  pages/
    Home.tsx              # Main 3-step trip planner UI with hero image
    AuthPage.tsx          # Login/register page (split-screen layout)
  lib/
    auth.tsx              # AuthProvider context + useAuth hook (JWT in localStorage)
    queryClient.ts        # TanStack Query setup
  assets/images/          # Generated images (logo, hero, destination cards, bg-europe/beach/city/adventure)
  components/ui/          # shadcn/ui components

server/                   # Express server (proxies API to Python)
  index.ts                # Express app with proxy (MUST be before body parser)
  vite.ts                 # Vite dev server setup
```

## API Endpoints (Python/FastAPI on :8000)

### Auth
- `POST /api/auth/register` - Create account (returns JWT + user)
- `POST /api/auth/login` - Login (returns JWT + user)
- `GET /api/auth/me` - Get current user (requires Bearer token)

### Favourites (requires auth)
- `GET /api/favourites` - List user's favourites
- `POST /api/favourites` - Add a favourite (item_type, name, description, metadata)
- `DELETE /api/favourites/:id` - Remove favourite by ID
- `DELETE /api/favourites?item_type=&name=` - Remove favourite by type+name

### Trips
- `GET /api/health` - Health check
- `POST /api/trips` - Create a new trip (optionally linked to user, accepts `origin_city`)
- `GET /api/trips` - List trips (filtered by user if authenticated)
- `GET /api/trips/:id` - Get trip details with itinerary
- `POST /api/trips/:id/generate` - AI-generate itinerary (?mock=true for demo)
- `POST /api/trips/:id/bookings` - Create a booking for a trip
- `DELETE /api/trips/:id` - Delete a trip
- `POST /api/trips/search-destinations` - AI-powered destination search

## Authentication Flow
1. Frontend stores JWT in localStorage via AuthProvider context
2. Token sent as `Authorization: Bearer <token>` header on API requests
3. Backend uses `get_optional_user` dependency (returns User or None)
4. Trips are linked to users via `user_id` FK (nullable for guest users)
5. Guest users can still use the app without signing in

## Key Dependencies
- Python: fastapi, uvicorn, sqlalchemy, psycopg2-binary, openai, pydantic, bcrypt, python-jose, cryptography
- Node.js: react, vite, tailwindcss, @tanstack/react-query, wouter, lucide-react, http-proxy-middleware

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection string
- `SESSION_SECRET` - JWT signing secret
- `AI_INTEGRATIONS_OPENAI_API_KEY` - OpenAI API key (via Replit AI Integrations)
- `AI_INTEGRATIONS_OPENAI_BASE_URL` - OpenAI base URL (via Replit AI Integrations)

## Important Notes
- Express proxy MUST be registered BEFORE `express.json()` middleware in `server/index.ts`, otherwise POST requests to Python time out
- Proxy timeout set to 120s (AI generation takes 30-60s)
- Demo Mode toggle in header sends `?mock=true` for instant test data
- Mock data uses `copy.deepcopy` to prevent state contamination between requests
- Steps 2 and 3 display destination-relevant background images via `getDestinationBg()` keyword matching
- Origin City field on main form; passed to AI prompt so flight recommendations depart from user's city
- AI prompt enforces generating all requested days; server-side fallback pads missing days
- Date range uses inclusive calculation (`end - start + 1`); capped at 14 days max

## Workflow
Single workflow runs both servers:
```
PYTHON_PORT=8000 python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 & sleep 2 && npm run dev
```
