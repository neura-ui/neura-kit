/**
 * Waits `ms`, then until the page stops changing: the same markup four looks in a row, a frame
 * apart. A machine under load runs a chain of timers (an answer, a transition's frames) late,
 * and a fixed wait would read a state half-way. `pause` waits, as each package's tests do.
 */
export async function untilStill(document, pause, ms) {
    await pause(ms);
    let last = null;
    for (let looks = 0, same = 0; same < 4 && looks < 200; looks++) {
        await pause(17);
        const now = document.body.innerHTML;
        same = now === last ? same + 1 : 0;
        last = now;
    }
}
