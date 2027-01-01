// @name 有符号压位高精度 BigInt 全家桶（加减乘除模比） (10-misc)
// @author pigeon | AC: https://www.luogu.com.cn/problem/P1932
// @complexity Time: O(n) 加减/除单精 | O(n^2) 乘 | O(n^2 log BASE) 除高精 | Space: O(n)
// @indexing 低位在前，BASE = 1e9 | Reset: 值类型结构体
// @notes 支持负数、比较、+ - *、divmod(ll)、高精除高精 / %；trim() 确保不存在 -0。

// --- core-add-sub
struct BigInt {
  static constexpr ll BASE = 1000000000;
  int sgn = 1;
  vector<ll> d;
  BigInt(ll v = 0) { *this = v; }
  BigInt& operator=(ll v) {
    d.clear(); sgn = v < 0 ? -1 : 1;
    if (v < 0) v = -v;
    for (; v; v /= BASE) d.push_back(v % BASE);
    return *this;
  }
  BigInt(const string& s) {
    d.clear(); sgn = 1; int pos = 0;
    if (!s.empty() && (s[0] == '-' || s[0] == '+')) sgn = s[0] == '-' ? -1 : 1, pos = 1;
    for (int i = (int)s.size(); i > pos; i -= 9)
      d.push_back(stoll(s.substr(max(pos, i - 9), i - max(pos, i - 9))));
    trim();
  }
  void trim() { while (!d.empty() && !d.back()) d.pop_back(); if (d.empty()) sgn = 1; }
  bool is_zero() const { return d.empty(); }
  BigInt abs_val() const { BigInt r = *this; r.sgn = 1; return r; }
  BigInt operator-() const { BigInt r = *this; if (!r.is_zero()) r.sgn = -r.sgn; return r; }
  static int abs_cmp(const BigInt& a, const BigInt& b) {
    if (a.d.size() != b.d.size()) return a.d.size() < b.d.size() ? -1 : 1;
    for (int i = (int)a.d.size() - 1; i >= 0; --i)
      if (a.d[i] != b.d[i]) return a.d[i] < b.d[i] ? -1 : 1;
    return 0;
  }
  bool operator<(const BigInt& o) const {
    if (sgn != o.sgn) return sgn < o.sgn;
    return sgn * abs_cmp(*this, o) < 0;
  }
  bool operator==(const BigInt& o) const { return sgn == o.sgn && d == o.d; }
  static BigInt add_abs(const BigInt& a, const BigInt& b) {
    BigInt r; ll c = 0;
    for (size_t i = 0; i < max(a.d.size(), b.d.size()) || c; ++i) {
      ll s = c + (i < a.d.size() ? a.d[i] : 0) + (i < b.d.size() ? b.d[i] : 0);
      r.d.push_back(s >= BASE ? (c = 1, s - BASE) : (c = 0, s));
    }
    return r;
  }
  static BigInt sub_abs(const BigInt& a, const BigInt& b) {  // |a| >= |b|
    BigInt r = a; ll c = 0;
    for (size_t i = 0; i < b.d.size() || c; ++i) {
      r.d[i] -= c + (i < b.d.size() ? b.d[i] : 0);
      c = r.d[i] < 0; if (c) r.d[i] += BASE;
    }
    return r.trim(), r;
  }
  BigInt operator+(const BigInt& o) const {
    if (sgn == o.sgn) { BigInt r = add_abs(*this, o); r.sgn = sgn; return r; }
    int c = abs_cmp(*this, o);
    if (!c) return BigInt(0);
    BigInt r = c > 0 ? sub_abs(*this, o) : sub_abs(o, *this);
    r.sgn = c > 0 ? sgn : o.sgn; return r;
  }
  BigInt operator-(const BigInt& o) const { return *this + (-o); }

// --- mul-div
  BigInt operator*(const BigInt& o) const {
    if (is_zero() || o.is_zero()) return BigInt(0);
    BigInt r; r.sgn = sgn * o.sgn; r.d.assign(d.size() + o.d.size(), 0);
    for (size_t i = 0; i < d.size(); ++i)
      for (size_t j = 0, c = 0; j < o.d.size() || c; ++j) {
        ll cur = r.d[i + j] + d[i] * (j < o.d.size() ? o.d[j] : 0) + (ll)c;
        r.d[i + j] = cur % BASE, c = (size_t)(cur / BASE);
      }
    return r.trim(), r;
  }
  pair<BigInt, ll> divmod(ll v) const {  // v > 0
    BigInt q = *this; ll rem = 0;
    for (int i = (int)q.d.size() - 1; i >= 0; --i) {
      ll cur = q.d[i] + rem * BASE;
      q.d[i] = cur / v, rem = cur % v;
    }
    return q.trim(), make_pair(q, rem * sgn);
  }
  static pair<BigInt, BigInt> divmod(const BigInt& a, const BigInt& b) {
    BigInt bb = b.abs_val(), q, r; q.d.resize(a.d.size(), 0);
    for (int i = (int)a.d.size() - 1; i >= 0; --i) {
      r.d.insert(r.d.begin(), a.d[i]); r.trim();
      ll lo = 0, hi = BASE - 1, best = 0;
      while (lo <= hi) {
        ll mid = (lo + hi) >> 1;
        if (abs_cmp(bb * BigInt(mid), r) <= 0) best = mid, lo = mid + 1;
        else hi = mid - 1;
      }
      q.d[i] = best; r = r - bb * BigInt(best);
    }
    q.sgn = a.sgn * b.sgn; r.sgn = a.sgn;
    return q.trim(), r.trim(), make_pair(q, r);
  }
  BigInt operator/(const BigInt& o) const { return divmod(*this, o).first; }
  BigInt operator%(const BigInt& o) const { return divmod(*this, o).second; }
  string str() const {
    if (is_zero()) return "0";
    string s = (sgn < 0 ? "-" : "") + to_string(d.back());
    for (int i = (int)d.size() - 2; i >= 0; --i) {
      string t = to_string(d[i]); s += string(9 - t.size(), '0') + t;
    }
    return s;
  }
};
