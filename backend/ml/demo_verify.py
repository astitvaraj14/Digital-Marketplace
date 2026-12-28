import argparse
import json
import math

import requests


FORECAST_PAYLOAD = {
    "day_of_week": 2,
    "month": 11,
    "is_weekend": 0,
    "sales_lag_1": 1550.50,
    "sales_lag_7": 1420.00,
    "sales_lag_14": 1380.25,
    "rolling_mean_7": 1490.10,
    "rolling_std_7": 85.50
}

RFM_PAYLOAD = {
    "recency": 5.0,
    "frequency": 12.0,
    "monetary": 1450.0
}

VALID_SEGMENTS = {
    "VIP / High Value",
    "At-Risk / Inactive",
    "Regular Customer"
}


def display_response(name, response):
    print(f"\n=== {name} ===")
    print("HTTP Status:", response.status_code)

    payload = response.json()

    print(json.dumps(payload, indent=2))

    return payload


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def test_ml_endpoints(
    base_url="http://127.0.0.1:8000/api/ml"
):
    base_url = base_url.rstrip("/")

    timeout = 15

    # Test 1: Hybrid recommendations.

    response = requests.get(
        f"{base_url}/recommend/3",
        params={"top_n": 3},
        timeout=timeout
    )

    result = display_response(
        "Hybrid Recommendation",
        response
    )

    require(
        response.status_code == 200,
        "Recommendation endpoint failed."
    )

    require(
        result["source"] == "hybrid_model",
        "Incorrect recommendation source."
    )

    require(
        result["product_id"] == 3,
        "Incorrect requested product."
    )

    recommendations = result["recommendations"]

    ids = [
        item["product_id"]
        for item in recommendations
    ]

    require(
        len(ids) == 3,
        "Incorrect recommendation count."
    )

    require(
        3 not in ids,
        "Input product was recommended."
    )

    require(
        len(ids) == len(set(ids)),
        "Duplicate recommendations."
    )

    print("PASS: Hybrid recommendation")

    # Test 2: Cold-start fallback.

    response = requests.get(
        f"{base_url}/recommend/999999",
        params={"top_n": 3},
        timeout=timeout
    )

    result = display_response(
        "Cold-Start Recommendation",
        response
    )

    require(
        response.status_code == 200,
        "Cold-start endpoint failed."
    )

    require(
        result["source"] == "cold_start_fallback",
        "Incorrect fallback source."
    )

    require(
        len(result["recommendations"]) == 3,
        "Incorrect fallback count."
    )

    print("PASS: Cold-start fallback")

    # Test 3: Sales forecasting.

    response = requests.post(
        f"{base_url}/forecast",
        json=FORECAST_PAYLOAD,
        timeout=timeout
    )

    result = display_response(
        "Sales Forecasting",
        response
    )

    require(
        response.status_code == 200,
        "Forecast endpoint failed."
    )

    require(
        math.isfinite(
            float(result["predicted_sales"])
        ),
        "Invalid sales prediction."
    )

    require(
        result["model_used"] in {
            "LinearRegression",
            "RandomForestRegressor"
        },
        "Unexpected forecasting model."
    )

    print("PASS: Sales forecasting")

    # Test 4: Customer segmentation.

    response = requests.post(
        f"{base_url}/segment",
        json=RFM_PAYLOAD,
        timeout=timeout
    )

    result = display_response(
        "Customer Segmentation",
        response
    )

    require(
        response.status_code == 200,
        "Segmentation endpoint failed."
    )

    require(
        isinstance(result["cluster_id"], int)
        and result["cluster_id"] >= 0,
        "Invalid cluster ID."
    )

    require(
        result["segment_label"] in VALID_SEGMENTS,
        "Invalid customer segment."
    )

    print("PASS: Customer segmentation")

    # Test 5: Invalid request validation.

    invalid_responses = [
        requests.get(
            f"{base_url}/recommend/3",
            params={"top_n": 0},
            timeout=timeout
        ),
        requests.post(
            f"{base_url}/forecast",
            json={
                **FORECAST_PAYLOAD,
                "month": 13
            },
            timeout=timeout
        ),
        requests.post(
            f"{base_url}/segment",
            json={
                **RFM_PAYLOAD,
                "recency": -1
            },
            timeout=timeout
        ),
        requests.post(
            f"{base_url}/forecast",
            json={"month": 11},
            timeout=timeout
        )
    ]

    for response in invalid_responses:
        require(
            response.status_code == 422,
            "Invalid input was not rejected."
        )

    print("\nPASS: Input validation")

    print("\nALL_ML_ENDPOINT_TESTS_PASSED")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Verify SmartCart AI ML APIs."
    )

    parser.add_argument(
        "--base-url",
        default="http://127.0.0.1:8000/api/ml"
    )

    args = parser.parse_args()

    try:
        test_ml_endpoints(args.base_url)

    except (
        requests.RequestException,
        AssertionError,
        ValueError,
        KeyError,
        TypeError
    ) as error:

        print("\nML VERIFICATION FAILED:", error)

        raise SystemExit(1)
