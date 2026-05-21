import React, { useState, useEffect } from 'react';
import ForceGraph from './components/ForceGraph';
import SigmaGraph from './components/SigmaGraph';
import { getTransferNetwork, initSampleData, initLargeSampleData, healthCheck, GetNetworkOptions } from './api';
import { NetworkData, RendererType } from './types';

const D3_THRESHOLD = 200;
const AUTO_CLUSTER_THRESHOLD = 500;

const App: React.FC = () => {
  const [userId, setUserId] = useState<string>('U001');
  const [depth, setDepth] = useState<number>(3);
  const [networkData, setNetworkData] = useState<NetworkData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [apiHealthy, setApiHealthy] = useState<boolean>(false);
  const [renderer, setRenderer] = useState<RendererType>('auto');
  const [enableClustering, setEnableClustering] = useState<boolean>(true);
  const [maxNodes, setMaxNodes] = useState<number>(500);
  const [queryTime, setQueryTime] = useState<number | null>(null);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [detectCycles, setDetectCycles] = useState<boolean>(true);
  const [maxCycles, setMaxCycles] = useState<number>(20);

  useEffect(() => {
    const checkHealth = async () => {
      try {
        await healthCheck();
        setApiHealthy(true);
      } catch {
        setApiHealthy(false);
      }
    };
    checkHealth();
  }, []);

  const getEffectiveRenderer = (): 'd3' | 'sigma' => {
    if (renderer === 'auto') {
      return networkData && networkData.nodes.length > D3_THRESHOLD ? 'sigma' : 'd3';
    }
    return renderer;
  };

  const handleSearch = async () => {
    if (!userId.trim()) {
      setError('请输入用户 ID');
      return;
    }

    setLoading(true);
    setError(null);
    setNetworkData(null);

    const startTime = Date.now();

    try {
      const options: GetNetworkOptions = {
        userId: userId.trim(),
        depth,
        enableClustering,
        maxNodes,
        detectCycles,
        maxCycles,
      };
      const data = await getTransferNetwork(options);
      setNetworkData(data);
      setQueryTime(Date.now() - startTime);
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || '查询失败');
      setNetworkData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleInitSampleData = async () => {
    try {
      await initSampleData();
      alert('示例数据初始化成功！可以尝试查询 U001 - U010');
    } catch (err: any) {
      alert('初始化失败: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleInitLargeSampleData = async () => {
    if (confirm('将创建 1000 个用户和 5000 条转账记录，确定吗？')) {
      try {
        setLoading(true);
        await initLargeSampleData(1000, 5000);
        alert('大数据示例初始化成功！可以尝试查询 U0000 查看大规模网络');
      } catch (err: any) {
        alert('初始化失败: ' + (err.response?.data?.detail || err.message));
      } finally {
        setLoading(false);
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const levelColors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4'];
  const effectiveRenderer = getEffectiveRenderer();

  return (
    <div style={{ minHeight: '100vh', padding: '20px' }}>
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <h1 style={{ color: '#fff', fontSize: '36px', marginBottom: '10px' }}>
            💰 转账关系图谱查询
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '16px' }}>
            输入用户 ID，查询其 3 度以内的转账关系网络
          </p>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            marginTop: '10px',
            padding: '6px 12px',
            background: apiHealthy ? 'rgba(76, 175, 80, 0.2)' : 'rgba(244, 67, 54, 0.2)',
            borderRadius: '20px',
            fontSize: '14px',
            color: '#fff',
          }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: apiHealthy ? '#4CAF50' : '#f44336',
            }} />
            {apiHealthy ? '后端连接正常' : '后端未连接'}
          </div>
        </div>

        <div style={{
          background: 'rgba(255,255,255,0.15)',
          backdropFilter: 'blur(10px)',
          borderRadius: '16px',
          padding: '24px',
          marginBottom: '24px',
        }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <label style={{
                display: 'block',
                color: '#fff',
                marginBottom: '8px',
                fontSize: '14px',
                fontWeight: '500',
              }}>
                用户 ID
              </label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="请输入用户 ID，如 U001"
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  border: '2px solid rgba(255,255,255,0.3)',
                  borderRadius: '8px',
                  background: 'rgba(255,255,255,0.9)',
                  fontSize: '16px',
                  outline: 'none',
                  transition: 'border-color 0.2s',
                }}
              />
            </div>

            <div style={{ minWidth: '120px' }}>
              <label style={{
                display: 'block',
                color: '#fff',
                marginBottom: '8px',
                fontSize: '14px',
                fontWeight: '500',
              }}>
                查询深度
              </label>
              <select
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  border: '2px solid rgba(255,255,255,0.3)',
                  borderRadius: '8px',
                  background: 'rgba(255,255,255,0.9)',
                  fontSize: '16px',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option value={1}>1 度</option>
                <option value={2}>2 度</option>
                <option value={3}>3 度</option>
                <option value={4}>4 度</option>
                <option value={5}>5 度</option>
              </select>
            </div>

            <button
              onClick={handleSearch}
              disabled={loading}
              style={{
                padding: '12px 32px',
                background: loading ? 'rgba(255,255,255,0.5)' : '#FF6B6B',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                fontSize: '16px',
                fontWeight: '600',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'transform 0.2s, box-shadow 0.2s',
                boxShadow: loading ? 'none' : '0 4px 15px rgba(255, 107, 107, 0.4)',
              }}
            >
              {loading ? '查询中...' : '🔍 查询'}
            </button>

            <button
              onClick={handleInitSampleData}
              style={{
                padding: '12px 24px',
                background: 'rgba(255,255,255,0.2)',
                color: '#fff',
                border: '2px solid rgba(255,255,255,0.5)',
                borderRadius: '8px',
                fontSize: '14px',
                cursor: 'pointer',
                transition: 'background 0.2s',
              }}
            >
              📊 小数据示例
            </button>

            <button
              onClick={handleInitLargeSampleData}
              disabled={loading}
              style={{
                padding: '12px 24px',
                background: 'rgba(255,152,0,0.3)',
                color: '#fff',
                border: '2px solid rgba(255,152,0,0.6)',
                borderRadius: '8px',
                fontSize: '14px',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s',
              }}
            >
              🚀 大数据示例
            </button>
          </div>

          <div style={{ marginTop: '16px' }}>
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,0.8)',
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              {showAdvanced ? '▼ 隐藏高级选项' : '▶ 显示高级选项'}
            </button>

            {showAdvanced && (
              <div style={{
                marginTop: '16px',
                padding: '16px',
                background: 'rgba(0,0,0,0.1)',
                borderRadius: '8px',
                display: 'flex',
                gap: '24px',
                flexWrap: 'wrap',
              }}>
                <div>
                  <label style={{
                    display: 'block',
                    color: '#fff',
                    marginBottom: '8px',
                    fontSize: '13px',
                  }}>
                    渲染引擎
                  </label>
                  <select
                    value={renderer}
                    onChange={(e) => setRenderer(e.target.value as RendererType)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255,255,255,0.3)',
                      background: 'rgba(255,255,255,0.9)',
                      fontSize: '14px',
                    }}
                  >
                    <option value="auto">自动选择</option>
                    <option value="d3">D3.js (SVG)</option>
                    <option value="sigma">Sigma.js (WebGL)</option>
                  </select>
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    color: '#fff',
                    marginBottom: '8px',
                    fontSize: '13px',
                  }}>
                    启用聚类
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fff' }}>
                    <input
                      type="checkbox"
                      checked={enableClustering}
                      onChange={(e) => setEnableClustering(e.target.checked)}
                      style={{ width: '16px', height: '16px' }}
                    />
                    节点超过 {maxNodes} 时自动聚类
                  </label>
                </div>

                <div style={{ minWidth: '120px' }}>
                  <label style={{
                    display: 'block',
                    color: '#fff',
                    marginBottom: '8px',
                    fontSize: '13px',
                  }}>
                    最大节点数
                  </label>
                  <input
                    type="number"
                    value={maxNodes}
                    onChange={(e) => setMaxNodes(Number(e.target.value))}
                    min={50}
                    max={5000}
                    step={50}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255,255,255,0.3)',
                      background: 'rgba(255,255,255,0.9)',
                      fontSize: '14px',
                    }}
                  />
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    color: '#fff',
                    marginBottom: '8px',
                    fontSize: '13px',
                  }}>
                    环路检测
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fff' }}>
                    <input
                      type="checkbox"
                      checked={detectCycles}
                      onChange={(e) => setDetectCycles(e.target.checked)}
                      style={{ width: '16px', height: '16px' }}
                    />
                    启用可疑环路检测
                  </label>
                </div>

                <div style={{ minWidth: '120px' }}>
                  <label style={{
                    display: 'block',
                    color: '#fff',
                    marginBottom: '8px',
                    fontSize: '13px',
                  }}>
                    最大环路数
                  </label>
                  <input
                    type="number"
                    value={maxCycles}
                    onChange={(e) => setMaxCycles(Number(e.target.value))}
                    min={0}
                    max={100}
                    step={5}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid rgba(255,255,255,0.3)',
                      background: 'rgba(255,255,255,0.9)',
                      fontSize: '14px',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {error && (
            <div style={{
              marginTop: '16px',
              padding: '12px 16px',
              background: 'rgba(244, 67, 54, 0.2)',
              border: '1px solid rgba(244, 67, 54, 0.5)',
              borderRadius: '8px',
              color: '#fff',
              fontSize: '14px',
            }}>
              ⚠️ {error}
            </div>
          )}
        </div>

        {networkData && (
          <>
            {networkData.is_clustered && (
              <div style={{
                marginBottom: '16px',
                padding: '12px 20px',
                background: 'rgba(255, 152, 0, 0.2)',
                border: '1px solid rgba(255, 152, 0, 0.5)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                textAlign: 'center',
              }}>
                📊 数据已聚类简化：原始 {networkData.original_node_count} 个节点 → 显示 {networkData.nodes.length} 个节点
                {networkData.clusters && networkData.clusters.length > 0 && (
                  <span>，共 {networkData.clusters.length} 个聚类</span>
                )}
              </div>
            )}

            {detectCycles && networkData.cycles && networkData.cycles.length > 0 && (
              <div style={{
                marginBottom: '16px',
                padding: '12px 20px',
                background: 'rgba(255, 23, 68, 0.2)',
                border: '1px solid rgba(255, 23, 68, 0.5)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                textAlign: 'center',
              }}>
                ⚠️ 检测到 {networkData.cycles.length} 条可疑环路转账路径！
                红色高亮显示环路涉及的节点和边，请重点关注
              </div>
            )}

            {renderer === 'auto' && networkData.nodes.length > D3_THRESHOLD && (
              <div style={{
                marginBottom: '16px',
                padding: '12px 20px',
                background: 'rgba(33, 150, 243, 0.2)',
                border: '1px solid rgba(33, 150, 243, 0.5)',
                borderRadius: '8px',
                color: '#fff',
                fontSize: '14px',
                textAlign: 'center',
              }}>
                ⚡ 节点数超过 {D3_THRESHOLD}，自动切换到 Sigma.js WebGL 渲染引擎以保证性能
              </div>
            )}

            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '24px',
              marginBottom: '20px',
              flexWrap: 'wrap',
            }}>
              <div style={{
                background: 'rgba(255,255,255,0.15)',
                padding: '12px 24px',
                borderRadius: '8px',
                color: '#fff',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>节点数</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{networkData.nodes.length}</div>
              </div>
              <div style={{
                background: 'rgba(255,255,255,0.15)',
                padding: '12px 24px',
                borderRadius: '8px',
                color: '#fff',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>转账关系数</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{networkData.edges.length}</div>
              </div>
              <div style={{
                background: 'rgba(255,255,255,0.15)',
                padding: '12px 24px',
                borderRadius: '8px',
                color: '#fff',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>查询深度</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{depth} 度</div>
              </div>
              {queryTime && (
                <div style={{
                  background: 'rgba(255,255,255,0.15)',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  color: '#fff',
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: '12px', opacity: 0.8 }}>查询耗时</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{queryTime}ms</div>
                </div>
              )}
              <div style={{
                background: 'rgba(255,255,255,0.15)',
                padding: '12px 24px',
                borderRadius: '8px',
                color: '#fff',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>渲染引擎</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                  {effectiveRenderer === 'd3' ? 'D3.js' : 'Sigma.js'}
                </div>
              </div>
              {detectCycles && networkData.cycles && (
                <div style={{
                  background: networkData.cycles.length > 0
                    ? 'rgba(255,23,68,0.3)'
                    : 'rgba(255,255,255,0.15)',
                  padding: '12px 24px',
                  borderRadius: '8px',
                  color: '#fff',
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: '12px', opacity: 0.8 }}>可疑环路</div>
                  <div style={{ fontSize: '24px', fontWeight: 'bold' }}>
                    {networkData.cycles.length}
                  </div>
                </div>
              )}
            </div>

            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '16px',
              marginBottom: '20px',
              flexWrap: 'wrap',
            }}>
              {['起点用户', '1 度关系', '2 度关系', '3 度关系'].map((label, index) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#fff' }}>
                  <span style={{
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    background: levelColors[index],
                  }} />
                  <span style={{ fontSize: '13px' }}>{label}</span>
                </div>
              ))}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#fff' }}>
                <span style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '50%',
                  background: '#FFD700',
                }} />
                <span style={{ fontSize: '13px' }}>聚类节点</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#fff' }}>
                <span style={{
                  width: '16px',
                  height: '3px',
                  background: '#FF9800',
                }} />
                <span style={{ fontSize: '13px' }}>聚合边</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#fff' }}>
                <span style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '50%',
                  background: 'transparent',
                  border: '3px solid #FF1744',
                }} />
                <span style={{ fontSize: '13px' }}>环路节点</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#fff' }}>
                <span style={{
                  width: '16px',
                  height: '3px',
                  background: '#FF1744',
                }} />
                <span style={{ fontSize: '13px' }}>环路边</span>
              </div>
            </div>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'center' }}>
          {networkData ? (
            effectiveRenderer === 'sigma' ? (
              <SigmaGraph
                nodes={networkData.nodes}
                edges={networkData.edges}
                width={900}
                height={600}
              />
            ) : (
              <ForceGraph
                nodes={networkData.nodes}
                edges={networkData.edges}
                width={900}
                height={600}
              />
            )
          ) : (
            <div style={{
              width: '900px',
              height: '600px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'rgba(255,255,255,0.1)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
              color: 'rgba(255,255,255,0.6)',
            }}>
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>🌐</div>
              <div style={{ fontSize: '18px' }}>输入用户 ID 开始查询转账关系网络</div>
              <div style={{ fontSize: '14px', marginTop: '8px', opacity: 0.8 }}>
                支持拖拽节点、滚轮缩放、鼠标悬停查看详情
              </div>
              <div style={{ fontSize: '13px', marginTop: '16px', opacity: 0.7 }}>
                💡 点击「大数据示例」可创建 1000 用户 / 5000 条转账记录的测试数据
              </div>
            </div>
          )}
        </div>

        <div style={{
          marginTop: '24px',
          textAlign: 'center',
          color: 'rgba(255,255,255,0.6)',
          fontSize: '13px',
        }}>
          <p>性能优化：节点数 ≤ {D3_THRESHOLD} 使用 D3.js SVG 渲染，&gt; {D3_THRESHOLD} 自动切换到 Sigma.js WebGL 渲染</p>
          <p>聚类优化：超过 {maxNodes} 个节点时自动进行社区聚类简化</p>
        </div>
      </div>
    </div>
  );
};

export default App;
