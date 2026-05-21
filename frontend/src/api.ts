import axios from 'axios';
import { NetworkData } from './types';

const api = axios.create({
  baseURL: '/api',
  timeout: 60000,
});

export interface GetNetworkOptions {
  userId: string;
  depth?: number;
  enableClustering?: boolean;
  maxNodes?: number;
  detectCycles?: boolean;
  maxCycles?: number;
}

export const getTransferNetwork = async (options: GetNetworkOptions): Promise<NetworkData> => {
  const { 
    userId, 
    depth = 3, 
    enableClustering = true, 
    maxNodes = 500,
    detectCycles = true,
    maxCycles = 20
  } = options;
  const response = await api.get(
    `/network/${userId}?depth=${depth}&enable_clustering=${enableClustering}&max_nodes=${maxNodes}&detect_cycles=${detectCycles}&max_cycles=${maxCycles}`
  );
  return response.data;
};

export const initSampleData = async (): Promise<void> => {
  await api.post('/init-sample-data');
};

export const initLargeSampleData = async (userCount: number = 1000, edgeCount: number = 5000): Promise<void> => {
  await api.post(`/init-large-sample-data?user_count=${userCount}&edge_count=${edgeCount}`);
};

export const healthCheck = async (): Promise<{ status: string }> => {
  const response = await api.get('/health');
  return response.data;
};
