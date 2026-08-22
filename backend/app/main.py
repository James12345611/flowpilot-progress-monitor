from __future__ import annotations

from datetime import datetime
from pathlib import Path
from typing import List, Optional
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, create_engine, select
from sqlalchemy.orm import Session, declarative_base, sessionmaker


BASE_DIR = Path(__file__).resolve().parents[1]
DATABASE_URL = f"sqlite:///{(BASE_DIR / 'flowpilot.db').as_posix()}"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
Base = declarative_base()


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    owner = Column(String(80), default="周宁")
    status = Column(String(20), default="active")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WorkflowNode(Base):
    __tablename__ = "workflow_nodes"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    title = Column(String(160), nullable=False)
    kind = Column(String(80), nullable=False)
    owner = Column(String(80), default="待分配")
    due = Column(String(30), default="待设置")
    status = Column(String(20), default="pending")
    progress = Column(Integer, default=0)
    note = Column(Text, default="")
    tag = Column(String(40), default="自定义")
    position_x = Column(Integer, default=0)
    position_y = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class WorkflowEdge(Base):
    __tablename__ = "workflow_edges"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    source = Column(String(36), nullable=False)
    target = Column(String(36), nullable=False)
    label = Column(String(40), nullable=True)
    variant = Column(String(20), default="default")


class ProjectTag(Base):
    __tablename__ = "project_tags"

    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), ForeignKey("projects.id"), nullable=False, index=True)
    name = Column(String(40), nullable=False)
    color = Column(String(20), default="#2765e8")


class NodeStatusHistory(Base):
    __tablename__ = "node_status_history"

    id = Column(String(36), primary_key=True)
    node_id = Column(String(36), ForeignKey("workflow_nodes.id"), nullable=False, index=True)
    old_status = Column(String(20), nullable=True)
    new_status = Column(String(20), nullable=False)
    progress = Column(Integer, default=0)
    note = Column(Text, default="")
    changed_by = Column(String(80), default="周宁")
    changed_at = Column(DateTime, default=datetime.utcnow)


