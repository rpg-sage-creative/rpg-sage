// minimal child entry module forked by AppServer tests: signals readiness, then stays alive until SIGINT, like a service entry without binding a port
const timer = setInterval(() => undefined, 1 << 30);

process.on("SIGINT", () => {
	clearInterval(timer);
	process.exit(0);
});

process.send?.("ready");
