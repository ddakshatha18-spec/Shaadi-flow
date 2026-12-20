# AWS deployment and integration

## Architecture

`optimizer.py`, `solver.py`, and `constraints.py` are the AWS independent CP-SAT core. `lambda_handler.py` handles synchronous Lambda/API Gateway requests and SQS batches. `aws_adapters.py` contains S3 and DynamoDB I/O. No cloud resources are provisioned by this repository. The Lambda container is defined in `Dockerfile.lambda`; OR-Tools is installed into the Linux container from `requirements-lambda.txt`.

- Inputs may contain inline `guests` and `tables`, or `guestS3Uri` and `tableS3Uri` pointing to JSON arrays.
- Plans are saved to `SEATING_PLAN_BUCKET` under `SEATING_PLAN_PREFIX/{planId}/{UTC timestamp}.json`. SQS request outputs use a stable request-hash key so a retry updates the same logical object, while DynamoDB plan `version` remains a sortable UTC timestamp. Enable S3 bucket versioning on the existing output bucket for native object history.
- DynamoDB stores only plan metadata/pointers, keyed by `planId` (partition) and `version` (sort), so the 400 KB item limit is not consumed by assignment lists. Loading current seating reads the newest pointer and then the plan from S3.
- SQS messages contain the same request JSON plus a stable `requestId`. The idempotency table has `requestId` (partition key), numeric `expiresAt` (TTL), and `leaseExpiresAt`. Conditional insertion claims one processing attempt; completed duplicates are skipped, while an active claim is returned as a partial batch failure for retry. Failed/expired leases can retry. An infeasible request result is saved separately from current plan metadata, so it cannot replace the latest successful plan. A batch item is acknowledged only after optimization and result persistence finish. Enable Lambda SQS partial batch response (`ReportBatchItemFailures`) and set queue visibility timeout to at least six times Lambda timeout.
- Structured JSON logs include guest/table counts, status, objective, optimization run ID, changed assignment count, model-build, solver and total elapsed seconds. Logs omit guest names, emails and phone numbers. Embedded CloudWatch metrics publish `SolverSeconds`, `ModelConstructionSeconds`, `OptimizerTotalSeconds`, `GuestCount`, and `OptimizationRuns` in namespace `ShaadiSeating/Optimizer`.

## Local mode

From `backend`, if the machine sets `PIP_NO_INDEX=1`, first override it for the install process (`$env:PIP_NO_INDEX="0"` in PowerShell), then install `requirements-lambda.txt`, set `AWS_MODE=local`, and invoke the handler with inline arrays. Local mode does not instantiate boto3 clients or write to AWS; it includes in-memory plan and SQS idempotency mocks. The direct core API is also available with `optimize_seating(guests, tables, existing_assignments=...)`. Mock AWS client injection can be used when exercising `AwsAdapters`; the AWS path has not been exercised against live services in this workspace.

## Configuration

Set Lambda environment variables `AWS_MODE=aws`, `AWS_REGION`, `SEATING_PLAN_BUCKET`, optional `SEATING_PLAN_PREFIX` (defaults to `plans`), `SEATING_PLAN_TABLE`, `SEATING_IDEMPOTENCY_TABLE`, optional `SOLVER_TIME_LIMIT_SECONDS` (defaults to 60), optional `IDEMPOTENCY_TTL_SECONDS` (defaults to 604800), optional `IDEMPOTENCY_LEASE_SECONDS` (defaults to 900), and optional `LOG_LEVEL`. Lambda uses its execution role via the AWS SDK default credential chain. Never set access keys in source or environment configuration.

## Least privilege policy outline

Attach permissions only to the Lambda execution role, scoped to the named resources:

- CloudWatch Logs: `logs:CreateLogGroup`, `logs:CreateLogStream`, `logs:PutLogEvents` on the function's log group.
- Input/output bucket: `s3:GetObject` for the specified input prefixes and `s3:PutObject` for the output prefix. If the output bucket uses a customer-managed KMS key, grant the minimum needed `kms:Encrypt`/`kms:GenerateDataKey` on that key. Bucket versioning should be configured by the bucket owner; the function does not change it.
- Plan metadata table: `dynamodb:Query` and `dynamodb:PutItem` on `SEATING_PLAN_TABLE`.
- Idempotency table: `dynamodb:PutItem`, `dynamodb:GetItem`, and `dynamodb:UpdateItem` on `SEATING_IDEMPOTENCY_TABLE`.
- SQS event source: grant the Lambda event source mapping's execution role `sqs:ReceiveMessage`, `sqs:DeleteMessage`, and `sqs:GetQueueAttributes` on the one queue. Use a dead-letter queue and bounded redrive policy configured by the queue owner.