class NodeBase(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    kind: str = Field(default="自定义节点", max_length=80)
    owner: str = Field(default="待分配", max_length=80)
    due: str = Field(default="待设置", max_length=30)
    status: str = Field(default="pending", pattern="^(done|active|pending|blocked)$")
    progress: int = Field(default=0, ge=0, le=100)
    note: str = ""
    tag: str = Field(default="自定义", max_length=40)
    position_x: int = 0
    position_y: int = 0


class NodeCreate(NodeBase):
    pass


class NodeUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    kind: Optional[str] = Field(default=None, max_length=80)
    owner: Optional[str] = Field(default=None, max_length=80)
    due: Optional[str] = Field(default=None, max_length=30)
    status: Optional[str] = Field(default=None, pattern="^(done|active|pending|blocked)$")
    progress: Optional[int] = Field(default=None, ge=0, le=100)
    note: Optional[str] = None
    tag: Optional[str] = Field(default=None, max_length=40)
    position_x: Optional[int] = None
    position_y: Optional[int] = None


class NodeRead(NodeBase):
    model_config = ConfigDict(from_attributes=True)
    id: str


class EdgeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    source: str
    target: str
    label: Optional[str] = None
    variant: str = "default"


class EdgeCreate(BaseModel):
    source: str = Field(min_length=1, max_length=36)
    target: str = Field(min_length=1, max_length=36)
    label: Optional[str] = Field(default=None, max_length=40)
    variant: str = Field(default="default", pattern="^(default|success|failure)$")


class ProjectRead(BaseModel):
    id: str
    name: str
    description: str
    owner: str
    status: str
    nodes: List[NodeRead]
    edges: List[EdgeRead]


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = ""
    owner: str = Field(default="周宁", max_length=80)


class TagCreate(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    color: str = Field(default="#2765e8", max_length=20)


class TagRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    color: str


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=160)
    description: Optional[str] = None
    owner: Optional[str] = Field(default=None, max_length=80)
    status: Optional[str] = Field(default=None, pattern="^(active|archived)$")


class ProjectSummary(BaseModel):
    id: str
    name: str
    description: str
    owner: str
    status: str
    node_count: int
    completed_count: int
    progress: int


def template_nodes() -> list[tuple]:
    return [
        ("seed", "种子数据结构\n确认", "输入准备", "林晓", "待设置", "pending", 0, "确认种子数据字段、格式和抽样规则。", "数据准备", 40, 170),
        ("prompt", "语料泛化 Prompt\n设计", "Prompt 工程", "待分配", "待设置", "pending", 0, "设计目标语种的本土化泛化 prompt。", "Prompt", 290, 170),
        ("single", "单点测试集\n验证与调优", "人工测试", "待分配", "待设置", "pending", 0, "通过网页端大模型交互验证并微调 prompt。", "Prompt", 540, 170),
        ("batch", "小批量 JSONL\n拼接与送跑", "送跑准备", "待分配", "待设置", "pending", 0, "拼接指定 batch_size 的小批量数据并提交送跑。", "送跑", 790, 170),
        ("review", "专家质检\n3000 / 200 抽样", "质量门禁", "产品经理", "待设置", "pending", 0, "解析送跑结果并抽样 3000 条和 200 条进行专家质检。", "质检", 1040, 170),
        ("adjust", "依据问题微调\n生产 Prompt", "迭代回路", "待分配", "待设置", "pending", 0, "质检未通过时回到该节点修正生产 prompt。", "Prompt", 790, 390),
        ("fullrun", "全量种子数据\n送跑", "全量生产", "待分配", "待设置", "pending", 0, "质检通过后拼接全量种子数据并提交生产送跑。", "送跑", 1290, 170),
        ("clean", "结果解析与\n交付清洗", "交付准备", "待分配", "待设置", "pending", 0, "解析全量结果并完成最终交付清洗。", "交付", 1540, 170),
    ]


def template_edges() -> list[tuple]:
    return [("e1", "seed", "prompt", None, "default"), ("e2", "prompt", "single", None, "default"), ("e3", "single", "batch", None, "default"), ("e4", "batch", "review", None, "default"), ("e5", "review", "fullrun", "通过", "success"), ("e6", "review", "adjust", "不通过", "failure"), ("e7", "adjust", "prompt", None, "failure"), ("e8", "fullrun", "clean", None, "default")]


class HistoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    node_id: str
    old_status: Optional[str]
    new_status: str
    progress: int
    note: str
    changed_by: str
    changed_at: datetime


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def node_payload(node: WorkflowNode) -> NodeRead:
    return NodeRead(
        id=node.id,
        title=node.title,
        kind=node.kind,
        owner=node.owner,
        due=node.due,
        status=node.status,
        progress=node.progress,
        note=node.note or "",
        tag=node.tag or "自定义",
        position_x=node.position_x,
        position_y=node.position_y,
    )


def seed_database(db: Session) -> None:
    if db.scalar(select(Project).where(Project.id == "demo")):
        return
    project = Project(id="demo", name="车控智能体 · 类型1 · 英语", description="中文种子语料本土化翻译与泛化，交付下游 TTS 音频合成训练数据", owner="周宁")
    db.add(project)
    seed_nodes = [
        ("seed", "种子数据结构\n确认", "输入准备", "林晓", "06/12", "done", 100, "完成 11 语种种子数据字段、格式和抽样规则确认。", "数据准备", 40, 170),
        ("prompt", "语料泛化 Prompt\n设计", "Prompt 工程", "周宁", "06/14", "done", 100, "已完成首版 prompt，包含输入输出结构和本土化约束。", "Prompt", 290, 170),
        ("single", "单点测试集\n验证与调优", "人工测试", "周宁", "06/17", "done", 100, "网页端单点交互验证完成，prompt 已完成 2 轮微调。", "Prompt", 540, 170),
        ("batch", "小批量 JSONL\n拼接与送跑", "送跑准备", "陈放", "06/19", "active", 68, "正在拼接指定 batch_size 的 query，预计今日提交送跑。", "送跑", 790, 170),
        ("review", "专家质检\n3000 / 200 抽样", "质量门禁", "产品经理", "06/24", "pending", 0, "等待送跑结果解析后，随机抽样 3000 条和 200 条进入质检。", "质检", 1040, 170),
        ("adjust", "依据问题微调\n生产 Prompt", "迭代回路", "周宁", "06/26", "pending", 0, "专家质检未通过时回到此节点，完成问题归因和 prompt 微调。", "Prompt", 790, 390),
        ("fullrun", "全量种子数据\n送跑", "全量生产", "陈放", "06/30", "pending", 0, "质检通过后，拼接全量种子数据并提交生产送跑。", "送跑", 1290, 170),
        ("clean", "结果解析与\n交付清洗", "交付准备", "林晓", "07/04", "pending", 0, "全量结果解析为可交付数据集，完成格式、质量和重复项清洗。", "交付", 1540, 170),
    ]
    for item in seed_nodes:
        db.add(WorkflowNode(id=item[0], project_id="demo", title=item[1], kind=item[2], owner=item[3], due=item[4], status=item[5], progress=item[6], note=item[7], tag=item[8], position_x=item[9], position_y=item[10]))
    seed_edges = [
        ("e1", "seed", "prompt", None, "default"), ("e2", "prompt", "single", None, "default"), ("e3", "single", "batch", None, "default"), ("e4", "batch", "review", None, "default"),
        ("e5", "review", "fullrun", "通过", "success"), ("e6", "review", "adjust", "不通过", "failure"), ("e7", "adjust", "prompt", None, "failure"), ("e8", "fullrun", "clean", None, "default"),
    ]
    for item in seed_edges:
        db.add(WorkflowEdge(id=item[0], project_id="demo", source=item[1], target=item[2], label=item[3], variant=item[4]))
    db.commit()


def ensure_initial_history(db: Session) -> None:
    nodes = db.scalars(select(WorkflowNode)).all()
    existing_ids = set(db.scalars(select(NodeStatusHistory.node_id)).all())
    missing = [node for node in nodes if node.id not in existing_ids]
    if not missing:
        return
    for node in missing:
        db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=None, new_status=node.status, progress=node.progress, note=node.note or "", changed_by="系统初始化"))
    db.commit()


