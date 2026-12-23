import { play } from './live.mjs';

/**
 * Files on a page: made, picked, dropped, dragged over and pasted as a browser does it, and a
 * server that answers when the test says so. Shared by the dropzone's and the file manager's
 * recorders (tests/js/parity) and their replays (packages/{react,vue}/test).
 */

/** The files the states use: their size in bytes and the type a browser gives them. */
export const FILES = {
    'photo.png': [2048, 'image/png'],
    'view.jpg': [350000, 'image/jpeg'],
    'icon.svg': [900, 'image/svg+xml'],
    'clip.mp4': [600000, 'video/mp4'],
    'song.mp3': [90000, 'audio/mpeg'],
    'report.pdf': [123456, 'application/pdf'],
    'notes.txt': [12, 'text/plain'],
    'data.csv': [1024, ''],
    'backup.tar.gz': [5000, 'application/gzip'],
    'LICENSE': [700, ''],
    'empty.png': [0, 'image/png'],
    'heavy.png': [1048577, 'image/png'],
    '<img src=x onerror=alert(1)>.png': [500, 'image/png'],
};

export function makeFile(window, name) {
    const [size, type] = FILES[name];
    return new window.File([new Uint8Array(size)], name, { type, lastModified: 1700000000000 });
}

/** What a drag or a drop carries: files, or a text dragged from the page. */
const transfer = (window, names, text) => ({ types: text ? ['text/plain'] : ['Files'], files: names.map((name) => makeFile(window, name)), items: [], dropEffect: 'none', effectAllowed: 'all', getData: () => text ?? '', setData() {} });

function send(window, el, type, extra) {
    const event = new window.Event(type, { bubbles: true, cancelable: true });
    for (const [name, value] of Object.entries(extra)) Object.defineProperty(event, name, { value, configurable: true });
    el.dispatchEvent(event);
    return event;
}

/**
 * play() with the gestures files need: `pick` in the file input, `drop` (on `on`, the area by
 * default), `dragenter`, `dragover` and `dragleave` (of files, or of a `text`), `pasteFiles`,
 * and what the server answers to its nth call (`upload`, from 1): `progress` (percent, `after`
 * so many seconds), `done` with a result, `fail` with a status and a message.
 */
export async function playFiles(root, steps, options) {
    const window = root.ownerDocument.defaultView;
    const wrap = options.wrap ?? (async (fn) => fn());
    const find = (selector) => root.querySelector(selector) ?? root;
    const drags = [];
    for (const step of steps) {
        const { dragenter, dragover, dragleave, drop, pick, pasteFiles, upload } = step;
        if (![dragenter, dragover, dragleave, drop, pick, pasteFiles, upload].some((given) => given !== undefined)) {
            await play(root, [step], options);
            continue;
        }
        await wrap(async () => {
            if (pick) {
                const input = root.querySelector('input[type=file]');
                Object.defineProperty(input, 'files', { configurable: true, value: pick.map((name) => makeFile(window, name)) });
                input.dispatchEvent(new window.Event('change', { bubbles: true }));
            } else if (pasteFiles) {
                const event = send(window, find(step.on), 'paste', { clipboardData: { files: pasteFiles.map((name) => makeFile(window, name)), getData: () => '' } });
                drags.push(`paste ${event.defaultPrevented ? 'taken' : 'left'}`);
            } else if (upload !== undefined) {
                window.NEURA_KIT_UPLOADS.answer(step);
            } else {
                const [type, on] = Object.entries({ dragenter, dragover, dragleave, drop }).find(([, given]) => given !== undefined);
                const dataTransfer = transfer(window, type === 'drop' ? on : ['photo.png'], step.text);
                const event = send(window, find(type === 'drop' ? step.on : on), type, { dataTransfer });
                drags.push(`${type} ${event.defaultPrevented ? dataTransfer.dropEffect : 'left'}`);
            }
        });
        await options.wait(20);
    }
    // The rows' entrance starts on the next frame.
    await options.wait(60);

    return drags;
}

/**
 * The server, in the page's hands: each call listed, answered by `upload` steps. `xhr`: the
 * request Blade's script makes; `send`: the packages' `upload`. The clock the script measures
 * the time left with is held, and goes on with a step's `after`.
 */
