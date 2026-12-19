# Sentinel — Deployment Risk Intelligence

Sentinel is a full-stack MERN application that helps software engineering teams evaluate deployment risk by connecting service dependencies, deployment test results and operational incidents.

## Problem Statement

Engineering teams often manage services, deployments and incidents separately. This makes it difficult to identify the downstream consequences of a deployment before releasing it.

Sentinel brings these relationships together in a single engineering dashboard and provides explainable, deterministic risk assessments.

## Features

- Service registry with ownership, criticality and dependencies.
- Deployment tracking with versions, environments, statuses and test results.
- Incident management with severity classification and resolution.
- Interactive service dependency visualization.
- Transitive downstream impact analysis.
- Explainable deployment risk scoring and recommendations.
- Search, create, update and delete operations.
- Input validation and centralized API error handling.
- Persistent MongoDB storage.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Visualization | React Flow |
| Icons | Lucide React |
| Testing | Node.js Test Runner, Supertest |
| Development Tools | VS Code, Git, CodeZero, ChatGPT |
| Local Database Hosting | Docker |

## Architecture

```mermaid
flowchart TD
    A[React Dashboard] <-->|REST API / JSON| B[Express.js Server]
    B --> C[Request Validation]
    C --> D[Mongoose Models]
    D <--> E[(MongoDB)]
    B --> F[Dependency Traversal]
    F --> G[Risk Engine]
    G --> A
```

The frontend handles presentation and user interactions. Express exposes REST endpoints and validates incoming requests. Mongoose manages the database schemas, while the risk engine is implemented separately as testable JavaScript functions.

## Database Models

- Service: name, description, owner, criticality and dependency references.
- Deployment: service reference, version, environment, status and test counts.
- Incident: service reference, title, description, severity and resolution status.

## Risk Analysis

Sentinel calculates a risk score between 0 and 100 using four explainable factors.

| Factor | Maximum Points |
|---|---:|
| Service criticality | 20 |
| Downstream blast radius | 25 |
| Failed tests or missing test evidence | 30 |
| Relevant open incidents | 25 |

Risk classifications:

- Low: 0–24
- Medium: 25–49
- High: 50–74
- Critical: 75–100

Downstream services are identified using breadth-first traversal with a visited set, preventing duplicate results and infinite loops in cyclic dependency graphs.

The score is a configurable engineering heuristic, not a statistically validated failure prediction.

## Example Analysis

The seeded Authentication API deployment (v2.4.0) produces:

- Risk score: 70/100 (High)
- Service criticality: 20 points
- Blast radius: 20 points
- Failed tests: 5 points
- Open incidents: 25 points
- Four potentially affected downstream services

## API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Database and API health |
| GET | /api/dashboard | Dashboard statistics |
| GET, POST | /api/services | List and create services |
| GET, PATCH, DELETE | /api/services/:id | Manage service |
| GET, POST | /api/deployments | List and create deployments |
| GET, PATCH, DELETE | /api/deployments/:id | Manage deployment |
| GET, POST | /api/incidents | List and create incidents |
| GET, PATCH, DELETE | /api/incidents/:id | Manage incident |
| GET | /api/services/:id/impact | Downstream dependency analysis |
| POST | /api/risk-analysis | Evaluate deployment risk |

## Project Structure

```text
sentinel/
  client/
    src/
      App.jsx
      App.css
      api.js
      DependencyGraph.jsx
      RecordEditor.jsx
  server/
    src/
      models/
        index.js
      services/
        risk.js
      app.js
      index.js
      seed.js
    tests/
      api.test.js
      risk.test.js
    .env.example
  README.md
```

## Installation and Setup

Prerequisites:

- Node.js 22.23.2 or compatible version
- npm
- MongoDB 8.0, or Docker

Clone the repository:

```bash
git clone https://github.com/abhinav-secret/sentinel.git
cd sentinel
```

Start MongoDB locally using Docker:

```bash
docker run -d --name sentinel-mongo -p 127.0.0.1:27017:27017 -v sentinel-data:/data/db mongo:8.0
```

Configure the backend:

```powershell
cd server
npm ci
Copy-Item .env.example .env
npm run dev
```

In another terminal, optionally populate the demonstration dataset:

```bash
cd server
npm run seed
```

Start the frontend in a separate terminal:

```bash
cd client
npm ci
npm run dev
```

Open http://localhost:5173.

The backend is available at http://localhost:5000.

## Testing

With local MongoDB running:

```bash
cd server
npm test
```

Verified automated test results:

- 9 risk engine and graph traversal tests
- 18 REST API test cases, including 16 workflow subtests
- 1 complete REST API workflow test
- 28 passed, 0 failed

Tests cover cyclic dependencies, downstream impact, missing test results, invalid IDs, duplicate services, negative test counts, reference validation, deletion protection and incident-based risk recalculation.

Integration tests use a separate temporary database to preserve demonstration data.

Frontend production build:

```bash
cd client
npm run build
npm run lint
```

## Screenshots

### dependency map

![dependency map](docs/screenshots/dependency_map.jpeg)

### overview

![overview](docs/screenshots/overview.jpeg)

### risk analysis

![risk analysis](docs/screenshots/risk_analysis.jpeg)

### services

![services](docs/screenshots/services.jpeg)

### tests

![tests](docs/screenshots/tests.jpeg)

## AI Development Experience

CodeZero by Frigga Labs was used during development.

### Activity 1 — Architecture Planning

CodeZero inspected the initialized workspace and proposed database models, REST endpoints, application structure and weighted risk factors.

The proposed architecture was simplified to three MongoDB collections and a separate deterministic risk engine suitable for the assessment timeframe.

The resulting architecture was verified through running API requests and automated tests.

### Activity 2 — Backend Implementation Attempt

CodeZero was instructed to implement the backend, validation, dependency traversal and risk analysis.

The implementation attempt encountered repository registration restrictions and the OpenRouter free-model request limit. Consequently, the remaining implementation was completed with ChatGPT assistance and independently executed and tested in the local development environment.

CodeZero was not responsible for generating the entire application.


### Activity 3 — Dependency Traversal Review

- Tool: CodeZero with Codex as the AI provider.
- Task: Review the dependency traversal algorithm and existing tests.
- Contribution: CodeZero confirmed cycle handling, isolated-service behavior and shared-path deduplication. It identified missing coverage for repeated dependency entries.
- Independent verification: Added a duplicate-edge regression test and executed the test suite locally.
- Outcome: Test coverage expanded from 25 to 26 test entries.

### Activity 4 — API Validation and Debugging

- Tool: CodeZero with Codex as the AI provider.
- Task: Review Express request validation and identify uncovered edge cases.
- Contribution: CodeZero identified that POST /api/risk-analysis could return HTTP 500 when the request body was absent.
- Independent verification: Added two regression tests and reproduced the bug. The suite reported 27 passing tests and one failure.
- Fix: Added explicit request-body and deployment ID validation to return HTTP 400 for invalid input.
- Outcome: All 28 test entries passed after the fix.
- Git commit: 6b01ec8

### Final Development Outcome

The AI suggestions were reviewed, implemented selectively and verified using automated tests against a real MongoDB database. The final test suite reported 28 passing test entries and zero failures.

## Known Limitations

- Designed as a local single-user demonstration, without authentication or role-based access control.
- Engineering records are manually entered or populated using a seed dataset.
- No live GitHub, cloud infrastructure or CI/CD integrations.
- Risk weights are heuristic rather than calibrated against historical failures.
- Graph layout and database queries are intended for small engineering environments.
- Concurrent modification and large-scale performance have not been validated.

## Author

Abhinav Pulidindi

Developed as a practical software development assessment for Frigga Cloud Labs.