app = FastAPI(title="FlowPilot API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
def startup() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_database(db)
        ensure_initial_history(db)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "flowpilot-api"}


@app.get("/api/v1/projects", response_model=List[ProjectSummary])
def list_projects(db: Session = Depends(get_db)) -> List[ProjectSummary]:
    projects = db.scalars(select(Project).order_by(Project.updated_at.desc())).all()
    summaries = []
    for project in projects:
        nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project.id)).all()
        completed = sum(node.status == "done" for node in nodes)
        progress = round(sum(node.progress for node in nodes) / len(nodes)) if nodes else 0
        summaries.append(ProjectSummary(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", node_count=len(nodes), completed_count=completed, progress=progress))
    return summaries


@app.post("/api/v1/projects", response_model=ProjectSummary, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)) -> ProjectSummary:
    project = Project(id=str(uuid4()), name=payload.name, description=payload.description, owner=payload.owner, status="active")
    db.add(project)
    db.commit()
    return ProjectSummary(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", node_count=0, completed_count=0, progress=0)


@app.post("/api/v1/projects/{project_id}/templates/vehicle-english", response_model=ProjectRead)
def apply_vehicle_english_template(project_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    existing_count = db.scalar(select(WorkflowNode.id).where(WorkflowNode.project_id == project_id).limit(1))
    if existing_count:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="项目已有节点，不能覆盖现有流程")
    node_id_map = {item[0]: f"{project_id[:8]}-{item[0]}" for item in template_nodes()}
    for item in template_nodes():
        db.add(WorkflowNode(id=node_id_map[item[0]], project_id=project_id, title=item[1], kind=item[2], owner=item[3], due=item[4], status=item[5], progress=item[6], note=item[7], tag=item[8], position_x=item[9], position_y=item[10]))
    for item in template_edges():
        db.add(WorkflowEdge(id=f"{project_id[:8]}-{item[0]}", project_id=project_id, source=node_id_map[item[1]], target=node_id_map[item[2]], label=item[3], variant=item[4]))
    db.commit()
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id)).all()
    return ProjectRead(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", nodes=[node_payload(node) for node in nodes], edges=[EdgeRead.model_validate(edge) for edge in edges])


@app.get("/api/v1/projects/{project_id}", response_model=ProjectRead)
def get_project(project_id: str, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id)).all()
    return ProjectRead(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", nodes=[node_payload(node) for node in nodes], edges=[EdgeRead.model_validate(edge) for edge in edges])


@app.get("/api/v1/projects/{project_id}/tags", response_model=List[TagRead])
def list_project_tags(project_id: str, db: Session = Depends(get_db)) -> List[TagRead]:
    if db.scalar(select(Project).where(Project.id == project_id)) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    tags = db.scalars(select(ProjectTag).where(ProjectTag.project_id == project_id).order_by(ProjectTag.name)).all()
    return [TagRead.model_validate(tag) for tag in tags]


@app.post("/api/v1/projects/{project_id}/tags", response_model=TagRead, status_code=status.HTTP_201_CREATED)
def create_project_tag(project_id: str, payload: TagCreate, db: Session = Depends(get_db)) -> TagRead:
    if db.scalar(select(Project).where(Project.id == project_id)) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    existing = db.scalar(select(ProjectTag).where(ProjectTag.project_id == project_id, ProjectTag.name == payload.name.strip()))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="标签已存在")
    tag = ProjectTag(id=str(uuid4()), project_id=project_id, name=payload.name.strip(), color=payload.color)
    db.add(tag)
    db.commit()
    db.refresh(tag)
    return TagRead.model_validate(tag)


