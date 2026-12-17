import '../ui/env.js';
import react, { useState, useEffect, createElement } from 'react';
import { Text, Box, useInput, useApp, render } from 'ink';
import { proxy, useSnapshot } from 'valtio';

// characters for the filled and empty parts of the bar
const FULL = '█';
const SHADE = '░'; // light-shade track behind the fill
// dim-grey track colour
const TRACK = '#666666';
// partial cell, in eighths - index 0 is an empty cell, 8 is a full one
const EIGHTHS = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉', FULL];

// clamp any input into an integer 0-100
const toPercent = function (n) {
  let num = Math.round(Number(n) || 0);
  return Math.min(100, Math.max(0, num))
};

// split the bar into full cells, one partial cell, and empty cells, at 1/8-cell resolution
const fill = function (pct, width) {
  let eighths = Math.round((pct / 100) * width * 8);
  let full = Math.floor(eighths / 8);
  let partial = EIGHTHS[eighths % 8];
  let empty = width - full - partial.length;
  return { full, partial, empty }
};

// cells for the title/subtitle column on the left
const LABEL_WIDTH = 12;

// horizontal bar chart for a percentage integer
// title and subtitle label the bar on the left; left and right are nodes for the
// row under the bar, with the percent at the far right. dim greys out a pending bar
const Bar = function ({
  percent = 0,
  width = 75,
  title = '',
  subtitle = '',
  color = 'green',
  dim = false,
  left = null,
  right = null
}) {
  let pct = toPercent(percent);
  if (dim) {
    color = TRACK;
  }
  let { full, partial, empty } = fill(pct, width);
  return (
    /*#__PURE__*/react.createElement(Box,
      { flexDirection: "row",
      justifyContent: "flex-start",
      alignItems: "stretch",
      paddingTop: 2,
      paddingLeft: 1 }, /*#__PURE__*/react.createElement(Box,
        { flexDirection: "column",
        justifyContent: "space-between",
        paddingX: 1,
        width: LABEL_WIDTH,
        flexShrink: 0 }, /*#__PURE__*/react.createElement(Text, { bold: !dim, dimColor: dim }, title), /*#__PURE__*/react.createElement(Text, { dimColor: true }, subtitle)), /*#__PURE__*/react.createElement(Box, { flexDirection: "column", alignItems: "flex-start", paddingX: 1 }, /*#__PURE__*/react.createElement(Box, { width: width }, /*#__PURE__*/react.createElement(Text, { color: color }, FULL.repeat(full) + partial), /*#__PURE__*/react.createElement(Text, { color: TRACK }, SHADE.repeat(empty))), /*#__PURE__*/react.createElement(Box, { width: width, flexDirection: "row" }, left, /*#__PURE__*/react.createElement(Box, { flexGrow: 1 }), right, /*#__PURE__*/react.createElement(Text, { dimColor: dim }, String(pct), "%"))))
  )
};

// a short list of choices: up/down moves the cursor, enter picks
// items: [{ id, label, description, disabled }]
const Menu = function ({ items, onPick }) {
  const [cursor, setCursor] = useState(0);
  // the list can shrink between renders
  const index = Math.min(cursor, items.length - 1);

  useInput((input, key) => {
    if (key.upArrow) {
      setCursor(Math.max(index - 1, 0));
    }
    if (key.downArrow) {
      setCursor(Math.min(index + 1, items.length - 1));
    }
    if (key.return && !items[index].disabled) {
      onPick(items[index].id);
    }
  });

  return (
    /*#__PURE__*/react.createElement(Box, { flexDirection: "column", paddingBottom: 2 }, items.map((item, i) => {
        const isSelected = i === index;
        return (
          /*#__PURE__*/react.createElement(Box, { key: item.id, gap: 1, height: 1 }, /*#__PURE__*/react.createElement(Text, { bold: true, color: "blue" }, isSelected ? '❯' : ' '), /*#__PURE__*/react.createElement(Text,
              { bold: true,
              color: isSelected ? 'blue' : 'white',
              dimColor: !isSelected || item.disabled }, item.label), /*#__PURE__*/react.createElement(Text, { color: "grey" }, item.description ? `- ${item.description}` : ''))
        )
      }))
  )
};

