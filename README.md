# Shaadi Seating Solver

### Intelligent Wedding Guest Seating & Venue Management Platform

Shaadi Seating Solver (ShaadiFlow) is a constraint-aware wedding seating and venue management platform designed to simplify guest allocation for large-scale events.

The platform combines automated seating optimization, guest management, accessibility-aware allocation, dynamic reseating, and venue visualization to help organizers manage complex wedding seating arrangements.

Built using **React, FastAPI, Google OR-Tools, and AWS cloud services**, the project aims to make wedding seating more organized, efficient, and adaptable to last-minute changes.

---

## 1. Problem Statement

Managing seating arrangements for a large wedding involves several interconnected challenges:

- Managing hundreds of guests and their RSVP statuses.
- Maintaining family relationships and social preferences.
- Separating guests who should not be seated together.
- Respecting table capacities and venue restrictions.
- Accommodating elderly guests and guests with accessibility requirements.
- Handling late RSVPs and cancellations.
- Minimizing disruption when existing seating arrangements change.

Traditional manual seating arrangements are time-consuming, difficult to maintain, and prone to errors.

**Shaadi Seating Solver addresses these challenges through automated constraint-based optimization and centralized venue management.**

## 2. Our Solution

The platform integrates guest management, seating optimization, and venue visualization into a unified application.

### Key Features

**1. Intelligent Seating Optimization**

- Automatically assigns confirmed guests to appropriate tables.
- Respects table capacity restrictions.
- Keeps specified guest pairs separate.
- Considers family relationships and seating preferences.
- Accounts for accessibility and comfort requirements.
- Generates optimization diagnostics and assignment reports.

**2. Venue Visualization**

- Displays venue tables and seating zones.
- Supports table selection and occupancy visualization.
- Connects venue table metadata with the optimization engine.
- Provides an integration interface for the interactive 3D venue module.

**3. Accessibility-Aware Seating**

- Considers wheelchair, hearing, and vision accessibility requirements.
- Supports comfortable seating preferences.
- Accounts for venue zones and draught-related restrictions.

**4. Dynamic Reseating**

- Processes late RSVPs.
- Recalculates seating assignments when guest information changes.
- Prioritizes retaining existing assignments wherever possible.
- Reports changes between previous and updated arrangements.

**5. Guest Management and Check-in**

- Maintains guest profiles and family information.
- Tracks confirmed, pending, and declined RSVPs.
- Supports guest information updates.
- Records guest check-in status.
- Retrieves current seating assignments.

**6. Event Management Dashboard**

- Displays guest and seating statistics.
- Tracks confirmed, pending, checked-in, and seated guests.
- Provides access to guest management and seating workflows.

---

## 3. AWS Cloud Architecture

AWS provides the cloud integration layer for serverless optimization, storage, request processing, and monitoring.

### AWS Services Integrated

| AWS Service | Implementation |
|---|---|
| **AWS Lambda** | Executes the serverless seating optimization handler. Supports direct invocations and SQS-triggered processing. |
| **Amazon S3** | Reads JSON guest and table inputs and stores generated seating plan files. |
| **Amazon DynamoDB** | Stores seating plan metadata and request idempotency records. |
| **Amazon SQS** | Supports asynchronous optimization requests and duplicate-message handling. |
| **Amazon CloudWatch** | Receives structured application logs and embedded optimization metrics. |
| **Amazon Cognito** | Supports backend JWT verification using Cognito User Pool JWKS. |

### Architecture Overview

```text
                 EVENT ORGANIZERS
                        |
                        v
                REACT FRONTEND
                 (TypeScript)
                        |
                        v
                 FASTAPI BACKEND
                        |
             +----------+----------+
             |                     |
             v                     v
        Guest APIs           Seating APIs
             |                     |
             v                     v
          SQLite          OR-Tools CP-SAT
                                   |
                                   v
                          Seating Assignments


              AWS SERVERLESS PATH
                        |
                        v
                  Amazon SQS
                        |
                        v
                   AWS Lambda
                        |
              +---------+---------+
              |         |         |
              v         v         v
             S3      DynamoDB   CloudWatch
              |         |
              v         v
        Seating Plans  Plan Metadata
                    & Idempotency
```

### AWS Implementation Details

**AWS Lambda**

The Lambda handler supports direct JSON invocations and SQS event processing. It can execute seating optimization and return optimization results.

