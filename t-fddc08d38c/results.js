// The benchmark's results as text: the code line (a few hundred characters that hold every scene's numbers, for a screenshot or
// a message; PLOP_game's tools/bench/read_code.py reads it) and the whole table for the clipboard. No page needed: PLOP_game's
// tools/test_speed.py makes a line with it in Node and reads it back.
export const middle = (v) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };

const b36 = (v, n) => (Number.isFinite(v) ? Math.max(0, Math.min(36 ** n - 2, Math.round(v))) : 36 ** n - 1).toString(36).padStart(n, '0');     // (all z: not known)

/// PB1.<set>.<device kind>.<system, engine and its commit>.<page w>x<h>x<pixels each>.<drawn w>x<h>.<screen's rate>.<scenes>.<check>
/// a scene, 11 characters in base 36: pictures a second x 10 (2; 129.4 and more: 129.4), middle ms x 10 (3), longest ms (2), engine's CPU ms x 10 (2),
/// GPU done ms (2); failed: 11 dashes; not in this run: 11 underscores.
export function code_line(run, bench) {
  const first = run.rows.find((r) => r.device) ?? {};
  const kind = /tablet/.test(first.device) ? 'tablet' : /phone/.test(first.device) ? 'phone' : /small graphics card/.test(first.device) ? 'small' : /computer/.test(first.device) ? 'computer' : 'unknown';
  const rows = bench.scenes.map((s) => {
    const r = run.rows.find((x) => x.id === s.id);
    if (!r || /^not run/.test(r.failed ?? '')) return '_'.repeat(11);
    return r.failed ? '-'.repeat(11) : b36(r.fps * 10, 2) + b36(r.middle * 10, 3) + b36(r.worst, 2) + b36(r.cpu * 10, 2) + b36(r.gpu_done, 2);
  }).join('');
  const text = ['PB1', bench.set, kind, (run.system + (run.engine ? ' engine ' + run.engine : '')).replace(/[^A-Za-z0-9]+/g, '-'), `${run.page[0]}x${run.page[1]}x${Math.round(run.page[2] * 100) / 100}`.replaceAll('.', ','),
    (first.drawn ?? [0, 0]).join('x'), run.hz, rows].join('.');
  let sum = 0;
  for (const c of text) sum = (sum * 31 + c.charCodeAt(0)) % 46656;
  return text + '.' + sum.toString(36).padStart(3, '0');
}

export function table_text(run, bench, scenes) {
  const n = (v, d = 1) => Number.isFinite(v) ? v.toFixed(d) : '-';
  const lines = [`Plankton speed test ${run.start.slice(0, 16).replace('T', ' ')} UTC, ${run.system}${run.engine ? ', engine ' + run.engine : ''}, page ${run.page.join(' x ')}, screen ${run.hz} a second`, run.rows.find((r) => r.device)?.device ?? '',
    ['scene'.padEnd(28), 'a second', 'ms', 'longest', 'CPU ms', 'GPU done', 'drawn', 'load s', 'shaders s', 'longest at first use'].join(' | ')];
  for (const s of scenes) {
    const r = run.rows.find((x) => x.id === s.id) ?? { failed: 'not run' };
    lines.push(r.failed ? `${s.label.padEnd(28)} | FAILED: ${r.failed}` : [s.label.padEnd(28), n(r.fps), n(r.middle), n(r.worst, 0), n(r.cpu), n(r.gpu_done, 0), (r.drawn ?? []).join('x'), n(r.load), n(r.warm), n(r.first_use, 0)].join(' | ')
      + (r.notes?.length ? ' | ' + r.notes.join('; ') : '') + (r.errors ? ' | errors: ' + r.errors.join('; ') : '') + (r.shaders_left ? ` | ${r.shaders_left} shaders still being made` : ''));
  }
  return lines.join('\n') + '\n' + code_line(run, bench) + '\n' + run.agent + '\n';
}