@app.delete("/api/v1/tags/{tag_id}")
def delete_project_tag(tag_id: str, db: Session = Depends(get_db)) -> dict:
    tag = db.get(ProjectTag, tag_id)
    if tag is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="标签不存在")
    db.delete(tag)
    db.commit()
    return {"deleted": tag_id}


@app.patch("/api/v1/projects/{project_id}", response_model=ProjectRead)
def update_project(project_id: str, payload: ProjectUpdate, db: Session = Depends(get_db)) -> ProjectRead:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(project, key, value)
    project.updated_at = datetime.utcnow()
    db.commit()
    nodes = db.scalars(select(WorkflowNode).where(WorkflowNode.project_id == project_id).order_by(WorkflowNode.created_at)).all()
    edges = db.scalars(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id)).all()
    return ProjectRead(id=project.id, name=project.name, description=project.description or "", owner=project.owner or "", status=project.status or "active", nodes=[node_payload(node) for node in nodes], edges=[EdgeRead.model_validate(edge) for edge in edges])


@app.delete("/api/v1/projects/{project_id}")
def delete_project(project_id: str, db: Session = Depends(get_db)) -> dict:
    project = db.scalar(select(Project).where(Project.id == project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    node_ids = db.scalars(select(WorkflowNode.id).where(WorkflowNode.project_id == project_id)).all()
    if node_ids:
        db.query(NodeStatusHistory).filter(NodeStatusHistory.node_id.in_(node_ids)).delete(synchronize_session=False)
    db.query(WorkflowEdge).filter(WorkflowEdge.project_id == project_id).delete(synchronize_session=False)
    db.query(WorkflowNode).filter(WorkflowNode.project_id == project_id).delete(synchronize_session=False)
    db.query(ProjectTag).filter(ProjectTag.project_id == project_id).delete(synchronize_session=False)
    db.delete(project)
    db.commit()
    return {"deleted": project_id}


@app.post("/api/v1/projects/{project_id}/nodes", response_model=NodeRead, status_code=status.HTTP_201_CREATED)
def create_node(project_id: str, payload: NodeCreate, db: Session = Depends(get_db)) -> NodeRead:
    if db.scalar(select(Project).where(Project.id == project_id)) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    node = WorkflowNode(id=str(uuid4()), project_id=project_id, **payload.model_dump())
    db.add(node)
    db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=None, new_status=node.status, progress=node.progress, note=node.note))
    db.commit()
    db.refresh(node)
    return node_payload(node)


