import React, { useEffect, useRef, useState } from 'react';
import Graph from 'graphology';
import Sigma from 'sigma';
import { NodeData, EdgeData } from '../types';
import forceAtlas2 from 'graphology-layout-forceatlas2';
import { Settings } from 'sigma/settings';

interface SigmaGraphProps {
  nodes: NodeData[];
  edges: EdgeData[];
  width?: number;
  height?: number;
}

const levelColors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];

const SigmaGraph: React.FC<SigmaGraphProps> = ({ nodes, edges, width = 900, height = 600 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sigmaRef = useRef<Sigma | null>(null);
  const [selectedNode, setSelectedNode] = useState<NodeData | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; data: NodeData | null }>({ x: 0, y: 0, data: null });

  useEffect(() => {
    if (!containerRef.current || nodes.length === 0) return;

    if (sigmaRef.current) {
      sigmaRef.current.kill();
      sigmaRef.current = null;
    }

    const graph = new Graph();

    nodes.forEach((node) => {
      const size = node.is_cluster
        ? Math.min(30, 15 + Math.log(node.cluster_size || 1) * 5)
        : node.level === 0 ? 15 : Math.max(5, 10 - node.level * 2);

      const baseColor = levelColors[node.level] || '#666';
      const nodeColor = node.in_cycle ? '#FF1744' : baseColor;

      graph.addNode(node.id, {
        x: Math.random() * width,
        y: Math.random() * height,
        size: size,
        color: nodeColor,
        label: node.is_cluster
          ? `${node.name} (${node.cluster_size}个节点)`
          : node.name,
        nodeData: node,
        isCluster: node.is_cluster || false,
        inCycle: node.in_cycle || false,
      });
    });

    edges.forEach((edge) => {
      const sourceId = typeof edge.source === 'string' ? edge.source : edge.source.id;
      const targetId = typeof edge.target === 'string' ? edge.target : edge.target.id;

      if (graph.hasNode(sourceId) && graph.hasNode(targetId) && !graph.hasEdge(sourceId, targetId)) {
        const edgeSize = edge.in_cycle
          ? Math.sqrt(edge.count) * 2 + 2
          : edge.is_aggregated
          ? Math.min(5, Math.sqrt(edge.original_edge_count || 1) * 1.5)
          : Math.sqrt(edge.count) * 1.5;

        const edgeColor = edge.in_cycle ? '#FF1744' : edge.is_aggregated ? '#FF9800' : '#999';

        graph.addEdge(sourceId, targetId, {
          size: edgeSize,
          color: edgeColor,
          edgeData: edge,
          inCycle: edge.in_cycle || false,
        });
      }
    });

    const settings: Partial<Settings> = {
      defaultNodeColor: '#666',
      defaultEdgeColor: '#999',
      edgeColor: 'default',
      labelColor: { color: '#fff' },
      labelFont: 'Arial',
      labelSize: 12,
      labelWeight: 'bold',
      renderEdgeLabels: edges.length < 200,
      edgeLabelSize: 10,
      edgeLabelColor: { color: '#fff' },
      minCameraRatio: 0.2,
      maxCameraRatio: 3,
      enableEdgeClickEvents: false,
      enableEdgeHoverEvents: false,
      enableCameraCenteringOnDoubleClick: true,
    };

    const sigmaInstance = new Sigma(graph, containerRef.current!, settings);
    sigmaRef.current = sigmaInstance;

    const FA2Settings = {
      gravity: 1,
      scalingRatio: 15,
      strongGravityMode: false,
      slowDown: 5,
      outboundAttractionDistribution: false,
      adjustSizes: true,
      barnesHutOptimize: true,
      barnesHutTheta: 0.5,
      linLogMode: false,
      edgeWeightInfluence: 1,
    };

    const positions = forceAtlas2(graph, {
      iterations: 200,
      settings: FA2Settings,
    });

    graph.forEachNode((node) => {
      if (positions[node]) {
        graph.setNodeAttribute(node, 'x', positions[node].x);
        graph.setNodeAttribute(node, 'y', positions[node].y);
      }
    });

    sigmaInstance.on('enterNode', ({ node, event }) => {
      const nodeData = graph.getNodeAttribute(node, 'nodeData') as NodeData;
      setTooltip({
        x: event.x,
        y: event.y,
        data: nodeData,
      });
      if (containerRef.current) {
        containerRef.current.style.cursor = 'grab';
      }
    });

    sigmaInstance.on('leaveNode', () => {
      setTooltip({ x: 0, y: 0, data: null });
      if (containerRef.current) {
        containerRef.current.style.cursor = 'default';
      }
    });

    sigmaInstance.on('clickNode', ({ node }) => {
      const nodeData = graph.getNodeAttribute(node, 'nodeData') as NodeData;
      setSelectedNode(nodeData);
    });

    sigmaInstance.on('downNode', () => {
      if (containerRef.current) {
        containerRef.current.style.cursor = 'grabbing';
      }
    });

    sigmaInstance.on('upNode', () => {
      if (containerRef.current) {
        containerRef.current.style.cursor = 'grab';
      }
    });

    sigmaInstance.on('clickStage', () => {
      setSelectedNode(null);
    });

    return () => {
      if (sigmaRef.current) {
        sigmaRef.current.kill();
        sigmaRef.current = null;
      }
    };
  }, [nodes, edges, width, height]);

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <div
        ref={containerRef}
        style={{
          width,
          height,
          background: 'rgba(255,255,255,0.1)',
          borderRadius: '12px',
          backdropFilter: 'blur(10px)',
          position: 'relative',
          overflow: 'hidden',
        }}
      />
      {tooltip.data && (
        <div
          style={{
            position: 'fixed',
            left: tooltip.x + 15,
            top: tooltip.y + 15,
            background: 'rgba(0,0,0,0.85)',
            color: '#fff',
            padding: '10px 15px',
            borderRadius: '8px',
            fontSize: '13px',
            pointerEvents: 'none',
            zIndex: 1000,
            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          }}
        >
          <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>
            {tooltip.data.name}
            {tooltip.data.is_cluster && (
              <span style={{ marginLeft: '8px', color: '#FFD700' }}>
                (集群: {tooltip.data.cluster_size} 个节点)
              </span>
            )}
            {tooltip.data.in_cycle && (
              <span style={{ marginLeft: '8px', color: '#FF1744' }}>
                ⚠️ 环路节点
              </span>
            )}
          </div>
          <div>ID: {tooltip.data.id}</div>
          <div>层级: {tooltip.data.level} 度</div>
          {tooltip.data.is_cluster && tooltip.data.cluster_total_amount !== undefined && (
            <div>总转账金额: ¥{tooltip.data.cluster_total_amount.toLocaleString()}</div>
          )}
        </div>
      )}
      {selectedNode && (
        <div
          style={{
            position: 'absolute',
            top: 20,
            right: 20,
            background: 'rgba(255,255,255,0.95)',
            padding: '20px',
            borderRadius: '12px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
            minWidth: '200px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <h3 style={{ margin: 0, color: '#333' }}>节点详情</h3>
            <button
              onClick={() => setSelectedNode(null)}
              style={{
                background: 'none',
                border: 'none',
                fontSize: '20px',
                cursor: 'pointer',
                color: '#666',
              }}
            >
              ×
            </button>
          </div>
          <div style={{ color: '#666', lineHeight: '1.8' }}>
            <p><strong>ID:</strong> {selectedNode.id}</p>
            <p><strong>名称:</strong> {selectedNode.name}</p>
            <p><strong>关系层级:</strong> {selectedNode.level} 度关系</p>
            {selectedNode.is_cluster && (
              <>
                <p><strong>类型:</strong> 聚类节点</p>
                <p><strong>包含节点数:</strong> {selectedNode.cluster_size}</p>
                {selectedNode.cluster_total_amount !== undefined && (
                  <p><strong>总转账金额:</strong> ¥{selectedNode.cluster_total_amount.toLocaleString()}</p>
                )}
              </>
            )}
            {selectedNode.in_cycle && (
              <p style={{ color: '#FF1744', fontWeight: 'bold' }}>
                ⚠️ 该节点参与可疑环路转账
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SigmaGraph;