// '2h:32m' past an hour, otherwise '12m:05s'
const niceTime = function (ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const pad = (n) => String(n).padStart(2, '0');
  if (seconds >= 3600) {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return `${hours}h:${pad(mins)}m`
  }
  return `${Math.floor(seconds / 60)}m:${pad(seconds % 60)}s`
};

// '5.1mb/s'
const niceRate = (mbps) => `${(mbps || 0).toFixed(1)}mb/s`;

// whole-number percent of a part, safe when the whole is zero
const percentOf$1 = function (part, whole) {
  if (!whole) {
    return 0
  }
  return Math.round((part / whole) * 100)
};

// '25gb', '178mb'
const niceBytes = function (bytes) {
  if (!bytes) {
    return ''
  }
  const units = ['b', 'kb', 'mb', 'gb', 'tb'];
  let total = bytes;
  let unit = 0;
  while (total >= 1000 && unit < units.length - 1) {
    total /= 1000;
    unit += 1;
  }
  const digits = total < 10 ? 1 : 0;
  return `${total.toFixed(digits)}${units[unit]}`
};

// a blank keeps the column aligned while running
const icons$1 = { running: ' ', paused: '⏸', finished: '✓', stopped: '⏹', error: '✗', skipped: '↷' };

const iconFor = function (f) {
  if (f.paused) {
    return icons$1.paused
  }
  return icons$1[f.status] || ' '
};

// runtime since the file started, frozen once it settles
const runtimeOf = function (f, now) {
  if (!f.startedAt) {
    return ''
  }
  return niceTime((f.finishedAt || now) - f.startedAt)
};

// left side of the status row: state, pages seen, and the share kept
const StatsLeft = function ({ f }) {
  if (f.status === 'pending') {
    return /*#__PURE__*/react.createElement(Text, { dimColor: true }, " pending")
  }
  if (f.status === 'skipped') {
    return /*#__PURE__*/react.createElement(Text, { dimColor: true }, icons$1.skipped, " skipped")
  }
  return (
    /*#__PURE__*/react.createElement(react.Fragment, null, /*#__PURE__*/react.createElement(Text, { color: f.status === 'error' ? 'red' : undefined }, iconFor(f), " "), /*#__PURE__*/react.createElement(Text, null, f.pages.toLocaleString(), " pages"), /*#__PURE__*/react.createElement(Text, { color: "green" }, ' ', f.complete.toLocaleString(), " kept (", percentOf$1(f.complete, f.pages), "%)"))
  )
};

// right side: download rate while running, then runtime
const StatsRight = function ({ f, now }) {
  if (f.status === 'pending' || f.status === 'skipped') {
    return null
  }
  const running = f.status === 'running';
  return (
    /*#__PURE__*/react.createElement(react.Fragment, null, /*#__PURE__*/react.createElement(Text, { dimColor: true }, running ? niceRate(f.rate) + '  ' : ''), /*#__PURE__*/react.createElement(Text, { color: running ? 'blue' : 'green' }, runtimeOf(f, now), " "))
  )
};

// shared ui state: a copy of boss.state
const store = proxy({
  workers: [],
  files: [],
  totals: { pages: 0, skipped: 0, complete: 0, errors: 0 },
  writeQueue: { queueLength: 0, total: 0, completed: 0, errors: 0 },
  jobs: { total: 0, pending: 0, done: 0 },
  ending: false,
  finished: false
});

// the boss reports every batch and every write, dozens of times a second. the ui only
// needs a snapshot every so often; fewer renders also means fewer distinct strings in
// ink's text caches, which never shrink
const INTERVAL = 250; // ms, four updates a second is plenty for a progress bar