**Amazon S3**

- Reads guest and table JSON input files.
- Stores generated seating plan JSON files.
- Supports versioned plan storage and stable request-based keys.

**Amazon DynamoDB**

- Stores seating plan metadata and references to S3 objects.
- Maintains request processing states.
- Supports idempotency to prevent duplicate optimization requests from being processed unnecessarily.

**Amazon SQS**

- Processes optimization requests asynchronously.
- Handles duplicate requests.
- Supports partial batch failure responses for retryable messages.

**Amazon CloudWatch**

- Emits structured JSON logs.
- Reports metrics including guest count, optimization runs, and solver execution duration.

**Amazon Cognito**

- Backend authentication verifies JWT tokens using the configured Cognito User Pool JWKS endpoint.

### AWS Deployment Status

The repository contains AWS integration code and a local testing mode. However, a fully deployed, live AWS environment has not yet been verified.

AWS resource provisioning, IAM configuration, Lambda deployment, and SQS event source mapping require deployment configuration.

The FastAPI application currently uses SQLite for its local database. The DynamoDB adapter is used separately by the AWS optimization workflow.

See `backend/AWS_DEPLOYMENT.md` for AWS configuration and deployment requirements.

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| UI | CSS, Lucide React |
| Routing | React Router |
| Authentication | Cognito JWT verification, OIDC libraries |
| Backend | Python, FastAPI |
| Data Validation | Pydantic |
| ORM | SQLAlchemy |
| Local Database | SQLite |
| Optimization | Google OR-Tools CP-SAT |
| AWS SDK | boto3 |
| Cloud Infrastructure | AWS Lambda, S3, DynamoDB, SQS, CloudWatch, Cognito |

---

## 5. Seating Optimization Engine

The seating optimization engine uses **Google OR-Tools CP-SAT** to calculate suitable guest-to-table assignments.

### Hard Constraints

These conditions must be satisfied by a valid seating solution:

- Every confirmed guest is assigned exactly once.
- Table capacity must not be exceeded.
- Restricted guest pairs must be seated separately.
- Mandatory and allowed table restrictions must be respected.
- Accessibility requirements must be matched against table suitability.

### Soft Constraints

These preferences influence the optimization objective:

- Keep family members together where possible.
- Prioritize preferred companions.
- Consider comfortable seating zones.
- Avoid unsuitable or draughty seating areas.
- Minimize unnecessary changes to existing assignments.

### Optimization Output

The optimizer returns:

- Optimization status (`OPTIMAL`, `FEASIBLE`, or other status).
- Guest-to-table assignments.
- Objective score.
- Changes from previous assignments.
- Diagnostics.
- Excluded guest IDs.
- Optimization execution time.

The system distinguishes between a feasible solution and a proven optimal solution.

---

## 6. Dynamic Seating and Reseating

A key capability is handling last-minute changes without unnecessarily disturbing existing arrangements.

### Example Workflow

1. A new guest confirms attendance.
2. The organizer submits the late RSVP.
3. The backend creates or updates the guest record.
4. The optimizer receives the updated guest list and venue table information.
5. Previous assignments are supplied to the optimization engine.
6. The optimizer generates a revised seating arrangement.
7. Successful assignments are persisted.
8. The updated seating information is made available to the frontend.

This approach prioritizes assignment stability while accommodating new guests and existing constraints.

---

## 7. Backend API

The FastAPI backend exposes REST endpoints for guest management, RSVP updates, seating retrieval, and optimization.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend health check |
| POST | `/guests/generate` | Generate synthetic guest records |
| GET | `/guests` | Retrieve guests with pagination and filters |
| POST | `/guests` | Create a guest |
| GET | `/guests/{guest_id}` | Retrieve an individual guest |
| PATCH | `/guests/{guest_id}` | Update guest information |
| POST | `/guests/{guest_id}/rsvp` | Update RSVP status |
| POST | `/guests/{guest_id}/checkin` | Mark a guest as checked in |
| GET | `/guests/constraints` | Retrieve guest constraints |
| POST | `/guests/constraints` | Create a guest separation constraint |
| DELETE | `/guests/constraints/{constraint_id}` | Delete a constraint |
| GET | `/seating` | Retrieve current seating assignments |
| GET | `/seating/stats` | Retrieve seating statistics |
| POST | `/optimize` | Execute seating optimization |
| POST | `/guests/late-rsvp` | Process a late RSVP and re-optimize seating |

