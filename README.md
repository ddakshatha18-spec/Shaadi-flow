# Shaadi Seating Solver
### Intelligent Wedding Guest Seating & Venue Management Platform

An intelligent, constraint-aware wedding seating platform that transforms traditional guest allocation into an interactive, real-time venue management experience.

Shaadi Seating Solver helps wedding organizers seat hundreds of guests while considering family relationships, personal preferences, accessibility requirements, comfort, and venue constraints.

Built using **AWS cloud services**, an optimization engine, and an interactive 3D venue visualization, the platform aims to simplify seating management before and during large-scale wedding events.

---

## 1. Problem Statement

Managing seating arrangements for a large wedding is a complex task.

Organizers must consider:

- Family relationships and social preferences.
- Guests who should or should not sit together.
- Table capacities and venue restrictions.
- Accessibility requirements for elderly guests and wheelchair users.
- Comfort considerations, including seating away from draughts or inconvenient areas.
- Last-minute RSVPs, cancellations, and guest arrivals.
- Minimal disruption when seating arrangements need to change.

Traditional manual seating arrangements are time-consuming, difficult to maintain, and prone to errors.

**Shaadi Seating Solver addresses these challenges through automated seating optimization and interactive venue management.**

## 2. Our Solution

The platform combines constraint-based optimization, 3D venue visualization, and cloud-backed guest management.

### Key Features

**1. Intelligent Seating Optimization**
- Automatically assigns guests to appropriate tables.
- Respects table capacities.
- Keeps specified guests apart.
- Prioritizes family and social preferences.
- Accounts for accessibility and comfort constraints.

**2. Interactive 3D Venue Visualization**
- Displays the actual venue layout in 3D.
- Visualizes tables, seating zones, entrances, exits, and obstacles.
- Allows organizers to select and inspect tables.
- Displays occupancy and seating assignments visually.

**3. Accessibility-Aware Seating**
- Prioritizes suitable locations for elderly guests.
- Reserves appropriate accessible seating.
- Maintains clear wheelchair-accessible pathways.
- Considers comfort-related seating restrictions.

**4. Dynamic Reseating**
- Handles late RSVPs and cancellations.
- Recalculates seating assignments when necessary.
- Minimizes unnecessary changes to existing arrangements.

**5. Guest Management and QR Check-in**
- Maintains guest information and seating assignments.
- Supports QR-based guest check-in.
- Helps organizers identify guest arrival and table occupancy.

**6. Live Venue Dashboard**
- Displays guest and table statistics.
- Tracks seating availability and occupancy.
- Highlights seating conflicts.
- Provides organizers with an overview of the event.

---

## 3. AWS Cloud Architecture

<badge color="success">AWS-powered architecture</badge>

AWS provides the cloud infrastructure for hosting, data storage, backend processing, and application delivery.

### AWS Services Used

| AWS Service | Responsibility |
|---|---|
| **Amazon S3** | Stores venue floor-plan assets and related static files. |
| **AWS Lambda** | Executes serverless backend functions and application operations. |
| **Amazon API Gateway** | Exposes backend functionality through HTTP APIs. |
| **Amazon DynamoDB / database layer** | Stores guest profiles, RSVP information, and seating records, depending on the final implementation. |
| **AWS Amplify** | Hosts and delivers the frontend application. |
| **AWS IAM** | Controls access and permissions between AWS resources. |
| **Amazon CloudWatch** | Supports application logging and monitoring. |

*The final submission should list only services actually implemented and demonstrated in the deployed application.*

### Architecture Overview

```text
                 USERS / EVENT ORGANIZERS
                           |
                           v
                 AWS Amplify Hosting
                    (Frontend)
                           |
             +-------------+-------------+
             |                           |
             v                           v
       3D Venue Interface           Management Dashboard
             |                           |
             +-------------+-------------+
                           |
                           v
                    API Gateway
                           |
                           v
                    AWS Lambda
                           |
             +-------------+-------------+
             |             |             |
             v             v             v
        Guest APIs    Seating APIs   Check-in APIs
             |             |
             v             v
        Database     Optimization Engine
                           |
                           v
                   Seating Assignments

       Amazon S3: Venue assets and floor-plan storage
       IAM: Secure access permissions
       CloudWatch: Logs and monitoring
```

The optimization engine may run as a separate service or container if its dependencies and computational requirements are unsuitable for the selected Lambda deployment.

---

## 4. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, CSS |
| 3D Visualization | Three.js, React Three Fiber, Drei |
| Backend | Python, FastAPI |
| Optimization | Google OR-Tools, Constraint Programming |
| Database | SQLite / DynamoDB, according to deployment |
| Cloud Infrastructure | **Amazon Web Services (AWS)** |
| Hosting | **AWS Amplify / selected AWS hosting service** |
| APIs | REST APIs, Amazon API Gateway |
| Serverless Computing | AWS Lambda |
| Storage | Amazon S3 |
| Monitoring | Amazon CloudWatch |

