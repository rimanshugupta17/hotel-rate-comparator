# Staywise hotel rate comparator

Staywise is a full stack TypeScript assessment project. The React app gives travelers a polished city and date search. An Express API starts a Temporal workflow, which asks two mock hotel suppliers for rates in parallel, handles supplier errors and retries, and returns the cheapest available result.

## Assignment summary

Build a full stack hotel search application using React/Next.js, Node.js, TypeScript, Express (or a similar framework), and Temporal. The UI needs city, check-in, and check-out inputs, a loading state, a clear error state, and a result with hotel name, price, and supplier. The backend needs a `/api/search-hotels` endpoint and two mock supplier endpoints (`/supplierA/hotels` and `/supplierB/hotels`) that can simulate delays, timeouts, empty results, and server errors. Supplier calls should run concurrently; the workflow should select the cheapest hotel, retry transient errors, handle slow suppliers, and stop cleanly when canceled. Tests should cover cheapest-rate selection, ties, empty and failed suppliers, retry behavior, timeout/cancellation behavior, and the UI/API path. Submission also asks for setup instructions, tests, known limitations, and repository access for the assessor.

## Requirements

- Node.js 20 or newer and npm 10 or newer
- Temporal CLI for a local development server: `temporal server start-dev`

## Run locally

1. Install workspace dependencies with `npm install`.
2. Start a local Temporal server in its own terminal with `temporal server start-dev` (default address `localhost:7233`).
3. Start the API with `npm run dev:api` (port 4000).
4. Start the Temporal worker with `npm run dev:worker`.
5. Start the web app with `npm run dev:web` (Vite prints its local URL, usually `http://localhost:5173`).

Optional environment variables: `TEMPORAL_ADDRESS` (defaults to `localhost:7233`), `API_BASE_URL` for the worker’s supplier calls (defaults to `http://localhost:4000`), `PORT` (API port, defaults to 4000), and `VITE_API_URL` (frontend API origin, defaults to `http://localhost:4000`).

## Scripts

| Command | What it runs |
| --- | --- |
| `npm run dev:web` | Vite frontend |
| `npm run dev:api` | Express API and mock suppliers |
| `npm run dev:worker` | Temporal workflow worker |
| `npm run build` | Build API and frontend |
| `npm test` | Temporal workflow scenario tests (requires the local Temporal server to be running) |

## Mock supplier controls

In development, configure supplier behavior with `POST /dev/suppliers/A/config` or `POST /dev/suppliers/B/config`. The JSON body accepts `delayMs` (0–30,000), `error` (boolean), `empty` (boolean), and `remainingFailures` (number of initial 503 responses). Example: `{"delayMs":6500}` simulates a slow response; `{"remainingFailures":2}` simulates two transient failures before success. Omitted values reset to defaults (0 ms, no forced error, non-empty, and no transient failures). These controls are disabled when `NODE_ENV=production`.

## Known assumptions and limitations

- Prices are illustrative USD nightly rates and the mock suppliers return one seeded hotel each. Search dates and city are validated and passed through, but mock inventory does not vary by destination or dates.
- The workflow has a five-second response window for both suppliers. It retries failed activities up to three total attempts. If one usable result is available at the deadline, it cancels any still-running activity; if neither has usable results, it returns an error.
- The search button changes to “Cancel search” while a request is running. Canceling aborts the browser request, and the API cancels its Temporal workflow, including any outstanding supplier activity.
- No real supplier credentials or booking flow are included. The assessment’s repository-access request must be completed by the project owner when the repository is ready to share.
