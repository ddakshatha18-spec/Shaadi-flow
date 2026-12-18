# AWS deployment and integration

## Architecture

`optimizer.py`, `solver.py`, and `constraints.py` are the AWS independent CP-SAT core. `lambda_handler.py` handles synchronous Lambda/API Gateway requests and SQS batches. `aws_adapters.py` contains S3 and DynamoDB I/O. No cloud resources are provisioned by this repository. The Lambda container is defined in `Dockerfile.lambda`; OR-Tools is installed into the Linux container from `requirements-lambda.txt`.

- Inputs may contain inline `guests` and `tables`, or `guestS3Uri` and `tableS3Uri` pointing to JSON arrays.
- Plans are saved to `SEATING_PLAN_BUCKET` under `SEATING_PLAN_PREFIX/{planId}/{UTC timestamp}.json`. SQS request outputs use a stable request-hash key so a retry updates the same logical object, while DynamoDB plan `version` remains a sortable UTC timestamp. Enable S3 bucket versioning on the existing output bucket for native object history.
- DynamoDB stores only plan metadata/pointers, keyed by `planId` (partition) and `version` (sort), so the 400 KB item limit is not consumed by assignment lists. Loading current seating reads the newest pointer and then the plan from S3.
- SQS messages contain the same request JSON plus a stable `requestId`. The idempotency table has `requestId` (partition key) and numeric `expiresAt` (TTL enabled). Conditional insertion claims one processing attempt; completed duplicates are skipped, while an active claim is returned as a partial batch failure for retry. Failed/expired leases can retry. Enable Lambda SQS partial batch response (`ReportBatchItemFailures`) and set queue visibility timeout to at least six times Lambda timeout.
- Structured JSON logs include guest/table counts, status, objective, solver and elapsed seconds. Embedded CloudWatch metrics publish `SolverSeconds`, `GuestCount`, and `OptimizationRuns` in namespace `ShaadiSeating/Optimizer`.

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

No deployment or AWS charges were incurred. With Docker and AWS CLI configured by the deployment owner, build the container for the target Lambda architecture (for example `linux/arm64`), push it to an approved ECR repository, create/update a Lambda container-image function, configure environment variables and role permissions, then attach an SQS event source mapping with partial batch responses. Lambda container images support the large OR-Tools dependency without a hand-built zip. The tested local workload took about 63 seconds, so configure at least a 120 second timeout plus queue visibility headroom; allocate sufficient memory/CPU and a reserved concurrency cap, then retune from Lambda measurements.

The local 400-guest benchmark (Python 3.13.14, OR-Tools 9.15.6755, 50 tables of capacity 8, 100 four-person families, senior comfort needs, wheelchair/hearing/vision suitability, comfort zones, and draught avoidance) returned **FEASIBLE** with objective 3676 in 62.38 seconds including model construction; CP-SAT did not prove optimality. No AWS account/runtime was available, so **Lambda runtime and Lambda suitability have not been benchmarked**. A 120 second timeout is a reasonable initial setting based on the local result, not a performance guarantee. Run this fixture on the actual Lambda architecture and memory configuration before relying on it. If realistic CP-SAT runs exceed the configured Lambda budget, run the same container as an ECS Fargate task triggered by SQS, with CPU/memory sized from measurements and the same adapters/role scope.

## Person 3 and Person 1 integration ownership

Person 3 owns the API and database and must approve the two DynamoDB table contracts, key names, active-plan selection/concurrency policy, and whether its backend invokes Lambda synchronously or publishes RSVP events to SQS. This module does not create or migrate tables or write Person 3's SQL database. The plan table contract is `planId` + `version`; the idempotency contract is `requestId` + TTL `expiresAt`. Person 1 supplies real table capacities and accessibility/comfort attributes through venue JSON; no coordinates or venue properties are inferred. Person 4 consumes the emitted assignment IDs and seat numbers.