Interactive API documentation is available through FastAPI at `/docs`.

---

## 8. Running the Project Locally

### Prerequisites

- Node.js and npm
- Python 3.10+
- Git

### Clone the Repository

```bash
git clone https://github.com/ddakshatha18-spec/Shaadi-flow.git
cd Shaadi-flow
```

### Backend Setup

```bash
cd backend

python -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt
```

Install additional backend authentication and optional guest-generation dependencies if required:

```bash
pip install "python-jose[cryptography]" httpx python-dotenv faker
```

Start the backend:

```bash
uvicorn main:app --reload
```

Backend URL:

```text
http://localhost:8000
```

API documentation:

```text
http://localhost:8000/docs
```

### Frontend Setup

Open another terminal:

```bash
cd frontend

npm install
npm run dev
```

The frontend is served by Vite, normally at:

```text
http://localhost:5173
```

Configure `VITE_API_BASE_URL` if the backend is running at a different address.

### Generate Synthetic Guests

With the backend running:

```bash
curl -X POST "http://localhost:8000/guests/generate?count=400"
```

This endpoint uses Faker to generate synthetic guest records.

Some write and optimization endpoints require a valid Cognito bearer token. Configure the required backend environment variables using `backend/.env.example`. Never commit credentials or secrets.

---

## 9. AWS Serverless Optimization Workflow

The AWS Lambda handler supports two invocation patterns:

**Direct invocation**

Accepts a JSON payload containing guest and table information, or S3 references to the input JSON files.

**SQS-triggered invocation**

Processes queued optimization requests containing a request ID and seating input.

The workflow supports:

- Loading guest and table data from S3.
- Executing the seating optimization engine.
- Saving generated seating plans to S3.
- Storing plan metadata in DynamoDB.
- Tracking request idempotency.
- Handling retryable SQS messages.
- Emitting optimization metrics and logs.

The handler supports `AWS_MODE=local` for local execution without creating AWS clients. AWS mode requires the relevant cloud resources and permissions to be configured.

---

## 10. Current Implementation Boundaries

The following distinctions are important when evaluating the current implementation:

- The frontend's `Venue3D` component currently uses the 2D floor-plan component as a placeholder for the final 3D integration.
- The frontend includes mock/local authentication and some workflows that are not yet connected to completed backend APIs.
- The FastAPI application uses SQLite locally; DynamoDB is part of the separate AWS optimization adapter.
- The backend supports guest check-in, but a complete QR scanning workflow should not be considered implemented solely on the basis of that endpoint.
- AWS integration code is present, but a complete live AWS deployment has not been verified.
- The Lambda Dockerfile references `requirements-lambda.txt`, which must be supplied before building the Lambda container.

---

## 11. Team Contributions

| Team Member | Responsibilities |
|---|---|
| Person 1 | Venue modelling, floor-plan processing, spatial data, and interactive venue visualization |
| Person 2 | Seating optimization, constraint modelling, assignment generation, and reseating logic |
| Person 3 | Backend APIs, guest database, and AWS integration |
| Person 4 | Frontend dashboard, application integration, documentation, and demonstration |

---

## 12. Future Scope

- Complete interactive 3D venue visualization.
- QR-based guest check-in and scanning.
- Real-time synchronization across organizer devices.
- Automated guest notifications.
- Advanced relationship-aware seating recommendations.
- Multi-room and multi-hall venue support.
- Improved optimization for larger events.
- Advanced guest arrival and venue occupancy analytics.
- Fully deployed AWS infrastructure and production monitoring.

---

## 13. Project Impact

Shaadi Seating Solver aims to make large-scale wedding seating more organized, accessible, and adaptable.

By combining constraint-based optimization, guest management, venue visualization, and AWS serverless integration, the platform provides a foundation for managing complex seating arrangements and responding intelligently to last-minute event changes.

**Built for smarter, smoother, and more inclusive wedding experiences.**

---

## Acknowledgements

Developed as part of the Winter Hacks hackathon.

- **Project:** Shaadi Seating Solver
- **Team Size:** 4
- **Venue Reference:** Hyderabad International Convention Centre (HICC)
- **Cloud Platform:** Amazon Web Services (AWS)

**Repository:** https://github.com/ddakshatha18-spec/Shaadi-flow