let latest = null; // a snapshot that arrived while the timer was running
let timer = null;
// the interval is up: copy the newest held snapshot, if one arrived, and wait again
const flush = () => {
  timer = null;
  if (latest !== null) {
    Object.assign(store, latest);
    latest = null;
    timer = setTimeout(flush, INTERVAL);
  }
};
// copy a boss.state snapshot into the store now, and hold any others until the interval is up
const sync = (state) => {
  if (timer !== null) {
    latest = state;
    return
  }
  Object.assign(store, state);
  timer = setTimeout(flush, INTERVAL);
};

// download progress, when the file size is known
const percentOf = function (f) {
  if (!f.size) {
    return 0
  }
  return (f.bytes / f.size) * 100
};

const barColor = function (f) {
  if (f.paused) {
    return 'yellow'
  }
  if (f.status === 'error') {
    return 'red'
  }
  return 'green'
};

// past this many dump files, only the ones being worked on get a bar
const MAX_BARS = 6;

// one line standing in for the files not shown: '✓ 3 done · 15 pending'
const FileCounts$1 = function ({ files }) {
  const done = files.filter((f) => f.status !== 'pending' && f.status !== 'running').length;
  const pending = files.filter((f) => f.status === 'pending').length;
  return (
    /*#__PURE__*/react.createElement(Box, { marginX: 2, marginTop: 1 }, /*#__PURE__*/react.createElement(Text, null, /*#__PURE__*/react.createElement(Text, { color: "green" }, "✓ ", done), " of ", files.length, " files done", /*#__PURE__*/react.createElement(Text, { dimColor: true }, " · ", pending, " pending")))
  )
};

const App = function ({ boss }) {
  const { exit } = useApp();
  const snap = useSnapshot(store);
  // a clock tick, so runtimes advance between state changes
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer)
  }, []);

  const paused = snap.workers.some((w) => w.pauses.includes('user'));
  const togglePause = () => {
    if (paused) {
      boss.resumeAll('user');
    } else {
      boss.pauseAll('user');
    }
  };

  // listening for input keeps the app alive; esc quits (ctrl-c handled by ink)
  useInput((input, key) => {
    if (key.escape) {
      exit();
    }
    // p is a shortcut for the first menu item
    if (input === 'p') {
      togglePause();
    }
  });

  // the choices at the bottom of the page
  const items = [
    {
      id: 'pause',
      label: paused ? '▶ Resume ' : '⏸ Pause  ',
      description: 'take a break'
    },
    {
      id: 'end',
      label: snap.ending ? 'Ending…' : 'End early',
      description: 'keep what is done, and finish',
      disabled: snap.ending
    },
    { id: 'exit', label: 'Exit     ', description: 'bail-out now' }
  ];
  const onPick = (id) => {
    if (id === 'pause') {
      togglePause();
    } else if (id === 'end') {
      boss.endEarly();
    } else if (id === 'exit') {
      exit();
    }
  };

  const { totals, writeQueue } = snap;
  const compact = snap.files.length > MAX_BARS;
  const shown = compact ? snap.files.filter((f) => f.status === 'running') : snap.files;
  return (
    /*#__PURE__*/react.createElement(Box, { flexDirection: "column", width: 100 }, compact ? /*#__PURE__*/react.createElement(FileCounts$1, { files: snap.files }) : null, shown.map((f) => (
        /*#__PURE__*/react.createElement(Bar,
          { key: f.index,
          title: `File #${f.index + 1}`,
          subtitle: niceBytes(f.size),
          percent: percentOf(f),
          color: barColor(f),
          dim: f.status === 'pending' || f.status === 'skipped',
          left: /*#__PURE__*/react.createElement(StatsLeft, { f: f }),
          right: /*#__PURE__*/react.createElement(StatsRight, { f: f, now: now }) })
      )), /*#__PURE__*/react.createElement(Box, { flexDirection: "column", marginX: 2, paddingTop: 2 }, /*#__PURE__*/react.createElement(Text, null, /*#__PURE__*/react.createElement(Text, { color: "green" }, totals.complete.toLocaleString()), " pages", /*#__PURE__*/react.createElement(Text, { dimColor: true }, '  ', totals.skipped.toLocaleString(), " skipped ", '  ', totals.errors, " errors"), /*#__PURE__*/react.createElement(Text, null, /*#__PURE__*/react.createElement(Text, { color: "blue" }, " ", ' ' + writeQueue.queueLength + ' '), /*#__PURE__*/react.createElement(Text, { dimColor: true }, "write backlog")))), /*#__PURE__*/react.createElement(Box, { flexDirection: "column", marginX: 2, marginTop: 1 }, /*#__PURE__*/react.createElement(Menu, { items: items, onPick: onPick }), /*#__PURE__*/react.createElement(Text, { dimColor: true }, "↑↓ to choose, enter to pick · p pauses, esc or ctrl-c quits")))
  )
};

