// @name Dancing Links（DLX 精确覆盖） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P4929
// @complexity Time: 指数最坏（剪枝极快） | Space: O(非零元素数)
// @indexing 1-based 行与列 | Reset: 构造新实例 DLX(cols)
// @notes Dancing Links (Algorithm X) 解决精确覆盖问题（如数独、N 皇后、拼图铺满）。

struct DLX {
  int cols;
  vector<int> L, R, U, D, row, col, sz, ans;
  DLX(int c) : cols(c), L(c + 1), R(c + 1), U(c + 1), D(c + 1), row(c + 1), col(c + 1), sz(c + 1, 0) {
    for (int i = 0; i <= c; ++i) L[i] = i - 1, R[i] = i + 1, U[i] = D[i] = i;
    L[0] = c, R[c] = 0;
  }
  void add_row(int r, const vector<int>& cs) {
    int first = -1;
    for (int c : cs) {
      int id = (int)L.size();
      L.push_back(id), R.push_back(id), U.push_back(U[c]), D.push_back(c);
      row.push_back(r), col.push_back(c), ++sz[c];
      D[U[c]] = id, U[c] = id;
      if (first == -1) first = id;
      else L[id] = L[first], R[id] = first, R[L[first]] = id, L[first] = id;
    }
  }
  void cover(int c) {
    L[R[c]] = L[c], R[L[c]] = R[c];
    for (int i = D[c]; i != c; i = D[i])
      for (int j = R[i]; j != i; j = R[j]) U[D[j]] = U[j], D[U[j]] = D[j], --sz[col[j]];
  }
  void uncover(int c) {
    for (int i = U[c]; i != c; i = U[i])
      for (int j = L[i]; j != i; j = L[j]) ++sz[col[j]], U[D[j]] = D[U[j]] = j;
    L[R[c]] = R[L[c]] = c;
  }
  bool solve() {
    if (!R[0]) return true;
    int c = R[0];
    for (int i = R[0]; i; i = R[i]) if (sz[i] < sz[c]) c = i;
    if (!sz[c]) return false;
    cover(c);
    for (int i = D[c]; i != c; i = D[i]) {
      ans.push_back(row[i]);
      for (int j = R[i]; j != i; j = R[j]) cover(col[j]);
      if (solve()) return true;
      for (int j = L[i]; j != i; j = L[j]) uncover(col[j]);
      ans.pop_back();
    }
    return uncover(c), false;
  }
};
