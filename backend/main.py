from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from database import db

app = FastAPI(title="Transfer Network Graph API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ClusterInfo(BaseModel):
    representative: str
    size: int
    members: List[str]

class CycleEdge(BaseModel):
    source: str
    target: str
    amount: float
    count: int

class CycleInfo(BaseModel):
    nodes: List[str]
    edges: List[CycleEdge]
    total_amount: float
    total_count: int
    length: int

class NodeData(BaseModel):
    id: str
    name: str
    level: int
    is_cluster: Optional[bool] = False
    cluster_size: Optional[int] = None
    cluster_members: Optional[List[str]] = None
    cluster_total_amount: Optional[float] = None
    in_cycle: Optional[bool] = False

class EdgeData(BaseModel):
    source: str
    target: str
    amount: float
    timestamp: int
    count: int
    is_aggregated: Optional[bool] = False
    original_edge_count: Optional[int] = None
    in_cycle: Optional[bool] = False

class NetworkResponse(BaseModel):
    nodes: List[NodeData]
    edges: List[EdgeData]
    is_clustered: Optional[bool] = False
    original_node_count: Optional[int] = None
    clusters: Optional[List[ClusterInfo]] = None
    cycles: Optional[List[CycleInfo]] = None

@app.get("/api/health")
async def health_check():
    return {"status": "healthy"}

@app.get("/api/network/{user_id}", response_model=NetworkResponse)
async def get_transfer_network(
    user_id: str,
    depth: int = 3,
    enable_clustering: bool = True,
    max_nodes: int = 500,
    detect_cycles: bool = True,
    max_cycles: int = 20
):
    if depth < 1 or depth > 5:
        raise HTTPException(status_code=400, detail="Depth must be between 1 and 5")
    if max_nodes < 50 or max_nodes > 5000:
        raise HTTPException(status_code=400, detail="max_nodes must be between 50 and 5000")
    if max_cycles < 0 or max_cycles > 100:
        raise HTTPException(status_code=400, detail="max_cycles must be between 0 and 100")
    try:
        result = db.get_user_transfer_network_with_cycles(
            user_id=user_id,
            max_depth=depth,
            max_nodes=max_nodes,
            detect_cycles=detect_cycles,
            max_cycles=max_cycles
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/init-sample-data")
async def init_sample_data():
    try:
        db.init_sample_data()
        return {"message": "Sample data initialized successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/init-large-sample-data")
async def init_large_sample_data(user_count: int = 1000, edge_count: int = 5000):
    if user_count < 10 or user_count > 10000:
        raise HTTPException(status_code=400, detail="user_count must be between 10 and 10000")
    if edge_count < 10 or edge_count > 50000:
        raise HTTPException(status_code=400, detail="edge_count must be between 10 and 50000")
    try:
        db.init_large_sample_data(user_count, edge_count)
        return {"message": f"Large sample data initialized: {user_count} users, {edge_count} edges"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.on_event("shutdown")
async def shutdown_event():
    db.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