---

## 5. System Modules

### Module 1: Interactive 3D Venue

Converts the actual venue floor plan into an interactive 3D environment.

Features:
- Venue geometry and dimensions.
- Tables and seating zones.
- Entrances, exits, pillars, and obstacles.
- Accessibility pathways.
- Table selection and occupancy visualization.

### Module 2: Seating Optimization Engine

Uses constraint programming to calculate suitable guest allocations.

**Hard constraints**
- Every confirmed guest must be assigned exactly once.
- Table capacity must not be exceeded.
- Restricted guest pairs must be seated separately.
- Accessibility requirements must be satisfied.

**Soft constraints**
- Keep families and preferred groups together.
- Prioritize suitable comfort zones.
- Reduce unnecessary movement between seating arrangements.

### Module 3: Backend and Guest Management

Handles:
- Guest profile management.
- RSVP updates.
- Seating assignment retrieval.
- Check-in records.
- Communication between the frontend and optimization engine.

### Module 4: AWS Cloud Infrastructure

Provides:
- Cloud hosting and application delivery.
- Serverless API execution.
- Persistent cloud storage.
- Secure service access.
- Logging and monitoring.

### Module 5: Frontend Dashboard

Provides organizers with:
- Guest management.
- Seating optimization controls.
- Interactive 3D venue.
- Table occupancy information.
- Accessibility and seating conflict alerts.
- Check-in and event statistics.

---

## 6. Dynamic Seating and Reseating

One of the main differentiators is the ability to handle last-minute changes.

Example scenario:

1. A guest confirms attendance shortly before the event.
2. The organizer updates the RSVP.
3. The backend sends the updated guest information to the optimizer.
4. The optimizer calculates a revised arrangement.
5. Existing assignments are preserved wherever possible.
6. Only necessary seating changes are made.
7. The dashboard reflects the updated arrangement.

This approach aims to reduce disruption while maintaining seating constraints.

---

## 8. Team Contributions

| Team Member | Responsibility |
|---|---|
| Person 1 | 3D venue modelling, floor-plan processing, spatial data, table visualization. |
| Person 2 | Seating optimization, constraints, assignment generation, reseating logic. |
| Person 3 | Backend APIs, guest database, AWS infrastructure and deployment. |
| Person 4 | Frontend dashboard, integration, user interactions, documentation and demo. |

---

## 9. Running the Project Locally

### Prerequisites

- Node.js and npm
- Python 3.10+
- Git
- AWS account (for cloud deployment)

### Clone the repository

```bash
git clone <YOUR_PUBLIC_REPOSITORY_URL>
cd shaadi-seating-solver
```

### Backend Setup

```bash
cd backend

python -m venv venv
source venv/bin/activate

pip install -r ../requirements.txt

uvicorn main:app --reload
```

### Frontend Setup

Open another terminal:

```bash
cd frontend

npm install
npm run dev
```

The frontend and backend can then be accessed through their respective local development URLs.

---

## 10. AWS Deployment

The project is designed to use AWS for cloud deployment.

| Component | Deployment Target |
|---|---|
| Frontend | AWS Amplify |
| Backend APIs | Amazon API Gateway |
| Backend execution | AWS Lambda |
| Venue assets | Amazon S3 |
| Persistent data | Selected AWS database |
| Monitoring | Amazon CloudWatch |
| Permissions | AWS IAM |

Deployment instructions and configuration will be maintained in the `aws/` directory.

**Important:** AWS services should be configured with appropriate IAM permissions, environment variables, and resource policies. Credentials and secrets must never be committed to the public repository.

---

## 11. Testing

The project should be tested across the following areas:

- Seating capacity validation.
- Guest assignment uniqueness.
- Restricted guest separation.
- Accessibility requirements.
- Family grouping preferences.
- 3D venue rendering and table selection.
- RSVP updates and dynamic reseating.
- QR check-in.
- Backend API reliability.
- AWS deployment and cloud connectivity.
- End-to-end testing with 400 synthetic guests.

---

## 12. Future Scope

- Real-time synchronization across multiple organizer devices.
- Automated guest notifications.
- Advanced relationship-aware seating recommendations.
- Multi-room and multi-hall venue support.
- Improved optimization for very large events.
- Analytics for guest arrival and venue occupancy.
- Integration with wedding planning and event management platforms.

---

## 14. Project Impact

Shaadi Seating Solver aims to make large-scale wedding seating more organized, accessible, and adaptable.

By combining constraint-based optimization, interactive 3D visualization, and AWS cloud infrastructure, it provides a unified platform for managing complex seating arrangements and responding to last-minute event changes.

**Built for smarter, smoother, and more inclusive wedding experiences.**

---

## Acknowledgements

Developed as part of the Winter Hacks hackathon.

**Project:** Shaadi Seating Solver  
**Team Size:** 4  
**Venue:** Hyderabad International Convention Centre (HICC)  
**Cloud Platform:** Amazon Web Services (AWS)
