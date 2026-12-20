"""AWS Lambda entry point for synchronous requests and SQS RSVP events."""
import json
import logging
import os
import time
import uuid
from optimizer import optimize_seating

logger = logging.getLogger()
logger.setLevel(os.getenv("LOG_LEVEL", "INFO"))


def _json_log(event, **fields):
    aws_metrics = fields.pop("_aws", None)
    logger.info(json.dumps({"event": event, **fields, **(aws_metrics or {})}, default=str, separators=(",", ":")))


def _input(payload, aws):
    if "guestS3Uri" in payload:
        payload["guests"] = aws.read_json(payload["guestS3Uri"])
    if "tableS3Uri" in payload:
        payload["tables"] = aws.read_json(payload["tableS3Uri"])
    return payload


def _run(payload, aws, request_id=None):
    payload = _input(payload, aws)
    guests, tables = payload.get("guests"), payload.get("tables")
    if guests is None or tables is None:
        raise ValueError("Request must include guests and tables, or guestS3Uri and tableS3Uri")
    plan_id = str(payload.get("planId", "default"))
    previous = payload.get("existingAssignments")
    if previous is None and payload.get("loadCurrentAssignments"):
        previous = aws.load_current_assignments(plan_id)
    started = time.perf_counter()
    result = optimize_seating(guests, tables, previous,
        time_limit_seconds=float(payload.get("timeLimitSeconds", os.getenv("SOLVER_TIME_LIMIT_SECONDS", "60"))),
        weights=payload.get("weights"))
    elapsed = time.perf_counter() - started
    _json_log("optimizer_complete", request_id=request_id, plan_id=plan_id,
              guest_count=len(guests), table_count=len(tables), status=result["status"],
              model_construction_seconds=result.get("model_construction_seconds"),
              solver_execution_seconds=result.get("solver_execution_seconds"),
              optimizer_total_seconds=result.get("wall_time_seconds"), lambda_elapsed_seconds=elapsed,
              objective_score=result.get("objective_score"), optimization_run_id=result.get("optimization_run"),
              changed_assignment_count=len(result.get("changes", [])),
              _aws={"Timestamp": int(time.time() * 1000), "CloudWatchMetrics": [{
                  "Namespace": "ShaadiSeating/Optimizer", "Dimensions": [["Status"]],
                  "Metrics": [{"Name": "SolverSeconds", "Unit": "Seconds"},
                              {"Name": "ModelConstructionSeconds", "Unit": "Seconds"},
                              {"Name": "OptimizerTotalSeconds", "Unit": "Seconds"},
                              {"Name": "GuestCount", "Unit": "Count"},
                              {"Name": "OptimizationRuns", "Unit": "Count"}]}],
                  "Status": result["status"], "SolverSeconds": result.get("solver_execution_seconds", 0),
                  "ModelConstructionSeconds": result.get("model_construction_seconds", 0),
                  "OptimizerTotalSeconds": result.get("wall_time_seconds", 0),
                  "GuestCount": len(guests), "OptimizationRuns": 1})
    result["performance"] = {"guestCount": len(guests), "tableCount": len(tables), "lambdaElapsedSeconds": elapsed}
    if result["status"] in ("OPTIMAL", "FEASIBLE") and result["assignments"] and os.getenv("SEATING_PLAN_BUCKET"):
        pointer = aws.write_plan(plan_id, result, request_id)
        result["plan"] = pointer
        if os.getenv("SEATING_PLAN_TABLE"):
            aws.save_plan_metadata(plan_id, pointer, result)
    return result


def lambda_handler(event, context):
    """Direct invocation accepts JSON request. SQS messages use the same request body."""
    if os.getenv("AWS_MODE", "aws").lower() == "local":
        class LocalAdapters:
            def __init__(self):
                self.claimed = set()
                self.completed = set()
                self.plans = {}

            def read_json(self, uri):
                raise ValueError("Local mode accepts inline guests and tables only")

            def claim_request(self, request_id, ttl_epoch, lease_seconds=900):
                if request_id in self.completed or request_id in self.claimed:
                    return False
                self.claimed.add(request_id)
                return True

            def write_plan(self, plan_id, plan, idempotency_key=None):
                self.plans[plan_id] = plan
                return {"bucket":"local", "key":f"{plan_id}.json", "version":"local"}

            def write_request_result(self, request_id, result):
                return {"bucket":"local", "key":f"requests/{request_id}.json", "version":"local"}

            def load_current_assignments(self, plan_id):
                return self.plans.get(plan_id, {}).get("assignments", [])

            def finish_request(self, request_id, pointer):
                self.claimed.discard(request_id)
                self.completed.add(request_id)

            def fail_request(self, request_id, message):
                self.claimed.discard(request_id)
        aws = LocalAdapters()
    else:
        from aws_adapters import AwsAdapters
        aws = AwsAdapters()
    if isinstance(event, dict) and "Records" in event:
        failures = []
        for record in event["Records"]:
            request_id = None
            result_persisted = False
            try:
                payload = json.loads(record["body"])
                request_id = str(payload.get("requestId") or record.get("messageId") or uuid.uuid4())
                claim = aws.claim_request(request_id, int(time.time()) + int(os.getenv("IDEMPOTENCY_TTL_SECONDS", "604800")),
                                          int(os.getenv("IDEMPOTENCY_LEASE_SECONDS", "900")))
                if claim is None:
                    failures.append({"itemIdentifier": record.get("messageId", "")})
                    continue
                if claim is False:
                    _json_log("duplicate_request_skipped", request_id=request_id)
                    continue
                output = _run(payload, aws, request_id)
                pointer = output.get("plan") or aws.write_request_result(request_id, output)
                result_persisted = True
                aws.finish_request(request_id, pointer)
            except Exception as exc:
                _json_log("optimizer_error", request_id=request_id, error=str(exc), record_id=record.get("messageId"))
                if request_id and not result_persisted and hasattr(aws, "fail_request"):
                    try: aws.fail_request(request_id, str(exc))
                    except Exception: logger.exception("Failed to record request failure")
                failures.append({"itemIdentifier": record.get("messageId", "")})
        return {"batchItemFailures": failures}
    try:
        payload = event
        if "body" in event:
            payload = json.loads(event["body"]) if isinstance(event["body"], str) else event["body"]
        result = _run(payload, aws, getattr(context, "aws_request_id", None))
        return {"statusCode": 200 if result["assignments"] else 422,
                "headers": {"content-type": "application/json"}, "body": json.dumps(result, default=str)}
    except Exception as exc:
        _json_log("optimizer_error", request_id=getattr(context, "aws_request_id", None), error=str(exc))
        return {"statusCode": 400, "headers": {"content-type": "application/json"},
                "body": json.dumps({"status": "ERROR", "diagnostics": [str(exc)]})}
