# ShaadiFlow – Intelligent Wedding Seating Solver

### Smart Guest Management, Seating Optimization & Venue Planning

ShaadiFlow is an intelligent wedding seating and venue management platform designed to simplify the complexities of organizing large-scale wedding events.

The platform combines **constraint-based seating optimization, guest management, venue visualization, dynamic reseating, and AWS cloud integration** to help wedding organizers create efficient, accessible, and well-organized seating arrangements.

Built using React, FastAPI, Google OR-Tools, and Amazon Web Services (AWS), ShaadiFlow aims to transform traditional manual seating arrangements into an intelligent and adaptable planning experience.

---

## 1. Problem Statement

Managing seating arrangements for a large wedding involves several interconnected challenges:

- Managing hundreds of guests and their RSVP statuses.
- Maintaining family relationships and social preferences.
- Separating guests who should not be seated together.
- Respecting table capacities and venue restrictions.
- Accommodating elderly guests and guests with accessibility requirements.
- Handling late RSVPs and last-minute cancellations.
- Minimizing disruption when existing seating arrangements change.

Traditional manual seating arrangements are time-consuming, difficult to maintain, and prone to errors.

**ShaadiFlow addresses these challenges through automated constraint-based optimization and centralized venue management.**

---

## 2. Our Solution

ShaadiFlow integrates guest management, seating optimization, and venue planning into a unified application.

### Key Features

#### 1. Intelligent Seating Optimization
- Automatically assigns confirmed guests to appropriate tables.
- Respects table capacity restrictions.
- Keeps specified guest pairs separate.
- Considers family relationships and seating preferences.
- Accounts for accessibility and comfort requirements.
- Generates optimization diagnostics and assignment reports.

#### 2. Venue Visualization
- Displays venue tables and seating zones.
- Supports table selection and occupancy visualization.
- Connects venue table metadata with the seating optimization engine.
- Provides an integration interface for interactive 3D venue visualization.

#### 3. Accessibility-Aware Seating
- Considers wheelchair, hearing, and vision accessibility requirements.
- Supports comfortable seating preferences.
- Accounts for venue zones and draught-related restrictions.
- Helps accommodate elderly guests and guests with special requirements.

#### 4. Dynamic Reseating
- Processes late RSVPs.
- Recalculates seating assignments when guest information changes.
- Prioritizes retaining existing assignments wherever possible.
- Reports changes between previous and updated arrangements.

#### 5. Guest Management and Check-in
- Maintains guest profiles and family information.
- Tracks confirmed, pending, and declined RSVPs.
- Supports guest information updates.
- Records guest check-in status.
- Retrieves current seating assignments.

#### 6. Event Management Dashboard
- Displays guest and seating statistics.
- Tracks confirmed, pending, checked-in, and seated guests.
- Provides access to guest management and seating workflows.

---

## 3. AWS Cloud Architecture

ShaadiFlow incorporates Amazon Web Services (AWS) to support authentication, asynchronous optimization processing, cloud storage, and monitoring.

The architecture connects the Wedding Planner web application and Hosting Family Portal to a centralized FastAPI backend, with AWS services supporting the seating optimization workflow.

### AWS Architecture Diagram

```mermaid
flowchart TB
    subgraph APPLICATION["APPLICATION LAYER"]
        direction LR
        WP["Wedding Planner<br/>Web Application"]
        FP["Hosting Family<br/>Family Portal"]
    end

    COG["Amazon Cognito<br/>Authentication"]

    API["FastAPI Backend<br/>API Server"]

    subgraph AWS["AWS CLOUD INFRASTRUCTURE"]
        direction TB
        SQS["Amazon SQS<br/>Optimization Request Queue"]
        LAMBDA["AWS Lambda<br/>Serverless Optimization"]
        
        subgraph STORAGE["DATA STORAGE"]
            direction LR
            S3[("Amazon S3<br/>Seating Plans & JSON Files")]
            DDB[("Amazon DynamoDB<br/>Plan Metadata & Request States")]
        end

        CW["Amazon CloudWatch<br/>Logs & Metrics"]
    end

    WP --> COG
    FP --> COG
    COG --> API
    API --> SQS
    SQS --> LAMBDA
    LAMBDA --> S3
    LAMBDA --> DDB
    LAMBDA --> CW

    style APPLICATION fill:#eaf2ff,stroke:#3973b9,stroke-width:2px
    style AWS fill:#fff4e5,stroke:#e69a35,stroke-width:2px
    style STORAGE fill:#f1f5f9,stroke:#64748b,stroke-width:1px
```

