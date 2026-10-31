from fastapi import FastAPI

app = FastAPI(title="CertPath API")

@app.get("/health")
def health_check():
    return {"status": "ok", "app": "CertPath"}