# FlowPilot API

## Local development

```powershell
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

The first startup creates `backend/flowpilot.db` and seeds the demo project. Swagger is available at `http://127.0.0.1:8000/docs`.