const icons = { finished: '✓', stopped: '⏹', error: '✗', pending: '·', running: '·', skipped: '↷' };
const colors = { finished: 'green', stopped: 'yellow', error: 'red' };

// a label in grey, then its value
const Row = function ({ label, children }) {
  return (
    /*#__PURE__*/react.createElement(Box, null, /*#__PURE__*/react.createElement(Box, { width: 10 }, /*#__PURE__*/react.createElement(Text, { dimColor: true }, label)), /*#__PURE__*/react.createElement(Text, null, children))
  )
};

// one line per dump file
const FileLine = function ({ f }) {
  const color = colors[f.status] || 'grey';
  return (
    /*#__PURE__*/react.createElement(Box, null, /*#__PURE__*/react.createElement(Text, { color: color }, icons[f.status] || ' ', " "), /*#__PURE__*/react.createElement(Box, { width: 9 }, /*#__PURE__*/react.createElement(Text, null, "File #", f.index + 1)), /*#__PURE__*/react.createElement(Box, { width: 7 }, /*#__PURE__*/react.createElement(Text, { dimColor: true }, niceBytes(f.size))), f.status === 'skipped' ? (
        /*#__PURE__*/react.createElement(Text, { dimColor: true }, "skipped, done by an earlier run")
      ) : (
        /*#__PURE__*/react.createElement(FileCounts, { f: f })
      ))
  )
};

// pages seen and kept, and how long the file took
const FileCounts = function ({ f }) {
  return (
    /*#__PURE__*/react.createElement(react.Fragment, null, /*#__PURE__*/react.createElement(Text, null, f.pages.toLocaleString(), " pages "), /*#__PURE__*/react.createElement(Text, { color: "green" }, f.complete.toLocaleString(), " kept "), /*#__PURE__*/react.createElement(Text, { dimColor: true }, f.startedAt ? niceTime((f.finishedAt || Date.now()) - f.startedAt) : 'not started'))
  )
};