The exact log-group ARN, bucket/prefix ARNs, table ARNs, queue ARN, encryption key, and resource ownership must be confirmed in the deployment account. Do not broaden these to `*` when resource ARNs are available.

## Build and deploy (operator controlled)

No deployment or AWS charges were incurred. Docker CLI is present locally, but the Docker Desktop Linux daemon is unavailable, so the image was not built. With Docker and AWS CLI configured by the deployment owner, build a single-architecture container for Lambda (for example `linux/arm64`), push it to an approved ECR repository, create/update a Lambda container-image function, configure environment variables, memory, timeout and role permissions, then attach an SQS event source mapping with partial batch responses. Lambda container images package OR-Tools without a hand-built zip. AWS currently documents memory from 128 MB to 10,240 MB and a function timeout up to 1,800 seconds; no deployed function configuration exists here, and account quotas can differ ([Lambda quotas](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)). Cold-start and image initialization time are unmeasured; the 400 guest local run takes about a minute, so choose timeout and memory from an actual Lambda benchmark, with queue visibility headroom and reserved concurrency limits.

Two fresh local runs of the 400-guest fixture in `test_solver.py` produced:

| Run | Model build | Solver | Total | Status | Objective | Changes | Sampled peak working set |
|---|---:|---:|---:|---|---:|---:|---:|
| Dedicated benchmark | 2.51 s | 60.56 s | 63.21 s | FEASIBLE | 3596 | 0 | 443.3 MB |
| Previous full test-suite run | 2.12 s | 60.39 s | 62.56 s | FEASIBLE | 3764 | 0 | not measured |
| Fresh suite after lazy bridge compatibility change (2026-12-20) | 3.45 s | 60.27 s | 63.78 s | FEASIBLE | 3816 | 0 | not measured |

The dedicated run sampled Windows process working set every 50 ms. Both plans assigned all 400 confirmed guests with unique seats, stayed within the 50 tables' capacities, and respected accessibility and required senior comfort. CP-SAT did not prove optimality. Scores varied across runs under parallel search. No AWS account/runtime was available, so **Lambda runtime and Lambda suitability have not been benchmarked**. The 443.3 MB host measurement is not a Lambda memory estimate. Set timeout and memory with headroom after benchmarking the actual Lambda architecture; if realistic runs exceed its budget, use the same container as an ECS Fargate task triggered by SQS.

## Person 3 and Person 1 integration ownership

Person 3 owns the API and database and must approve the two DynamoDB table contracts, key names, active-plan selection/concurrency policy, and whether its backend invokes Lambda synchronously or publishes RSVP events to SQS. Current plan history uses a `planId` partition key and sortable `version` sort key; idempotency uses `requestId`, TTL `expiresAt`, and `leaseExpiresAt`. The plan adapter does not perform a conditional active-plan pointer/version comparison, so two distinct concurrent optimization requests can both publish valid plans; Person 3 must serialize writes or conditionally accept a plan against the previous run/version. A retry after an ambiguous plan metadata write can also add another timestamped pointer row; the stable S3 object key prevents a second logical object for that request, but DDB plan-row deduplication is not guaranteed. This module does not create or migrate tables or write Person 3's SQL database. Person 1 supplies real table capacities and accessibility/comfort fields through venue JSON; no coordinates or venue properties are inferred. Person 4 consumes the emitted assignment IDs and seat numbers.

## FastAPI bridge compatibility check

The Person 3 bridge first loads `solver.py` under the module name `solver`. Person 2's `solver.py` exposes lazy `optimize_seating()` and `add_rsvp()` delegates, so this load order reaches the existing `optimizer.py` implementation without a circular import. A fresh-process regression test mirrors the bridge loader and confirms real solver results. The bridge fallback is not used with the current Person 2 files. Person 3 still needs to pass only guests other than the newly inserted guest to `add_rsvp`; passing a list that already includes the new guest yields `INVALID`.
