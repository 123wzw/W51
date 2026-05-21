from neo4j import GraphDatabase
from typing import List, Dict, Any, Tuple
import os
from dotenv import load_dotenv
from collections import defaultdict
import heapq

load_dotenv()

class Neo4jDatabase:
    def __init__(self):
        uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
        user = os.getenv("NEO4J_USER", "neo4j")
        password = os.getenv("NEO4J_PASSWORD", "password")
        self.driver = GraphDatabase.driver(uri, auth=(user, password))
        self.database = os.getenv("NEO4J_DATABASE", "neo4j")

    def close(self):
        self.driver.close()

    def get_transfer_network(self, user_id: str, max_depth: int = 3) -> Dict[str, Any]:
        with self.driver.session(database=self.database) as session:
            result = session.execute_read(
                self._query_transfer_network, user_id, max_depth
            )
            return result

    @staticmethod
    def _query_transfer_network(tx, user_id: str, max_depth: int) -> Dict[str, Any]:
        query = """
        MATCH path = (start:User {id: $user_id})-[r:TRANSFER*1..%d]-(connected:User)
        WITH DISTINCT nodes(path) AS nodes, relationships(path) AS rels
        UNWIND nodes AS n
        WITH DISTINCT n, rels
        UNWIND rels AS r
        WITH DISTINCT n, r
        RETURN 
            COLLECT(DISTINCT {
                id: n.id,
                name: coalesce(n.name, 'User ' + n.id),
                level: CASE n.id WHEN $user_id THEN 0 ELSE 1 END
            }) AS nodes,
            COLLECT(DISTINCT {
                source: startNode(r).id,
                target: endNode(r).id,
                amount: coalesce(r.amount, 0),
                timestamp: coalesce(r.timestamp, 0),
                count: coalesce(r.count, 1)
            }) AS edges
        """ % max_depth

        result = tx.run(query, user_id=user_id)
        record = result.single()

        if not record:
            return {"nodes": [], "edges": []}

        nodes = record["nodes"]
        edges = record["edges"]

        seen_nodes = {}
        unique_nodes = []
        for node in nodes:
            if node["id"] not in seen_nodes:
                seen_nodes[node["id"]] = node
                unique_nodes.append(node)

        seen_edges = set()
        unique_edges = []
        for edge in edges:
            edge_key = tuple(sorted([edge["source"], edge["target"]]))
            if edge_key not in seen_edges:
                seen_edges.add(edge_key)
                unique_edges.append(edge)

        return {"nodes": unique_nodes, "edges": unique_edges}

    def get_user_transfer_network(self, user_id: str, max_depth: int = 3) -> Dict[str, Any]:
        with self.driver.session(database=self.database) as session:
            result = session.execute_read(
                self._query_user_transfer_network, user_id, max_depth
            )
            return result

    @staticmethod
    def _query_user_transfer_network(tx, user_id: str, max_depth: int) -> Dict[str, Any]:
        query = """
        MATCH (start:User {id: $user_id})
        OPTIONAL MATCH path = (start)-[r:TRANSFER*1..%d]-(connected:User)
        WITH start, COLLECT(DISTINCT connected) AS connected_users, 
             COLLECT(DISTINCT relationships(path)) AS all_rels
        WITH start, connected_users + [start] AS all_nodes, all_rels
        UNWIND all_rels AS rel_group
        UNWIND rel_group AS r
        WITH DISTINCT all_nodes, r
        UNWIND all_nodes AS n
        WITH DISTINCT n, r
        RETURN 
            COLLECT(DISTINCT {
                id: n.id,
                name: coalesce(n.name, 'User ' + n.id),
                level: CASE 
                    WHEN n.id = $user_id THEN 0
                    WHEN EXISTS((start)-[:TRANSFER]-(n)) THEN 1
                    WHEN EXISTS((start)-[:TRANSFER*2]-(n)) THEN 2
                    ELSE 3
                END
            }) AS nodes,
            COLLECT(DISTINCT {
                source: startNode(r).id,
                target: endNode(r).id,
                amount: coalesce(r.amount, 0),
                timestamp: coalesce(r.timestamp, 0),
                count: coalesce(r.count, 1)
            }) AS edges
        """ % max_depth

        result = tx.run(query, user_id=user_id)
        record = result.single()

        if not record:
            return {
                "nodes": [{"id": user_id, "name": f"User {user_id}", "level": 0}],
                "edges": []
            }

        nodes = record["nodes"] or []
        edges = record["edges"] or []

        if not any(n["id"] == user_id for n in nodes):
            nodes.append({"id": user_id, "name": f"User {user_id}", "level": 0})

        seen_nodes = {}
        unique_nodes = []
        for node in nodes:
            if node["id"] not in seen_nodes:
                seen_nodes[node["id"]] = node
                unique_nodes.append(node)

        seen_edges = set()
        unique_edges = []
        for edge in edges:
            edge_key = f"{edge['source']}-{edge['target']}"
            if edge_key not in seen_edges:
                seen_edges.add(edge_key)
                unique_edges.append(edge)

        return {"nodes": unique_nodes, "edges": unique_edges}

    def init_sample_data(self):
        with self.driver.session(database=self.database) as session:
            session.execute_write(self._create_sample_data)

    @staticmethod
    def _create_sample_data(tx):
        tx.run("MATCH (n) DETACH DELETE n")

        tx.run("""
        CREATE 
            (u1:User {id: 'U001', name: 'Alice'}),
            (u2:User {id: 'U002', name: 'Bob'}),
            (u3:User {id: 'U003', name: 'Charlie'}),
            (u4:User {id: 'U004', name: 'David'}),
            (u5:User {id: 'U005', name: 'Eve'}),
            (u6:User {id: 'U006', name: 'Frank'}),
            (u7:User {id: 'U007', name: 'Grace'}),
            (u8:User {id: 'U008', name: 'Henry'}),
            (u9:User {id: 'U009', name: 'Ivy'}),
            (u10:User {id: 'U010', name: 'Jack'})
        """)

        tx.run("""
        MATCH (u1:User {id: 'U001'}), (u2:User {id: 'U002'})
        CREATE (u1)-[:TRANSFER {amount: 5000, timestamp: 1620000000, count: 3}]->(u2)
        """)
        tx.run("""
        MATCH (u1:User {id: 'U001'}), (u3:User {id: 'U003'})
        CREATE (u1)-[:TRANSFER {amount: 12000, timestamp: 1621000000, count: 5}]->(u3)
        """)
        tx.run("""
        MATCH (u2:User {id: 'U002'}), (u4:User {id: 'U004'})
        CREATE (u2)-[:TRANSFER {amount: 3000, timestamp: 1622000000, count: 2}]->(u4)
        """)
        tx.run("""
        MATCH (u2:User {id: 'U002'}), (u5:User {id: 'U005'})
        CREATE (u2)-[:TRANSFER {amount: 8000, timestamp: 1623000000, count: 4}]->(u5)
        """)
        tx.run("""
        MATCH (u3:User {id: 'U003'}), (u6:User {id: 'U006'})
        CREATE (u3)-[:TRANSFER {amount: 15000, timestamp: 1624000000, count: 6}]->(u6)
        """)
        tx.run("""
        MATCH (u4:User {id: 'U004'}), (u7:User {id: 'U007'})
        CREATE (u4)-[:TRANSFER {amount: 2000, timestamp: 1625000000, count: 1}]->(u7)
        """)
        tx.run("""
        MATCH (u5:User {id: 'U005'}), (u8:User {id: 'U008'})
        CREATE (u5)-[:TRANSFER {amount: 6000, timestamp: 1626000000, count: 3}]->(u8)
        """)
        tx.run("""
        MATCH (u6:User {id: 'U006'}), (u9:User {id: 'U009'})
        CREATE (u6)-[:TRANSFER {amount: 9000, timestamp: 1627000000, count: 2}]->(u9)
        """)
        tx.run("""
        MATCH (u7:User {id: 'U007'}), (u10:User {id: 'U010'})
        CREATE (u7)-[:TRANSFER {amount: 4000, timestamp: 1628000000, count: 4}]->(u10)
        """)
        tx.run("""
        MATCH (u3:User {id: 'U003'}), (u5:User {id: 'U005'})
        CREATE (u3)-[:TRANSFER {amount: 7000, timestamp: 1629000000, count: 3}]->(u5)
        """)
        tx.run("""
        MATCH (u8:User {id: 'U008'}), (u10:User {id: 'U010'})
        CREATE (u8)-[:TRANSFER {amount: 11000, timestamp: 1630000000, count: 5}]->(u10)
        """)
        tx.run("""
        MATCH (u1:User {id: 'U001'}), (u5:User {id: 'U005'})
        CREATE (u5)-[:TRANSFER {amount: 15000, timestamp: 1631000000, count: 2}]->(u1)
        """)
        tx.run("""
        MATCH (u4:User {id: 'U004'}), (u1:User {id: 'U001'})
        CREATE (u4)-[:TRANSFER {amount: 2500, timestamp: 1632000000, count: 1}]->(u1)
        """)
        tx.run("""
        MATCH (u6:User {id: 'U006'}), (u3:User {id: 'U003'})
        CREATE (u6)-[:TRANSFER {amount: 8000, timestamp: 1633000000, count: 3}]->(u3)
        """)

    def get_user_transfer_network_with_clustering(
        self, user_id: str, max_depth: int = 3, max_nodes: int = 500
    ) -> Dict[str, Any]:
        raw_data = self.get_user_transfer_network(user_id, max_depth)
        nodes = raw_data["nodes"]
        edges = raw_data["edges"]

        if len(nodes) <= max_nodes:
            return {
                **raw_data,
                "is_clustered": False,
                "original_node_count": len(nodes),
                "clusters": []
            }

        return self._cluster_graph(nodes, edges, max_nodes, user_id)

    def _cluster_graph(
        self, nodes: List[Dict], edges: List[Dict], max_nodes: int, center_id: str
    ) -> Dict[str, Any]:
        original_count = len(nodes)

        node_map = {n["id"]: n for n in nodes}
        adjacency = defaultdict(list)
        for edge in edges:
            adjacency[edge["source"]].append((edge["target"], edge))
            adjacency[edge["target"]].append((edge["source"], edge))

        degree = {n["id"]: len(adjacency[n["id"]]) for n in nodes}
        importance = {}
        for n in nodes:
            level_penalty = n["level"] * 10
            degree_score = degree[n["id"]]
            if n["id"] == center_id:
                importance[n["id"]] = float("inf")
            else:
                importance[n["id"]] = degree_score - level_penalty

        kept_nodes = set()
        cluster_nodes = defaultdict(list)
        cluster_edges = defaultdict(list)

        sorted_nodes = sorted(nodes, key=lambda x: -importance[x["id"]])

        for node in sorted_nodes:
            if len(kept_nodes) >= max_nodes:
                break
            kept_nodes.add(node["id"])

        for node in nodes:
            if node["id"] in kept_nodes:
                continue

            best_kept = None
            best_distance = float("inf")

            for neighbor_id, _ in adjacency[node["id"]]:
                if neighbor_id in kept_nodes:
                    distance = node_map[neighbor_id]["level"]
                    if distance < best_distance:
                        best_distance = distance
                        best_kept = neighbor_id

            if best_kept:
                cluster_nodes[best_kept].append(node)
                for neighbor_id, edge in adjacency[node["id"]]:
                    if neighbor_id in kept_nodes and neighbor_id != best_kept:
                        cluster_edges[(best_kept, neighbor_id)].append(edge)
                    elif neighbor_id in cluster_nodes:
                        for cluster_rep, cluster_members in cluster_nodes.items():
                            if any(m["id"] == neighbor_id for m in cluster_members):
                                cluster_edges[(best_kept, cluster_rep)].append(edge)
                                break
            else:
                best_cluster = max(kept_nodes, key=lambda x: len(cluster_nodes[x]))
                if best_cluster:
                    cluster_nodes[best_cluster].append(node)

        result_nodes = []
        for node_id in kept_nodes:
            node = node_map[node_id]
            cluster = cluster_nodes.get(node_id, [])
            result_nodes.append({
                **node,
                "is_cluster": len(cluster) > 0,
                "cluster_size": len(cluster) + 1,
                "cluster_members": [m["id"] for m in cluster],
                "cluster_total_amount": sum(
                    e["amount"] for c in cluster_edges.values() 
                    for e in c
                ) + sum(
                    e["amount"] for edge in edges
                    if edge["source"] == node_id or edge["target"] == node_id
                    for e in [edge]
                )
            })

        result_edges = []
        seen_edges = set()
        kept_nodes_list = list(kept_nodes)

        for i, source_id in enumerate(kept_nodes_list):
            for target_id in kept_nodes_list[i+1:]:
                direct_edges = [
                    e for e in edges
                    if (e["source"] == source_id and e["target"] == target_id) or
                       (e["source"] == target_id and e["target"] == source_id)
                ]
                cluster_edges_between = cluster_edges.get((source_id, target_id), []) + \
                                        cluster_edges.get((target_id, source_id), [])
                all_edges = direct_edges + cluster_edges_between

                if all_edges:
                    total_amount = sum(e["amount"] for e in all_edges)
                    total_count = sum(e["count"] for e in all_edges)
                    edge_key = tuple(sorted([source_id, target_id]))
                    if edge_key not in seen_edges:
                        seen_edges.add(edge_key)
                        result_edges.append({
                            "source": source_id,
                            "target": target_id,
                            "amount": total_amount,
                            "count": total_count,
                            "timestamp": max(e["timestamp"] for e in all_edges) if all_edges else 0,
                            "is_aggregated": len(all_edges) > 1,
                            "original_edge_count": len(all_edges)
                        })

        return {
            "nodes": result_nodes,
            "edges": result_edges,
            "is_clustered": True,
            "original_node_count": original_count,
            "clusters": [
                {
                    "representative": n["id"],
                    "size": n["cluster_size"],
                    "members": n["cluster_members"]
                }
                for n in result_nodes
                if n.get("is_cluster")
            ]
        }

    def init_large_sample_data(self, user_count: int = 1000, edge_count: int = 5000):
        with self.driver.session(database=self.database) as session:
            session.execute_write(self._create_large_sample_data, user_count, edge_count)

    @staticmethod
    def _create_large_sample_data(tx, user_count: int, edge_count: int):
        import random
        tx.run("MATCH (n) DETACH DELETE n")

        batch_size = 100
        for i in range(0, user_count, batch_size):
            batch_end = min(i + batch_size, user_count)
            users = [
                {"id": f"U{str(j).zfill(4)}", "name": f"User {j}"}
                for j in range(i, batch_end)
            ]
            tx.run("""
                UNWIND $users AS u
                CREATE (:User {id: u.id, name: u.name})
            """, users=users)

        user_ids = [f"U{str(j).zfill(4)}" for j in range(user_count)]
        for i in range(0, edge_count, batch_size):
            batch_end = min(i + batch_size, edge_count)
            edges = []
            for _ in range(batch_end - i):
                source = random.choice(user_ids)
                target = random.choice(user_ids)
                if source != target:
                    edges.append({
                        "source": source,
                        "target": target,
                        "amount": random.randint(100, 100000),
                        "timestamp": random.randint(1600000000, 1700000000),
                        "count": random.randint(1, 20)
                    })
            if edges:
                tx.run("""
                    UNWIND $edges AS e
                    MATCH (s:User {id: e.source}), (t:User {id: e.target})
                    CREATE (s)-[:TRANSFER {amount: e.amount, timestamp: e.timestamp, count: e.count}]->(t)
                """, edges=edges)

    def detect_cycles(self, user_id: str, max_depth: int = 4, max_cycles: int = 50) -> List[Dict[str, Any]]:
        with self.driver.session(database=self.database) as session:
            return session.execute_read(
                self._query_cycles, user_id, max_depth, max_cycles
            )

    @staticmethod
    def _query_cycles(tx, user_id: str, max_depth: int, max_cycles: int) -> List[Dict[str, Any]]:
        query = """
        MATCH path = (start:User {id: $user_id})-[:TRANSFER*2..%d]->(start)
        WITH path, [node IN nodes(path) | node.id] AS node_ids
        WHERE size(apoc.coll.toSet(node_ids)) = size(node_ids) - 1
        WITH DISTINCT node_ids AS cycle_nodes, 
             [rel IN relationships(path) | {
                 source: startNode(rel).id,
                 target: endNode(rel).id,
                 amount: rel.amount,
                 count: rel.count
             }] AS cycle_edges,
             reduce(total = 0, rel IN relationships(path) | total + rel.amount) AS total_amount,
             reduce(total = 0, rel IN relationships(path) | total + rel.count) AS total_count
        ORDER BY total_amount DESC
        LIMIT $max_cycles
        RETURN {
            nodes: cycle_nodes[0..-1],
            edges: cycle_edges,
            total_amount: total_amount,
            total_count: total_count,
            length: size(cycle_edges)
        } AS cycle
        """ % max_depth

        try:
            result = tx.run(query, user_id=user_id, max_cycles=max_cycles)
            cycles = [record["cycle"] for record in result]
            return cycles
        except Exception as e:
            alt_query = """
            MATCH path = (start:User {id: $user_id})-[:TRANSFER*2..%d]->(start)
            WITH DISTINCT [node IN nodes(path) | node.id] AS cycle_nodes,
                 [rel IN relationships(path) | {
                     source: startNode(rel).id,
                     target: endNode(rel).id,
                     amount: coalesce(rel.amount, 0),
                     count: coalesce(rel.count, 1)
                 }] AS cycle_edges
            WITH cycle_nodes[0..-1] AS nodes, cycle_edges AS edges
            LIMIT $max_cycles
            RETURN {
                nodes: nodes,
                edges: edges,
                total_amount: reduce(s = 0, e IN edges | s + e.amount),
                total_count: reduce(s = 0, e IN edges | s + e.count),
                length: size(edges)
            } AS cycle
            """ % max_depth
            
            result = tx.run(alt_query, user_id=user_id, max_cycles=max_cycles)
            cycles = [record["cycle"] for record in result]
            return cycles

    def get_user_transfer_network_with_cycles(
        self, user_id: str, max_depth: int = 3, max_nodes: int = 500,
        detect_cycles: bool = True, max_cycles: int = 20
    ) -> Dict[str, Any]:
        network_data = self.get_user_transfer_network_with_clustering(
            user_id, max_depth, max_nodes
        )

        if detect_cycles:
            cycles = self.detect_cycles(user_id, max_depth, max_cycles)
            
            cycle_node_ids = set()
            cycle_edge_keys = set()
            
            for cycle in cycles:
                for node_id in cycle["nodes"]:
                    cycle_node_ids.add(node_id)
                for edge in cycle["edges"]:
                    edge_key = f"{edge['source']}-{edge['target']}"
                    cycle_edge_keys.add(edge_key)

            for node in network_data["nodes"]:
                node["in_cycle"] = node["id"] in cycle_node_ids

            for edge in network_data["edges"]:
                source_id = edge["source"] if isinstance(edge["source"], str) else edge["source"]["id"]
                target_id = edge["target"] if isinstance(edge["target"], str) else edge["target"]["id"]
                edge_key = f"{source_id}-{target_id}"
                reverse_key = f"{target_id}-{source_id}"
                edge["in_cycle"] = edge_key in cycle_edge_keys or reverse_key in cycle_edge_keys

            network_data["cycles"] = cycles
        else:
            network_data["cycles"] = []

        return network_data

db = Neo4jDatabase()
