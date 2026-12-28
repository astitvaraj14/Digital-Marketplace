import argparse
import json
from pathlib import Path

if __package__:
    from .generate_training_data import generate_datasets
    from .train_recommender import train_recommender_pipeline
    from .train_forecaster import train_forecaster_pipeline
    from .train_segmentation import train_segmentation_pipeline
else:
    from generate_training_data import generate_datasets
    from train_recommender import train_recommender_pipeline
    from train_forecaster import train_forecaster_pipeline
    from train_segmentation import train_segmentation_pipeline


PROJECT_ROOT = Path(__file__).resolve().parents[2]

DEFAULT_DATA_DIR = PROJECT_ROOT / "data"

DEFAULT_ARTIFACT_DIR = (
    PROJECT_ROOT / "backend" / "ml_artifacts"
)


def run_pipeline(
    data_dir=DEFAULT_DATA_DIR,
    artifact_dir=DEFAULT_ARTIFACT_DIR,
    regenerate_data=True
):
    data_dir = Path(data_dir)
    artifact_dir = Path(artifact_dir)

    data_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    artifact_dir.mkdir(
        parents=True,
        exist_ok=True
    )

    print("=== Step 1: Training Datasets ===")

    if regenerate_data:
        generate_datasets(
            data_dir=str(data_dir)
        )
    else:
        required_files = [
            data_dir / "ml_products.csv",
            data_dir / "ml_transactions.csv"
        ]

        for file in required_files:
            if not file.exists():
                raise FileNotFoundError(
                    f"Missing dataset: {file}"
                )

        print("Reusing existing datasets.")

    print("\n=== Step 2: Recommender ===")

    train_recommender_pipeline(
        data_dir=str(data_dir),
        artifact_dir=str(artifact_dir)
    )

    print("\n=== Step 3: Forecaster ===")

    forecast_metrics = (
        train_forecaster_pipeline(
            data_dir=str(data_dir),
            artifact_dir=str(artifact_dir)
        )
    )

    print("\n=== Step 4: Segmentation ===")

    seg_pipeline = (
        train_segmentation_pipeline(
            data_dir=str(data_dir),
            artifact_dir=str(artifact_dir)
        )
    )

    metrics_payload = {
        "forecaster": forecast_metrics,
        "segmentation": {
            "clusters": int(
                seg_pipeline["kmeans"].n_clusters
            ),
            "silhouette_score": float(
                seg_pipeline["silhouette_score"]
            ),
            "segment_labels": {
                str(key): value
                for key, value in
                seg_pipeline["segment_map"].items()
            }
        },
        "status": "SUCCESS",
        "data_source": "synthetic",
        "evaluation_note": (
            "Synthetic-data evaluation does not "
            "establish real-world performance."
        )
    }

    metrics_path = (
        artifact_dir / "model_metrics.json"
    )

    with metrics_path.open(
        "w",
        encoding="utf-8"
    ) as file:
        json.dump(
            metrics_payload,
            file,
            indent=2,
            allow_nan=False
        )

    print("\nPipeline Executed Successfully!")

    print("Metrics:", metrics_path)

    return metrics_payload


if __name__ == "__main__":
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--reuse-data",
        action="store_true",
        help="Reuse existing training datasets."
    )

    args = parser.parse_args()

    run_pipeline(
        regenerate_data=not args.reuse_data
    )

