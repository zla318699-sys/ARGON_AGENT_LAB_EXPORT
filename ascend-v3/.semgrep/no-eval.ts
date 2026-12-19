// Fixture for no-eval: no code built from strings.
declare const code: string;

// ruleid: no-eval
eval(code);
// ruleid: no-eval
export const built = new Function('a', code);
// ruleid: no-eval
Function(code)();
// ruleid: no-eval
setTimeout('alert(1)', 10);
// ruleid: no-eval
setInterval('tick()', 10);
// ok: no-eval
setTimeout(() => undefined, 10);
// ok: no-eval
JSON.parse(code);
