from fastapi import FastAPI

from app.routers.ml import router


app = FastAPI(
    title="SmartCart AI - ML Service",
    description=(
        "Product recommendation, sales forecasting "
        "and customer segmentation APIs."
    ),
    version="1.0.0"
)


app.include_router(
    router,
    prefix="/api"
)


@app.get("/")
def root():

    return {
        "status": "Online",
        "system": "SmartCart AI",
        "service": "Machine Learning"
    }

