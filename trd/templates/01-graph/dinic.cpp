// @name Dinic 最大流
// @time O(V^2 E) / 二分图 O(E sqrt(V))
// @space O(V + E)
// @indexing 0-based
// @notes 含当前弧优化与残量剪枝；边权与流量使用 int64_t，无 #define int long long。

#include <algorithm>
#include <cstdint>
#include <limits>
#include <queue>
#include <vector>

struct Dinic {
  struct Edge {
    int to;
    int rev;
    std::int64_t cap;
  };

  int n;
  std::vector<std::vector<Edge>> adj;
  std::vector<int> level;
  std::vector<std::size_t> it;

  explicit Dinic(int n) : n(n), adj(n), level(n), it(n) {}

  void add_edge(int u, int v, std::int64_t cap) {
    Edge fwd{v, static_cast<int>(adj[v].size()), cap};
    Edge bwd{u, static_cast<int>(adj[u].size()), 0};
    adj[u].push_back(fwd);
    adj[v].push_back(bwd);
  }

  bool bfs(int s, int t) {
    std::fill(level.begin(), level.end(), -1);
    std::queue<int> q;
    level[s] = 0;
    q.push(s);
    while (!q.empty()) {
      int u = q.front();
      q.pop();
      for (const auto& e : adj[u]) {
        if (e.cap > 0 && level[e.to] < 0) {
          level[e.to] = level[u] + 1;
          if (e.to == t) return true;
          q.push(e.to);
        }
      }
    }
    return level[t] >= 0;
  }

  std::int64_t dfs(int u, int t, std::int64_t pushed) {
    if (u == t || pushed == 0) return pushed;
    std::int64_t total = 0;
    for (std::size_t& i = it[u]; i < adj[u].size(); ++i) {
      auto& e = adj[u][i];
      if (e.cap > 0 && level[e.to] == level[u] + 1) {
        std::int64_t flow = dfs(e.to, t, std::min(pushed - total, e.cap));
        if (flow > 0) {
          e.cap -= flow;
          adj[e.to][e.rev].cap += flow;
          total += flow;
          if (total == pushed) return total;
        }
      }
    }
    if (total == 0) level[u] = -1;
    return total;
  }

  std::int64_t max_flow(int s, int t) {
    std::int64_t flow = 0;
    const std::int64_t inf = std::numeric_limits<std::int64_t>::max() / 4;
    while (bfs(s, t)) {
      std::fill(it.begin(), it.end(), 0);
      while (std::int64_t pushed = dfs(s, t, inf)) {
        flow += pushed;
      }
    }
    return flow;
  }
};