*Figure: ShaadiFlow – AWS Cloud Architecture*

### Architecture Components

| Component | Responsibility |
|---|---|
| Wedding Planner (Web App) | Main interface for wedding organizers to manage guests, seating arrangements, and venue operations. |
| Hosting Family (Family Portal) | Family-facing interface for accessing relevant wedding and guest information. |
| Amazon Cognito | Handles user authentication and supports JWT-based identity verification. |
| FastAPI Backend | Handles application APIs, guest management, seating requests, and communication with the optimization workflow. |
| Amazon SQS | Acts as the request queue for asynchronous seating optimization tasks. |
| AWS Lambda | Executes the serverless seating optimization workflow using Google OR-Tools. |
| Amazon DynamoDB | Stores seating plan metadata, request states, and references to generated plans. |
| Amazon S3 | Stores seating plan JSON files and optimization input/output data. |
| Amazon CloudWatch | Supports application logging and optimization metrics. |

### AWS Services and Their Roles

**Amazon Cognito – Authentication**
- Supports user authentication.
- Provides identity tokens for authenticated requests.
- The backend verifies Cognito JWTs using the configured User Pool JWKS endpoint.

**Amazon SQS – Request Queue**
- Receives optimization requests for asynchronous processing.
- Helps decouple API request handling from optimization execution.
- Supports duplicate-request handling and partial batch failure processing.

**AWS Lambda – Serverless Optimization**
- Executes the seating optimization workflow.
- Uses Google OR-Tools CP-SAT to generate seating assignments.
- Supports direct invocation and SQS-triggered processing.

**Amazon DynamoDB – Metadata Management**
- Stores seating plan metadata and references to stored plans.
- Maintains request processing and idempotency information.
- Helps track optimization requests.

**Amazon S3 – Cloud Storage**
- Stores generated seating plan JSON files.
- Supports reading optimization input data.
- Provides storage for optimization outputs.

**Amazon CloudWatch – Monitoring**
- Receives structured application logs.
- Supports embedded optimization metrics.
- Helps monitor execution and troubleshoot failures.

### AWS Request Processing Workflow

1. **User Access:** Wedding organizers access the Wedding Planner application, while hosting family members access the Family Portal.
2. **Authentication:** Amazon Cognito supports user authentication and identity verification.
3. **Backend Processing:** FastAPI receives application requests and processes guest details, seating constraints, and venue information.
4. **Request Queuing:** Optimization requests are submitted to Amazon SQS.
5. **Serverless Execution:** AWS Lambda processes queued requests and invokes the Google OR-Tools optimization engine.
6. **Cloud Storage:** Generated seating plans are stored in Amazon S3, while metadata and request states are maintained in DynamoDB.
7. **Monitoring:** CloudWatch supports logging and monitoring of optimization activity.
8. **Result Retrieval:** The generated seating plan can be retrieved using its stored reference and made available to the application.

### Why AWS?

- **Scalability:** SQS and Lambda support asynchronous processing of optimization requests.
- **Reliability:** Request tracking and idempotency handling help manage repeated requests.
- **Security:** Cognito supports authenticated access to backend functionality.
- **Cloud Storage:** S3 stores seating plans while DynamoDB maintains their metadata.
- **Separation of Concerns:** The frontend, backend, optimization engine, and storage services have distinct responsibilities.
- **Observability:** CloudWatch supports monitoring and troubleshooting.