@app.post("/api/v1/projects/{project_id}/edges", response_model=EdgeRead, status_code=status.HTTP_201_CREATED)
def create_edge(project_id: str, payload: EdgeCreate, db: Session = Depends(get_db)) -> EdgeRead:
    if db.scalar(select(Project).where(Project.id == project_id)) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="项目不存在")
    node_ids = {payload.source, payload.target}
    found = set(db.scalars(select(WorkflowNode.id).where(WorkflowNode.project_id == project_id, WorkflowNode.id.in_(node_ids))).all())
    if found != node_ids:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="连线节点必须属于当前项目")
    if payload.source == payload.target:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="不能连接节点自身")
    existing = db.scalar(select(WorkflowEdge).where(WorkflowEdge.project_id == project_id, WorkflowEdge.source == payload.source, WorkflowEdge.target == payload.target))
    if existing:
        return EdgeRead.model_validate(existing)
    edge = WorkflowEdge(id=str(uuid4()), project_id=project_id, **payload.model_dump())
    db.add(edge)
    db.commit()
    db.refresh(edge)
    return EdgeRead.model_validate(edge)


@app.delete("/api/v1/edges/{edge_id}")
def delete_edge(edge_id: str, db: Session = Depends(get_db)) -> dict:
    edge = db.get(WorkflowEdge, edge_id)
    if edge is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="连线不存在")
    db.delete(edge)
    db.commit()
    return {"deleted": edge_id}


@app.patch("/api/v1/nodes/{node_id}", response_model=NodeRead)
def update_node(node_id: str, payload: NodeUpdate, db: Session = Depends(get_db)) -> NodeRead:
    node = db.get(WorkflowNode, node_id)
    if node is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点不存在")
    changes = payload.model_dump(exclude_unset=True)
    old_status = node.status
    for key, value in changes.items():
        setattr(node, key, value)
    if "status" in changes or "progress" in changes or "note" in changes:
        db.add(NodeStatusHistory(id=str(uuid4()), node_id=node.id, old_status=old_status, new_status=node.status, progress=node.progress, note=node.note or ""))
    db.commit()
    db.refresh(node)
    return node_payload(node)


@app.delete("/api/v1/nodes/{node_id}")
def delete_node(node_id: str, db: Session = Depends(get_db)) -> dict:
    node = db.get(WorkflowNode, node_id)
    if node is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="节点不存在")
    db.query(NodeStatusHistory).filter(NodeStatusHistory.node_id == node_id).delete(synchronize_session=False)
    db.query(WorkflowEdge).filter((WorkflowEdge.source == node_id) | (WorkflowEdge.target == node_id)).delete(synchronize_session=False)
    db.delete(node)
    db.commit()
    return {"deleted": node_id}


@app.get("/api/v1/projects/{project_id}/history", response_model=List[HistoryRead])
def get_history(project_id: str, db: Session = Depends(get_db)) -> List[HistoryRead]:
    node_ids = select(WorkflowNode.id).where(WorkflowNode.project_id == project_id)
    history = db.scalars(select(NodeStatusHistory).where(NodeStatusHistory.node_id.in_(node_ids)).order_by(NodeStatusHistory.changed_at.desc())).all()
    return [HistoryRead.model_validate(item) for item in history]