// the static report shown once the pool is done
// extra: [[label, value]] lines from a writer plugin, if it has any
const Summary = function ({ state, opts = {}, extra = [] }) {
  const { totals, files, jobs, writeQueue, ending, elapsed } = state;
  const seconds = elapsed / 1000;
  const title = ending ? 'Ended early' : 'Finished';
  const where = [
    opts.lang && `${opts.lang}${opts.project === 'wikipedia' ? 'wiki' : opts.project}`,
    opts.date
  ]
    .filter(Boolean)
    .join(' ');
  return (
    /*#__PURE__*/react.createElement(Box, { flexDirection: "column", marginY: 1, marginX: 2, paddingTop: 3 }, /*#__PURE__*/react.createElement(Text, null, /*#__PURE__*/react.createElement(Text, { bold: true, color: ending ? 'yellow' : 'green' }, ending ? '⏹' : '✓', " ", title), /*#__PURE__*/react.createElement(Text, { dimColor: true }, where ? `  ${where}` : '')), /*#__PURE__*/react.createElement(Text, { dimColor: true }, '─'.repeat(60)), /*#__PURE__*/react.createElement(Row, { label: "files" }, jobs.done, " / ", jobs.total, " complete", jobs.skipped ? /*#__PURE__*/react.createElement(Text, { dimColor: true }, ", ", jobs.skipped, " skipped") : null), /*#__PURE__*/react.createElement(Box, { flexDirection: "column", marginLeft: 10, marginBottom: 1 }, files.map((f) => (
          /*#__PURE__*/react.createElement(FileLine, { key: f.index, f: f })
        ))), /*#__PURE__*/react.createElement(Row, { label: "pages" }, totals.pages.toLocaleString(), " seen"), /*#__PURE__*/react.createElement(Row, { label: "kept" }, /*#__PURE__*/react.createElement(Text, { color: "green" }, totals.complete.toLocaleString()), " (", percentOf$1(totals.complete, totals.pages), "%)"), /*#__PURE__*/react.createElement(Row, { label: "skipped" }, totals.skipped.toLocaleString()), /*#__PURE__*/react.createElement(Row, { label: "errors" }, /*#__PURE__*/react.createElement(Text, { color: totals.errors ? 'red' : undefined }, totals.errors)), /*#__PURE__*/react.createElement(Box, { marginTop: 1, flexDirection: "column" }, /*#__PURE__*/react.createElement(Row, { label: "written" }, /*#__PURE__*/react.createElement(Text, { color: "cyan" }, totals.written.toLocaleString()), " articles in", ' ', writeQueue.completed, " batches", writeQueue.errors ? /*#__PURE__*/react.createElement(Text, { color: "red" }, " (", writeQueue.errors, " failed)") : ''), extra.map(([label, value]) => (
          /*#__PURE__*/react.createElement(Row, { key: label, label: label }, String(value))
        ))), /*#__PURE__*/react.createElement(Box, { marginTop: 1 }, /*#__PURE__*/react.createElement(Row, { label: "time" }, /*#__PURE__*/react.createElement(Text, { color: "blue" }, niceTime(elapsed)), /*#__PURE__*/react.createElement(Text, { dimColor: true }, '  ', niceBytes(totals.bytes), " at ", niceRate(seconds ? totals.bytes / 1e6 / seconds : 0), '  ', Math.round(totals.pages / (seconds || 1)).toLocaleString(), " pages/s"))))
  )
};

// production react, before react loads (kept as a separate import by rollup.config.js)

const MAX_FPS = 8;

// mount the ui around a running boss; returns a handle to close it
const start = function (boss) {
  const app = render(createElement(App, { boss }), {
    alternateScreen: false,
    exitOnCtrlC: true,
    // ink redraws up to 30 times a second by default; a progress page needs far fewer, and
    // every redraw adds to text caches inside ink that never shrink
    maxFps: MAX_FPS
  });
  let closed = false;
  // clear wipes the live page from the terminal instead of leaving its last frame
  const close = ({ clear = false } = {}) => {
    if (closed) {
      return
    }
    closed = true;
    if (clear) {
      app.clear();
    }
    app.unmount();
    app.cleanup();
  };
  // resolves when the user quits, or close() is called
  const done = app.waitUntilExit();
  return { close, done }
};

// print the final report once and give the terminal back
const showSummary = async function (state, opts, extra) {
  const app = render(createElement(Summary, { state, opts, extra }), {
    alternateScreen: false,
    exitOnCtrlC: false,
    patchConsole: false
  });
  // let the frame reach the terminal before unmounting
  await new Promise((resolve) => setImmediate(resolve));
  app.unmount();
  app.cleanup();
};

export { start as default, showSummary, store, sync };