*Implementation note: AWS integration code is present in the repository. The local FastAPI application uses SQLite, while the AWS adapters provide the cloud optimization workflow. Full live AWS deployment and end-to-end cloud execution should be verified separately.*

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| UI | CSS, Lucide React |
| Routing | React Router |
| Authentication | Amazon Cognito, OIDC libraries |
| Backend | Python, FastAPI |
| Data Validation | Pydantic |
| ORM | SQLAlchemy |
| Local Database | SQLite |
| Optimization Engine | Google OR-Tools CP-SAT |
| AWS SDK | boto3 |
| Cloud Infrastructure | AWS Lambda, Amazon S3, Amazon DynamoDB, Amazon SQS, Amazon CloudWatch, Amazon Cognito |

---

## 5. Seating Optimization Engine

The core seating engine uses **Google OR-Tools CP-SAT** to calculate suitable guest-to-table assignments.

The optimization model considers guest relationships, table capacities, accessibility requirements, seating preferences, and existing assignments.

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
- Optimization diagnostics.
- Excluded guest IDs.
- Optimization execution time.

The system distinguishes between a feasible solution and a proven optimal solution.

---

## 6. Dynamic Seating and Reseating

One of ShaadiFlow's important capabilities is handling last-minute changes without unnecessarily disturbing existing arrangements.

### Example Workflow

1. A new guest confirms attendance.
2. The organizer submits the late RSVP.
3. The backend creates or updates the guest record.
4. The optimizer receives the updated guest list and venue table information.
5. Previous assignments are supplied to the optimization engine.
6. The optimizer generates a revised seating arrangement.
7. Successful assignments are persisted.
8. Updated seating information is made available to the frontend.

This approach prioritizes assignment stability while accommodating new guests and existing constraints.

---

## 7. Backend API Endpoints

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

- Python 3.10+
- Node.js and npm
- Git

### Clone the Repository

```bash
git clone https://github.com/ddakshatha18-spec/Shaadi-flow.git
cd Shaadi-flow
```

### Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create and activate a virtual environment:

```bash
python -m venv .venv
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Install additional dependencies used by authentication and optional synthetic guest generation if they are not already installed:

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

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

The frontend is normally available at:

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

The AWS Lambda handler supports two invocation patterns.

### Direct Invocation

Accepts a JSON payload containing guest and table information, or S3 references to the input JSON files.

### SQS-Triggered Invocation

Processes queued optimization requests containing a request ID and seating input.

### Workflow Capabilities

- Loading guest and table data from S3.
- Executing the seating optimization engine.
- Saving generated seating plans to S3.
- Storing plan metadata in DynamoDB.
- Tracking request idempotency.
- Handling retryable SQS messages.
- Emitting optimization metrics and logs.

The handler supports `AWS_MODE=local` for local execution without creating AWS clients. AWS mode requires the relevant cloud resources and permissions to be configured.

Refer to `backend/AWS_DEPLOYMENT.md` for AWS configuration and deployment requirements.

---

## 10. Current Implementation Status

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

ShaadiFlow aims to make large-scale wedding seating more organized, accessible, and adaptable.

By combining constraint-based optimization, guest management, venue visualization, and AWS serverless integration, the platform provides a foundation for managing complex seating arrangements and responding intelligently to last-minute event changes.

**Built for smarter, smoother, and more inclusive wedding experiences.**

---

## Acknowledgements

Developed as part of the Winter Hacks Hackathon.

| Detail | Information |
|---|---|
| Project | ShaadiFlow – Intelligent Wedding Seating Solver |
| Team Size | 4 |
| Venue Reference | Hyderabad International Convention Centre (HICC) |
| Cloud Platform | Amazon Web Services (AWS) |
| Optimization Engine | Google OR-Tools CP-SAT |

**Repository:** [ShaadiFlow – GitHub](https://github.com/ddakshatha18-spec/Shaadi-flow)
