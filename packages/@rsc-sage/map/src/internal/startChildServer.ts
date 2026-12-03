import { Logger } from "@rsc-utils/logger-utils";
import { RenderableMap } from "../RenderableMap.js";

/*
	This module is the child entry AppServer forks when RenderableMap.startServer(port, true) is called.
	The parent passes the port via APP_SERVER_PORT; handlers are closures and cannot cross process boundaries,
	so the child wires up its own and hosts the server in this process.
*/

const port = Number(process.env.APP_SERVER_PORT);
if (port) {
	RenderableMap.startServer(port);
}else {
	Logger.package("@rsc-sage/map").error(`startChildServer: APP_SERVER_PORT is required.`);
	process.exit(1);
}
