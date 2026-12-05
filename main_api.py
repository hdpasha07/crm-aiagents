import uvicorn
import os
from dotenv import load_dotenv
from Backend.api import app

load_dotenv()

if __name__ == "__main__":
    host = os.getenv("CUSTOMER_SUPPORT_API_HOST", "127.0.0.1")
    port = int(os.getenv("CUSTOMER_SUPPORT_API_PORT", "8000"))
    uvicorn.run(app, host=host, port=port)
