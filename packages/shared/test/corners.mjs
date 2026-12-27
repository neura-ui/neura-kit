/** How the float buttons', the resizable sidebar's and the two documents' cases are compared with Blade's. */
export function cornerOptions(name) {
    return {
        // Several elements side by side: each with its own.
        roots: true,
        // The script that sets the width before the first paint is for a page read from a server: ssr.test.mjs has it.
        ...(name === 'sidebar: resizable' ? { bladeDrops: 'script' } : {}),
        // Blade's link keeps the button's type.
        ...(name.startsWith('float button: a link') ? { bladeOnly: { any: ['type'] } } : {}),
        // The box as a server draws it: their script fills it as soon as it is on a page.
        served: /^(sheets|slides): /.test(name),
    };
}
