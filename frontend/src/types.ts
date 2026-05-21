export interface ClusterInfo {
  representative: string;
  size: number;
  members: string[];
}

export interface CycleEdge {
  source: string;
  target: string;
  amount: number;
  count: number;
}

export interface CycleInfo {
  nodes: string[];
  edges: CycleEdge[];
  total_amount: number;
  total_count: number;
  length: number;
}

export interface NodeData {
  id: string;
  name: string;
  level: number;
  is_cluster?: boolean;
  cluster_size?: number;
  cluster_members?: string[];
  cluster_total_amount?: number;
  in_cycle?: boolean;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface EdgeData {
  source: string | NodeData;
  target: string | NodeData;
  amount: number;
  timestamp: number;
  count: number;
  is_aggregated?: boolean;
  original_edge_count?: number;
  in_cycle?: boolean;
}

export interface NetworkData {
  nodes: NodeData[];
  edges: EdgeData[];
  is_clustered?: boolean;
  original_node_count?: number;
  clusters?: ClusterInfo[];
  cycles?: CycleInfo[];
}

export type RendererType = 'd3' | 'sigma' | 'auto';
