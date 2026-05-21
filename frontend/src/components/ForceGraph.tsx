import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { NodeData, EdgeData } from '../types';

interface ForceGraphProps {
  nodes: NodeData[];
  edges: EdgeData[];
  width?: number;
  height?: number;
}

const levelColors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];

const ForceGraph: React.FC<ForceGraphProps> = ({ nodes, edges, width = 900, height = 600 }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedNode, setSelectedNode] = useState<NodeData | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; data: NodeData | null }>({ x: 0, y: 0, data: null });

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const container = svg.append('g');

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        container.attr('transform', event.transform);
      });

    svg.call(zoom);

    const defs = svg.append('defs');
    edges.forEach((edge, i) => {
      const gradient = defs.append('linearGradient')
        .attr('id', `gradient-${i}`)
        .attr('gradientUnits', 'userSpaceOnUse');

      gradient.append('stop')
        .attr('offset', '0%')
        .attr('stop-color', '#8884d8');

      gradient.append('stop')
        .attr('offset', '100%')
        .attr('stop-color', '#82ca9d');
    });

    const arrow = defs.append('marker')
      .attr('id', 'arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 25)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto');

    arrow.append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#999');

    const arrowRed = defs.append('marker')
      .attr('id', 'arrow-red')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 25)
      .attr('refY', 0)
      .attr('markerWidth', 8)
      .attr('markerHeight', 8)
      .attr('orient', 'auto');

    arrowRed.append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#FF1744');

    const link = container.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(edges)
      .enter()
      .append('line')
      .attr('stroke', (d: EdgeData) => d.in_cycle ? '#FF1744' : '#999')
      .attr('stroke-opacity', (d: EdgeData) => d.in_cycle ? 1.0 : 0.6)
      .attr('stroke-width', (d: EdgeData) => d.in_cycle ? Math.sqrt(d.count) * 2 + 2 : Math.sqrt(d.count) * 1.5)
      .attr('marker-end', (d: EdgeData) => d.in_cycle ? 'url(#arrow-red)' : 'url(#arrow)');

    const nodeGroup = container.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(nodes)
      .enter()
      .append('g')
      .attr('cursor', 'grab')
      .call(d3.drag<SVGGElement, NodeData>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended));

    nodeGroup.append('circle')
      .attr('r', (d: NodeData) => d.level === 0 ? 20 : 12 - d.level * 2)
      .attr('fill', (d: NodeData) => levelColors[d.level] || '#666')
      .attr('stroke', (d: NodeData) => d.in_cycle ? '#FF1744' : '#fff')
      .attr('stroke-width', (d: NodeData) => d.in_cycle ? 4 : 2)
      .attr('filter', (d: NodeData) => d.in_cycle 
        ? 'drop-shadow(0 0 8px rgba(255,23,68,0.8))' 
        : 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))');

    nodeGroup.append('text')
      .text((d: NodeData) => d.name)
      .attr('text-anchor', 'middle')
      .attr('dy', (d: NodeData) => d.level === 0 ? -28 : -20)
      .attr('font-size', '12px')
      .attr('font-weight', 'bold')
      .attr('fill', '#fff')
      .attr('text-shadow', '1px 1px 2px rgba(0,0,0,0.8)');

    const linkLabel = container.append('g')
      .attr('class', 'link-labels')
      .selectAll('text')
      .data(edges)
      .enter()
      .append('text')
      .text((d: EdgeData) => `¥${d.amount.toLocaleString()}`)
      .attr('font-size', '10px')
      .attr('fill', '#fff')
      .attr('text-anchor', 'middle')
      .attr('text-shadow', '1px 1px 2px rgba(0,0,0,0.8)')
      .style('pointer-events', 'none');

    const simulation = d3.forceSimulation<NodeData>(nodes)
      .force('link', d3.forceLink<NodeData, EdgeData>(edges)
        .id((d: any) => d.id)
        .distance(120)
        .strength(0.8))
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(40));

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      nodeGroup.attr('transform', (d: any) => `translate(${d.x},${d.y})`);

      linkLabel
        .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
        .attr('y', (d: any) => (d.source.y + d.target.y) / 2);
    });

    function dragstarted(event: d3.D3DragEvent<SVGGElement, NodeData, NodeData>, d: NodeData) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event: d3.D3DragEvent<SVGGElement, NodeData, NodeData>, d: NodeData) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event: d3.D3DragEvent<SVGGElement, NodeData, NodeData>, d: NodeData) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    nodeGroup.on('mouseover', function(event, d) {
      d3.select(this).select('circle')
        .transition()
        .duration(200)
        .attr('r', (d: NodeData) => (d.level === 0 ? 20 : 12 - d.level * 2) + 4);
      
      setTooltip({ x: event.pageX, y: event.pageY, data: d });
    })
    .on('mouseout', function(event, d) {
      d3.select(this).select('circle')
        .transition()
        .duration(200)
        .attr('r', (d: NodeData) => d.level === 0 ? 20 : 12 - d.level * 2);
      
      setTooltip({ x: 0, y: 0, data: null });
    })
    .on('click', function(event, d) {
      setSelectedNode(d);
    });

    return () => {
      simulation.stop();
    };
  }, [nodes, edges, width, height]);

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        style={{
          background: 'rgba(255,255,255,0.1)',
          borderRadius: '12px',
          backdropFilter: 'blur(10px)',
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
            {tooltip.data.in_cycle && (
              <span style={{ marginLeft: '8px', color: '#FF1744' }}>⚠️ 环路节点</span>
            )}
          </div>
          <div>ID: {tooltip.data.id}</div>
          <div>层级: {tooltip.data.level} 度</div>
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

export default ForceGraph;
