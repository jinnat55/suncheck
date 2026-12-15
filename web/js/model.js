// Random-forest night detector exported from scikit-learn (see scripts/train_eval.py).
export class Forest {
  constructor(json) { this.trees = json.trees; this.params = json.params; this.sun = json.sun_model; }
  /** probability that the photo was taken at night */
  predict(x) {
    let s = 0;
    for (const t of this.trees) { let i = 0; while (t.l[i] !== -1) i = x[t.f[i]] <= t.t[i] ? t.l[i] : t.r[i]; s += t.v[i]; }
    return s / this.trees.length;
  }
}
