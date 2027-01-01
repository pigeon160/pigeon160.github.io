// @name Delaunay 三角剖分 (09-geometry)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4429
// @complexity Time: O(n^2) 简洁版（凸包投影法） | Space: O(n)
// @indexing 0-based | Reset: 纯函数返回三角面列表
// @notes 经典抬升法：把平面点 (x, y) 投影到抛物面 (x, y, x^2+y^2)，其三维下凸壳即为 Delaunay 三角剖分！

vector<array<int, 3>> delaunay_lift(const vector<pair<double, double>>& pts) {
  struct Q { double x, y, z; };
  int n = (int)pts.size();
  vector<Q> p(n);
  for (int i = 0; i < n; ++i) {
    double x = pts[i].first + sin(i * 12.9898) * 1e-7;
    double y = pts[i].second + sin(i * 78.233) * 1e-7;
    p[i] = {x, y, x * x + y * y};
  }
  auto cross = [](Q a, Q b) { return Q{a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; };
  auto sub = [](Q a, Q b) { return Q{a.x - b.x, a.y - b.y, a.z - b.z}; };
  auto dot = [](Q a, Q b) { return a.x * b.x + a.y * b.y + a.z * b.z; };
  vector<array<int, 3>> fs = {{0, 1, 2}, {2, 1, 0}};
  vector<vector<char>> vis(n, vector<char>(n, 0));
  for (int i = 3; i < n; ++i) {
    vector<array<int, 3>> nxt;
    for (auto f : fs) {
      Q nr = cross(sub(p[f[1]], p[f[0]]), sub(p[f[2]], p[f[0]]));
      bool s = dot(sub(p[i], p[f[0]]), nr) > 0;
      if (!s) nxt.push_back(f);
      vis[f[0]][f[1]] = vis[f[1]][f[2]] = vis[f[2]][f[0]] = s;
    }
    for (auto f : fs) {
      if (vis[f[0]][f[1]] && !vis[f[1]][f[0]]) nxt.push_back({f[0], f[1], i});
      if (vis[f[1]][f[2]] && !vis[f[2]][f[1]]) nxt.push_back({f[1], f[2], i});
      if (vis[f[2]][f[0]] && !vis[f[0]][f[2]]) nxt.push_back({f[2], f[0], i});
    }
    fs = move(nxt);
  }
  vector<array<int, 3>> tris;
  for (auto f : fs) {
    Q nr = cross(sub(p[f[1]], p[f[0]]), sub(p[f[2]], p[f[0]]));
    if (nr.z < 0) tris.push_back(f);
  }
  return tris;
}
