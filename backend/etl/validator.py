
from typing import List, Dict, Any, Tuple

import pandas as pd
from pydantic import BaseModel, Field, ValidationError


class ProductIngestSchema(BaseModel):
    sku: str = Field(..., min_length=3)
    title: str = Field(..., min_length=1)
    category: str
    price: float = Field(..., gt=0)
    stock_quantity: int = Field(..., ge=0)
    description: str = ""


class IngestValidator:

    @staticmethod
    def validate_dataframe(
        df: pd.DataFrame
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:

        valid_records = []
        rejected_records = []

        for idx, row in df.iterrows():
            row_dict = row.to_dict()

            try:
                # Replace missing categories with a default value
                if pd.isna(row_dict.get("category")):
                    row_dict["category"] = "Uncategorized"

                # Validate the record using Pydantic
                validated = ProductIngestSchema(**row_dict)

                valid_records.append(validated.model_dump())

            except ValidationError as ve:
                rejected_records.append({
                    "row_index": int(idx),
                    "raw_data": row_dict,
                    "errors": ve.errors()
                })

            except Exception as e:
                rejected_records.append({
                    "row_index": int(idx),
                    "raw_data": row_dict,
                    "errors": str(e)
                })

        return valid_records, rejected_records
