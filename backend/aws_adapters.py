"""AWS I/O adapters. Core optimization code remains usable without boto3/AWS."""
import json
import os
import hashlib
from datetime import datetime, timezone


class AwsConfigError(RuntimeError):
    pass


class AwsAdapters:
    def __init__(self, s3=None, dynamodb=None):
        import boto3
        self.s3 = s3 or boto3.client("s3", region_name=os.getenv("AWS_REGION"))
        self.ddb = dynamodb or boto3.resource("dynamodb", region_name=os.getenv("AWS_REGION"))

    @staticmethod
    def required(name):
        value = os.getenv(name)
        if not value:
            raise AwsConfigError(f"Missing required environment variable: {name}")
        return value

    def read_json(self, uri):
        if not uri.startswith("s3://"):
            raise ValueError("Input references must use s3://bucket/key")
        bucket, key = uri[5:].split("/", 1)
        return json.loads(self.s3.get_object(Bucket=bucket, Key=key)["Body"].read())

    def write_plan(self, plan_id, plan, idempotency_key=None):
        bucket = self.required("SEATING_PLAN_BUCKET")
        prefix = os.getenv("SEATING_PLAN_PREFIX", "plans").strip("/")
        version = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S.%fZ")
        if idempotency_key is None:
            key = f"{prefix}/{plan_id}/{version}.json"
        else:
            request_key = hashlib.sha256(str(idempotency_key).encode()).hexdigest()[:32]
            key = f"{prefix}/{plan_id}/requests/{request_key}.json"
        body = json.dumps({"planId": plan_id, "version": version, **plan}, separators=(",", ":"))
        result = self.s3.put_object(Bucket=bucket, Key=key, Body=body.encode(), ContentType="application/json")
        return {"bucket": bucket, "key": key, "version": version, "s3VersionId": result.get("VersionId")}

    def write_request_result(self, request_id, result):
        """Persist an asynchronous result without making it the current seating plan."""
        bucket = self.required("SEATING_PLAN_BUCKET")
        prefix = os.getenv("SEATING_PLAN_PREFIX", "plans").strip("/")
        request_key = hashlib.sha256(str(request_id).encode()).hexdigest()[:32]
        key = f"{prefix}/requests/{request_key}.json"
        body = json.dumps({"requestId": request_id, **result}, separators=(",", ":"))
        response = self.s3.put_object(Bucket=bucket, Key=key, Body=body.encode(), ContentType="application/json")
        return {"bucket": bucket, "key": key, "version": "request-result", "s3VersionId": response.get("VersionId")}

    def plan_table(self):
        return self.ddb.Table(self.required("SEATING_PLAN_TABLE"))

    def idempotency_table(self):
        return self.ddb.Table(self.required("SEATING_IDEMPOTENCY_TABLE"))

    def load_current_assignments(self, plan_id):
        """Contract: plan table uses PK=planId, SK=version; newest item has assignments."""
        from boto3.dynamodb.conditions import Key
        table = self.plan_table()
        result = table.query(KeyConditionExpression=Key("planId").eq(plan_id), ScanIndexForward=False, Limit=1)
        items = result.get("Items", [])
        if not items:
            return []
        return self.read_json(f"s3://{items[0]['s3Bucket']}/{items[0]['s3Key']}").get("assignments", [])

    def save_plan_metadata(self, plan_id, pointer, plan):
        """Writes an S3 pointer only; Person 3 must approve/own the physical table contract."""
        self.plan_table().put_item(Item={"planId": plan_id, "version": pointer["version"],
                                         "s3Bucket": pointer["bucket"], "s3Key": pointer["key"],
                                         "status": plan["status"]})

    def claim_request(self, request_id, ttl_epoch, lease_seconds=900):
        from botocore.exceptions import ClientError
        now = int(datetime.now(timezone.utc).timestamp())
        try:
            self.idempotency_table().put_item(Item={"requestId": request_id, "state": "PROCESSING",
                "expiresAt": ttl_epoch, "leaseExpiresAt": now + lease_seconds},
                ConditionExpression="attribute_not_exists(requestId) OR #s = :failed OR expiresAt < :now OR (#s = :processing AND leaseExpiresAt < :now)",
                ExpressionAttributeNames={"#s": "state"}, ExpressionAttributeValues={
                    ":failed": "FAILED", ":processing": "PROCESSING", ":now": now})
            return True
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                current = self.idempotency_table().get_item(Key={"requestId": request_id}, ConsistentRead=True).get("Item", {})
                if current.get("state") == "COMPLETED":
                    return False
                if current.get("state") == "PROCESSING" and current.get("leaseExpiresAt", 0) > now:
                    return None
                # The lease expired or the previous attempt failed; retry the
                # conditional claim once. A competing claimant can still win.
                return self._claim_after_conflict(request_id, ttl_epoch, lease_seconds, now)
            raise

    def _claim_after_conflict(self, request_id, ttl_epoch, lease_seconds, now):
        from botocore.exceptions import ClientError
        try:
            self.idempotency_table().put_item(Item={"requestId": request_id, "state": "PROCESSING",
                "expiresAt": ttl_epoch, "leaseExpiresAt": now + lease_seconds},
                ConditionExpression="#s = :failed OR expiresAt < :now OR (#s = :processing AND leaseExpiresAt < :now)",
                ExpressionAttributeNames={"#s": "state"}, ExpressionAttributeValues={
                    ":failed": "FAILED", ":processing": "PROCESSING", ":now": now})
            return True
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return None
            raise

    def finish_request(self, request_id, pointer):
        self.idempotency_table().update_item(Key={"requestId": request_id},
            UpdateExpression="SET #s = :done, outputKey = :key, outputBucket = :bucket",
            ExpressionAttributeNames={"#s": "state"}, ExpressionAttributeValues={":done": "COMPLETED", ":key": pointer["key"], ":bucket": pointer["bucket"]})

    def fail_request(self, request_id, message):
        self.idempotency_table().update_item(Key={"requestId": request_id},
            UpdateExpression="SET #s = :failed, errorMessage = :message",
            ExpressionAttributeNames={"#s": "state"}, ExpressionAttributeValues={":failed": "FAILED", ":message": message[:500]})
