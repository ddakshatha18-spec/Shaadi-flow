import json
import os
import unittest
from unittest.mock import patch

import boto3
from botocore.exceptions import ClientError


class FakeAws:
    def __init__(self):
        self.claimed = set()
        self.finished = []
        self.failed = []
        self.saved = []
        self.request_results = []

    def claim_request(self, request_id, ttl, lease=900):
        if request_id == "busy": return None
        if request_id in self.claimed:
            return False
        self.claimed.add(request_id)
        return True

    def write_plan(self, plan_id, result, idempotency_key=None):
        self.saved.append((plan_id, result))
        return {"bucket":"plans", "key":f"{plan_id}/v.json", "version":"v"}

    def write_request_result(self, request_id, result):
        self.request_results.append((request_id, result))
        return {"bucket":"plans", "key":f"requests/{request_id}.json", "version":"request-result"}

    def finish_request(self, request_id, pointer): self.finished.append(request_id)
    def fail_request(self, request_id, error): self.failed.append(request_id)


class AwsIntegrationTests(unittest.TestCase):
    def test_local_handler_does_not_construct_aws_clients(self):
        from lambda_handler import lambda_handler
        guest = {"id":1, "rsvp_status":"confirmed", "accessibility":"none"}
        event = {"guests":[guest], "tables":[{"id":"T1", "capacity":1}]}
        with patch.dict(os.environ, {"AWS_MODE":"local"}, clear=False), \
             patch.object(boto3, "client", side_effect=AssertionError("unexpected AWS client")), \
             patch.object(boto3, "resource", side_effect=AssertionError("unexpected AWS resource")):
            response = lambda_handler(event, None)
        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(json.loads(response["body"])["assignments"][0]["guestId"], 1)

    def test_local_sqs_mock_deduplicates_without_cloud_clients(self):
        from lambda_handler import lambda_handler
        body = json.dumps({"requestId":"local-r", "planId":"p", "guests":[{"id":1,"rsvp_status":"confirmed"}], "tables":[{"id":"T","capacity":1}]})
        event = {"Records":[{"messageId":"m1", "body":body}, {"messageId":"m2", "body":body}]}
        with patch.dict(os.environ, {"AWS_MODE":"local"}, clear=False), \
             patch.object(boto3, "client", side_effect=AssertionError("unexpected AWS client")), \
             patch.object(boto3, "resource", side_effect=AssertionError("unexpected AWS resource")):
            response = lambda_handler(event, None)
        self.assertEqual(response, {"batchItemFailures":[]})

    def test_sqs_duplicate_is_skipped_and_bad_message_returns_partial_failure(self):
        from lambda_handler import lambda_handler
        fake = FakeAws()
        records = [
            {"messageId":"m1", "body":json.dumps({"requestId":"r1", "guests":[{"id":1,"rsvp_status":"confirmed"}], "tables":[{"id":"T","capacity":1}]})},
            {"messageId":"m2", "body":json.dumps({"requestId":"r1", "guests":[], "tables":[]})},
            {"messageId":"m3", "body":json.dumps({"requestId":"r2"})},
            {"messageId":"m4", "body":json.dumps({"requestId":"busy"})},
        ]
        with patch.dict(os.environ, {"AWS_MODE":"aws"}, clear=False), patch("aws_adapters.AwsAdapters", return_value=fake):
            response = lambda_handler({"Records":records}, None)
        self.assertEqual(response, {"batchItemFailures":[{"itemIdentifier":"m3"}, {"itemIdentifier":"m4"}]})
        self.assertEqual(fake.finished, ["r1"])
        self.assertEqual(fake.failed, ["r2"])
        self.assertEqual(fake.saved, [])
        self.assertEqual(len(fake.request_results), 1)

    def test_s3_read_and_versioned_plan_key(self):
        from aws_adapters import AwsAdapters
        class Body:
            def read(self): return b'{"guests":[]}'
        class S3:
            def __init__(self): self.writes=[]
            def get_object(self, **kwargs): self.read_args=kwargs; return {"Body":Body()}
            def put_object(self, **kwargs): self.writes.append(kwargs); return {"VersionId":"native-v2"}
        s3 = S3(); adapter = AwsAdapters(s3=s3, dynamodb=object())
        self.assertEqual(adapter.read_json("s3://input-bucket/in/guests.json"), {"guests":[]})
        self.assertEqual(s3.read_args, {"Bucket":"input-bucket", "Key":"in/guests.json"})
        with patch.dict(os.environ, {"SEATING_PLAN_BUCKET":"output-bucket", "SEATING_PLAN_PREFIX":"plans"}):
            pointer = adapter.write_plan("p1", {"status":"OPTIMAL", "assignments":[]})
            request_pointer = adapter.write_plan("p1", {"status":"OPTIMAL", "assignments":[]}, "stable-request")
            request_retry_pointer = adapter.write_plan("p1", {"status":"OPTIMAL", "assignments":[]}, "stable-request")
            failed_result_pointer = adapter.write_request_result("failed-request", {"status":"INFEASIBLE", "assignments":[]})
            failed_result_pointer = adapter.write_request_result("failed-request", {"status":"INFEASIBLE", "assignments":[]})
        self.assertTrue(pointer["key"].startswith("plans/p1/"))
        self.assertEqual(pointer["s3VersionId"], "native-v2")
        self.assertEqual(request_pointer["key"], request_retry_pointer["key"])
        self.assertTrue(failed_result_pointer["key"].startswith("plans/requests/"))
        self.assertTrue(failed_result_pointer["key"].startswith("plans/requests/"))
        self.assertRegex(request_pointer["version"], r"^\d{8}T\d{6}\.\d{6}Z$")
        self.assertTrue(any(b'"planId":"p1"' in call["Body"] for call in s3.writes))
        self.assertTrue(any(b'"requestId":"failed-request"' in call["Body"] for call in s3.writes))

    def test_s3_invalid_json_and_failed_upload_propagate(self):
        from aws_adapters import AwsAdapters
        class Body:
            def read(self): return b"{broken"
        class S3:
            def get_object(self, **kwargs): return {"Body":Body()}
            def put_object(self, **kwargs):
                raise ClientError({"Error":{"Code":"AccessDenied", "Message":"denied"}}, "PutObject")
        adapter=AwsAdapters(s3=S3(), dynamodb=object())
        with self.assertRaises(json.JSONDecodeError):
            adapter.read_json("s3://bucket/invalid.json")
        with patch.dict(os.environ, {"SEATING_PLAN_BUCKET":"bucket"}):
            with self.assertRaises(ClientError):
                adapter.write_plan("p", {"assignments":[]})

    def test_current_assignments_load_from_latest_dynamodb_pointer(self):
        from aws_adapters import AwsAdapters
        class Body:
            def read(self): return b'{"assignments":[{"guestId":1,"tableId":"T1","seatNumber":1}]}'
        class S3:
            def get_object(self, **kwargs): self.args=kwargs; return {"Body":Body()}
        class Table:
            def query(self, **kwargs):
                self.args=kwargs
                return {"Items":[{"s3Bucket":"plans", "s3Key":"p/v.json", "version":"v"}]}
        class Ddb:
            def __init__(self): self.table=Table()
            def Table(self, name): self.name=name; return self.table
        s3, ddb=S3(), Ddb()
        adapter=AwsAdapters(s3=s3, dynamodb=ddb)
        with patch.dict(os.environ, {"SEATING_PLAN_TABLE":"Plans"}):
            result=adapter.load_current_assignments("p")
        self.assertEqual(result, [{"guestId":1,"tableId":"T1","seatNumber":1}])
        self.assertEqual(s3.args, {"Bucket":"plans", "Key":"p/v.json"})

    def test_plan_table_persists_s3_pointer_not_large_assignments(self):
        from aws_adapters import AwsAdapters
        class Table:
            def put_item(self, **kwargs): self.item=kwargs["Item"]
        class Ddb:
            def __init__(self): self.table=Table()
            def Table(self, name): self.name=name; return self.table
        ddb = Ddb(); adapter = AwsAdapters(s3=object(), dynamodb=ddb)
        with patch.dict(os.environ, {"SEATING_PLAN_TABLE":"Plans"}):
            adapter.save_plan_metadata("p", {"version":"v","bucket":"b","key":"k"}, {"status":"OPTIMAL", "assignments":[{"guestId":1}]})
        self.assertEqual(set(ddb.table.item), {"planId", "version", "s3Bucket", "s3Key", "status"})

    def test_cloudwatch_embedded_metrics_are_emitted(self):
        from lambda_handler import lambda_handler
        guest = {"id":1, "rsvp_status":"confirmed", "accessibility":"none"}
        with patch.dict(os.environ, {"AWS_MODE":"local"}, clear=False), \
             self.assertLogs(level="INFO") as captured:
            lambda_handler({"guests":[guest], "tables":[{"id":"T", "capacity":1}]}, None)
        log = json.loads(captured.records[0].getMessage())
        self.assertEqual(log["GuestCount"], 1)
        self.assertEqual(log["OptimizationRuns"], 1)
        self.assertEqual(log["optimization_run_id"], 1)
        self.assertEqual(log["changed_assignment_count"], 0)
        self.assertIn("CloudWatchMetrics", log)
        self.assertNotIn("email", captured.output[0].lower())
        self.assertNotIn("phone", captured.output[0].lower())

    def test_failed_optimization_does_not_publish_current_plan(self):
        from lambda_handler import lambda_handler
        fake = FakeAws()
        failure = {"status":"INFEASIBLE", "assignments":[], "objective_score":None,
                   "changes":[], "diagnostics":["no capacity"], "optimization_run":4}
        record = {"messageId":"m-fail", "body":json.dumps({"requestId":"request-fail", "guests":[{"id":1,"rsvp_status":"confirmed"}], "tables":[{"id":"T","capacity":0}]})}
        with patch.dict(os.environ, {"AWS_MODE":"aws", "SEATING_PLAN_BUCKET":"bucket", "SEATING_PLAN_TABLE":"Plans"}, clear=False), \
             patch("aws_adapters.AwsAdapters", return_value=fake), \
             patch("lambda_handler.optimize_seating", return_value=failure):
            response = lambda_handler({"Records":[record]}, None)
        self.assertEqual(response, {"batchItemFailures":[]})
        self.assertEqual(fake.saved, [])
        self.assertEqual(len(fake.request_results), 1)
        self.assertEqual(fake.finished, ["request-fail"])

    def test_finish_error_does_not_overwrite_ambiguous_idempotency_completion(self):
        from lambda_handler import lambda_handler
        fake=FakeAws()
        def fail_finish(request_id, pointer): raise RuntimeError("ambiguous DynamoDB response")
        fake.finish_request=fail_finish
        record={"messageId":"m-finish", "body":json.dumps({"requestId":"r-finish", "guests":[{"id":1,"rsvp_status":"confirmed"}], "tables":[{"id":"T","capacity":1}]})}
        with patch.dict(os.environ, {"AWS_MODE":"aws"}, clear=False), patch("aws_adapters.AwsAdapters", return_value=fake):
            response=lambda_handler({"Records":[record]}, None)
        self.assertEqual(response, {"batchItemFailures":[{"itemIdentifier":"m-finish"}]})
        self.assertEqual(fake.failed, [])
        self.assertEqual(len(fake.request_results), 1)

    def test_idempotency_uses_recoverable_processing_lease(self):
        from aws_adapters import AwsAdapters
        class Table:
            def put_item(self, **kwargs): self.kwargs=kwargs
        class Ddb:
            def __init__(self): self.table=Table()
            def Table(self, name): return self.table
        ddb=Ddb(); adapter=AwsAdapters(s3=object(), dynamodb=ddb)
        with patch.dict(os.environ, {"SEATING_IDEMPOTENCY_TABLE":"Requests"}):
            self.assertTrue(adapter.claim_request("r1", 9999999999, 30))
        self.assertIn("leaseExpiresAt", ddb.table.kwargs["Item"])
        self.assertIn("leaseExpiresAt < :now", ddb.table.kwargs["ConditionExpression"])

    def test_completed_and_busy_idempotency_claims_are_distinguished(self):
        from aws_adapters import AwsAdapters
        from botocore.exceptions import ClientError
        class Table:
            state = "COMPLETED"
            def put_item(self, **kwargs):
                raise ClientError({"Error":{"Code":"ConditionalCheckFailedException"}}, "PutItem")
            def get_item(self, **kwargs):
                if self.state == "PROCESSING":
                    return {"Item":{"requestId":"r", "state":"PROCESSING", "leaseExpiresAt":9999999999}}
                return {"Item":{"requestId":"r", "state":self.state}}
        class Ddb:
            def __init__(self): self.table=Table()
            def Table(self, name): return self.table
        ddb=Ddb(); adapter=AwsAdapters(s3=object(), dynamodb=ddb)
        with patch.dict(os.environ, {"SEATING_IDEMPOTENCY_TABLE":"Requests"}):
            self.assertIs(adapter.claim_request("r", 9999999999), False)
            ddb.table.state = "PROCESSING"
            self.assertIsNone(adapter.claim_request("r", 9999999999))


if __name__ == "__main__":
    unittest.main(verbosity=2)
