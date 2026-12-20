"""WealthRio Corporate Intelligence & Thesis Monitoring — Python graph core.

Mirrors CITM-CORE-v1.0.0 graph contracts (stdlib only, no NetworkX needed at
this scale): BFS multi-hop traversal, degree centrality, common-neighbor
link candidates (always HYPOTHESIS), and rule-based event propagation with
confidence decay. Proximity in the graph is never treated as proof of
commercial impact; UNKNOWN polarity stays Uncertain.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

METHODOLOGY_VERSION = "CITM-CORE-v1.0.0"

CHANNEL_BY_RELATION = {
    "HAS_CONTRACT_WITH": ["Revenue", "Working Capital"],
    "SUPPLIES_TO": ["Supply Availability", "Revenue", "Export Exposure"],
    "PURCHASES_FROM": ["Revenue", "Export Exposure"],
    "OWNS": ["Revenue", "Operating Cost"],
    "AFFILIATED_WITH": ["Revenue", "Financing Cost"],
    "PARTICIPATES_IN_PROJECT": ["CAPEX", "Revenue"],
    "RELATED_PARTY_TRANSACTION": ["Revenue", "Financing Cost"],
    "DIRECTOR_OF": ["Regulatory Compliance"],
    "COMMISSIONER_OF": ["Regulatory Compliance"],
    "LOCATED_NEAR": ["Operating Cost"],
    "FORMERLY_CONNECTED_TO": ["Revenue"],
}


def _num(v: Any) -> Optional[float]:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _round2(v: Optional[float]) -> Optional[float]:
    return None if v is None else round(v * 100) / 100


def normalize_name(name: str) -> str:
    s = re.sub(r"\bPT\b", " ", (name or "").upper())
    s = re.sub(r"\bTBK\b", " ", s)
    s = re.sub(r"[^A-Z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def resolve_entity(name: str, entities: List[Dict[str, Any]]) -> Optional[str]:
    target = normalize_name(name)
    if not target:
        return None
    for e in entities:
        candidates = [e.get("name") or "", e.get("legalName") or "", *(e.get("aliases") or [])]
        if any(normalize_name(c) == target for c in candidates if c):
            return e.get("key")
    hits = []
    for e in entities:
        candidates = [e.get("name") or "", e.get("legalName") or "", *(e.get("aliases") or [])]
        if any(c and (target in normalize_name(c) or normalize_name(c) in target) for c in candidates):
            hits.append(e.get("key"))
    return hits[0] if len(hits) == 1 else None


def classify_evidence(evidence: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not evidence:
        return {"classification": "HYPOTHESIS", "confidence": 0.2}
    if any(e.get("explicit") and int(e.get("tier") or 4) <= 2 for e in evidence):
        return {"classification": "VERIFIED", "confidence": 0.9}
    tier_conf = {1: 0.95, 2: 0.8, 3: 0.55, 4: 0.25}
    best_tier = min(int(e.get("tier") or 4) for e in evidence)
    if len(evidence) >= 2 or best_tier <= 2:
        return {"classification": "INDICATED", "confidence": _round2(max(tier_conf.get(int(e.get("tier") or 4), 0.3) for e in evidence) * 0.85)}
    return {"classification": "HYPOTHESIS", "confidence": _round2(tier_conf.get(best_tier, 0.3) * 0.6)}


def build_graph(entities: List[Dict[str, Any]], relationships: List[Dict[str, Any]],
                root_key: str, max_depth: int = 2) -> Dict[str, Any]:
    max_depth = max(1, min(4, int(max_depth or 2)))
    by_key = {e.get("key"): e for e in entities if e.get("key")}
    adjacency: Dict[str, set] = {}
    for r in relationships:
        adjacency.setdefault(str(r.get("sourceKey")), set()).add(str(r.get("targetKey")))
        adjacency.setdefault(str(r.get("targetKey")), set()).add(str(r.get("sourceKey")))

    depth: Dict[str, int] = {root_key: 0}
    frontier = [root_key]
    for d in range(1, max_depth + 1):
        nxt: List[str] = []
        for k in frontier:
            for nb in adjacency.get(k, set()):
                if nb not in depth:
                    depth[nb] = d
                    nxt.append(nb)
        frontier = nxt
        if not frontier:
            break

    nodes = []
    max_deg = max([len(adjacency.get(k, set())) for k in depth] or [1], default=1) or 1
    for key, dep in sorted(depth.items(), key=lambda kv: (kv[1], kv[0])):
        ent = by_key.get(key, {})
        degree = len(adjacency.get(key, set()))
        nodes.append({
            "key": key,
            "name": ent.get("name") or key,
            "type": ent.get("type") or "PRIVATE_COMPANY",
            "depth": dep,
            "degree": degree,
            "centrality": _round2(degree / max_deg),
        })

    edges = [
        {
            "source": str(r.get("sourceKey")), "target": str(r.get("targetKey")),
            "relationType": r.get("relationType"), "classification": r.get("classification"),
            "confidence": _num(r.get("confidence")),
        }
        for r in relationships
        if str(r.get("sourceKey")) in depth and str(r.get("targetKey")) in depth
    ]

    candidates = []
    keys = list(depth.keys())
    for i in range(len(keys)):
        for j in range(i + 1, len(keys)):
            a, b = keys[i], keys[j]
            if b in adjacency.get(a, set()):
                continue
            na, nb = adjacency.get(a, set()), adjacency.get(b, set())
            common = na & nb
            if not common:
                continue
            union = na | nb
            candidates.append({
                "a": a, "b": b,
                "score": _round2(len(common) / max(1, len(union))),
                "basis": "Tetangga bersama: " + ", ".join(sorted(common)) + " (inferensi graf — HYPOTHESIS, bukan hubungan terbukti)",
            })
    candidates.sort(key=lambda c: -(c["score"] or 0))
    return {"nodes": nodes, "edges": edges, "candidateLinks": candidates[:10]}


def propagate_event(event: Dict[str, Any], entities: List[Dict[str, Any]],
                    relationships: List[Dict[str, Any]], max_hops: int = 2) -> List[Dict[str, Any]]:
    max_hops = max(1, min(3, int(max_hops or 2)))
    by_key = {e.get("key"): e for e in entities if e.get("key")}
    origin = str(event.get("entityKey") or "")
    polarity = str(event.get("polarity") or "UNKNOWN")
    base_direction = {
        "POSITIVE": "Positive Potential",
        "NEGATIVE": "Negative Potential",
        "MIXED": "Mixed",
    }.get(polarity, "Uncertain")
    visited: Dict[str, Dict[str, Any]] = {origin: {"hops": 0, "path": [origin]}}
    out: List[Dict[str, Any]] = []
    frontier = [origin]
    for hop in range(1, max_hops + 1):
        nxt: List[str] = []
        for cur in frontier:
            for r in relationships:
                neighbor = None
                directed = False
                if str(r.get("sourceKey")) == cur:
                    neighbor = str(r.get("targetKey")); directed = True
                elif str(r.get("targetKey")) == cur:
                    neighbor = str(r.get("sourceKey"))
                if not neighbor or neighbor in visited:
                    continue
                path = [*visited[cur]["path"], neighbor]
                visited[neighbor] = {"hops": hop, "path": path}
                nxt.append(neighbor)
                direction = base_direction
                if r.get("relationType") == "LOCATED_NEAR":
                    direction = "Uncertain"
                ev_list = r.get("evidence") or []
                first_src = (ev_list[0].get("source") if ev_list and isinstance(ev_list[0], dict) else "tanpa evidence")
                out.append({
                    "eventId": str(event.get("id") or ""),
                    "entityKey": neighbor,
                    "entityName": (by_key.get(neighbor) or {}).get("name") or neighbor,
                    "direction": direction,
                    "channels": CHANNEL_BY_RELATION.get(str(r.get("relationType")), ["Revenue"]),
                    "hops": hop,
                    "path": path,
                    "confidence": _round2((_num(event.get("confidence")) or 0.5) * (0.85 ** (hop - 1))),
                    "evidencePath": f"{r.get('relationType')} · {first_src} · {r.get('classification')}",
                })
        frontier = nxt
        if not frontier:
            break
    return sorted(out, key=lambda t: (t["hops"], -(t["confidence"] or 0)))


def evaluate_corporate_graph(payload: Dict[str, Any]) -> Dict[str, Any]:
    entities = payload.get("entities") or []
    relationships = payload.get("relationships") or []
    root = str(payload.get("rootKey") or payload.get("symbol") or "")
    # Resolve root ticker -> entity key when needed.
    if root and not any(e.get("key") == root for e in entities):
        resolved = resolve_entity(root, entities)
        if resolved:
            root = resolved
        else:
            for e in entities:
                if str(e.get("ticker") or "").upper() == root.upper():
                    root = str(e["key"])
                    break
    graph = build_graph(entities, relationships, root, int(payload.get("maxDepth") or 2))
    event = payload.get("event") or {}
    transmissions = propagate_event(event, entities, relationships, int(payload.get("maxHops") or 2)) if event else []
    top_central = sorted(graph["nodes"], key=lambda n: -(n["centrality"] or 0))[:5]
    return {
        "engine": "python",
        "methodologyVersion": METHODOLOGY_VERSION,
        "rootKey": root,
        "nodes": graph["nodes"],
        "edges": graph["edges"],
        "candidateLinks": graph["candidateLinks"],
        "topCentrality": top_central,
        "transmissions": transmissions,
        "parityNote": "Python mirrors CITM-CORE-v1.0.0 graph rules; TypeScript UI remains the display source.",
    }
