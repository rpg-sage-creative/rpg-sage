import { Logger } from "@rsc-utils/logger-utils";
import { PixelsRelayServer } from "./PixelsRelayServer.js";

/*
	This module is the child entry AppServer forks when PixelsRelayServer.startServer(port, true) is called.
	The parent passes the port via APP_SERVER_PORT; handlers are closures and cannot cross process boundaries,
	so the child wires up its own and hosts the server in this process.
*/

const port = Number(process.env.APP_SERVER_PORT);
if (port) {
	PixelsRelayServer.startServer(port);
}else {
	Logger.package("@rsc-sage/core").error(`startChildServer: APP_SERVER_PORT is required.`);
	process.exit(1);
}
