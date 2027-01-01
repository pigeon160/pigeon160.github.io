// @name 3D 几何全家桶（旋转/球面距/3D凸包） (09-geometry)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4724
// @complexity Time: O(1) 旋转/球面距 | O(n^2) 3D 凸包 | Space: O(n)
// @indexing 0-based | Reset: 纯函数无全局状态
// @notes 统一 P3；含罗德里格斯绕任意轴旋转、球面大圆距离及带微扰的增量 3D 凸包表面积。

struct P3 {
  double x, y, z;
  P3 operator+(P3 o) const { return {x + o.x, y + o.y, z + o.z}; }
  P3 operator-(P3 o) const { return {x - o.x, y - o.y, z - o.z}; }
  P3 operator*(double k) const { return {x * k, y * k, z * k}; }
  double dot(P3 o) const { return x * o.x + y * o.y + z * o.z; }
  P3 cross(P3 o) const { return {y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x}; }
  double len() const { return sqrt(dot(*this)); }
};
P3 rodrigues(P3 v, P3 axis, double ang) {
  P3 k = axis * (1.0 / axis.len());
  double c = cos(ang), s = sin(ang);
  return v * c + k.cross(v) * s + k * (k.dot(v) * (1 - c));
}
double sphere_dist(double lat1, double lon1, double lat2, double lon2, double R) {
  double d = sin(lat1) * sin(lat2) + cos(lat1) * cos(lat2) * cos(lon1 - lon2);
  return R * acos(clamp(d, -1.0, 1.0));
}
double hull3d_area(vector<P3> p) {
  int n = (int)p.size();
  auto noise = [](int i) { return sin(i * 12.9898) * 1e-7; };
  for (int i = 0; i < n; ++i) p[i].x += noise(i), p[i].y += noise(i + 7), p[i].z += noise(i + 13);
  struct Face { int a, b, c; };
  auto norm = [&](Face f) { return (p[f.b] - p[f.a]).cross(p[f.c] - p[f.a]); };
  auto see = [&](Face f, P3 q) { return (q - p[f.a]).dot(norm(f)) > 0; };
  vector<Face> fs = {{0, 1, 2}, {2, 1, 0}};
  vector<vector<char>> vis(n, vector<char>(n, 0));
  for (int i = 3; i < n; ++i) {
    vector<Face> nxt;
    for (auto f : fs) {
      bool s = see(f, p[i]); if (!s) nxt.push_back(f);
      vis[f.a][f.b] = vis[f.b][f.c] = vis[f.c][f.a] = s;
    }
    for (auto f : fs) {
      if (vis[f.a][f.b] && !vis[f.b][f.a]) nxt.push_back({f.a, f.b, i});
      if (vis[f.b][f.c] && !vis[f.c][f.b]) nxt.push_back({f.b, f.c, i});
      if (vis[f.c][f.a] && !vis[f.a][f.c]) nxt.push_back({f.c, f.a, i});
    }
    fs = move(nxt);
  }
  double area = 0;
  for (auto f : fs) area += norm(f).len() * 0.5;
  return area;
}
