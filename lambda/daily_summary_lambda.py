import os
import json
import logging
import urllib.request

logger = logging.getLogger()
logger.setLevel(logging.INFO)


def lambda_handler(event, context):
    logger.info("Executing SmartCart AI Daily Inventory Summary Handler...")
    api_endpoint = os.environ.get(
        "BACKEND_API_URL", "http://<YOUR_EC2_PUBLIC_IP>/api/v1/summary"
    )
    api_token = os.environ.get("INTERNAL_SERVICE_TOKEN", "default_internal_token")

    headers = {
        "Authorization": f"Bearer {api_token}",
        "Content-Type": "application/json",
    }

    req = urllib.request.Request(api_endpoint, headers=headers, method="GET")

    try:
        with urllib.request.urlopen(req) as response:
            status_code = response.getcode()
            response_body = response.read().decode("utf-8")
            logger.info(f"API HTTP Status: {status_code}")
            logger.info(f"Summary Payload: {response_body}")
            return {
                "statusCode": status_code,
                "body": json.dumps(
                    {
                        "message": "Daily summary executed successfully.",
                        "data": json.loads(response_body),
                    }
                ),
            }
    except Exception as e:
        logger.error(f"Error calling internal summary endpoint: {str(e)}")
        return {"statusCode": 500, "body": json.dumps({"error": str(e)})}