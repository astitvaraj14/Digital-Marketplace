from fastapi import FastAPI

from backend.fastapi_service.routers import etl_bi

app = FastAPI(
    title="SmartCart AI - ETL and BI API",
    description="Data Engineering and Business Intelligence API",
    version="1.0.0"
)


@app.get("/")
def root():
    return {
        "status": "SUCCESS",
        "message": "SmartCart ETL and BI API is running"
    }


app.include_router(etl_bi.router)