export function stubUploads(window) {
    const calls = [];
    let now = 1700000000000;
    const real = window.Date.now;
    const random = Math.random;
    const controls = {
        calls,
        /** The clock held and the wait between two tries without its random part. */
        hold() {
            globalThis.Date.now = window.Date.now = () => now;
            Math.random = () => 0;
        },
        release() {
            globalThis.Date.now = window.Date.now = real;
            Math.random = random;
        },
        reset() {
            calls.length = 0;
        },
        /** What was asked, in order: the file, how far it went, how it ended. */
        log: () => calls.map((call) => `${call.name} ${call.state}`),
        answer(step) {
            const call = calls[step.upload - 1];
            if (!call) throw new Error(`no upload ${step.upload}: ${calls.length} asked for`);
            now += (step.after ?? 0) * 1000;
            if (step.progress !== undefined) call.progress(step.progress);
            else if (step.fail) {
                call.state = `failed ${step.fail[0]}`;
                call.fail(...step.fail);
            } else {
                call.state = 'done';
                call.done(step.done);
            }
        },
        xhr: class {
            constructor() {
                this.upload = {};
                this.status = 0;
                this.responseText = '';
            }
            open(method, url) {
                this.url = url;
            }
            setRequestHeader() {}
            abort() {
                this.call.state = 'aborted';
                this.onabort?.();
                this.onloadend?.();
            }
            send(body) {
                const size = Number(body.get('fileSize'));
                const end = (status, text) => {
                    this.status = status;
                    this.responseText = text;
                    this.onload();
                    this.onloadend?.();
                };
                this.call = {
                    name: body.get('fileName'),
                    state: 'asked',
                    progress: (percent) => this.upload.onprogress({ lengthComputable: true, loaded: (size * percent) / 100 }),
                    done: (data) => end(200, JSON.stringify({ data })),
                    fail: (status, message) => (status === 0 ? (this.onerror(), this.onloadend?.()) : end(status, JSON.stringify({ message }))),
                };
                calls.push(this.call);
            }
        },
        send: (file, { onProgress, signal }) =>
            new Promise((resolve, reject) => {
                const call = {
                    name: file.name,
                    state: 'asked',
                    progress: onProgress,
                    done: (data) => resolve(JSON.parse(JSON.stringify(data))),
                    fail: (status, message) => reject(Object.assign(new Error(message), { status })),
                };
                signal.addEventListener('abort', () => call.state === 'asked' && (call.state = 'aborted'));
                calls.push(call);
            }),
    };
    window.NEURA_KIT_UPLOADS = controls;

    return controls;
}

/**
 * The page's own objects told apart from plain ones, as in a browser ([object File]): Alpine
 * wraps what reads as [object Object], and happy-dom's classes do not say what they are.
 */
export function namedObjects(window) {
    for (const name of ['File', 'Blob', 'MutationObserver', 'ResizeObserver', 'FormData', 'DataTransfer', 'AbortController']) {
        const kind = window[name]?.prototype;
        if (kind && !(Symbol.toStringTag in kind)) Object.defineProperty(kind, Symbol.toStringTag, { value: name, configurable: true });
    }
}

/** An element's text set to a number, 0 among them, as a browser writes it (happy-dom empties it for 0). */
export function numbersAsText(window) {
    const { set, ...text } = Object.getOwnPropertyDescriptor(window.Element.prototype, 'textContent');
    Object.defineProperty(window.Element.prototype, 'textContent', {
        ...text,
        set(value) {
            set.call(this, typeof value === 'number' ? String(value) : value);
        },
    });
}

/** Rows laid out `px` high, and of no height while an element around them is not displayed. Undone by what it returns. */
export function rowsLaidOut(window, px) {
    const proto = window.HTMLElement.prototype;
    const before = Object.getOwnPropertyDescriptor(proto, 'offsetHeight');
    Object.defineProperty(proto, 'offsetHeight', {
        configurable: true,
        get() {
            for (let el = this; el?.style; el = el.parentElement) if (el.style.display === 'none') return 0;
            return px;
        },
    });
    return () => Object.defineProperty(proto, 'offsetHeight', before);
}

/** Object URLs named after their file, and those given back. */
export function stubObjectUrls(window) {
    const revoked = [];
    window.URL.createObjectURL = (file) => `blob:${file.name}`;
    window.URL.revokeObjectURL = (url) => void revoked.push(url);

    return revoked;
}
