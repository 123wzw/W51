# 转账关系图谱查询系统

基于 FastAPI + Neo4j + React + D3.js 实现的图谱查询系统，支持查询用户3度以内的转账关系网络。

## 项目结构

```
W51/
├── backend/                 # 后端服务
│   ├── main.py            # FastAPI 主应用
│   ├── database.py      # Neo4j 数据库连接和查询逻辑
│   ├── requirements.txt # Python 依赖
│   └── .env.example  # 环境变量示例
│
└── frontend/               # 前端应用
    ├── src/
    │   ├── components/
    │   │   └── ForceGraph.tsx  # D3.js 力导向图组件
    │   ├── App.tsx          # 主应用组件
    │   ├── api.ts             # API 调用封装
    │   ├── types.ts           # TypeScript 类型定义
    │   ├── main.tsx         # 入口文件
    │   └── index.css       # 全局样式
    ├── package.json        # Node.js 依赖
    ├── tsconfig.json     # TypeScript 配置
    └── vite.config.ts    # Vite 配置
    └── index.html       # HTML 入口
```

## 技术栈

### 后端
- **FastAPI**: 高性能 Python Web 框架
- **Neo4j**: 图数据库，存储用户和转账关系
- **neo4j-driver: Neo4j Python 驱动
- **Pydantic**: 数据验证

### 前端
- **React 18**: UI 框架
- **TypeScript**: 类型安全
- **D3.js**: 力导向图可视化
- **Vite**: 构建工具
- **Axios**: HTTP 客户端

## 快速开始

### 前置要求

1. 安装 Neo4j 数据库（版本 4.x 或 5.x）
2. 安装 Python 3.8+
3. 安装 Node.js 16+

### 1. 启动 Neo4j

确保 Neo4j 数据库已启动，默认配置：
- URI: bolt://localhost:7687
- 用户: neo4j
- 密码: 你设置的密码

### 2. 配置后端

```bash
cd backend

# 安装依赖
pip install -r requirements.txt

# 复制环境变量配置文件，修改为你的 Neo4j 密码
copy .env.example .env
# 编辑 .env 文件，设置 NEO4J_PASSWORD

# 启动后端服务
python main.py
```

后端服务将在 http://localhost:8000 启动

API 文档地址：http://localhost:8000/docs

### 3. 初始化示例数据

启动后端后，可以通过前端界面点击「初始化示例数据」按钮，或者调用 API：

```bash
curl -X POST http://localhost:8000/api/init-sample-data
```

示例数据包含 10 个用户（U001-U010）和多条转账关系。

### 4. 启动前端

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

前端应用将在 http://localhost:3000 启动

## API 接口

### 1. 健康检查

```
GET /api/health
```

### 2. 查询转账关系网络

```
GET /api/network/{user_id}?depth=3&enable_clustering=true&max_nodes=500&detect_cycles=true&max_cycles=20
```

参数：
- `user_id`: 用户 ID
- `depth`: 查询深度（1-5，默认 3）
- `enable_clustering`: 是否启用自动聚类（true/false，默认 true）
- `max_nodes`: 聚类阈值，超过此数量的节点将被聚类（50-5000，默认 500）
- `detect_cycles`: 是否启用可疑环路检测（true/false，默认 true）
- `max_cycles`: 最大检测环路数量（0-100，默认 20）

响应示例：
```json
{
  "nodes": [
    {"id": "U001", "name": "Alice", "level": 0, "in_cycle": false},
    {"id": "U002", "name": "Bob", "level": 1, "in_cycle": true}
  ],
  "edges": [
    {"source": "U001", "target": "U002", "amount": 5000, "timestamp": 1620000000, "count": 3, "in_cycle": true}
  ],
  "is_clustered": false,
  "original_node_count": 10,
  "cycles": [
    {
      "nodes": ["U001", "U002", "U005"],
      "edges": [
        {"source": "U001", "target": "U002", "amount": 5000, "count": 3},
        {"source": "U002", "target": "U005", "amount": 8000, "count": 4},
        {"source": "U005", "target": "U001", "amount": 15000, "count": 2}
      ],
      "total_amount": 28000,
      "total_count": 9,
      "length": 3
    }
  ]
}
```

### 3. 初始化示例数据

```
POST /api/init-sample-data
```

## 功能特性

### 后端
- ✅ 支持 1-5 度关系查询
- ✅ 自动去重节点和边
- ✅ 节点层级标记（0度为起点用户）
- ✅ 示例数据初始化
- ✅ CORS 跨域支持

### 前端
- ✅ D3.js 力导向图可视化
- ✅ 节点拖拽交互
- ✅ 滚轮缩放
- ✅ 鼠标悬停提示
- ✅ 点击查看节点详情
- ✅ 节点按层级着色
- ✅ 边宽表示转账次数
- ✅ 边显示转账金额
- ✅ 响应式布局
- ✅ 统计信息展示

## 数据模型

### 节点 (User)
```
:User {
  id: string,      // 用户 ID
  name: string     // 用户名称
}
```

### 关系 (TRANSFER)
```
:TRANSFER {
  amount: number,   // 转账金额
  timestamp: number, // 时间戳
  count: number       // 转账次数
}
```

## 使用说明

### 基本使用
1. 启动后，在前端输入用户 ID（如 U001）
2. 选择查询深度（默认 3 度）
3. 点击查询按钮
4. 查看力导向图展示转账关系网络
5. 可以拖拽节点调整位置
6. 鼠标悬停查看节点信息
7. 点击节点查看详情

### 大数据量测试
1. 点击「🚀 大数据示例」按钮创建 1000 用户 + 5000 条转账记录
2. 输入 U0000 查询大规模网络
3. 观察系统自动切换到 WebGL 渲染并可能进行聚类简化
4. 查看顶部提示信息了解当前渲染状态

### 高级选项
点击「显示高级选项」可以：
- **渲染引擎**: 自动 / D3.js / Sigma.js 三选一
- **启用聚类**: 开启/关闭自动聚类功能
- **最大节点数**: 调整聚类触发阈值（50-5000）

## 注意事项

- 确保 Neo4j 服务正常运行
- 前端通过 Vite 代理配置已配置为 http://localhost:8000
- 示例数据每次初始化会清空现有数据
- 查询深度越大，返回数据量可能很大，建议控制在 3 度以内
- 大数据量查询时请耐心等待，后端聚类需要一定处理时间
- Sigma.js 渲染时部分交互效果（如边标签、节点动效）会简化以保证性能

## 开发说明

### 后端开发
```bash
cd backend
pip install -r requirements.txt
python main.py
```

### 前端开发
```bash
cd frontend
npm install
npm run dev
```

### 构建生产版本
```bash
cd frontend
npm run build
```
