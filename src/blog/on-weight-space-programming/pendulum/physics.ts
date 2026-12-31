export type State = {
  x: number;
  v: number;
  a: number;
  b: number;
  wa: number;
  wb: number;
};

// Angles are absolute, clockwise from upright, and left unwrapped.
export const initial: State = {
  x: 0,
  v: 0,
  a: Math.PI,
  b: Math.PI,
  wa: 0,
  wb: 0,
};
export const dt = 1 / 50;

const cartMass = 1;
const proximalMass = 0.2;
const distalMass = 0.2;
export const length = 0.75;
const gravity = 9.81;
const substeps = 8;

export function clipForce(force: number): number {
  return Math.max(-25, Math.min(25, force));
}

function derivative({ v, a, b, wa, wb }: State, force: number): State {
  const linkMass = proximalMass + distalMass;
  const mass = cartMass + linkMass;
  const xa = linkMass * length * Math.cos(a);
  const xb = distalMass * length * Math.cos(b);
  const aa = linkMass * length ** 2;
  const ab = distalMass * length ** 2 * Math.cos(a - b);
  const bb = distalMass * length ** 2;

  // M(q) q'' = rhs, with bob positions (x + L sin(a), L cos(a))
  // and (x + L sin(a) + L sin(b), L cos(a) + L cos(b)).
  const rx =
    force +
    length *
      (linkMass * Math.sin(a) * wa ** 2 + distalMass * Math.sin(b) * wb ** 2);
  const coupling = distalMass * length ** 2 * Math.sin(a - b);
  const ra = linkMass * gravity * length * Math.sin(a) - coupling * wb ** 2;
  const rb = distalMass * gravity * length * Math.sin(b) + coupling * wa ** 2;

  // Eliminate cart acceleration, solve the two angular rows, back-substitute.
  const p = aa - xa ** 2 / mass;
  const q = ab - (xa * xb) / mass;
  const r = bb - xb ** 2 / mass;
  const u = ra - (xa * rx) / mass;
  const w = rb - (xb * rx) / mass;
  const determinant = p * r - q ** 2;
  const dwa = (r * u - q * w) / determinant;
  const dwb = (p * w - q * u) / determinant;
  return {
    x: v,
    v: (rx - xa * dwa - xb * dwb) / mass,
    a: wa,
    b: wb,
    wa: dwa,
    wb: dwb,
  };
}

function add(state: State, slope: State, h: number): State {
  return {
    x: state.x + h * slope.x,
    v: state.v + h * slope.v,
    a: state.a + h * slope.a,
    b: state.b + h * slope.b,
    wa: state.wa + h * slope.wa,
    wb: state.wb + h * slope.wb,
  };
}

/** Integrate one control tick, optionally observing its RK4 substep endpoints. */
export function advance(
  state: State,
  force: number,
  observe?: (state: State) => void,
): State {
  force = clipForce(force);
  const h = dt / substeps;
  for (let i = 0; i < substeps; i++) {
    const k1 = derivative(state, force);
    const k2 = derivative(add(state, k1, h / 2), force);
    const k3 = derivative(add(state, k2, h / 2), force);
    const k4 = derivative(add(state, k3, h), force);
    const mean = (key: keyof State) =>
      (k1[key] + 2 * k2[key] + 2 * k3[key] + k4[key]) / 6;
    state = add(
      state,
      {
        x: mean("x"),
        v: mean("v"),
        a: mean("a"),
        b: mean("b"),
        wa: mean("wa"),
        wb: mean("wb"),
      },
      h,
    );
    observe?.(state);
  }
  return state;
}
